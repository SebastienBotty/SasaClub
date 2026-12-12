export const muscles = {
  pectoraux: "Pectoraux", dos: "Dos", epaules: "Épaules", biceps: "Biceps",
  triceps: "Triceps", abdos: "Abdos", quadriceps: "Quadriceps",
  ischios: "Ischio-jambiers", fessiers: "Fessiers", mollets: "Mollets", cardio: "Cardio",
};

export const reasons = {
  temps: { label: "Manque de temps", excused: false, message: "On a toujours le temps. Excuse bidon" },
  fatigue: { label: "Fatigue", excused: false, message: "Ouin ouin petite sasa excuse bidon" },
  imprevu: { label: "Imprévu", excused: false, message: "Bah trouve un autre moment pour le faire?" },
  lendemain_soiree: { label: "Lendemain de soirée", excused: true, message: "Les lendemains c'est compliqué tqt on t'en veut pas" },
  deplacement: { label: "Déplacement", excused: true, message: "On peut pas t'en vouloir si t'es pas chez toi" },
  blessure: { label: "Blessure/douleur", excused: true, message: "Prends le temps de récupérer." },
  autre: { label: "Aucune des raisons citées", excused: false, message: "Not my business, t'es une sasa" },
};

export function isReasonId(value: unknown): value is keyof typeof reasons {
  return typeof value === "string" && Object.hasOwn(reasons, value);
}

export type Member = { id: string; name: string; image?: string | null; joinedOn?: string };
export type RegisteredMember = Member & { accountSince: string };
export type CheckinStatus = "done" | "rest" | "missed";

export type Attendance = { user_id: string; day: string; status: CheckinStatus; excused: boolean };
export type Checkin = Attendance & { muscles: string[]; reason: string | null; comment?: string | null; automatic?: boolean; detailed?: boolean };

export function memberProfilePath(clubId: string, memberId: string) {
  return `/g/${clubId}/membres/${encodeURIComponent(memberId)}`;
}

export function isMuscleId(value: unknown): value is keyof typeof muscles {
  return typeof value === "string" && Object.hasOwn(muscles, value);
}

const brusselsDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Brussels" });
export const dayKey = (date = new Date()) => brusselsDate.format(date);
export const daysInMonth = (year: number, month: number) => Array.from(
  { length: new Date(Date.UTC(year, month, 0)).getUTCDate() },
  (_, index) => [year, String(month).padStart(2, "0"), String(index + 1).padStart(2, "0")].join("-"),
);

export function monthStart(day: string) {
  return day.slice(0, 7) + "-01";
}

export function offsetDay(day: string, offset: number) {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function isDay(day: unknown): day is string {
  return typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day)
    && new Date(day).toJSON()?.slice(0, 10) === day;
}

export function canEditDay(day: unknown, today: string): day is string {
  return isDay(day) && day >= offsetDay(today, -7) && day <= today;
}

export function withAutomaticDodges(members: RegisteredMember[], entries: Checkin[], today: string) {
  const accountDates = new Map(members.map(({ id, accountSince }) => [id, accountSince]));
  const result = entries.filter(({ user_id, day }) => {
    const accountSince = accountDates.get(user_id);
    return accountSince !== undefined && day >= accountSince && day <= today;
  });
  const recorded = new Set(result.map(({ user_id, day }) => user_id + day));
  for (const { id, accountSince } of members) {
    for (let day = accountSince; day < today; day = offsetDay(day, 1)) {
      if (!recorded.has(id + day)) result.push({
        user_id: id, day, status: "missed", excused: false, muscles: [], reason: "Journée non déclarée", automatic: true,
      });
    }
  }
  return result;
}

function compareNames(a: Member, b: Member) {
  return a.name.localeCompare(b.name, "fr") || a.id.localeCompare(b.id);
}

export function standings(members: Member[], entries: Attendance[], today: string) {
  const start = monthStart(today);
  const ranking = members.map((member) => ({ ...member, missedDays: 0, sessions: 0 }));
  const byMember = new Map(ranking.map((member) => [member.id, member]));
  for (const entry of entries) {
    const member = byMember.get(entry.user_id);
    if (!member || entry.day < start || entry.day > today) continue;
    if (entry.status === "done") member.sessions += 1;
    if (entry.status === "missed" && !entry.excused) member.missedDays += 1;
  }
  return ranking.sort((a, b) => a.missedDays - b.missedDays || b.sessions - a.sessions || compareNames(a, b));
}

export function qualifiesForSasaBanner(ranking: Member[], entries: Attendance[], userId: string, today: string) {
  const rankIndex = ranking.findIndex(({ id }) => id === userId);
  if (rankIndex < Math.ceil(ranking.length / 2)) return false;

  const start = new Date(today + "T00:00:00Z");
  start.setUTCDate(start.getUTCDate() - 13);
  const firstDay = start.toISOString().slice(0, 10);
  return entries.filter(({ user_id, status, excused, day }) =>
    user_id === userId && status === "missed" && !excused && day >= firstDay && day <= today).length >= 2;
}

export function currentStreak(entries: Attendance[], today: string) {
  let latestDodge = "";
  for (const entry of entries) {
    if (entry.status === "missed" && !entry.excused && entry.day <= today && entry.day > latestDodge) {
      latestDodge = entry.day;
    }
  }
  return entries.filter(({ status, day }) => status === "done" && day > latestDodge && day <= today).length;
}

export function streakStandings(members: Member[], entries: Attendance[], today: string) {
  const byMember = new Map<string, Attendance[]>(members.map(({ id }) => [id, []]));
  for (const entry of entries) byMember.get(entry.user_id)?.push(entry);
  return members.map((member) => ({ ...member, streak: currentStreak(byMember.get(member.id) ?? [], today) }))
    .sort((a, b) => b.streak - a.streak || compareNames(a, b));
}
