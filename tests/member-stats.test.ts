import assert from "node:assert/strict";
import { test } from "node:test";
import { streakStandings } from "../lib/activity.ts";
import type { Checkin } from "../lib/activity.ts";
import { memberStats } from "../lib/member-stats.ts";

const entry = (day: string, extra: Partial<Checkin> = {}): Checkin => ({
  day, user_id: "member", status: "done", muscles: ["dos"], reason: null, excused: false, ...extra,
});

test("summarizes sessions, absences, rest and muscles across the member history", () => {
  const stats = memberStats([
    entry("2026-03-01", { muscles: ["dos", "biceps", "dos"] }),
    entry("2026-02-01"),
    entry("2026-03-03", { status: "missed", muscles: [] }),
    entry("2026-03-02", { status: "missed", muscles: [], excused: true }),
    entry("2026-03-04", { status: "rest", muscles: [] }),
    entry("2026-03-05", { muscles: ["pectoraux"] }),
  ], "2026-03-04");

  assert.equal(stats.sessions, 2);
  assert.equal(stats.missed, 2);
  assert.equal(stats.excused, 1);
  assert.equal(stats.rest, 1);
  assert.equal(stats.recentSessions, 1);
  assert.equal(stats.latestSession, "2026-03-01");
  assert.equal(stats.currentStreak, 0);
  assert.equal(stats.completionRate, 67);
  assert.deepEqual(stats.muscles.slice(0, 2), [{ label: "Dos", count: 2 }, { label: "Biceps", count: 1 }]);
  assert.equal(stats.muscles.find(({ label }) => label === "Pectoraux")?.count, 0);
});

test("the current streak counts workouts after the latest unexcused absence", () => {
  const workouts = [
    entry("2026-03-08"),
    entry("2026-03-04", { status: "rest", muscles: [] }),
    entry("2026-03-06"),
    entry("2026-03-05", { status: "missed", muscles: [], excused: true }),
    entry("2026-03-01", { status: "missed", muscles: [] }),
    entry("2026-03-03"),
    entry("2026-02-28"),
  ];
  assert.equal(memberStats(workouts, "2026-03-07").currentStreak, 2);
  assert.equal(memberStats([entry("2026-03-03"), entry("2026-03-05")], "2026-03-07").currentStreak, 2);
});

test("a profile without declarations has no completion rate", () => {
  const stats = memberStats([], "2026-03-04");
  assert.equal(stats.sessions, 0);
  assert.equal(stats.currentStreak, 0);
  assert.equal(stats.completionRate, null);
  assert.equal(stats.latestSession, null);
  assert.ok(stats.muscles.every(({ count }) => count === 0));
});

test("ranks members by their own current streak without mixing their declarations", () => {
  const members = [{ id: "1", name: "Alix" }, { id: "2", name: "Charlie" }, { id: "3", name: "Dominique" }];
  const ranking = streakStandings(members, [
    entry("2026-03-01", { user_id: "1" }),
    entry("2026-03-03", { user_id: "1", status: "missed", muscles: [] }),
    entry("2026-03-02", { user_id: "2" }),
    entry("2026-03-04", { user_id: "2", status: "missed", excused: true, muscles: [] }),
    entry("2026-03-05", { user_id: "2" }),
    entry("2026-03-06", { user_id: "3" }),
  ], "2026-03-06");
  assert.deepEqual(ranking.map(({ name, streak }) => [name, streak]), [
    ["Charlie", 2], ["Dominique", 1], ["Alix", 0],
  ]);
});
