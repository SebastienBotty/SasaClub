import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "../../../../../lib/auth.ts";
import { isClubId, listClubs, readProfile } from "../../../../../lib/clubs.ts";
import { Header } from "../../../../components/account";
import { Avatar } from "../../../../components/avatar";
import { Hero } from "../../../../components/hero";
import { MemberActivity } from "../../../../components/member-activity";
import { ReturnLink } from "../../../../components/return-navigation";

export default async function MemberProfile({ params }: {
  params: Promise<{ id: string; memberId: string }>;
}) {
  const { id, memberId } = await params;
  if (!isClubId(id)) notFound();
  const session = await auth?.api.getSession({ headers: await headers() });
  if (!session) redirect("/");
  const [profile, clubs] = await Promise.all([readProfile(session.user.id, memberId, id), listClubs(session.user.id)]);
  if (!profile) notFound();
  const { member, entries } = profile;

  return <>
    <Header user={session.user} clubs={clubs} current={id} />
    <main className="shell">
      <div className="group-toolbar">
        <ReturnLink href={`/g/${id}`}>Retour au groupe</ReturnLink>
      </div>
      <Hero title={<span className="profile-identity"><Avatar name={member.name} image={member.image} />{member.name}</span>}>
        Profil global
      </Hero>
      <MemberActivity member={member} entries={entries} />
    </main>
  </>;
}
