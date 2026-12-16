import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth, googleEnabled } from "../../lib/auth.ts";
import { listClubs, readProfile } from "../../lib/clubs.ts";
import { pushPublicKey } from "../../lib/push.ts";
import { dayKey } from "../../lib/activity.ts";
import { workoutEditorPath } from "../../lib/workout.ts";
import { Header } from "../components/account";
import { MemberActivity } from "../components/member-activity";
import { ProfileForm } from "../components/profile-form";
import { DeviceNotifications } from "../components/notifications";
import { GoogleAccountButton } from "../components/google-account-button";

export default async function MyProfile() {
  const requestHeaders = await headers();
  const session = await auth?.api.getSession({ headers: requestHeaders });
  if (!session) redirect("/");

  const [profile, clubs, accounts] = await Promise.all([
    readProfile(session.user.id, session.user.id),
    listClubs(session.user.id),
    googleEnabled ? auth?.api.listUserAccounts({ headers: requestHeaders }) : undefined,
  ]);
  if (!profile) notFound();
  const { member, entries } = profile;

  return <>
    <Header user={session.user} clubs={clubs} />
    <main className="shell">
      <ProfileForm name={session.user.name} image={session.user.image}
        backHref={clubs.length ? `/g/${clubs[0].id}` : "/"} />
      <DeviceNotifications publicKey={pushPublicKey()} />
      {accounts && <section className="panel" id="compte-google">
        <h2>Connexion avec Google</h2>
        <div className="account-google">
          {accounts.some(({ providerId }) => providerId === "google")
            ? <p>Compte Google associé.</p> : <GoogleAccountButton link />}
        </div>
      </section>}
      <Link className="button secondary workout-back" href={workoutEditorPath(dayKey())}>Ma séance du jour</Link>
      <MemberActivity member={member} entries={entries}
        editor={{ userId: member.id, since: member.accountSince, clubId: null }} />
    </main>
  </>;
}
