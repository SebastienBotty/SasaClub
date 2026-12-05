"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "../../lib/auth-client.ts";
import type { ClubSummary } from "../../lib/clubs.ts";
import { minimumPasswordLength } from "../../lib/password.ts";
import { profileNameLimit } from "../../lib/profile.ts";

export function AccountForm() {
  const [signup, setSignup] = useState(true);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const router = useRouter();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    const name = String(form.get("name") ?? "").trim();
    if (signup && !name) {
      setError("Saisis ton prénom ou ton pseudo.");
      return;
    }

    setPending(true);
    setError("");
    try {
      const { error } = signup
        ? await authClient.signUp.email({ email, password, name })
        : await authClient.signIn.email({ email, password });
      if (error) {
        setError(error.status === 429 ? "Trop de tentatives. Réessaie dans un instant." :
          signup ? "Impossible de créer ce compte. Vérifie ton adresse ou essaie de te connecter." :
            "Adresse e-mail ou mot de passe incorrect.");
        return;
      }
      router.refresh();
    } catch {
      setError("Connexion indisponible. Réessaie dans un instant.");
    } finally {
      setPending(false);
    }
  }

  return <section className="panel account" id="compte">
    <div className="segmented" aria-label="Compte">
      <button type="button" aria-pressed={signup} onClick={() => { setSignup(true); setError(""); }}>Créer un compte</button>
      <button type="button" aria-pressed={!signup} onClick={() => { setSignup(false); setError(""); }}>Se connecter</button>
    </div>
    <form onSubmit={submit}>
      {signup && <label>Prénom ou pseudo<input name="name" autoComplete="nickname" maxLength={profileNameLimit} required /></label>}
      <label>Adresse e-mail<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
      <label>Mot de passe<input name="password" type="password" autoComplete={signup ? "new-password" : "current-password"}
        minLength={signup ? minimumPasswordLength : undefined} maxLength={128} required /></label>
      {signup && <small>{minimumPasswordLength} caractères minimum.</small>}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button primary" disabled={pending}>{signup ? "Créer mon compte" : "Me connecter"}</button>
    </form>
  </section>;
}

type HeaderProps = {
  user?: { id: string };
  clubs?: ClubSummary[];
  current?: string;
};

export function Header({ user, clubs = [], current }: HeaderProps) {
  const router = useRouter();
  const [error, setError] = useState(false);

  async function signOut() {
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setError(true);
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError(true);
    }
  }

  return <header className="topbar"><nav className="header-inner" aria-label="Navigation principale">
    <Link href="/" className="brand"><span className="brand-mark" aria-hidden="true" /><span>Sasa<span>Club</span></span></Link>
    {user ? <div className="header-tools">
      {!!clubs.length && <select aria-label="Changer de groupe" value={current ?? ""} onChange={(event) => {
        router.push(event.target.value ? "/g/" + event.target.value : "/");
      }}>
        <option value="">Mes groupes</option>
        {clubs.map((club) => <option value={club.id} key={club.id}>{club.name}</option>)}
      </select>}
      <Link className="button secondary" href={current ? `/profil?groupe=${current}` : "/profil"}>Mon profil</Link>
      <button type="button" className="button secondary" onClick={signOut}>Déconnexion</button>
      {error && <span className="error" role="alert">Réessaie la déconnexion.</span>}
    </div> : <Link className="button secondary" href="/#compte">Mon compte <span aria-hidden="true">↗</span></Link>}
  </nav></header>;
}
