import { Icon } from "../../../components/ui-icon";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { memberProfilePath } from "../../../../lib/activity.ts";
import { auth } from "../../../../lib/auth.ts";
import { isClubId, listClubs, readOwnedClub } from "../../../../lib/clubs.ts";
import { pushPublicKey } from "../../../../lib/push.ts";
import { Header } from "../../../components/account";
import { Avatar } from "../../../components/avatar";
import { InviteForm, ManageClubForm } from "../../../components/forms";
import { Hero } from "../../../components/hero";
import { ClubNotifications } from "../../../components/notifications";

export const maxDuration = 60;

export default async function ClubManagement({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isClubId(id)) notFound();
  const session = await auth?.api.getSession({ headers: await headers() });
  if (!session) redirect("/");
  const ownerId = session.user.id;
  const [club, clubs] = await Promise.all([readOwnedClub(ownerId, id), listClubs(ownerId)]);
  if (!club) notFound();

  return <>
    <Header user={session.user} clubs={clubs} current={id} />
    <main className="shell">
      <div className="group-toolbar">
        <Link className="button secondary" href={`/g/${id}`}><Icon name="back" /> Retour au groupe</Link>
        <InviteForm clubId={id} />
      </div>
      <Hero title="Gérer le groupe">{club.name}</Hero>
      <ManageClubForm clubId={id} name={club.name} members={club.members.filter(({ id }) => id !== ownerId)} />
      <ClubNotifications clubId={id} enabled={Boolean(pushPublicKey())} />
      <section className="panel" aria-labelledby="gestion-membres">
        <h2 id="gestion-membres">Membres</h2>
        <ul className="club-list">
          {club.members.map((member, index) => <li key={member.id}>
            <Link href={memberProfilePath(id, member.id)}>
              <span className="member-profile-link"><Avatar name={member.name} image={member.image} index={index} />{member.name}</span>
              {member.id === ownerId && <span>Propriétaire</span>}
            </Link>
          </li>)}
        </ul>
      </section>
    </main>
  </>;
}
