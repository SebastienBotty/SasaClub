"use client";

import { Icon } from "./ui-icon";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "../../lib/auth-client.ts";
import type { ClubSummary } from "../../lib/clubs.ts";
import { minimumPasswordLength } from "../../lib/password.ts";
import { profileNameLimit } from "../../lib/profile.ts";
import { CheckinEditAnnouncement } from "./checkin-edit-announcement";
import { disableDevicePush } from "./notifications";
import { GoogleAccountButton } from "./google-account-button";

function SignupPasswordField({ confirmation = false }: { confirmation?: boolean }) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  const label = confirmation ? "Confirmer le mot de passe" : "Mot de passe";
  const target = confirmation ? "la confirmation du mot de passe" : "le mot de passe";

  return <div className="password-field">
    <label htmlFor={id}>{label}</label>
    <div className="password-input">
      <input id={id} name={confirmation ? "passwordConfirmation" : "password"} type={visible ? "text" : "password"}
        autoComplete="new-password" autoCapitalize="none" spellCheck={false}
        minLength={minimumPasswordLength} maxLength={128} required />
      <button type="button" className="button tertiary password-toggle" aria-controls={id}
        aria-label={`${visible ? "Masquer" : "Afficher"} ${target}`} onClick={() => setVisible((previous) => !previous)}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
          <circle cx="12" cy="12" r="2.5" />
          {visible && <path d="m4 4 16 16" />}
        </svg>
      </button>
    </div>
  </div>;
}

export function AccountForm({ googleEnabled }: { googleEnabled: boolean }) {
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
    const passwordConfirmation = String(form.get("passwordConfirmation") ?? "");
    if (signup && passwordConfirmation !== password) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }

    setPending(true);
    setError("");
    try {
      const registration = { email, password, name, passwordConfirmation };
      const { error } = signup
        ? await authClient.signUp.email(registration)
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
      <button type="button" className={`button ${signup ? "secondary" : "tertiary"}`}
        aria-pressed={signup} onClick={() => { setSignup(true); setError(""); }}>Créer un compte</button>
      <button type="button" className={`button ${signup ? "tertiary" : "secondary"}`}
        aria-pressed={!signup} onClick={() => { setSignup(false); setError(""); }}>Se connecter</button>
    </div>
    <form onSubmit={submit}>
      {signup && <label>Prénom ou pseudo<input name="name" autoComplete="nickname" maxLength={profileNameLimit} required /></label>}
      <label>Adresse e-mail<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
      {signup ? <>
        <SignupPasswordField />
        <small>{minimumPasswordLength} caractères minimum.</small>
        <SignupPasswordField confirmation />
      </> : <label>Mot de passe<input name="password" type="password" autoComplete="current-password" maxLength={128} required /></label>}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button primary" disabled={pending}>{signup ? "Créer mon compte" : "Me connecter"}</button>
    </form>
    {googleEnabled && <div className="account-google"><GoogleAccountButton /></div>}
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
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  async function signOut() {
    try {
      await disableDevicePush().catch(() => {});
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
    <Link href="/" className="brand"><span className="brand-mark" aria-hidden="true" /><span>Sasa<span>oupa</span></span></Link>
    {user ? <div className="header-tools" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false);
    }} onKeyDown={(event) => {
      if (event.key === "Escape" && menuOpen) {
        setMenuOpen(false);
        menuButton.current?.focus();
      }
    }}>
      {!!clubs.length && <select aria-label="Changer de groupe" value={current ?? ""} onChange={(event) => {
        setMenuOpen(false);
        router.push(event.target.value ? "/g/" + event.target.value : "/");
      }}>
        <option value="">Mes groupes</option>
        {clubs.map((club) => <option value={club.id} key={club.id}>{club.name}</option>)}
      </select>}
      <button type="button" className="button tertiary header-menu-toggle" aria-label="Menu du compte"
        aria-expanded={menuOpen} aria-controls={menuId} ref={menuButton} onClick={() => setMenuOpen(!menuOpen)}>
        <Icon name={menuOpen ? "close" : "menu"} />
      </button>
      <div className="header-account-actions" id={menuId} data-open={menuOpen}>
        <Link className="button tertiary" href="/profil"
          onClick={() => setMenuOpen(false)}>Mon profil</Link>
        <button type="button" className="button tertiary" onClick={signOut}>Déconnexion</button>
        {error && <span className="error" role="alert">Réessaie la déconnexion.</span>}
      </div>
    </div> : <Link className="button secondary" href="/#compte">Mon compte <Icon name="upRight" /></Link>}
  </nav>{user && <CheckinEditAnnouncement />}</header>;
}
