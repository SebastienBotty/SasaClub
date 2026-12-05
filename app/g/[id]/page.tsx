import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "../../../lib/auth.ts";
import { isClubId, listClubs, readClub } from "../../../lib/clubs.ts";
import { dayKey } from "../../../lib/activity.ts";
import { Header } from "../../components/account";
import { Activity, Ranking } from "../../components/dashboard";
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
  return <>
    <Header user={session.user} clubs={clubs} current={club.id} />
    <main className="shell">
      <div className="group-toolbar">
        <span>{club.members.length} {club.members.length === 1 ? "membre" : "membres"}</span>
        {club.owner_id === session.user.id && <InviteForm clubId={club.id} />}
      </div>
      <Hero title={club.name} href="#declaration" action={entry ? "Modifier ma journée" : "Déclarer ma journée"}>
        {new Intl.DateTimeFormat("fr-BE", { dateStyle: "full", timeZone: "UTC" }).format(new Date(today))}
      </Hero>
      <div className="dashboard-grid">
        <CheckinForm key={today} clubId={club.id} entry={entry} />
        <Ranking clubId={club.id} members={club.members} entries={club.entries} today={today} />
      </div>
      <Activity clubId={club.id} members={club.members} entries={club.entries} today={today} firstYear={Number(dayKey(club.created_at).slice(0, 4))} />
    </main>
  </>;
}
