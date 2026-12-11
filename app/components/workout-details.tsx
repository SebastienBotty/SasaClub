import { exerciseById } from "../../lib/exercises.ts";
import { formatWorkoutSet, formatWorkoutTime } from "../../lib/workout.ts";
import type { WorkoutExercise } from "../../lib/workout.ts";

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

export function ExercisePhotos({ id }: { id: string }) {
  if (!exerciseById.has(id)) return null;
  return <div className="workout-photos">
    {[0, 1].map((frame) => <img key={frame} src={`/exercices/${id}-${frame}.webp`} alt="" loading="lazy" decoding="async" />)}
  </div>;
}
