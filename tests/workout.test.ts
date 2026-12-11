import assert from "node:assert/strict";
import { test } from "node:test";
import { describeProgress, elapsedSeconds, formatWorkoutSet, parseWorkout, workoutMuscles } from "../lib/workout.ts";
import { exerciseById, exercises } from "../lib/exercises.ts";

test("normalizes exact muscle matches regardless of selection order", () => {
  assert.deepEqual(workoutMuscles(["pectoraux", "cardio", "pectoraux", "unknown"]), ["cardio", "pectoraux"]);
});

test("accepts cardio-only sessions and separates distance, repetitions and rest", () => {
  const cardio = { muscles: ["cardio"], duration: 930, exercises: [
    { id: "Running_Treadmill", rest: 90, sets: [{ seconds: 900, km: 2.5, rest: 30 }] },
  ] };
  assert.deepEqual(parseWorkout(cardio, exerciseById), cardio);
  assert.equal(parseWorkout({ ...cardio, muscles: ["pectoraux"] }, exerciseById), null);
  assert.equal(parseWorkout({ ...cardio, exercises: [cardio.exercises[0], cardio.exercises[0]] }, exerciseById), null);
  assert.equal(parseWorkout({ ...cardio, duration: -1 }, exerciseById), null);
  assert.equal(parseWorkout({ ...cardio, exercises: [{ ...cardio.exercises[0], sets: [{ reps: 12 }] }] }, exerciseById), null);
  assert.equal(parseWorkout({ muscles: [], exercises: [] }, exerciseById), null);
  assert.deepEqual(parseWorkout({ muscles: [], exercises: [] }, exerciseById, true), { muscles: [], exercises: [] });
});

test("the full illustrated catalogue includes the key equipment filters and preserves prior IDs", () => {
  assert.ok(exercises.length >= 700 && exercises.every(({ pictures }) => pictures.length));
  assert.equal(exerciseById.size, exercises.length);
  assert.deepEqual(exerciseById.get("Dumbbell_Bench_Press")?.filters, ["bench", "free"]);
  assert.ok(exerciseById.get("Leg_Press")?.filters.includes("machine"));
  assert.ok(exerciseById.get("Pushups")?.filters.includes("bodyweight"));
  assert.equal(exerciseById.get("Plank")?.metric, "time");
  assert.equal(exerciseById.get("Barbell_Seated_Calf_Raise")?.equipment, "Barre");
});

test("formats sets and rest times on one compact line", () => {
  assert.equal(formatWorkoutSet({ reps: 8, kg: 10 }, 180), "8x10 kg - 3min");
  assert.equal(formatWorkoutSet({ reps: 12, kg: 7.5, rest: 90 }, 180), "12x7,5 kg - 1min30s");
  assert.equal(formatWorkoutSet({ reps: 8, rest: 0 }, 180), "8 - 0s");
  assert.equal(formatWorkoutSet({ seconds: 480, km: 1.2 }, 30), "8:00 · 1,2 km - 30s");
  assert.equal(formatWorkoutSet({ seconds: 45 }, 15), "0:45 - 15s");
});

test("reports the two parts of strength and cardio progression independently", () => {
  assert.equal(describeProgress([{ kg: 65, reps: 6 }], [{ kg: 60, reps: 8 }]), "+5 kg · -2 rép.");
  assert.equal(describeProgress([{ seconds: 480, km: 2 }], [{ seconds: 600, km: 2 }]), "-120 s · 0 km");
  assert.equal(describeProgress([], [{ reps: 8 }]), null);
  assert.equal(elapsedSeconds({ elapsed: 3, since: 5000 }, 13500), 11);
  assert.equal(elapsedSeconds({ elapsed: 3, since: null }, 13500), 3);
});
