export const muscles = {
  pectoraux: "Pectoraux", dos: "Dos", epaules: "Épaules", biceps: "Biceps",
  triceps: "Triceps", abdos: "Abdos", quadriceps: "Quadriceps",
  ischios: "Ischio-jambiers", fessiers: "Fessiers", mollets: "Mollets",
};

export const reasons = {
  temps: { label: "Manque de temps", excused: false },
  fatigue: { label: "Fatigue", excused: false },
  imprevu: { label: "Imprévu", excused: false },
  lendemain_soiree: { label: "Lendemain de soirée", excused: true },
  deplacement: { label: "Déplacement", excused: true },
  autre: { label: "Aucune des raisons citées", excused: false },
};

export type Member = { id: string; name: string };
export type Period = "week" | "month";
export type CheckinStatus = "done" | "rest" | "missed";

type Attendance = { user_id: string; day: string; status: CheckinStatus; excused: boolean };
export type Checkin = Attendance & { muscles: string[]; reason: string | null };

export function isMuscleId(value: unknown): value is keyof typeof muscles {
  return typeof value === "string" && Object.hasOwn(muscles, value);
}

const brusselsDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Brussels" });
export const dayKey = (date = new Date()) => brusselsDate.format(date);
export const daysInMonth = (year: number, month: number) => Array.from(
  { length: new Date(Date.UTC(year, month, 0)).getUTCDate() },
  (_, index) => [year, String(month).padStart(2, "0"), String(index + 1).padStart(2, "0")].join("-"),
);

export function periodStart(period: Period, today: string) {
  if (period === "month") return today.slice(0, 7) + "-01";
  const monday = new Date(today + "T00:00:00Z");
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  return monday.toISOString().slice(0, 10);
}

export function standings(members: Member[], entries: Attendance[], period: Period, today: string) {
  const start = periodStart(period, today);
  const counts = new Map(members.map(({ id }) => [id, 0]));
  for (const entry of entries) {
    const count = counts.get(entry.user_id);
    if (count !== undefined && entry.day >= start && entry.day <= today && entry.status === "missed" && !entry.excused) {
      counts.set(entry.user_id, count + 1);
    }
  }
  return members.map((member) => ({ ...member, missedDays: counts.get(member.id) ?? 0 }))
    .sort((a, b) => a.missedDays - b.missedDays || a.name.localeCompare(b.name, "fr") || a.id.localeCompare(b.id));
}
