import assert from "node:assert/strict";
import { test } from "node:test";
import type { Attendance } from "../lib/activity.ts";
import { rankAfterDodge } from "../lib/rank-change.ts";

const members = [{ id: "1", name: "Camille" }, { id: "2", name: "Morgan" }, { id: "3", name: "Rayan" }];
const today = "2026-03-05";
const session: Attendance = { user_id: "1", day: today, status: "done", excused: false };
const priorDodge: Attendance = { user_id: "3", day: "2026-02-28", status: "missed", excused: false };

test("reports the member immediately ahead in the current month", () => {
  assert.deepEqual(rankAfterDodge("1", members, [session, priorDodge], today), { previousPlace: 1, place: 3, behind: "Rayan" });
  assert.deepEqual(rankAfterDodge("1", members, [session, { ...priorDodge, day: "2026-03-01" }], today),
    { previousPlace: 1, place: 2, behind: "Morgan" });
});

test("does not report a drop for an empty month or a repeated dodge", () => {
  assert.equal(rankAfterDodge("1", members, [priorDodge], today), null);
  assert.equal(rankAfterDodge("1", members, [{ ...session, status: "missed" }], today), null);
});
