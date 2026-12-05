import { muscles } from "./activity.ts";
import type { Checkin } from "./activity.ts";

export function memberStats(entries: Checkin[], today: string) {
  const start = new Date(today + "T00:00:00Z");
  start.setUTCDate(start.getUTCDate() - 29);
  const recentStart = start.toISOString().slice(0, 10);
  const counts = new Map(Object.entries(muscles).map(([id, label]) => [id, { label, count: 0 }]));
  let sessions = 0;
  let missed = 0;
  let excused = 0;
  let rest = 0;
  let recentSessions = 0;
  let latestSession: string | null = null;
  let latestDodge: string | null = null;

  for (const entry of entries) {
    if (entry.day > today) continue;
    switch (entry.status) {
      case "done":
        sessions += 1;
        if (entry.day >= recentStart) recentSessions += 1;
        if (!latestSession || entry.day > latestSession) latestSession = entry.day;
        for (const id of new Set(entry.muscles)) {
          const muscle = counts.get(id);
          if (muscle) muscle.count += 1;
          else counts.set(id, { label: id, count: 1 });
        }
        break;
      case "missed":
        missed += 1;
        if (entry.excused) excused += 1;
        else if (!latestDodge || entry.day > latestDodge) latestDodge = entry.day;
        break;
      case "rest":
        rest += 1;
        break;
    }
  }

  const dodges = missed - excused;
  const planned = sessions + dodges;
  const currentStreak = latestDodge
    ? entries.filter((entry) => entry.status === "done" && entry.day > latestDodge && entry.day <= today).length
    : sessions;
  return {
    sessions, missed, excused, dodges, rest, recentSessions, latestSession, currentStreak,
    completionRate: planned ? Math.round(sessions / planned * 100) : null,
    muscles: [...counts.values()].sort((a, b) => b.count - a.count),
  };
}
