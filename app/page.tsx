import { Icon } from "./components/ui-icon";
import Link from "next/link";
import { headers } from "next/headers";
import { auth, googleEnabled } from "../lib/auth.ts";
import { emailVerificationEnabled } from "../lib/verification-email.ts";
import { listClubs } from "../lib/clubs.ts";
import { AccountForm, Header } from "./components/account";
import { AccountSetup } from "./components/account-setup";
import { ClubForm, JoinForm } from "./components/forms";
import { Hero } from "./components/hero";

export default async function Home() {
  const requestHeaders = await headers();
  const session = await auth?.api.getSession({ headers: requestHeaders });
  if (session) {
    const clubs = await listClubs(session.user.id);
    return <>
      <Header user={session.user} clubs={clubs} />
      <main className="shell">
        <Hero title="Mes groupes">Crée ton groupe ou rejoins celui de tes amis.</Hero>
        {!!clubs.length && <section className="panel">
          <h2>Tes groupes</h2>
          <ul className="club-list">{clubs.map((club) => <li key={club.id}>
            <Link href={`/g/${club.id}#declaration`}>{club.name} <span>Ma journée <Icon name="upRight" /></span></Link>
          </li>)}</ul>
        </section>}
        <div className="dashboard-grid">
          <section className="panel"><h2>Créer un groupe</h2><ClubForm /></section>
          <section className="panel"><h2>Rejoindre un groupe</h2><JoinForm /></section>
        </div>
      </main>
    </>;
  }

  return <>
    <Header />
    <main className="shell">
      <Hero title={<>Qui est la plus<br />grosse <em>Sasa ?</em></>} href="#compte" action="Rejoindre le club" showcase>
        Crée ton groupe, invite tes amis et déclare tes séances pour alimenter le classement.
      </Hero>
      {auth ? <AccountForm googleEnabled={googleEnabled} emailVerificationEnabled={emailVerificationEnabled} /> : <AccountSetup />}
    </main>
  </>;
}
