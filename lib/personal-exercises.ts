import { randomUUID } from "node:crypto";
import { database } from "./auth.ts";
import { isMuscleId } from "./activity.ts";
import { equipmentFilters } from "./workout.ts";
import type { CatalogExercise, EquipmentFilter, WorkoutMuscle } from "./workout.ts";

type PersonalExercise = { name: string; muscle: WorkoutMuscle; equipment: EquipmentFilter };
type PersonalExerciseRow = PersonalExercise & { id: string };

function catalogEntry({ id, name, muscle, equipment }: PersonalExerciseRow): CatalogExercise {
  return {
    id: `personal:${id}`, name, searchName: name, equipment: equipmentFilters[equipment],
    muscles: [muscle], metric: muscle === "cardio" ? "cardio" : "strength", filters: [equipment], pictures: [],
  };
}

export async function listPersonalExercises(user: string, connection: Pick<typeof database, "query"> = database) {
  const { rows } = await connection.query<PersonalExerciseRow>(
    "SELECT id, name, muscle, equipment FROM personal_exercises WHERE user_id = $1", [user],
  );
  return rows.map(catalogEntry);
}

export async function createPersonalExercise(user: string, form: FormData) {
  const rawName = form.get("name");
  const name = typeof rawName === "string" ? rawName.trim().replace(/\s+/gu, " ") : "";
  const muscle = form.get("muscle");
  const equipment = form.get("equipment");
  if (!name || name.length > 80 || /\p{Cc}/u.test(name) || !isMuscleId(muscle) ||
      typeof equipment !== "string" || !Object.hasOwn(equipmentFilters, equipment)) {
    return { error: "Renseigne un nom de 1 à 80 caractères, un muscle et un matériel." };
  }

  const { rows } = await database.query<PersonalExerciseRow>(
    `INSERT INTO personal_exercises (id, user_id, name, muscle, equipment) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT DO NOTHING RETURNING id, name, muscle, equipment`,
    [randomUUID(), user, name, muscle, equipment],
  );
  return rows[0] ? { exercise: catalogEntry(rows[0]) } : { error: "Tu as déjà un exercice personnel avec ce nom." };
}
