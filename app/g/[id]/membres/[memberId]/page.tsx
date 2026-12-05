import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { dayKey } from "../../../../../lib/activity.ts";
import { auth } from "../../../../../lib/auth.ts";
import { isClubId, listClubs, readClub } from "../../../../../lib/clubs.ts";
import { memberStats } from "../../../../../lib/member-stats.ts";
import { Header } from "../../../../components/account";
import { Activity } from "../../../../components/dashboard";
import { Hero } from "../../../../components/hero";

const sessionDate = new Intl.DateTimeFormat("fr-BE", { dateStyle: "medium", timeZone: "UTC" });

export default async function MemberProfile({ params }: { params: Promise<{ id: string; memberId: string }> }) {
  const { id, memberId } = await params;
  if (!isClubId(id)) notFound();
  const session = await auth?.api.getSession({ headers: await headers() });
  if (!session) redirect("/");
  const [club, clubs] = await Promise.all([readClub(session.user.id, id, memberId), listClubs(session.user.id)]);
  const member = club?.members[0];
  if (!club || !member) notFound();

  const today = dayKey();
  const stats = memberStats(club.entries, today);
  const totals = [
    { label: "Séances effectuées", value: stats.sessions },
    { label: "Séances manquées", value: stats.missed, detail: `${stats.dodges} ${stats.dodges <= 1 ? "dodge" : "dodges"} · ${stats.excused} ${stats.excused <= 1 ? "excusée" : "excusées"}` },
    { label: "Jours de repos", value: stats.rest },
    { label: "Séances sur 30 jours", value: stats.recentSessions },
    { label: "Séances consécutives", value: stats.currentStreak, detail: "Depuis le dernier dodge" },
    { label: "Taux de réalisation", value: stats.completionRate === null ? "—" : `${stats.completionRate} %`, detail: "Hors repos et absences excusées" },
    { label: "Dernière séance", value: stats.latestSession ? sessionDate.format(new Date(stats.latestSession)) : "—" },
  ];

  return <>
    <Header user={session.user} clubs={clubs} current={club.id} />
    <main className="shell">
      <div className="group-toolbar">
        <Link className="button secondary" href={`/g/${club.id}`}><span aria-hidden="true">‹</span> Retour au groupe</Link>
      </div>
      <Hero title={member.name}>Profil dans {club.name}</Hero>
      <section className="panel">
        <div className="section-header">
          <div className="section-title"><span className="section-icon" aria-hidden="true">↗</span><h2>Statistiques</h2></div>
          <span className="profile-period">Depuis la création du groupe</span>
        </div>
        <dl className="profile-totals">
          {totals.map(({ label, value, detail }) => <div key={label}>
            <dt>{label}</dt>
            <dd>{value}{detail && <small>{detail}</small>}</dd>
          </div>)}
        </dl>
      </section>
      <Activity members={[member]} entries={club.entries} today={today}
        firstYear={Number(dayKey(club.created_at).slice(0, 4))} title="Calendrier des séances" />
      <section className="panel">
        <div className="section-header">
          <div className="section-title"><span className="section-icon" aria-hidden="true">▰</span><h2>Séances par muscle</h2></div>
        </div>
        <ul className="muscle-stats" aria-label="Séances par muscle">
          {stats.muscles.map(({ label, count }) => <li key={label}>
            <span>{label}</span><strong>{count}</strong>
            <div className="muscle-track" aria-hidden="true">
              <span style={{ width: `${count / Math.max(stats.sessions, 1) * 100}%` }} />
            </div>
          </li>)}
        </ul>
      </section>
    </main>
  </>;
}
