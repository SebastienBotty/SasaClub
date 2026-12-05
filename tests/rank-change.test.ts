import assert from "node:assert/strict";
import { test } from "node:test";
import type { Attendance } from "../lib/activity.ts";
import { rankAfterDodge } from "../lib/rank-change.ts";

const members = [{ id: "1", name: "Camille" }, { id: "2", name: "Morgan" }, { id: "3", name: "Rayan" }];
const today = "2026-03-05";
const session: Attendance = { user_id: "1", day: today, status: "done", excused: false };
const priorDodge: Attendance = { user_id: "3", day: "2026-03-01", status: "missed", excused: false };

test("reports the member immediately ahead for the selected period", () => {
  const entries = [session, priorDodge];
  assert.deepEqual(rankAfterDodge("1", members, entries, "week", today), { previousPlace: 1, place: 3, behind: "Rayan" });
  assert.deepEqual(rankAfterDodge("1", members, entries, "month", today), { previousPlace: 1, place: 2, behind: "Morgan" });
});

test("does not report a drop for an empty period or a repeated dodge", () => {
  assert.equal(rankAfterDodge("1", members, [priorDodge], "week", today), null);
  assert.equal(rankAfterDodge("1", members, [{ ...session, status: "missed" }], "week", today), null);
});
