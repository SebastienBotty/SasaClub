import { isMuscleId, muscles } from "./activity.ts";

export type WorkoutMuscle = keyof typeof muscles;
export const equipmentFilters = {
  machine: "Machines",
  bench: "Banc",
  free: "Poids libres",
  bodyweight: "Poids du corps",
  cable: "Poulies",
  other: "Autres matériels",
};
export type EquipmentFilter = keyof typeof equipmentFilters;
export type CatalogExercise = {
  id: string;
  name: string;
  searchName: string;
  equipment: string;
  muscles: WorkoutMuscle[];
  metric: "strength" | "cardio" | "time";
  filters: EquipmentFilter[];
  pictures: string[];
};
export const isPersonalExercise = (id: string) => id.startsWith("personal:");
export type WorkoutSet = ({ reps: number; kg?: number } | { seconds: number; km?: number }) & {
  rest?: number;
};
export type WorkoutExercise = { id: string; rest: number; sets: WorkoutSet[] };
export type Workout = { muscles: WorkoutMuscle[]; exercises: WorkoutExercise[]; duration?: number };

export const workoutPath = (member: string, day: string) =>
  `/seances/${encodeURIComponent(member)}/${day}`;
export const workoutEditorPath = (day: string, selected: readonly string[] = []) =>
  "/seance?" +
  new URLSearchParams({ jour: day, ...(selected.length && { muscles: selected.join(",") }) });

export function workoutMuscles(value: unknown): WorkoutMuscle[] {
  return Array.isArray(value) ? [...new Set(value.filter(isMuscleId))].sort() : [];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const within = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
const integer = (value: unknown, min: number, max: number): value is number =>
  within(value, min, max) && Number.isInteger(value);

function parseSet(value: unknown, metric: string): WorkoutSet | null {
  if (!isRecord(value) || (value.rest !== undefined && !integer(value.rest, 0, 3600))) return null;
  const rest = value.rest === undefined ? {} : { rest: value.rest };
  if (metric === "strength") {
    if (!integer(value.reps, 1, 1000) || (value.kg !== undefined && !within(value.kg, 0, 2000)))
      return null;
    return { reps: value.reps, ...(value.kg !== undefined && { kg: value.kg }), ...rest };
  }
  if (
    !integer(value.seconds, 1, 86400) ||
    (value.km !== undefined && (metric !== "cardio" || !within(value.km, 0.001, 1000)))
  )
    return null;
  return { seconds: value.seconds, ...(value.km !== undefined && { km: value.km }), ...rest };
}

export function parseWorkout(
  value: unknown,
  catalog: ReadonlyMap<string, CatalogExercise>,
  draft = false,
): Workout | null {
  if (!isRecord(value) || !Array.isArray(value.muscles) || !Array.isArray(value.exercises))
    return null;
  const selected = workoutMuscles(value.muscles);
  if (
    (!draft && (!selected.length || !value.exercises.length)) ||
    selected.length !== value.muscles.length ||
    value.exercises.length > 35 ||
    (value.duration !== undefined && !integer(value.duration, 0, 86400))
  )
    return null;
  const seen = new Set<string>();
  const parsed: WorkoutExercise[] = [];
  for (const raw of value.exercises) {
    if (
      !isRecord(raw) ||
      typeof raw.id !== "string" ||
      seen.has(raw.id) ||
      !integer(raw.rest, 0, 3600) ||
      !Array.isArray(raw.sets) ||
      raw.sets.length > 60
    )
      return null;
    const entry = catalog.get(raw.id);
    if (
      !entry ||
      (entry.muscles.length > 0 && !entry.muscles.some((muscle) => selected.includes(muscle)))
    )
      return null;
    const sets: WorkoutSet[] = [];
    for (const item of raw.sets) {
      const set = parseSet(item, entry.metric);
      if (!set) return null;
      sets.push(set);
    }
    seen.add(raw.id);
    parsed.push({ id: raw.id, rest: raw.rest, sets });
  }
  return {
    muscles: selected,
    exercises: parsed,
    ...(value.duration !== undefined && { duration: value.duration }),
  };
}

export function elapsedSeconds(timer: { elapsed: number; since: number | null }, now: number) {
  return Math.min(
    86400,
    timer.elapsed +
      (timer.since === null ? 0 : Math.max(0, Math.floor((now - timer.since) / 1000))),
  );
}

export function formatWorkoutTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

const number = new Intl.NumberFormat("fr-BE", { maximumFractionDigits: 3 });
export function formatWorkoutSet(set: WorkoutSet, defaultRest: number) {
  const effort =
    "reps" in set
      ? `${set.reps}${set.kg === undefined ? "" : `x ${number.format(set.kg)}kg`}`
      : `${formatWorkoutTime(set.seconds)}${set.km === undefined ? "" : ` · ${number.format(set.km)} km`}`;
  const rest = set.rest ?? defaultRest;
  const minutes = Math.floor(rest / 60);
  const seconds = rest % 60;
  const restLabel = `${minutes ? `${minutes}min` : ""}${seconds || !minutes ? `${seconds}s` : ""}`;
  return `${effort} - ${restLabel}`;
}

export function describeProgress(current: WorkoutSet[], previous: WorkoutSet[]) {
  const best = (sets: WorkoutSet[]) =>
    sets.reduce<WorkoutSet | undefined>((top, set) => {
      if (!top) return set;
      if ("reps" in set && "reps" in top) {
        return (set.kg ?? 0) > (top.kg ?? 0) ||
          ((set.kg ?? 0) === (top.kg ?? 0) && set.reps > top.reps)
          ? set
          : top;
      }
      if ("seconds" in set && "seconds" in top) {
        return (set.km ?? 0) > (top.km ?? 0) ||
          ((set.km ?? 0) === (top.km ?? 0) && set.seconds > top.seconds)
          ? set
          : top;
      }
      return top;
    }, undefined);
  const now = best(current);
  const before = best(previous);
  if (!now || !before) return null;
  const delta = (value: number, unit: string) =>
    `${value > 0 ? "+" : ""}${number.format(value)} ${unit}`;
  if ("reps" in now && "reps" in before) {
    return [
      now.kg !== undefined && before.kg !== undefined && delta(now.kg - before.kg, "kg"),
      delta(now.reps - before.reps, "rép."),
    ]
      .filter(Boolean)
      .join(" · ");
  }
  if ("seconds" in now && "seconds" in before) {
    return [
      delta(now.seconds - before.seconds, "s"),
      now.km !== undefined && before.km !== undefined && delta(now.km - before.km, "km"),
    ]
      .filter(Boolean)
      .join(" · ");
  }
  return null;
}
