export const profileNameLimit = 40;
export const avatarSize = 160;
export const avatarPrefix = "data:image/jpeg;base64,";

export function isProfileImage(value: unknown): value is string {
  return typeof value === "string" && value.length <= 160_000
    && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(value);
}
