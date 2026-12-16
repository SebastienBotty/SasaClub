"use client";

import { useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { authClient } from "../../lib/auth-client.ts";

export function GoogleAccountButton({ link = false }: { link?: boolean }) {
  const pathname = usePathname();
  const callbackError = useSearchParams().has("google_error");
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function connect() {
    setPending(true);
    setFailed(false);
    const options = {
      provider: "google" as const,
      callbackURL: pathname,
      errorCallbackURL: `${pathname}?google_error=1#${link ? "compte-google" : "compte"}`,
    };
    try {
      const { error } = link ? await authClient.linkSocial(options) : await authClient.signIn.social(options);
      if (!error) return;
    } catch {
      // The provider may be unavailable before redirecting.
    }
    setFailed(true);
    setPending(false);
  }

  return <>
    <button className="button secondary" type="button" onClick={connect} disabled={pending}>
      {pending ? "Redirection vers Google…" : link ? "Associer mon compte Google" : "Continuer avec Google"}
    </button>
    {(failed || (callbackError && !pending)) && <p className="error" role="alert">
      {link ? "Impossible d’associer Google. Choisis un compte Google avec la même adresse e-mail." :
        "Connexion Google interrompue. Si tu as déjà un compte Sasaoupa, connecte-toi par e-mail pour associer Google dans ton profil."}
    </p>}
  </>;
}
