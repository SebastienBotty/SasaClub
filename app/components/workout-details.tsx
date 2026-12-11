import type { ReactNode } from "react";
import { formatWorkoutSet } from "../../lib/workout.ts";
import type { CatalogExercise, WorkoutExercise } from "../../lib/workout.ts";
import { Collapsible } from "./collapsible";
import { Icon } from "./ui-icon";

const date = new Intl.DateTimeFormat("fr-BE", { dateStyle: "long", timeZone: "UTC" });
export const workoutDate = (day: string) => date.format(new Date(day));

export function WorkoutExercisePanel({ id, name, children }: { id?: string; name: string; children: ReactNode }) {
  return <Collapsible className="panel" id={id} open summary={<h2 className="disclosure-title"><Icon name="chevron" />{name}</h2>}>
    <div className="workout-section workout-exercise-content">{children}</div>
  </Collapsible>;
}

export function WorkoutSets({ exercise }: { exercise?: WorkoutExercise }) {
  if (!exercise) return <p className="empty-ranking">Exercice absent</p>;
  if (!exercise.sets.length) return <p className="empty-ranking">Aucune série renseignée</p>;
  return <ol className="workout-sets">
    {exercise.sets.map((set, index) => <li key={index}>{formatWorkoutSet(set, exercise.rest)}</li>)}
  </ol>;
}

export function ExerciseDrawings({ exercise }: { exercise: CatalogExercise }) {
  const { pictures } = exercise;
  return <div className={pictures.length ? "workout-drawings" : "workout-drawings workout-drawings-muscle"}>
    {!pictures.length && <img src={`/muscles/${exercise.muscles[0]}.webp`} alt="Muscle ciblé" loading="lazy" decoding="async" />}
    {pictures.map((url, index) => <img key={url} src={url} referrerPolicy="no-referrer"
      alt={pictures.length === 1 ? "Position" : index === 0 ? "Position de départ" : "Position finale"} loading="lazy" decoding="async" />)}
  </div>;
}
