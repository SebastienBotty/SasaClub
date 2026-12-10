import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "../../../lib/auth.ts";
import { isClubId, listClubs, readClub } from "../../../lib/clubs.ts";
import { dayKey, monthStart, qualifiesForSasaBanner, standings, streakStandings, withAutomaticDodges } from "../../../lib/activity.ts";
import { Header } from "../../components/account";
import { Activity, MonthlyRanking, SasaSpotlight, StreakRanking } from "../../components/dashboard";
import { CheckinForm, InviteForm, ManageClubForm } from "../../components/forms";
import { Hero } from "../../components/hero";

export default async function Group({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isClubId(id)) notFound();
  const session = await auth?.api.getSession({ headers: await headers() });
  if (!session) redirect("/");
  const [club, clubs] = await Promise.all([readClub(session.user.id, id), listClubs(session.user.id)]);
  if (!club) notFound();

  const today = dayKey();
  const viewer = club.members.find(({ id }) => id === session.user.id);
  if (!viewer) notFound();
  const entry = club.entries.find(({ user_id, day }) => user_id === session.user.id && day === today);
  const entries = withAutomaticDodges(club.members, club.entries, today);
  const joined = new Map(club.members.map(({ id, joinedOn }) => [id, joinedOn]));
  const groupEntries = entries.filter(({ user_id, day }) => day >= (joined.get(user_id) ?? day));
  const ranking = standings(club.members, groupEntries, today);
  const start = monthStart(today);
  const hasActivity = groupEntries.some(({ day }) => day >= start && day <= today);
  const showSasaBanner = hasActivity && qualifiesForSasaBanner(ranking, groupEntries, session.user.id, today);
  const firstYear = entries.reduce((year, { day }) => Math.min(year, Number(day.slice(0, 4))), Number(dayKey(club.created_at).slice(0, 4)));
  const last = ranking.at(-1);
  const sasa = last?.missedDays ? last : undefined;
  return <>
    <Header user={session.user} clubs={clubs} current={club.id} />
    <main className="shell">
      <div className="group-toolbar">
        <span>{club.members.length} {club.members.length === 1 ? "membre" : "membres"}</span>
        <div className="group-tools">
          <InviteForm clubId={club.id} />
          {club.owner_id === session.user.id && <ManageClubForm clubId={club.id} name={club.name}
            members={club.members.filter(({ id }) => id !== club.owner_id)} />}
        </div>
      </div>
      <Hero title={club.name} groupArt={showSasaBanner ? "sasa" : "press"} href="#declaration"
        action={entry ? "Modifier ma journée" : "Déclarer ma journée"}>
        {new Intl.DateTimeFormat("fr-BE", { dateStyle: "full", timeZone: "UTC" }).format(new Date(today))}
      </Hero>
      <div className="dashboard-grid group-dashboard-grid">
        <CheckinForm key={today} clubId={club.id} day={today} entry={entry} />
        <MonthlyRanking clubId={club.id} ranking={ranking} today={today} hasActivity={hasActivity} />
      </div>
      <div className="dashboard-grid group-dashboard-grid">
        <SasaSpotlight clubId={club.id} member={sasa} />
        <StreakRanking clubId={club.id} ranking={streakStandings(club.members, groupEntries, today)} />
      </div>
      <Activity clubId={club.id} members={club.members} entries={entries} today={today} firstYear={firstYear}
        editor={{ userId: viewer.id, since: viewer.accountSince, clubId: club.id }} />
    </main>
  </>;
}
