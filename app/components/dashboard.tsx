"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { daysInMonth, isMuscleId, memberProfilePath, monthStart, muscles, standings } from "../../lib/activity.ts";
import type { Checkin, Member } from "../../lib/activity.ts";
import { Avatar } from "./avatar";

type DashboardProps = { members: Member[]; entries: Checkin[]; today: string };

const months = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat("fr-BE", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, index, 1))),
);
const fullDate = new Intl.DateTimeFormat("fr-BE", { dateStyle: "long", timeZone: "UTC" });
const monthLabel = new Intl.DateTimeFormat("fr-BE", { month: "long", year: "numeric", timeZone: "UTC" });
const labels = { done: "Séance faite", missed: "Séance manquée", excused: "Séance manquée excusée", rest: "Jour de repos" };

function RankingCounts({ missedDays, sessions }: { missedDays: number; sessions: number }) {
  return <span className="ranking-counts">
    <span>{missedDays} {missedDays <= 1 ? "dodge" : "dodges"}</span>
    <span className="ranking-separator" aria-hidden="true"> - </span>
    <span>{sessions} {sessions <= 1 ? "séance" : "séances"}</span>
  </span>;
}

function MemberName({ clubId, member, index }: { clubId?: string; member: Member; index?: number }) {
  const name = <>
    {index !== undefined && <Avatar name={member.name} image={member.image} index={index} />}
    <strong title={member.name}>{member.name}</strong>
  </>;
  return clubId ? <Link className="member-profile-link" href={memberProfilePath(clubId, member.id)}>{name}</Link> : name;
}

export function MonthlyRanking({ clubId, members, entries, today }: DashboardProps & { clubId: string }) {
  const ranking = standings(members, entries, today);
  const chads = ranking.slice(0, 3);
  const sasas = [...ranking].sort((a, b) => b.missedDays - a.missedDays).slice(0, 3);
  const start = monthStart(today);
  const hasActivity = entries.some(({ day }) => day >= start && day <= today);

  return <section aria-labelledby="monthly-ranking">
    <div className="section-header">
      <div className="section-title"><span className="section-icon" aria-hidden="true">↗</span><h2 id="monthly-ranking">Classement mensuel</h2></div>
      <time className="ranking-month" dateTime={today.slice(0, 7)}>{monthLabel.format(new Date(today))}</time>
    </div>
    {hasActivity ? <>
      <div className="dashboard-grid ranking-grid">
        <section className="panel ranking">
          <h3 id="top-chad">Top Chad</h3>
          <ol className="podium" aria-labelledby="top-chad" aria-describedby="ranking-metric" role="list">
            {chads.map((member, index) => <li key={member.id}>
              <MemberName clubId={clubId} member={member} index={index} />
              <RankingCounts missedDays={member.missedDays} sessions={member.sessions} />
              <span className="podium-step">{index + 1}</span>
            </li>)}
          </ol>
        </section>
        <section className="panel ranking sasa-ranking">
          <h3 id="top-sasa">Top 3 Sasa</h3>
          <ol className="sasa-leaderboard" aria-labelledby="top-sasa" aria-describedby="ranking-metric" role="list">
            {sasas.map((member, index) => <li key={member.id}>
              <span className="sasa-place">{index + 1}</span>
              <MemberName clubId={clubId} member={member} index={index} />
              <RankingCounts missedDays={member.missedDays} sessions={member.sessions} />
            </li>)}
          </ol>
        </section>
      </div>
      <p className="ranking-metric" id="ranking-metric">Un dodge correspond à un jour manqué non excusé.</p>
    </> : <p className="panel empty-ranking">Aucune déclaration ce mois-ci.</p>}
  </section>;
}

export function Activity({ clubId, members, entries, today, firstYear, title = "Activité du groupe" }:
  DashboardProps & { clubId?: string; firstYear: number; title?: string }) {
  const [currentYear, currentMonth] = today.split("-").map(Number);
  const [year, setYear] = useState(currentYear);
  const [month, setMonth] = useState(currentMonth);
  const [detail, setDetail] = useState<string | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const byDay = new Map(entries.map((entry) => [entry.user_id + entry.day, entry]));

  useEffect(() => {
    const container = scroll.current;
    const monthStart = container?.querySelector<HTMLElement>(`[data-month="${month}"]`);
    if (container && monthStart) container.scrollLeft = monthStart.offsetLeft;
  }, [year, month]);

  return <section className="panel activity">
    <div className="section-header">
      <div className="section-title"><span className="section-icon" aria-hidden="true">▦</span><h2>{title}</h2></div>
      <div className="calendar-controls">
        <select aria-label="Année de l’activité" value={year} onChange={(event) => {
          setYear(Number(event.target.value)); setDetail(null);
        }}>
          {Array.from({ length: currentYear - firstYear + 1 }, (_, index) => currentYear - index)
            .map((value) => <option key={value}>{value}</option>)}
        </select>
        <select aria-label="Aller au mois" value={month} onChange={(event) => {
          setMonth(Number(event.target.value)); setDetail(null);
        }}>
          {months.map((label, index) => <option value={index + 1} key={label}>{label}</option>)}
        </select>
      </div>
    </div>
    <div className="calendar">
      <div className="calendar-members"><div className="month-label">Membre</div>
        {members.map((member, index) => <div className="member-row" key={member.id}>
          <MemberName clubId={clubId} member={member} index={index} />
        </div>)}
      </div>
      <div className="calendar-scroll" ref={scroll} tabIndex={0} aria-label="Calendrier annuel défilant">
        {months.map((label, monthIndex) => {
          const days = daysInMonth(year, monthIndex + 1);
          return <div className="calendar-month" key={label} data-month={monthIndex + 1}>
            <div className="month-label">{label}</div>
            {members.map(({ id, name }) => <div className="day-row" key={id}>
              {days.map((day) => {
                const entry = byDay.get(id + day);
                if (!entry) return <span className={`day ${day > today ? "future" : ""}`} key={day} aria-hidden="true" />;
                const reason = entry.status === "done" ? entry.muscles.map((key) => isMuscleId(key) ? muscles[key] : key).join(", ") : entry.reason;
                const calendarStatus = entry.excused ? "excused" : entry.status;
                const description = [name, fullDate.format(new Date(day)), labels[calendarStatus], reason].filter(Boolean).join(" · ");
                return <button type="button" className={`day ${calendarStatus}`} key={day} aria-label={description}
                  onFocus={() => setDetail(description)} onMouseEnter={() => setDetail(description)}
                  onClick={() => setDetail(description)} />;
              })}
            </div>)}
            <div className="day-row date-labels" aria-hidden="true">{days.map((day, index) =>
              <span key={day}>{index % 5 === 0 ? index + 1 : ""}</span>)}</div>
          </div>;
        })}
      </div>
    </div>
    <p className="calendar-detail" role="status">{detail ?? "Sélectionne ou survole une case colorée pour voir son détail."}</p>
    <ul className="legend" aria-label="Légende">
      {Object.entries(labels).map(([id, label]) => <li key={id}><span className={`day ${id}`} />{label}</li>)}
      <li><span className="day" />Sans déclaration</li>
    </ul>
  </section>;
}
