import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "../../lib/auth.ts";
import { listClubs, readClub } from "../../lib/clubs.ts";
import { Header } from "../components/account";
import { Hero } from "../components/hero";
import { MemberActivity } from "../components/member-activity";
import { ProfileBackButton, ProfileForm } from "../components/profile-form";

export default async function MyProfile({ searchParams }: { searchParams: Promise<{ groupe?: string | string[] }> }) {
  const session = await auth?.api.getSession({ headers: await headers() });
  if (!session) redirect("/");

  const { groupe } = await searchParams;
  const clubs = await listClubs(session.user.id);
  const selected = clubs.find(({ id }) => id === groupe) ?? clubs[0];
  const club = selected ? await readClub(session.user.id, selected.id, session.user.id) : null;
  const member = club?.members[0];

  return <>
    <Header user={session.user} clubs={clubs} current={club?.id} />
    <main className="shell">
      <div className="group-toolbar">
        <ProfileBackButton fallbackHref={club ? `/g/${club.id}` : "/"} />
      </div>
      <Hero title="Mon profil" portrait={session.user}>{session.user.name}</Hero>
      <ProfileForm name={session.user.name} image={session.user.image} />
      {club && member ? <>
        <div className="group-toolbar profile-club">
          {clubs.length > 1 ? <nav className="profile-club-links" aria-label="Groupe des statistiques">
            {clubs.map(({ id, name }) => <Link key={id} href={`/profil?groupe=${id}`}
              aria-current={id === club.id ? "page" : undefined} className={`button ${id === club.id ? "primary" : "secondary"}`}>{name}</Link>)}
          </nav> : <span>Statistiques dans {club.name}</span>}
          <Link className="button secondary" href={`/g/${club.id}`}>Voir le groupe</Link>
        </div>
        <MemberActivity member={member} entries={club.entries} clubCreatedAt={club.created_at} />
      </> : <section className="panel profile-empty">
        <h2>Statistiques</h2>
        <p>Crée ou rejoins un groupe pour consulter tes statistiques.</p>
        <Link className="button secondary" href="/">Mes groupes</Link>
      </section>}
    </main>
  </>;
}
