"use client";

import { Icon } from "./ui-icon";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { daysInMonth, isMuscleId, memberProfilePath, muscles, offsetDay } from "../../lib/activity.ts";
import type { Checkin, Member, standings, streakStandings } from "../../lib/activity.ts";
import { workoutPath } from "../../lib/workout.ts";
import { Avatar } from "./avatar";
import { Collapsible } from "./collapsible";
import { CheckinForm } from "./forms";

type DashboardProps = { members: Member[]; entries: Checkin[]; today: string };

const months = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat("fr-BE", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, index, 1))),
);
const fullDate = new Intl.DateTimeFormat("fr-BE", { dateStyle: "long", timeZone: "UTC" });
const monthLabel = new Intl.DateTimeFormat("fr-BE", { month: "long", year: "numeric", timeZone: "UTC" });
const labels = { done: "Séance faite", missed: "Séance manquée", excused: "Séance manquée excusée", rest: "Jour de repos" };
const muscleColors = {
  pectoraux: "#ff8547", dos: "#57c7ff", epaules: "#f6d85b", biceps: "#e885ff",
  triceps: "#a597ff", abdos: "#ff6e78", quadriceps: "#a9ef58",
  ischios: "#7393ff", fessiers: "#35e3c2", mollets: "#ffa9cf", cardio: "#ff5ea2",
} satisfies Record<keyof typeof muscles, string>;
const muscleIds = Object.keys(muscles).filter(isMuscleId);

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

export function MonthlyRanking({ clubId, ranking, today, hasActivity }: {
  clubId: string; ranking: ReturnType<typeof standings>; today: string; hasActivity: boolean;
}) {
  return <section className="panel" aria-labelledby="monthly-ranking">
    <div className="section-header">
      <div className="section-title"><span className="section-icon"><Icon name="upRight" /></span><h2 id="monthly-ranking">Classement mensuel</h2></div>
      <time className="ranking-month" dateTime={today.slice(0, 7)}>{monthLabel.format(new Date(today))}</time>
    </div>
    {hasActivity ? <>
      <ol className="ranking-list" aria-labelledby="monthly-ranking" aria-describedby="ranking-metric" role="list" tabIndex={0}>
        {ranking.map((member, index) => <li key={member.id}>
          <span className="ranking-place">{index + 1}</span>
          <MemberName clubId={clubId} member={member} index={index} />
          <RankingCounts missedDays={member.missedDays} sessions={member.sessions} />
        </li>)}
      </ol>
      <p className="ranking-metric" id="ranking-metric">Un dodge correspond à un jour manqué non excusé.</p>
    </> : <p className="empty-ranking">Aucune déclaration ce mois-ci.</p>}
  </section>;
}

export function SasaSpotlight({ clubId, member }: {
  clubId: string; member?: ReturnType<typeof standings>[number];
}) {
  return <section className="panel sasa-spotlight" aria-labelledby="sasa-spotlight">
    <div className="section-title"><span className="section-icon"><Icon name="down" /></span><h2 id="sasa-spotlight">Plus grosse Sasa</h2></div>
    {member ? <div className="sasa-spotlight-content">
      <MemberName clubId={clubId} member={member} index={0} />
      <RankingCounts missedDays={member.missedDays} sessions={member.sessions} />
    </div> : <p className="empty-ranking">Aucun dodge ce mois-ci.</p>}
  </section>;
}

export function StreakRanking({ clubId, ranking }: { clubId: string; ranking: ReturnType<typeof streakStandings> }) {
  return <section className="panel" aria-labelledby="streak-ranking">
    <div className="section-header">
      <div className="section-title"><span className="section-icon"><Icon name="up" /></span><h2 id="streak-ranking">Séances consécutives</h2></div>
    </div>
    <ol className="ranking-list" aria-labelledby="streak-ranking" aria-describedby="streak-metric" role="list" tabIndex={0}>
      {ranking.map((member, index) => <li key={member.id}>
        <span className="ranking-place">{index + 1}</span>
        <MemberName clubId={clubId} member={member} index={index} />
        <span className="ranking-counts">{member.streak} {member.streak <= 1 ? "séance" : "séances"}</span>
      </li>)}
    </ol>
    <p className="ranking-metric" id="streak-metric">Séances faites depuis le dernier dodge.</p>
  </section>;
}

export function Activity({ clubId, members, entries, today, firstYear, title = "Activité du groupe", editor }:
  DashboardProps & { clubId?: string; firstYear: number; title?: string; editor?: { userId: string; since: string; clubId: string | null } }) {
  const [currentYear, currentMonth] = today.split("-").map(Number);
  const [year, setYear] = useState(currentYear);
  const [month, setMonth] = useState(currentMonth);
  const [detail, setDetail] = useState<string | null>(null);
  const [detailHref, setDetailHref] = useState<string | null>(null);
  const [selectedMuscles, setSelectedMuscles] = useState<(keyof typeof muscles)[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [editDay, setEditDay] = useState<string | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const scrollPosition = useRef<number | null>(null);
  const fullscreen = useRef<HTMLDialogElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  const editDialog = useRef<HTMLDialogElement>(null);
  const firstEditable = offsetDay(today, -7);
  const byDay = new Map(entries.map((entry) => [entry.user_id + entry.day, entry]));

  useEffect(() => {
    const dialog = fullscreen.current;
    if (expanded && dialog && !dialog.open) dialog.showModal();
    const container = scroll.current;
    const monthStart = container?.querySelector<HTMLElement>(`[data-month="${month}"]`);
    const position = scrollPosition.current;
    scrollPosition.current = null;
    if (container) container.scrollLeft = position ?? monthStart?.offsetLeft ?? 0;
    if (!expanded && position !== null) expandButton.current?.focus({ preventScroll: true });
  }, [year, month, expanded]);

  function closeFullscreen() {
    scrollPosition.current = scroll.current?.scrollLeft ?? null;
    fullscreen.current?.close();
    setExpanded(false);
  }

  const controls = <>
    <div className="section-header activity-header">
      <div className="section-title"><span className="section-icon"><Icon name="calendar" /></span><h2>{title}</h2></div>
      <button type="button" className="button secondary calendar-expand" ref={expandButton}
        aria-label="Agrandir le calendrier" title="Agrandir le calendrier" aria-haspopup="dialog" onClick={() => {
          scrollPosition.current = scroll.current?.scrollLeft ?? null;
          setDetail(null);
          setDetailHref(null);
          setExpanded(true);
        }}><Icon name="expand" /></button>
      <div className="calendar-controls">
        <select aria-label="Année de l’activité" value={year} onChange={(event) => {
          setYear(Number(event.target.value)); setDetail(null); setDetailHref(null);
        }}>
          {Array.from({ length: currentYear - firstYear + 1 }, (_, index) => currentYear - index)
            .map((value) => <option key={value}>{value}</option>)}
        </select>
        <select aria-label="Aller au mois" value={month} onChange={(event) => {
          setMonth(Number(event.target.value)); setDetail(null); setDetailHref(null);
        }}>
          {months.map((label, index) => <option value={index + 1} key={label}>{label}</option>)}
        </select>
      </div>
    </div>
    <Collapsible className="calendar-filter" open={filterOpen} onToggle={(event) => setFilterOpen(event.currentTarget.open)}
      summary={<><Icon name="chevron" />Filtrer par muscle{selectedMuscles.length > 0 && ` (${selectedMuscles.length})`}</>}>
      <fieldset aria-label="Muscles à mettre en évidence">
        <div className="choices">
          {muscleIds.map((id) => <label key={id}>
            <input type="checkbox" checked={selectedMuscles.includes(id)} onChange={(event) => {
              const { checked } = event.currentTarget;
              setSelectedMuscles((previous) => checked ? [...previous, id] : previous.filter((muscle) => muscle !== id));
            }} />
            <span className="muscle-swatch" style={{ backgroundColor: muscleColors[id] }} aria-hidden="true" />
            {muscles[id]}
          </label>)}
        </div>
      </fieldset>
    </Collapsible>
  </>;

  const calendar = (
    <div className={`calendar${selectedMuscles.length > 0 ? " calendar-filtered" : ""}`}>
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
            {members.map(({ id, name, joinedOn }) => <div className="day-row" key={id}>
              {days.map((day) => {
                const entry = byDay.get(id + day);
                const joining = day === joinedOn;
                const editable = editor?.userId === id && day >= firstEditable && day >= editor.since && day < today;
                if (!entry && !joining && !editable) return <span className={`day ${day > today ? "future" : "inactive"}`} key={day} aria-hidden="true" />;
                const reason = entry?.status === "done" ? entry.muscles.map((key) => isMuscleId(key) ? muscles[key] : key).join(", ") : entry?.reason;
                const calendarStatus = entry?.excused ? "excused" : entry?.status;
                const description = [name, fullDate.format(new Date(day)), calendarStatus && labels[calendarStatus],
                  reason, entry?.comment, entry?.detailed && "Séance détaillée", joining && "Arrivée dans le groupe"].filter(Boolean).join(" · ");
                const matchedMuscles = entry?.status === "done" ? selectedMuscles.filter((id) => entry.muscles.includes(id)) : [];
                const borderStops = matchedMuscles.flatMap((id, index) => {
                  const color = muscleColors[id];
                  return [`${color} ${index * 100 / matchedMuscles.length}%`, `${color} ${(index + 1) * 100 / matchedMuscles.length}%`];
                });
                const matches = matchedMuscles.length > 0;
                return <button type="button" className={`day ${calendarStatus ?? "inactive"}${matches ? " muscle-match" : ""}${joining ? " joined" : ""}`} key={day}
                  style={matches ? { borderImageSource: `linear-gradient(90deg, ${borderStops.join(", ")})` } : undefined}
                  aria-label={description + (matches ? " · Correspond au filtre" : "") + (editable ? " · Modifier la journée" : "")}
                  aria-haspopup={editable ? "dialog" : undefined}
                  onFocus={() => setDetail(description)} onMouseEnter={() => setDetail(description)}
                  onClick={() => {
                    setDetail(description);
                    setDetailHref(entry?.detailed ? workoutPath(id, day) : null);
                    if (editable) setEditDay(day);
                  }}>{entry?.detailed && <Icon name="notebook" />}</button>;
              })}
            </div>)}
            <div className="day-row date-labels" aria-hidden="true">{days.map((day, index) =>
              <span key={day}>{index % 5 === 0 ? index + 1 : ""}</span>)}</div>
          </div>;
        })}
      </div>
    </div>
  );

  const dayDetails = <>
    <p className="calendar-detail" role="status">{detail ?? "Sélectionne ou survole une case colorée pour voir son détail."}</p>
    {detailHref && <Link className="button secondary" href={detailHref}>Voir la séance détaillée</Link>}
  </>;
  const legend = <ul className="legend" aria-label="Légende">
    {Object.entries(labels).map(([id, label]) => <li key={id}><span className={`day ${id}`} />{label}</li>)}
    <li><span className="day done"><Icon name="notebook" /></span>Séance détaillée</li>
    {members.some(({ joinedOn }) => joinedOn) && <li><span className="day joined" />Arrivée dans le groupe</li>}
  </ul>;

  return <section className="panel activity">
    {expanded ? <dialog className="calendar-fullscreen" ref={fullscreen} aria-label={title} onCancel={(event) => {
      event.preventDefault();
      closeFullscreen();
    }}>
      {calendar}
      <footer className="calendar-fullscreen-footer">
        {detail && <div className="calendar-fullscreen-detail">{dayDetails}</div>}
        {legend}
        <button type="button" className="button secondary" aria-label="Fermer" title="Fermer" autoFocus onClick={closeFullscreen}>
          <Icon name="close" />
        </button>
      </footer>
    </dialog> : <>
      {controls}
      {calendar}
      {dayDetails}
      {legend}
    </>}
    {editor && editDay && <dialog className="panel checkin-editor" aria-labelledby="checkin-editor-title"
      ref={(element) => { editDialog.current = element; if (element && !element.open) element.showModal(); }}
      onClose={() => setEditDay(null)}>
      <div className="section-header">
        <h2 id="checkin-editor-title">Modifier le {fullDate.format(new Date(editDay))}</h2>
        <button type="button" className="button secondary" onClick={() => editDialog.current?.close()}>Fermer</button>
      </div>
      <CheckinForm key={editDay} clubId={editor.clubId} day={editDay}
        entry={entries.find((entry) => entry.user_id === editor.userId && entry.day === editDay && !entry.automatic)}
        onDismiss={() => editDialog.current?.close()} />
      {entries.some((entry) => entry.user_id === editor.userId && entry.day === editDay && entry.detailed) &&
        <Link className="button secondary workout-entry-link" href={workoutPath(editor.userId, editDay)}>Voir la séance détaillée</Link>}
    </dialog>}
  </section>;
}
