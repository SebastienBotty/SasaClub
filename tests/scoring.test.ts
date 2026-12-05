import assert from "node:assert/strict";
import { test } from "node:test";
import { dayKey, daysInMonth, parseCheckin, standings } from "../lib/scoring.ts";

test("validates activity and assigns scores on the server", () => {
  const checkin = (status: string, data: Record<string, string | string[]> = {}) => {
    const form = new FormData();
    form.set("status", status);
    for (const [key, values] of Object.entries(data)) {
      for (const value of [values].flat()) form.append(key, value);
    }
    return parseCheckin(form);
  };
  assert.deepEqual(checkin("done", { muscle: ["dos", "dos", "abdos"], points: "99" }), {
    status: "done", muscles: ["dos", "abdos"], reason: null, points: 1,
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

test("uses Brussels dates, Monday weeks, calendar months and leap days", () => {
  assert.equal(dayKey(new Date("2026-03-29T22:15:00Z")), "2026-03-30");
  assert.equal(daysInMonth(2024, 2).length, 29);
  const members = [{ id: "1", name: "Alix" }, { id: "2", name: "Charlie" }, { id: "3", name: "Dominique" }];
  const entries = [
    { user_id: "1", day: "2026-02-28", points: 1 },
    { user_id: "1", day: "2026-03-01", points: 1 },
    { user_id: "2", day: "2026-03-02", points: 1 },
    { user_id: "3", day: "2026-03-03", points: -1 },
  ];
  assert.deepEqual(standings(members, entries, "week", "2026-03-03").map(({ id, points }) => [id, points]),
    [["2", 1], ["1", 0], ["3", -1]]);
  assert.deepEqual(standings(members, entries, "month", "2026-03-03").map(({ id, points }) => [id, points]),
    [["1", 1], ["2", 1], ["3", -1]]);
});
