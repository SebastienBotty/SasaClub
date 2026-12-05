import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "../../../lib/auth.ts";
import { isClubId, listClubs, readClub } from "../../../lib/clubs.ts";
import { dayKey, monthStart, standings, streakStandings } from "../../../lib/activity.ts";
import { Header } from "../../components/account";
import { Activity, MonthlyRanking, SasaSpotlight, StreakRanking } from "../../components/dashboard";
import { CheckinForm, InviteForm } from "../../components/forms";
import { Hero } from "../../components/hero";

export default async function Group({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isClubId(id)) notFound();
  const session = await auth?.api.getSession({ headers: await headers() });
  if (!session) redirect("/");
  const [club, clubs] = await Promise.all([readClub(session.user.id, id), listClubs(session.user.id)]);
  if (!club) notFound();

  const today = dayKey();
  const entry = club.entries.find(({ user_id, day }) => user_id === session.user.id && day === today);
  const ranking = standings(club.members, club.entries, today);
  const start = monthStart(today);
  const hasActivity = club.entries.some(({ day }) => day >= start && day <= today);
  const rankIndex = ranking.findIndex(({ id }) => id === session.user.id);
  const inLowerHalf = hasActivity && rankIndex >= Math.ceil(ranking.length / 2);
  const mostDodges = ranking.at(-1)?.missedDays ?? 0;
  const sasa = mostDodges > 0 ? ranking.find(({ missedDays }) => missedDays === mostDodges) : undefined;
  return <>
    <Header user={session.user} clubs={clubs} current={club.id} />
    <main className="shell">
      <div className="group-toolbar">
        <span>{club.members.length} {club.members.length === 1 ? "membre" : "membres"}</span>
        {club.owner_id === session.user.id && <InviteForm clubId={club.id} />}
      </div>
      <Hero title={club.name} groupArt={inLowerHalf ? "sasa" : "press"} href="#declaration"
        action={entry ? "Modifier ma journée" : "Déclarer ma journée"}>
        {new Intl.DateTimeFormat("fr-BE", { dateStyle: "full", timeZone: "UTC" }).format(new Date(today))}
      </Hero>
      <div className="dashboard-grid group-dashboard-grid">
        <CheckinForm key={today} clubId={club.id} entry={entry} />
        <MonthlyRanking clubId={club.id} ranking={ranking} today={today} hasActivity={hasActivity} />
      </div>
      <div className="dashboard-grid group-dashboard-grid">
        <SasaSpotlight clubId={club.id} member={sasa} />
        <StreakRanking clubId={club.id} ranking={streakStandings(club.members, club.entries, today)} />
      </div>
      <Activity clubId={club.id} members={club.members} entries={club.entries} today={today} firstYear={Number(dayKey(club.created_at).slice(0, 4))} />
    </main>
  </>;
}
