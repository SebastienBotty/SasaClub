"use client";

import { Icon } from "./ui-icon";
import { useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "../../lib/auth-client.ts";
import { avatarSize, isProfileImage, profileNameLimit } from "../../lib/profile.ts";
import { Avatar } from "./avatar";
import { BackButton } from "./return-navigation";

const photoFormats = ["image/jpeg", "image/png", "image/webp"];

async function preparePhoto(file: File) {
  const image = await createImageBitmap(file);
  try {
    const side = Math.min(image.width, image.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = avatarSize;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Aperçu indisponible.");
    context.fillStyle = "#1d2332";
    context.fillRect(0, 0, avatarSize, avatarSize);
    context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, avatarSize, avatarSize);
    return canvas.toDataURL("image/jpeg", .85);
  } finally {
    image.close();
  }
}

export function ProfileForm({ name, image, backHref }: { name: string; image?: string | null; backHref: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string | null | undefined>();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const preview = photo === undefined ? image : photo;

  async function pickPhoto(event: ChangeEvent<HTMLInputElement>) {
    const field = event.currentTarget;
    const file = field.files?.[0];
    if (!file) return;
    setError("");
    setSaved(false);
    if (!photoFormats.includes(file.type) || file.size > 8 * 1024 * 1024) {
      field.value = "";
      setError("Choisis un fichier JPEG, PNG ou WebP de 8 Mo maximum.");
      return;
    }

    setReading(true);
    try {
      setPhoto(await preparePhoto(file));
    } catch {
      field.value = "";
      setError("Impossible de lire cette photo.");
    } finally {
      setReading(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const nextName = String(form.get("name") ?? "").trim();
    setError("");
    setSaved(false);
    if (!nextName) {
      setError("Saisis ton pseudo.");
      return;
    }

    setSaving(true);
    try {
      const { error } = await authClient.updateUser({ name: nextName, ...(photo !== undefined ? { image: photo } : {}) });
      if (error) {
        setError("Impossible de mettre à jour ton profil. Réessaie.");
        return;
      }
      if (input.current) input.current.value = "";
      setPhoto(undefined);
      setSaved(true);
      router.refresh();
    } catch {
      setError("Impossible de mettre à jour ton profil. Réessaie.");
    } finally {
      setSaving(false);
    }
  }

  return <section className="panel profile-card" aria-labelledby="profile-title">
    <form className="profile-form" onSubmit={save} onInput={() => setSaved(false)}>
      <div className="profile-heading">
        <BackButton fallbackHref={backHref} />
        <h1 id="profile-title">Mon profil</h1>
      </div>
      <div className="profile-name">
        <label>Pseudo<input name="name" defaultValue={name} autoComplete="nickname" aria-describedby="profile-name-help"
          maxLength={profileNameLimit} required disabled={saving} /></label>
        <small id="profile-name-help">Visible dans le calendrier et les classements de tes groupes.</small>
      </div>
      <div className="profile-photo">
        <div className="profile-photo-preview" role="img" aria-label="Aperçu de la photo de profil">
          <Avatar name={name} image={preview} />
        </div>
        <div className="profile-photo-controls">
          <label className="profile-photo-picker">
            <span id="profile-photo-label">Photo de profil</span>
            <input ref={input} type="file" aria-labelledby="profile-photo-label" accept={photoFormats.join(",")}
              aria-describedby="profile-photo-help" onChange={pickPhoto} disabled={reading || saving} />
            <span className="button secondary" aria-hidden="true">{reading ? "Préparation…" : "Choisir une photo"}</span>
          </label>
          <small id="profile-photo-help">JPEG, PNG ou WebP · 8 Mo max.</small>
          {isProfileImage(preview) && <button className="button tertiary danger" type="button" disabled={saving || reading} onClick={() => {
            if (input.current) input.current.value = "";
            setPhoto(null);
            setError("");
            setSaved(false);
          }}>Retirer la photo</button>}
        </div>
      </div>
      <div className="profile-form-actions">
        <button className="button primary" disabled={reading || saving}>
          <Icon name="check" />{saving ? "Enregistrement…" : "Enregistrer le profil"}
        </button>
        {error && <p className="error" role="alert">{error}</p>}
        {saved && <p className="success" role="status">Profil mis à jour.</p>}
      </div>
    </form>
  </section>;
}
