import assert from "node:assert/strict";
import { test } from "node:test";
import { canEditDay, dayKey, daysInMonth, qualifiesForSasaBanner, standings, withAutomaticDodges } from "../lib/activity.ts";
import type { Attendance, Checkin } from "../lib/activity.ts";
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
    status: "missed", muscles: [], reason: "Lendemain de soirée", reasonId: "lendemain_soiree", points: 0,
  });
  assert.deepEqual(checkin("missed", { reason: "deplacement" }), {
    status: "missed", muscles: [], reason: "Déplacement", reasonId: "deplacement", points: 0,
  });
  assert.equal(checkin("missed", { reason: "invalid" }), null);
  assert.equal(checkin("done", { muscle: "invalid" }), null);
  assert.equal(checkin("done"), null);
  assert.equal(checkin("missed", { reason: "blessure" })?.points, 0);
  assert.equal(checkin("rest", { comment: "  Récupération  " })?.comment, "Récupération");
  assert.equal(checkin("done", { muscle: "dos", comment: "x".repeat(501) }), null);
});

test("calendar and rankings start at registration, even for members who join later", () => {
  const today = "2026-03-05";
  const members = [
    { id: "1", name: "Alix", accountSince: "2026-03-03", joinedOn: today },
    { id: "2", name: "Zoé", accountSince: "2026-03-04", joinedOn: "2026-03-04" },
  ];
  const entry: Checkin = { user_id: "1", day: "2026-03-02", status: "missed", excused: false, muscles: [], reason: "Fatigue" };
  const done: Checkin = { user_id: "2", day: "2026-03-04", status: "done", excused: false, muscles: ["dos"], reason: null };
  const entries = withAutomaticDodges(members, [entry, done], today);
  assert.equal(entries.some(({ day }) => day === entry.day), false);
  assert.deepEqual(entries.filter(({ automatic }) => automatic).map(({ day }) => day), ["2026-03-03", "2026-03-04"]);
  assert.deepEqual(standings(members, entries, today).map(({ id, missedDays }) => [id, missedDays]), [["2", 0], ["1", 2]]);
  assert.equal(canEditDay("2026-02-26", today), true);
  assert.equal(canEditDay("2026-02-25", today), false);
  assert.equal(canEditDay("2026-02-29", today), false);
  assert.equal(canEditDay("2026-03-06", today), false);
});

test("monthly ranking favors workouts when dodge counts match", () => {
  const members = [{ id: "1", name: "Alix" }, { id: "2", name: "Zoé" }];
  const workout: Attendance = { user_id: "2", day: "2026-03-03", status: "done", excused: false };
  assert.deepEqual(standings(members, [workout], "2026-03-03").map(({ id }) => id), ["2", "1"]);
});

test("counts workouts and unexcused missed days separately within the Brussels calendar month", () => {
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
  assert.deepEqual(standings(members, entries, "2026-03-03").map(({ id, missedDays, sessions }) => [id, missedDays, sessions]),
    [["2", 0, 2], ["1", 1, 0], ["3", 2, 0]]);
});

test("the SASA banner requires a lower-half rank and two dodges in the last 14 calendar days", () => {
  const today = "2026-03-05";
  const ranking = [{ id: "1", name: "Alix" }, { id: "2", name: "Charlie" }, { id: "3", name: "Dominique" }];
  const dodge = (day: string, user_id = "3", excused = false): Attendance => ({ user_id, day, status: "missed", excused });
  const todayDodge = dodge(today);
  const firstDayDodge = dodge("2026-02-20");
  assert.equal(qualifiesForSasaBanner(ranking, [todayDodge, firstDayDodge], "3", today), true);
  assert.equal(qualifiesForSasaBanner(ranking, [dodge(today, "2"), dodge("2026-02-20", "2")], "2", today), false);
  assert.equal(qualifiesForSasaBanner(ranking, [todayDodge, dodge("2026-02-19"), dodge("2026-03-06"),
    dodge("2026-02-21", "3", true), dodge("2026-02-22", "1")], "3", today), false);
});
