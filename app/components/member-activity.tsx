import { Icon } from "./ui-icon";
import Link from "next/link";
import { dayKey, withAutomaticDodges } from "../../lib/activity.ts";
import type { Checkin, Member } from "../../lib/activity.ts";
import type { ClubSummary } from "../../lib/clubs.ts";
import { memberStats } from "../../lib/member-stats.ts";
import { Activity } from "./dashboard";

const sessionDate = new Intl.DateTimeFormat("fr-BE", { dateStyle: "medium", timeZone: "UTC" });

export function ProfileScope({ base, clubs, selected }: { base: string; clubs: ClubSummary[]; selected?: string }) {
  if (!clubs.length) return null;
  return <nav className="profile-club-links" aria-label="Groupe des statistiques">
    <Link href={base} replace scroll={false} aria-current={selected ? undefined : "page"}
      className={`button ${selected ? "tertiary" : "secondary"}`}>Global</Link>
    {clubs.map(({ id, name }) => <Link key={id} href={`${base}?groupe=${id}`} replace scroll={false}
      aria-current={id === selected ? "page" : undefined}
      className={`button ${id === selected ? "secondary" : "tertiary"}`}>{name}</Link>)}
  </nav>;
}

export function MemberActivity({ member, entries, since, groupName, editor }: {
  member: Member; entries: Checkin[]; since: string; groupName?: string;
  editor?: { userId: string; since: string; clubId: string | null };
}) {
  const today = dayKey();
  const scopedMember = { ...member, joinedOn: groupName ? since : undefined };
  const activity = withAutomaticDodges([{ ...member, joinedOn: since }], entries.filter(({ day }) => day >= since), today);
  const stats = memberStats(activity, today);
  const totals = [
    { label: "Séances effectuées", value: stats.sessions },
    { label: "Séances manquées", value: stats.missed, detail: `${stats.dodges} ${stats.dodges <= 1 ? "dodge" : "dodges"} · ${stats.excused} ${stats.excused <= 1 ? "excusée" : "excusées"}` },
    { label: "Jours de repos", value: stats.rest },
    { label: "Séances sur 30 jours", value: stats.recentSessions },
    { label: "Séances consécutives", value: stats.currentStreak, detail: "Depuis le dernier dodge" },
    { label: "Taux de réalisation", value: stats.completionRate === null ? "—" : `${stats.completionRate} %`, detail: "Hors repos et absences excusées" },
    { label: "Dernière séance", value: stats.latestSession ? sessionDate.format(new Date(stats.latestSession)) : "—" },
  ];

  return <>
    <section className="panel">
      <div className="section-header">
        <div className="section-title"><span className="section-icon"><Icon name="upRight" /></span><h2>Statistiques</h2></div>
        <span className="profile-period">{groupName ? `Depuis l’arrivée dans ${groupName}` : "Depuis l’inscription"}</span>
      </div>
      <dl className="profile-totals">
        {totals.map(({ label, value, detail }) => <div key={label}>
          <dt>{label}</dt>
          <dd>{value}{detail && <small>{detail}</small>}</dd>
        </div>)}
      </dl>
    </section>
    <Activity members={[scopedMember]} entries={activity} today={today} editor={editor}
      firstYear={Number(since.slice(0, 4))} title="Calendrier des séances" />
    <section className="panel">
      <div className="section-header">
        <div className="section-title"><span className="section-icon"><Icon name="bars" /></span><h2>Séances par muscle</h2></div>
      </div>
      <ul className="muscle-stats" aria-label="Séances par muscle">
        {stats.muscles.map(({ label, count }) => <li key={label}>
          <span>{label}</span><strong>{count}</strong>
          <div className="muscle-track" aria-hidden="true">
            <span style={{ width: `${count / Math.max(stats.sessions, 1) * 100}%` }} />
          </div>
        </li>)}
      </ul>
    </section>
  </>;
}
