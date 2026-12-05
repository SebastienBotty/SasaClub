import { periodStart, standings } from "./activity.ts";
import type { Attendance, Member, Period } from "./activity.ts";

export type RankDrop = { previousPlace: number; place: number; behind: string };

export function rankAfterDodge(userId: string, members: Member[], entries: Attendance[], period: Period, today: string): RankDrop | null {
  const start = periodStart(period, today);
  if (!entries.some(({ day }) => day >= start && day <= today)) return null;

  const previous = standings(members, entries, period, today);
  const updated = standings(members, [
    ...entries.filter((entry) => entry.user_id !== userId || entry.day !== today),
    { user_id: userId, day: today, status: "missed", excused: false },
  ], period, today);
  const previousIndex = previous.findIndex(({ id }) => id === userId);
  const index = updated.findIndex(({ id }) => id === userId);
  return previousIndex >= 0 && index > previousIndex
    ? { previousPlace: previousIndex + 1, place: index + 1, behind: updated[index - 1].name }
    : null;
}
