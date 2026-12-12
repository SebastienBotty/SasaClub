import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "../../lib/auth.ts";
import { listClubs, readProfile } from "../../lib/clubs.ts";
import { pushPublicKey } from "../../lib/push.ts";
import { dayKey } from "../../lib/activity.ts";
import { workoutEditorPath } from "../../lib/workout.ts";
import { Header } from "../components/account";
import { Hero } from "../components/hero";
import { MemberActivity } from "../components/member-activity";
import { ProfileForm } from "../components/profile-form";
import { BackButton } from "../components/return-navigation";
import { DeviceNotifications } from "../components/notifications";

export default async function MyProfile() {
  const session = await auth?.api.getSession({ headers: await headers() });
  if (!session) redirect("/");

  const [profile, clubs] = await Promise.all([readProfile(session.user.id, session.user.id), listClubs(session.user.id)]);
  if (!profile) notFound();
  const { member, entries } = profile;

  return <>
    <Header user={session.user} clubs={clubs} />
    <main className="shell">
      <div className="group-toolbar">
        <BackButton fallbackHref={clubs.length ? `/g/${clubs[0].id}` : "/"} />
      </div>
      <Hero title="Mon profil" portrait={session.user}>{session.user.name}</Hero>
      <ProfileForm name={session.user.name} image={session.user.image} />
      <DeviceNotifications publicKey={pushPublicKey()} />
      <Link className="button secondary workout-back" href={workoutEditorPath(dayKey())}>Ma séance du jour</Link>
      <MemberActivity member={member} entries={entries}
        editor={{ userId: member.id, since: member.accountSince, clubId: null }} />
    </main>
  </>;
}
