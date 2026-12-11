import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "../../lib/auth.ts";
import { readProfile } from "../../lib/clubs.ts";
import { pushPublicKey } from "../../lib/push.ts";
import { dayKey } from "../../lib/activity.ts";
import { workoutEditorPath } from "../../lib/workout.ts";
import { Header } from "../components/account";
import { Hero } from "../components/hero";
import { MemberActivity, ProfileScope } from "../components/member-activity";
import { ProfileForm } from "../components/profile-form";
import { BackButton } from "../components/return-navigation";
import { DeviceNotifications } from "../components/notifications";

export default async function MyProfile({ searchParams }: { searchParams: Promise<{ groupe?: string | string[] }> }) {
  const session = await auth?.api.getSession({ headers: await headers() });
  if (!session) redirect("/");

  const { groupe } = await searchParams;
  const profile = await readProfile(session.user.id, session.user.id);
  if (!profile) notFound();
  const { member, clubs, entries } = profile;
  const club = clubs.find(({ id }) => id === groupe);

  return <>
    <Header user={session.user} clubs={clubs} current={club?.id} />
    <main className="shell">
      <div className="group-toolbar">
        <BackButton fallbackHref={clubs.length ? `/g/${(club ?? clubs[0]).id}` : "/"} />
      </div>
      <Hero title="Mon profil" portrait={session.user}>{session.user.name}</Hero>
      <ProfileForm name={session.user.name} image={session.user.image} />
      <DeviceNotifications publicKey={pushPublicKey()} />
      <Link className="button secondary workout-back" href={workoutEditorPath(dayKey())}>Ma séance du jour</Link>
      <ProfileScope base="/profil" clubs={clubs} selected={club?.id} />
      {club && <Link className="button secondary" href={`/g/${club.id}`}>Voir le groupe</Link>}
      <MemberActivity key={club?.id ?? "global"} member={member} entries={entries}
        since={club?.joinedOn ?? member.accountSince} groupName={club?.name}
        editor={{ userId: member.id, since: member.accountSince, clubId: club?.id ?? null }} />
    </main>
  </>;
}
