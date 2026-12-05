import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "../../../../../lib/auth.ts";
import { isClubId, listClubs, readClub } from "../../../../../lib/clubs.ts";
import { Header } from "../../../../components/account";
import { Avatar } from "../../../../components/avatar";
import { Hero } from "../../../../components/hero";
import { MemberActivity } from "../../../../components/member-activity";

export default async function MemberProfile({ params }: { params: Promise<{ id: string; memberId: string }> }) {
  const { id, memberId } = await params;
  if (!isClubId(id)) notFound();
  const session = await auth?.api.getSession({ headers: await headers() });
  if (!session) redirect("/");
  const [club, clubs] = await Promise.all([readClub(session.user.id, id, memberId), listClubs(session.user.id)]);
  const member = club?.members[0];
  if (!club || !member) notFound();

  return <>
    <Header user={session.user} clubs={clubs} current={club.id} />
    <main className="shell">
      <div className="group-toolbar">
        <Link className="button secondary" href={`/g/${club.id}`}><span aria-hidden="true">‹</span> Retour au groupe</Link>
      </div>
      <Hero title={<span className="profile-identity"><Avatar name={member.name} image={member.image} />{member.name}</span>}>
        Profil dans {club.name}
      </Hero>
      <MemberActivity member={member} entries={club.entries} clubCreatedAt={club.created_at} />
    </main>
  </>;
}
