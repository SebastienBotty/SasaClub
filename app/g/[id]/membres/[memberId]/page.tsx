import { Icon } from "../../../../components/ui-icon";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "../../../../../lib/auth.ts";
import { isClubId, listClubs, readProfile } from "../../../../../lib/clubs.ts";
import { memberProfilePath } from "../../../../../lib/activity.ts";
import { Header } from "../../../../components/account";
import { Avatar } from "../../../../components/avatar";
import { Hero } from "../../../../components/hero";
import { MemberActivity, ProfileScope } from "../../../../components/member-activity";

export default async function MemberProfile({ params, searchParams }: {
  params: Promise<{ id: string; memberId: string }>; searchParams: Promise<{ groupe?: string | string[] }>;
}) {
  const { id, memberId } = await params;
  if (!isClubId(id)) notFound();
  const session = await auth?.api.getSession({ headers: await headers() });
  if (!session) redirect("/");
  const [profile, clubs, { groupe }] = await Promise.all([readProfile(session.user.id, memberId), listClubs(session.user.id), searchParams]);
  const club = profile?.clubs.find((group) => group.id === id);
  if (!profile || !club) notFound();
  const { member, entries } = profile;
  const selected = profile.clubs.find((group) => group.id === groupe);

  return <>
    <Header user={session.user} clubs={clubs} current={club.id} />
    <main className="shell">
      <div className="group-toolbar">
        <Link className="button secondary" href={`/g/${club.id}`}><Icon name="back" /> Retour au groupe</Link>
      </div>
      <Hero title={<span className="profile-identity"><Avatar name={member.name} image={member.image} />{member.name}</span>}>
        {selected ? `Profil dans ${selected.name}` : "Profil global"}
      </Hero>
      <ProfileScope base={memberProfilePath(id, memberId)} clubs={profile.clubs} selected={selected?.id} />
      <MemberActivity key={selected?.id ?? "global"} member={member} entries={entries}
        since={selected?.joinedOn ?? member.accountSince} groupName={selected?.name} />
    </main>
  </>;
}
