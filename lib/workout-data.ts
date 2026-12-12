import { database } from "./auth.ts";
import { isPersonalExercise } from "./workout.ts";
import type { Workout, WorkoutExercise } from "./workout.ts";

export const publishedWorkout = `status = 'done' AND workout IS NOT NULL
  AND workout->'muscles' @> to_jsonb(muscles) AND workout->'muscles' <@ to_jsonb(muscles)`;

const access = `($1 = user_id OR EXISTS (
  SELECT 1 FROM club_members AS mine JOIN club_members AS theirs USING (club_id)
  WHERE mine.user_id = $1 AND theirs.user_id = user_checkins.user_id
))`;

export type WorkoutSummary = { member: string; name: string; day: string };
export type PublishedWorkout = WorkoutSummary & { workout: Workout; comment: string | null };

export async function readWorkout(viewer: string, member: string, day: string) {
  const { rows } = await database.query<PublishedWorkout>(
    `SELECT user_id AS member, "user".name, to_char(day, 'YYYY-MM-DD') AS day, workout, comment
     FROM user_checkins JOIN "user" ON "user".id = user_id
     WHERE user_id = $2 AND day = $3 AND ${publishedWorkout} AND ${access}`, [viewer, member, day],
  );
  const detail = rows[0];
  if (!detail || viewer === member) return detail ?? null;
  return { ...detail, workout: {
    ...detail.workout,
    exercises: detail.workout.exercises.filter(({ id }) => !isPersonalExercise(id)),
  } };
}

export async function listVisibleWorkouts(viewer: string, exceptMember: string, exceptDay: string) {
  const { rows } = await database.query<WorkoutSummary & Pick<Workout, "muscles">>(
    `SELECT user_id AS member, "user".name, to_char(day, 'YYYY-MM-DD') AS day, muscles
     FROM user_checkins JOIN "user" ON "user".id = user_id
     WHERE (user_id, day) <> ($2, $3) AND ${publishedWorkout} AND ${access}
     ORDER BY day DESC, "user".name, user_id`, [viewer, exceptMember, exceptDay],
  );
  return rows;
}

export async function workoutHistory(user: string, day: string) {
  const { rows } = await database.query<{ day: string; workout: Workout }>(
    `SELECT to_char(day, 'YYYY-MM-DD') AS day, workout FROM user_checkins
     WHERE user_id = $1 AND day < $2 AND ${publishedWorkout} ORDER BY day DESC`, [user, day],
  );
  const templates: Record<string, { day: string; exercises: WorkoutExercise[] }> = {};
  const previous: Record<string, { day: string; exercise: WorkoutExercise }> = {};
  for (const { day, workout } of rows) {
    templates[workout.muscles.join(",")] ??= { day, exercises: workout.exercises };
    for (const exercise of workout.exercises) {
      if (exercise.sets.length) previous[exercise.id] ??= { day, exercise };
    }
  }
  return { templates, previous };
}
