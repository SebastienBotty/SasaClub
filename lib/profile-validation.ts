import { APIError } from "better-auth/api";
import sharp from "sharp";
import { avatarPrefix, avatarSize, isProfileImage, profileNameLimit } from "./profile.ts";

export async function normalizeProfile({ name, image }: { name?: unknown; image?: unknown }) {
  const data: { name?: string; image?: string | null } = {};
  if (name !== undefined) {
    const trimmed = typeof name === "string" ? name.trim() : "";
    if (!trimmed || trimmed.length > profileNameLimit) {
      throw new APIError("BAD_REQUEST", { message: `Choisis un pseudo de 1 à ${profileNameLimit} caractères.` });
    }
    data.name = trimmed;
  }
  if (image === null) data.image = null;
  else if (image !== undefined) {
    if (!isProfileImage(image)) throw new APIError("BAD_REQUEST", { message: "Photo de profil invalide." });
    try {
      // Re-encoding removes metadata and limits the stored photo to a small raster.
      const resized = await sharp(Buffer.from(image.slice(avatarPrefix.length), "base64"), { limitInputPixels: 1_048_576 })
        .resize(avatarSize, avatarSize).jpeg({ quality: 82 }).toBuffer();
      data.image = avatarPrefix + resized.toString("base64");
    } catch {
      throw new APIError("BAD_REQUEST", { message: "Photo de profil illisible." });
    }
  }
  return { data };
}
