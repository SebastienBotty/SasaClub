import assert from "node:assert/strict";
import { test } from "node:test";
import { dayKey, daysInMonth, standings } from "../lib/activity.ts";
import type { Checkin } from "../lib/activity.ts";
import { parseCheckin } from "../lib/scoring.ts";

test("validates activity and keeps deductions on the server", () => {
  const checkin = (status: string, data: Record<string, string | string[]> = {}) => {
    const form = new FormData();
    form.set("status", status);
    for (const [key, values] of Object.entries(data)) {
      for (const value of [values].flat()) form.append(key, value);
    }
    return parseCheckin(form);
  };
  assert.deepEqual(checkin("done", { muscle: ["dos", "dos", "abdos"], points: "99" }), {
    status: "done", muscles: ["dos", "abdos"], reason: null, points: 0,
  });
  assert.equal(checkin("rest")?.points, 0);
  assert.equal(checkin("missed", { reason: "autre" })?.points, -1);
  assert.equal(checkin("missed", { reason: "autre", detail: "  Déplacement  " })?.reason, "Déplacement");
  assert.deepEqual(checkin("missed", { reason: "lendemain_soiree" }), {
    status: "missed", muscles: [], reason: "Lendemain de soirée", points: 0,
  });
  assert.deepEqual(checkin("missed", { reason: "deplacement" }), {
    status: "missed", muscles: [], reason: "Déplacement", points: 0,
  });
  assert.equal(checkin("missed", { reason: "invalid" }), null);
  assert.equal(checkin("done", { muscle: "invalid" }), null);
  assert.equal(checkin("done"), null);
});

test("counts workouts and unexcused missed days separately within each Brussels period", () => {
  assert.equal(dayKey(new Date("2026-03-29T22:15:00Z")), "2026-03-30");
  assert.equal(daysInMonth(2024, 2).length, 29);
  const members = [{ id: "1", name: "Alix" }, { id: "2", name: "Charlie" }, { id: "3", name: "Dominique" }];
  const entries = [
    { user_id: "1", day: "2026-02-28", status: "missed", excused: false },
    { user_id: "1", day: "2026-03-01", status: "missed", excused: false },
    { user_id: "2", day: "2026-03-01", status: "done", excused: false },
    { user_id: "3", day: "2026-03-01", status: "rest", excused: false },
    { user_id: "2", day: "2026-03-02", status: "done", excused: false },
    { user_id: "2", day: "2026-03-03", status: "missed", excused: true },
    { user_id: "3", day: "2026-03-02", status: "missed", excused: false },
    { user_id: "3", day: "2026-03-03", status: "missed", excused: false },
    { user_id: "2", day: "2026-03-04", status: "missed", excused: false },
  ] satisfies Pick<Checkin, "day" | "user_id" | "status" | "excused">[];
  assert.deepEqual(standings(members, entries, "week", "2026-03-03").map(({ id, missedDays, sessions }) => [id, missedDays, sessions]),
    [["1", 0, 0], ["2", 0, 1], ["3", 2, 0]]);
  assert.deepEqual(standings(members, entries, "month", "2026-03-03").map(({ id, missedDays, sessions }) => [id, missedDays, sessions]),
    [["2", 0, 2], ["1", 1, 0], ["3", 2, 0]]);
});
