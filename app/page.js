import Link from "next/link";
import { headers } from "next/headers";
import { auth } from "../lib/auth.mjs";
import { listClubs } from "../lib/clubs.mjs";
import { dayKey } from "../lib/scoring.mjs";
import { AccountForm, Header } from "./components/account";
import { AccountSetup } from "./components/account-setup";
import { Ranking, Activity } from "./components/dashboard";
import { CheckinForm, ClubForm, JoinForm } from "./components/forms";
import { Hero } from "./components/hero";

function demo(today) {
  const members = ["Camille", "Rayan", "Alex", "Léa"].map((name, id) => ({ id: String(id), name }));
  const entries = members.flatMap((member, index) => Array.from({ length: 48 }, (_, offset) => {
    const date = new Date(today + "T12:00:00Z");
    date.setUTCDate(date.getUTCDate() - offset);
    const slot = (offset * (index + 2) + index) % 11;
    if (slot > 8) return null;
    const status = slot < 4 ? "done" : slot < 7 ? "rest" : "missed";
    return {
      user_id: member.id, day: dayKey(date), status,
      muscles: status === "done" ? ["dos", "biceps"] : [],
      reason: status === "missed" ? "Imprévu" : null,
      points: status === "done" ? 1 : status === "rest" ? 0 : -1,
    };
  }).filter(Boolean));
  return { members, entries, firstYear: Number(entries.at(-1).day.slice(0, 4)) };
}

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
            <Link href={`/g/${club.id}#declaration`}>{club.name} <span>Ma journée <span aria-hidden="true">↗</span></span></Link>
          </li>)}</ul>
        </section>}
        <div className="dashboard-grid">
          <section className="panel"><h2>Créer un groupe</h2><ClubForm /></section>
          <section className="panel"><h2>Rejoindre un groupe</h2><JoinForm /></section>
        </div>
      </main>
    </>;
  }

  const today = dayKey();
  const sample = demo(today);
  return <>
    <Header />
    <main className="shell">
      <Hero title={<>Qui est la plus<br />grosse <em>Sasa ?</em></>} href="#declaration" action="Essayer la déclaration" showcase>
        Déclare tes séances, suis l’activité de ton groupe et découvre qui prend la tête du classement.
      </Hero>
      <div className="demo-label">Aperçu avec un groupe fictif</div>
      <div className="dashboard-grid">
        <CheckinForm demo />
        <Ranking {...sample} today={today} />
      </div>
      <Activity {...sample} today={today} />
      {auth ? <AccountForm /> : <AccountSetup />}
    </main>
  </>;
}
