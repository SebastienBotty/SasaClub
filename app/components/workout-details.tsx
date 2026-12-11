import { formatWorkoutSet, formatWorkoutTime } from "../../lib/workout.ts";
import type { CatalogExercise, WorkoutExercise } from "../../lib/workout.ts";

const date = new Intl.DateTimeFormat("fr-BE", { dateStyle: "long", timeZone: "UTC" });
export const workoutDate = (day: string) => date.format(new Date(day));

export function WorkoutSets({ exercise }: { exercise?: WorkoutExercise }) {
  if (!exercise) return <p className="empty-ranking">Exercice absent</p>;
  if (!exercise.sets.length) return <p className="empty-ranking">Aucune série renseignée</p>;
  return <ol className="workout-sets workout-read-sets">
    {exercise.sets.map((set, index) => <li key={index}>
      <span>{formatWorkoutSet(set)}</span>
      <small>Repos {formatWorkoutTime(set.rest ?? exercise.rest)}</small>
    </li>)}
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
