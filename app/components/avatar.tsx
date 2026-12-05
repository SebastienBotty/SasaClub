import { isProfileImage } from "../../lib/profile.ts";

export function Avatar({ name, image, index = 0 }: { name: string; image?: string | null; index?: number }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join("").toUpperCase();
  return <span aria-hidden="true" className={`avatar color-${index % 4}`}>
    {isProfileImage(image) ? <img src={image} alt="" /> : initials}
  </span>;
}
