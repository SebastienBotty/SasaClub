import { dayKey } from "../../lib/activity.ts";
import type { Checkin, Member } from "../../lib/activity.ts";
import { memberStats } from "../../lib/member-stats.ts";
import { Activity } from "./dashboard";

const sessionDate = new Intl.DateTimeFormat("fr-BE", { dateStyle: "medium", timeZone: "UTC" });

export function MemberActivity({ member, entries, clubCreatedAt }: { member: Member; entries: Checkin[]; clubCreatedAt: Date }) {
  const today = dayKey();
  const stats = memberStats(entries, today);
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
        <div className="section-title"><span className="section-icon" aria-hidden="true">↗</span><h2>Statistiques</h2></div>
        <span className="profile-period">Depuis la création du groupe</span>
      </div>
      <dl className="profile-totals">
        {totals.map(({ label, value, detail }) => <div key={label}>
          <dt>{label}</dt>
          <dd>{value}{detail && <small>{detail}</small>}</dd>
        </div>)}
      </dl>
    </section>
    <Activity members={[member]} entries={entries} today={today}
      firstYear={Number(dayKey(clubCreatedAt).slice(0, 4))} title="Calendrier des séances" />
    <section className="panel">
      <div className="section-header">
        <div className="section-title"><span className="section-icon" aria-hidden="true">▰</span><h2>Séances par muscle</h2></div>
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
