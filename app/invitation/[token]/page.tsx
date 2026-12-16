import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { auth, googleEnabled } from "../../../lib/auth.ts";
import { emailVerificationEnabled } from "../../../lib/verification-email.ts";
import { isInvite } from "../../../lib/clubs.ts";
import { AccountForm, Header } from "../../components/account";
import { AccountSetup } from "../../components/account-setup";
import { JoinForm } from "../../components/forms";
import { Hero } from "../../components/hero";

export default async function Invitation({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isInvite(token)) notFound();
  const session = await auth?.api.getSession({ headers: await headers() });
  return <>
    <Header user={session?.user} />
    <main className="shell invitation-page">
      <Hero title="Tu es invité !">{session ? "Accepte l’invitation pour rejoindre le groupe." : "Crée un compte ou connecte-toi pour accepter l’invitation."}</Hero>
      {session && <section className="panel"><h2>Invitation au groupe</h2><JoinForm token={token} /></section>}
      {!session && (auth ? <AccountForm googleEnabled={googleEnabled} emailVerificationEnabled={emailVerificationEnabled} /> : <AccountSetup />)}
    </main>
  </>;
}
