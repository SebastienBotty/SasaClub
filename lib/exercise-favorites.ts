import { database } from "./auth.ts";

export async function listExerciseFavorites(user: string) {
  const { rows } = await database.query<{ exercise_id: string }>(
    "SELECT exercise_id FROM exercise_favorites WHERE user_id = $1", [user],
  );
  return rows.map(({ exercise_id }) => exercise_id);
}

export async function setExerciseFavorite(user: string, exercise: string, favorite: boolean) {
  await database.query(favorite
    ? "INSERT INTO exercise_favorites (user_id, exercise_id) VALUES ($1, $2) ON CONFLICT DO NOTHING"
    : "DELETE FROM exercise_favorites WHERE user_id = $1 AND exercise_id = $2", [user, exercise]);
}
