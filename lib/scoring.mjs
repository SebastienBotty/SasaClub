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
  autre: { label: "Aucune des raisons citées", points: -1 },
};

const brusselsDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Brussels" });
export const dayKey = (date = new Date()) => brusselsDate.format(date);
export const daysInMonth = (year, month) => Array.from(
  { length: new Date(Date.UTC(year, month, 0)).getUTCDate() },
  (_, index) => [year, String(month).padStart(2, "0"), String(index + 1).padStart(2, "0")].join("-"),
);

export function parseCheckin(form) {
  const status = form.get("status");
  if (status === "done") {
    const selection = [...new Set(form.getAll("muscle"))];
    if (!selection.length || !selection.every((id) => typeof id === "string" && Object.hasOwn(muscles, id))) return null;
    return { status, muscles: selection, reason: null, points: 1 };
  }
  if (status === "rest") return { status, muscles: [], reason: null, points: 0 };
  if (status !== "missed") return null;

  const id = form.get("reason");
  const detail = form.get("detail");
  if (typeof id !== "string" || !Object.hasOwn(reasons, id)) return null;
  const option = reasons[id];
  if (id === "autre" && detail !== null && (typeof detail !== "string" || detail.length > 200)) return null;
  const reason = (id === "autre" && detail?.trim()) || option.label;
  return { status, muscles: [], reason, points: option.points };
}

export function periodStart(period, today) {
  if (period === "month") return today.slice(0, 7) + "-01";
  const monday = new Date(today + "T00:00:00Z");
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  return monday.toISOString().slice(0, 10);
}

export function standings(members, entries, period, today) {
  const start = periodStart(period, today);
  const scores = new Map(members.map(({ id }) => [id, 0]));
  for (const entry of entries) {
    if (entry.day >= start && entry.day <= today && scores.has(entry.user_id)) {
      scores.set(entry.user_id, scores.get(entry.user_id) + entry.points);
    }
  }
  return members.map((member) => ({ ...member, points: scores.get(member.id) }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, "fr") || a.id.localeCompare(b.id));
}
