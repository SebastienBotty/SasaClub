"use client";

import { Icon } from "./ui-icon";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { closestCenter, DndContext, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove, SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useRouter } from "next/navigation";
import { muscles } from "../../lib/activity.ts";
import { elapsedSeconds, equipmentFilters, formatWorkoutSet, formatWorkoutTime, isPersonalExercise, parseWorkout, workoutMuscles } from "../../lib/workout.ts";
import type { CatalogExercise, EquipmentFilter, Workout, WorkoutExercise, WorkoutSet } from "../../lib/workout.ts";
import type { workoutHistory } from "../../lib/workout-data.ts";
import { publishWorkoutAction, setExerciseFavoriteAction } from "../actions";
import { CheckinEffects, playCheckinSound, prepareCheckinSound, stopCheckinSound } from "./checkin-effects";
import { ExerciseDrawings, WorkoutExercisePanel } from "./workout-details";
import { Collapsible } from "./collapsible";
import { PersonalExerciseForm } from "./personal-exercise-form";
import { SortableWorkoutExercise } from "./sortable-workout-exercise";

type Timer = { elapsed: number; since: number | null };
type Draft = Workout & { timer: Timer; comment: string; baseDay?: string };
const dateLabel = new Intl.DateTimeFormat("fr-BE", { dateStyle: "long", timeZone: "UTC" });
const catalogPageSize = 24;
const searchText = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

function SetEntry({ exercise, metric, save, editing }: {
  exercise: WorkoutExercise; metric: string; save: (set: WorkoutSet) => void;
  editing?: { set: WorkoutSet; cancel: () => void };
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const measure = Number(form.get("measure"));
    const extra = form.get("extra");
    const rest = form.get("rest");
    const recovery = { rest: rest ? Number(rest) : exercise.rest };
    if (metric === "strength") {
      save({ reps: measure, ...(extra !== "" && { kg: Number(extra) }), ...recovery });
    } else {
      save({ seconds: metric === "cardio" ? Math.round(measure * 60) : measure,
        ...(metric === "cardio" && extra !== "" && { km: Number(extra) }), ...recovery });
    }
  }
  const current = editing?.set ?? exercise.sets.at(-1);
  const strength = metric === "strength";
  return <form className="workout-set-entry" onSubmit={submit}>
    <label>{strength ? "Répétitions" : metric === "cardio" ? "Durée (min)" : "Durée (s)"}
      <input name="measure" type="number" inputMode={metric === "cardio" ? "decimal" : "numeric"} required autoFocus={Boolean(editing)}
        min={metric === "cardio" ? 1 / 60 : 1} max={strength ? 1000 : metric === "cardio" ? 1440 : 86400}
        step={metric === "cardio" ? "any" : 1}
        defaultValue={current ? "reps" in current ? current.reps :
          metric === "cardio" ? Number((current.seconds / 60).toFixed(3)) : current.seconds : undefined} />
    </label>
    {metric !== "time" && <label>{strength ? "Charge (kg)" : "Distance (km)"}
      <input name="extra" type="number" inputMode="decimal" min={strength ? 0 : 0.001} max={strength ? 2000 : 1000}
        step="0.001" defaultValue={current ? "reps" in current ? current.kg : current.km : undefined} />
    </label>}
    <label>Repos de cette série (s)
      <input name="rest" type="number" min={0} max={3600} inputMode="numeric" placeholder={String(exercise.rest)}
        defaultValue={editing?.set.rest} />
    </label>
    <button className="button secondary" disabled={!editing && exercise.sets.length >= 60}>
      {editing ? "Enregistrer la modification" : metric === "cardio" ? "Ajouter un intervalle" : "Ajouter une série"}
    </button>
    {editing && <button className="button tertiary" type="button" onClick={editing.cancel}>Annuler</button>}
  </form>;
}

export function WorkoutEditor({ user, day, initial, comment, history, catalog, favoriteIds }: {
  user: string; day: string; initial: Workout; comment: string; history: Awaited<ReturnType<typeof workoutHistory>>;
  catalog: CatalogExercise[]; favoriteIds: string[];
}) {
  const router = useRouter();
  const sortableId = useId();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const key = `sasaoupa:workout:${user}:${day}`;
  const starting = useRef<Draft>({ ...initial, timer: { elapsed: initial.duration ?? 0, since: null }, comment });
  const [draft, setDraft] = useState(starting.current);
  const [hydrated, setHydrated] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [query, setQuery] = useState("");
  const [equipment, setEquipment] = useState("");
  const [muscleFilter, setMuscleFilter] = useState("");
  const [favorites, setFavorites] = useState(() => new Set(favoriteIds));
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [savingFavorite, setSavingFavorite] = useState(false);
  const [favoriteError, setFavoriteError] = useState(false);
  const [visibleCount, setVisibleCount] = useState(catalogPageSize);
  const [creating, setCreating] = useState(false);
  const [addedToCatalog, setAddedToCatalog] = useState<CatalogExercise[]>([]);
  const [now, setNow] = useState(0);
  const [restUntil, setRestUntil] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [editingSet, setEditingSet] = useState<{ exerciseId: string; index: number } | null>(null);
  const [error, setError] = useState("");
  const [savedHref, setSavedHref] = useState("");
  const initialCatalog = useMemo(() => new Map(catalog.map((exercise) => [exercise.id, exercise])), [catalog]);
  const exerciseById = useMemo(() => new Map([
    ...initialCatalog, ...addedToCatalog.map((exercise) => [exercise.id, exercise] as const),
  ]), [initialCatalog, addedToCatalog]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const data = JSON.parse(raw);
        const workout = parseWorkout(data, initialCatalog, true);
        const timer = data?.timer;
        if (workout && timer && Number.isInteger(timer.elapsed) && timer.elapsed >= 0 && timer.elapsed <= 86400 &&
          (timer.since === null || (Number.isFinite(timer.since) && timer.since > 0))) {
          setDraft({ ...workout, timer, comment: typeof data.comment === "string" ? data.comment.slice(0, 500) : "",
            ...(typeof data.baseDay === "string" && { baseDay: data.baseDay }) });
          if (Number.isFinite(data.restUntil) && data.restUntil > Date.now()) setRestUntil(data.restUntil);
        }
      }
    } catch { setStorageError(true); }
    setNow(Date.now());
    setHydrated(true);
  }, [key, initialCatalog]);

  useEffect(() => {
    if (draft.timer.since === null && restUntil === null) return;
    const id = window.setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (restUntil !== null && time >= restUntil) setRestUntil(null);
    }, 250);
    return () => window.clearInterval(id);
  }, [draft.timer.since, restUntil]);

  function update(next: Draft, nextRest = restUntil) {
    setDraft(next);
    try {
      localStorage.setItem(key, JSON.stringify({ ...next, restUntil: nextRest }));
      setStorageError(false);
    } catch { setStorageError(true); }
  }

  const template = history.templates[draft.muscles.join(",")];
  const { available, hasMatch } = useMemo(() => {
    const ids = new Set(draft.exercises.map(({ id }) => id));
    const terms = searchText(query).trim().split(/\s+/).filter(Boolean);
    const matchesSelection = (exercise: CatalogExercise) => exercise.muscles.some((muscle) => draft.muscles.includes(muscle));
    const matches = [...exerciseById.values()].filter((exercise) => {
      const text = searchText([exercise.name, exercise.searchName, exercise.equipment,
        ...exercise.filters.map((key) => equipmentFilters[key]),
        ...exercise.muscles.map((key) => muscles[key])].join(" "));
      return terms.every((term) => text.includes(term));
    });
    const available = matches.filter((exercise) => !ids.has(exercise.id) &&
      (!favoritesOnly || favorites.has(exercise.id)) &&
      (!equipment || exercise.filters.includes(equipment as EquipmentFilter)) &&
      (!muscleFilter || (muscleFilter === "selection" ? matchesSelection(exercise) : exercise.muscles.some((muscle) => muscle === muscleFilter))))
      .sort((a, b) => Number(matchesSelection(b)) - Number(matchesSelection(a)) || a.name.localeCompare(b.name, "fr"));
    return { available, hasMatch: matches.length > 0 };
  }, [exerciseById, draft.exercises, draft.muscles, equipment, muscleFilter, query, favoritesOnly, favorites]);
  const elapsed = elapsedSeconds(draft.timer, now);
  const remaining = restUntil === null ? 0 : Math.max(0, Math.ceil((restUntil - now) / 1000));

  function updateExercise(next: WorkoutExercise) {
    update({ ...draft, exercises: draft.exercises.map((exercise) => exercise.id === next.id ? next : exercise) });
  }

  function moveExercise(from: number, to: number) {
    if (pending || savedHref || from < 0 || to < 0 || from === to || to >= draft.exercises.length) return;
    update({ ...draft, exercises: arrayMove(draft.exercises, from, to) });
  }

  async function toggleFavorite(id: string) {
    const favorite = !favorites.has(id);
    setSavingFavorite(true);
    setFavoriteError(false);
    try {
      if (!await setExerciseFavoriteAction(id, favorite)) {
        setFavoriteError(true);
        return;
      }
      const next = new Set(favorites);
      if (favorite) next.add(id);
      else next.delete(id);
      setFavorites(next);
    } catch {
      setFavoriteError(true);
    } finally {
      setSavingFavorite(false);
    }
  }

  async function publish() {
    setPending(true);
    setError("");
    const sound = prepareCheckinSound("done");
    try {
      const duration = elapsedSeconds(draft.timer, Date.now());
      const result = await publishWorkoutAction(day, {
        muscles: draft.muscles, exercises: draft.exercises, ...(duration > 0 && { duration }),
      }, draft.comment);
      if (!result.href) {
        stopCheckinSound(sound);
        setError(result.error ?? "Impossible d’enregistrer la séance.");
        return;
      }
      try { localStorage.removeItem(key); } catch { /* The published session is available on the server. */ }
      setSavedHref(result.href);
      void playCheckinSound(sound, "done");
    } catch {
      stopCheckinSound(sound);
      setError("Enregistrement indisponible. Réessaie.");
    } finally { setPending(false); }
  }

  return <>
    <section className="panel workout-heading">
      <div><h1>Ma séance</h1><p>{dateLabel.format(new Date(day))}</p></div>
      <div className="workout-clock">
        <output aria-label="Temps de séance" aria-live="off">{formatWorkoutTime(elapsed)}</output>
        <button type="button" className="button secondary" disabled={!hydrated || pending} onClick={() => {
          const time = Date.now();
          setNow(time);
          update({ ...draft, timer: draft.timer.since === null
            ? { ...draft.timer, since: time }
            : { elapsed: elapsedSeconds(draft.timer, time), since: null } });
        }}>{draft.timer.since !== null ? "Pause" : elapsed ? "Reprendre le chrono" : "Lancer le chrono"}</button>
      </div>
    </section>
    {storageError && <p className="error" role="status">Le brouillon ne peut pas être enregistré sur cet appareil.</p>}
    <section className="panel workout-section">
      <h2>Muscles et cardio</h2>
      <fieldset className="workout-muscles" disabled={!hydrated || pending || Boolean(savedHref)} aria-label="Muscles et cardio">
        {Object.entries(muscles).map(([id, label]) => {
          const checked = draft.muscles.some((muscle) => muscle === id);
          return <label key={id} className="workout-muscle">
            <img src={`/muscles/${id}.webp`} alt="" width={100} height={100} />
            <input type="checkbox" checked={checked} disabled={checked && draft.exercises.some((exercise) => {
              const eligible = exerciseById.get(exercise.id)?.muscles;
              return eligible?.some((key) => key === id) && !eligible.some((key) => key !== id && draft.muscles.includes(key));
            })}
              onChange={() => update({ ...draft, muscles: workoutMuscles(checked ? draft.muscles.filter((key) => key !== id) : [...draft.muscles, id]) })} />
            <span>{label}</span>
          </label>;
        })}
      </fieldset>
      {hydrated && draft.muscles.length > 0 && (template && draft.exercises.length === 0 ?
        <button className="button secondary" type="button" disabled={pending || Boolean(savedHref)}
          onClick={() => update({ ...draft, baseDay: template.day,
            exercises: template.exercises.map(({ id, rest }) => ({ id, rest, sets: [] })) })}>
          Reprendre une séance similaire
        </button> : !template && draft.exercises.length === 0 && <p className="empty-ranking">Aucune séance détaillée avec cette sélection.</p>)}
      {template && !draft.exercises.length && <p className="empty-ranking">Base du {dateLabel.format(new Date(template.day))}</p>}
    </section>
    {restUntil !== null && <div className="panel workout-rest">
      <span>Repos <strong>{formatWorkoutTime(remaining)}</strong></span>
      <button className="button tertiary" type="button" onClick={() => { setRestUntil(null); update(draft, null); }}>Arrêter</button>
    </div>}
    {draft.exercises.length > 0 && <DndContext id={sortableId} sensors={sensors} collisionDetection={closestCenter}
      accessibility={{ screenReaderInstructions: {
        draggable: "Utilise les flèches haut et bas pour déplacer l’exercice.",
      } }}
      onDragEnd={({ active, over }) => {
        if (!over) return;
        const from = draft.exercises.findIndex(({ id }) => id === active.id);
        const to = draft.exercises.findIndex(({ id }) => id === over.id);
        moveExercise(from, to);
      }}>
      <SortableContext items={draft.exercises.map(({ id }) => id)} strategy={verticalListSortingStrategy}>
        <div className="workout-exercise-list">
          {draft.exercises.map((entry, position) => {
      const exercise = exerciseById.get(entry.id);
      if (!exercise) return null;
      const base = template && template.day === draft.baseDay ? template.exercises.find(({ id }) => id === entry.id) : undefined;
      const previous = base?.sets.length ? { exercise: base, day: template.day } : history.previous[entry.id];
      const editingIndex = editingSet?.exerciseId === entry.id ? editingSet.index : null;
      return <SortableWorkoutExercise key={entry.id} id={entry.id} name={exercise.name}
        disabled={!hydrated || pending || Boolean(savedHref) || draft.exercises.length < 2}
        onMove={(offset) => moveExercise(position, position + offset)}>
        <WorkoutExercisePanel name={exercise.name} id={`exercise-${entry.id}`}>
        <div className="section-header">
          <p>{exercise.equipment}</p>
          <button type="button" className="button tertiary danger" disabled={pending}
            aria-label={`Retirer ${exercise.name}`}
            onClick={() => {
              if (editingIndex !== null) setEditingSet(null);
              update({ ...draft, exercises: draft.exercises.filter(({ id }) => id !== entry.id) });
            }}>Retirer</button>
        </div>
        <ExerciseDrawings exercise={exercise} />
        {previous && <p className="workout-reference">Dernière fois · {dateLabel.format(new Date(previous.day))} · {previous.exercise.sets.map((set) => formatWorkoutSet(set, previous.exercise.rest)).join(" / ")}</p>}
        <label className="workout-rest-input">Repos par défaut (s)<input type="number" min={0} max={3600} inputMode="numeric" value={entry.rest}
          onChange={(event) => updateExercise({ ...entry, rest: Math.min(3600, Math.max(0, Math.trunc(Number(event.target.value)))) })} /></label>
        {Boolean(entry.sets.length) && <ol className="workout-sets">{entry.sets.map((set, index) => {
          const rest = set.rest ?? entry.rest;
          if (index === editingIndex) return <li key={index}>
            <SetEntry exercise={entry} metric={exercise.metric} editing={{ set, cancel: () => setEditingSet(null) }}
              save={(next) => {
                updateExercise({ ...entry, sets: entry.sets.map((value, position) => position === index ? next : value) });
                setEditingSet(null);
              }} />
          </li>;
          return <li key={index}>
            <div className="workout-set-row">
              <span>{formatWorkoutSet(set, entry.rest)}</span>
              <span className="workout-set-actions">
                <button type="button" className="button tertiary" disabled={pending} aria-label={`Modifier la série ${index + 1}`} title="Modifier la série"
                  onClick={() => setEditingSet({ exerciseId: entry.id, index })}><Icon name="pencil" /></button>
                <button type="button" className="button tertiary" disabled={!rest || pending}
                  aria-label="Lancer le repos" title="Lancer le repos" onClick={() => {
                    const time = Date.now();
                    const until = time + rest * 1000;
                    setNow(time);
                    setRestUntil(until);
                    update(draft, until);
                  }}><Icon name="stopwatch" /></button>
                <button type="button" className="button tertiary danger" disabled={pending} aria-label={`Retirer la série ${index + 1}`}
                  title="Retirer la série" onClick={() => {
                    if (editingIndex !== null) setEditingSet(null);
                    updateExercise({ ...entry, sets: entry.sets.filter((_, position) => position !== index) });
                  }}><Icon name="close" /></button>
              </span>
            </div>
          </li>;
        })}</ol>}
        {editingIndex === null && <SetEntry key={entry.sets.length} exercise={entry} metric={exercise.metric}
          save={(set) => { if (!pending && !savedHref) updateExercise({ ...entry, sets: [...entry.sets, set] }); }} />}
        </WorkoutExercisePanel>
      </SortableWorkoutExercise>;
          })}
        </div>
      </SortableContext>
    </DndContext>}
    <section className="panel workout-section">
      <Collapsible open={draft.exercises.length === 0} summary={<><Icon name="chevron" />Choisir les exercices</>}>
        <div className="workout-catalog-filters">
          <label>Rechercher un exercice<input type="search" value={query} onChange={(event) => {
            setQuery(event.target.value); setVisibleCount(catalogPageSize); setCreating(false);
          }} /></label>
          <label>Matériel<select value={equipment} onChange={(event) => {
            setEquipment(event.target.value); setVisibleCount(catalogPageSize);
          }}>
            <option value="">Tous les matériels</option>
            {Object.entries(equipmentFilters).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select></label>
          <label>Muscles ciblés<select value={muscleFilter} onChange={(event) => {
            setMuscleFilter(event.target.value); setVisibleCount(catalogPageSize);
          }}>
            <option value="">Tous les muscles</option>
            <option value="selection">Muscles de ma séance</option>
            {Object.entries(muscles).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select></label>
        </div>
        <button className="button secondary workout-favorites-filter" type="button" aria-pressed={favoritesOnly}
          onClick={() => { setFavoritesOnly(!favoritesOnly); setVisibleCount(catalogPageSize); }}>
          <Icon name="star" />Favoris uniquement
        </button>
        {favoriteError && <p className="error" role="alert">Impossible de modifier tes favoris. Réessaie.</p>}
        <p className="workout-catalog-count" role="status">{available.length} {available.length === 1 ? "exercice" : "exercices"}</p>
        <div className="workout-catalog" aria-label="Catalogue des exercices">{available.slice(0, visibleCount).map((exercise) => <article key={exercise.id}>
          <ExerciseDrawings exercise={exercise} />
          <div><strong>{exercise.name}</strong>{isPersonalExercise(exercise.id) && <small className="workout-personal-label">Personnel</small>}
            <p>{exercise.muscles.length ?
            exercise.muscles.map((id) => muscles[id]).join(", ") : "Corps entier"} · {exercise.equipment}</p></div>
          <div className="workout-catalog-actions">
          <button className="button secondary" type="button" aria-label={`Ajouter ${exercise.name}`}
            disabled={!hydrated || pending || draft.exercises.length >= 35 || Boolean(savedHref)}
            onClick={() => {
              const selection = !exercise.muscles.length || exercise.muscles.some((id) => draft.muscles.includes(id))
                ? draft.muscles : workoutMuscles([...draft.muscles, exercise.muscles[0]]);
              update({ ...draft, muscles: selection, exercises: [...draft.exercises,
                { id: exercise.id, rest: exercise.metric === "cardio" ? 0 : 90, sets: [] }] });
              requestAnimationFrame(() => document.getElementById(`exercise-${exercise.id}`)?.scrollIntoView({ block: "start" }));
            }}>Ajouter</button>
          <button className="button tertiary workout-favorite" type="button" aria-pressed={favorites.has(exercise.id)}
            aria-label={`${exercise.name} dans les favoris`}
            title={favorites.has(exercise.id) ? "Retirer des favoris" : "Ajouter aux favoris"}
            disabled={!hydrated || savingFavorite} onClick={() => void toggleFavorite(exercise.id)}><Icon name="star" /></button>
          </div>
        </article>)}</div>
        {!available.length && <p className="empty-ranking">
          {favoritesOnly ? "Aucun favori à afficher." :
            hasMatch ? "Les exercices correspondants sont déjà dans ta séance ou masqués par les filtres." : "Aucun exercice correspondant."}
        </p>}
        {!favoritesOnly && !hasMatch && query.trim() && (creating
          ? <PersonalExerciseForm name={query} muscle={draft.muscles.length === 1 ? draft.muscles[0] : undefined}
              equipment={equipment} onCreated={(exercise) => {
                setAddedToCatalog((previous) => [...previous, exercise]);
                setCreating(false);
                setEquipment("");
                setMuscleFilter("");
                setQuery(exercise.name);
              }} />
          : <button className="button secondary workout-entry-link" type="button" disabled={!hydrated}
              onClick={() => setCreating(true)}>Créer mon exercice</button>)}
        {available.length > visibleCount && <button className="button tertiary workout-entry-link" type="button"
          onClick={() => setVisibleCount(visibleCount + catalogPageSize)}>Afficher plus d’exercices</button>}
        <p className="workout-catalog-count">Exercise data by <a href="https://repdb.co" rel="nofollow">RepDB (repdb.co)</a></p>
      </Collapsible>
    </section>
    <section className="panel workout-section">
      <label>Commentaire (facultatif)<textarea rows={2} maxLength={500} value={draft.comment}
        disabled={!hydrated || pending} onChange={(event) => update({ ...draft, comment: event.target.value })} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button type="button" className="button primary" disabled={!hydrated || pending || editingSet !== null || !draft.muscles.length || !draft.exercises.length || Boolean(savedHref)}
        onClick={() => void publish()}>{pending ? "Enregistrement…" : "Valider la séance"}</button>
    </section>
    {savedHref && <CheckinEffects notice={{ kind: "done" }} dismiss={() => router.replace(savedHref)} />}
  </>;
}
