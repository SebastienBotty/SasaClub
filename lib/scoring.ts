export const muscles = {
  pectoraux: "Pectoraux", dos: "Dos", epaules: "Épaules", biceps: "Biceps",
  triceps: "Triceps", abdos: "Abdos", quadriceps: "Quadriceps",
  ischios: "Ischio-jambiers", fessiers: "Fessiers", mollets: "Mollets",
};

// Le barème définitif pourra être ajouté ici en conservant les identifiants.
export const reasons = {
  temps: { label: "Manque de temps", points: -1 },
  fatigue: { label: "Fatigue", points: -1 },
  imprevu: { label: "Imprévu", points: -1 },
  lendemain_soiree: { label: "Lendemain de soirée", points: 0 },
  deplacement: { label: "Déplacement", points: 0 },
  autre: { label: "Aucune des raisons citées", points: -1 },
};

export type Member = { id: string; name: string };
export type Period = "week" | "month";
type MuscleId = keyof typeof muscles;

export type CheckinInput = {
  status: "done" | "rest" | "missed";
  muscles: string[];
  reason: string | null;
  points: number;
};

export type Checkin = CheckinInput & { user_id: string; day: string };

export function isMuscleId(value: unknown): value is MuscleId {
  return typeof value === "string" && Object.hasOwn(muscles, value);
}

function isReasonId(value: unknown): value is keyof typeof reasons {
  return typeof value === "string" && Object.hasOwn(reasons, value);
}

const brusselsDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Brussels" });
export const dayKey = (date = new Date()) => brusselsDate.format(date);
export const daysInMonth = (year: number, month: number) => Array.from(
  { length: new Date(Date.UTC(year, month, 0)).getUTCDate() },
  (_, index) => [year, String(month).padStart(2, "0"), String(index + 1).padStart(2, "0")].join("-"),
);

export function parseCheckin(form: FormData): CheckinInput | null {
  const status = form.get("status");
  if (status === "done") {
    const selection = [...new Set(form.getAll("muscle"))];
    if (!selection.length || !selection.every(isMuscleId)) return null;
    return { status, muscles: selection, reason: null, points: 1 };
  }
  if (status === "rest") return { status, muscles: [], reason: null, points: 0 };
  if (status !== "missed") return null;

  const id = form.get("reason");
  const detail = form.get("detail");
  if (!isReasonId(id)) return null;
  const option = reasons[id];
  if (id === "autre" && detail !== null && (typeof detail !== "string" || detail.length > 200)) return null;
  const reason = (id === "autre" && typeof detail === "string" && detail.trim()) || option.label;
  return { status, muscles: [], reason, points: option.points };
}

export function periodStart(period: Period, today: string) {
  if (period === "month") return today.slice(0, 7) + "-01";
  const monday = new Date(today + "T00:00:00Z");
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  return monday.toISOString().slice(0, 10);
}

export function standings(members: Member[], entries: Pick<Checkin, "day" | "user_id" | "points">[], period: Period, today: string) {
  const start = periodStart(period, today);
  const scores = new Map(members.map(({ id }) => [id, 0]));
  for (const entry of entries) {
    const score = scores.get(entry.user_id);
    if (entry.day >= start && entry.day <= today && score !== undefined) {
      scores.set(entry.user_id, score + entry.points);
    }
  }
  return members.map((member) => ({ ...member, points: scores.get(member.id) ?? 0 }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, "fr") || a.id.localeCompare(b.id));
}
