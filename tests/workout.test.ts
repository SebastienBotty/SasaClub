import assert from "node:assert/strict";
import { test } from "node:test";
import { describeProgress, elapsedSeconds, parseWorkout, workoutMuscles } from "../lib/workout.ts";

test("normalizes exact muscle matches regardless of selection order", () => {
  assert.deepEqual(workoutMuscles(["pectoraux", "cardio", "pectoraux", "unknown"]), ["cardio", "pectoraux"]);
});

test("accepts cardio-only sessions and separates distance, repetitions and rest", () => {
  const cardio = { muscles: ["cardio"], duration: 930, exercises: [
    { id: "Running_Treadmill", rest: 90, sets: [{ seconds: 900, km: 2.5, rest: 30 }] },
  ] };
  assert.deepEqual(parseWorkout(cardio), cardio);
  assert.equal(parseWorkout({ ...cardio, muscles: ["pectoraux"] }), null);
  assert.equal(parseWorkout({ ...cardio, exercises: [cardio.exercises[0], cardio.exercises[0]] }), null);
  assert.equal(parseWorkout({ ...cardio, duration: -1 }), null);
  assert.equal(parseWorkout({ ...cardio, exercises: [{ ...cardio.exercises[0], sets: [{ reps: 12 }] }] }), null);
  assert.equal(parseWorkout({ muscles: [], exercises: [] }), null);
  assert.deepEqual(parseWorkout({ muscles: [], exercises: [] }, true), { muscles: [], exercises: [] });
});

test("reports the two parts of strength and cardio progression independently", () => {
  assert.equal(describeProgress([{ kg: 65, reps: 6 }], [{ kg: 60, reps: 8 }]), "+5 kg · -2 rép.");
  assert.equal(describeProgress([{ seconds: 480, km: 2 }], [{ seconds: 600, km: 2 }]), "-120 s · 0 km");
  assert.equal(describeProgress([], [{ reps: 8 }]), null);
  assert.equal(elapsedSeconds({ elapsed: 3, since: 5000 }, 13500), 11);
  assert.equal(elapsedSeconds({ elapsed: 3, since: null }, 13500), 3);
});
