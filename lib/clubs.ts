import { createHash, randomBytes, randomUUID } from "node:crypto";
import { database } from "./auth.ts";
import { dayKey, withAutomaticDodges } from "./activity.ts";
import type { Checkin, RegisteredMember } from "./activity.ts";
import { exerciseById } from "./exercises.ts";
import { listPersonalExercises } from "./personal-exercises.ts";
import { rankAfterDodge } from "./rank-change.ts";
import type { CheckinInput } from "./scoring.ts";
import { isPersonalExercise, workoutMuscles } from "./workout.ts";
import type { Workout } from "./workout.ts";
import { publishedWorkout } from "./workout-data.ts";

export type ClubSummary = { id: string; name: string };
type ClubRow = ClubSummary & { owner_id: string };
type ClubMembershipRow = { club_id: string };
type ClubMember = RegisteredMember & { joinedOn: string };

export const isClubId = (id: unknown): id is string => typeof id === "string" && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id);
export const isInvite = (token: unknown): token is string => typeof token === "string" && /^[a-zA-Z0-9_-]{32}$/.test(token);
const digest = (token: string) => createHash("sha256").update(token).digest("hex");
const checkinColumns = `user_id, to_char(day, 'YYYY-MM-DD') AS day, status, muscles, reason, comment,
  (status = 'missed' AND points = 0) AS excused, (${publishedWorkout}) AS detailed`;
const accountDay = `("createdAt" AT TIME ZONE 'Europe/Brussels')::date`;
const clubMembers = `SELECT "user".id, "user".name, "user".image, to_char(joined_on, 'YYYY-MM-DD') AS "joinedOn",
  to_char(${accountDay}, 'YYYY-MM-DD') AS "accountSince"
  FROM club_members JOIN "user" ON "user".id = club_members.user_id WHERE club_id = $1`;
const clubCheckins = `SELECT ${checkinColumns} FROM user_checkins
  WHERE user_id IN (SELECT user_id FROM club_members WHERE club_id = $1)`;

export async function listClubs(userId: string) {
  const { rows } = await database.query<ClubSummary>(
    `SELECT clubs.id, clubs.name FROM clubs JOIN club_members ON clubs.id = club_members.club_id
     WHERE club_members.user_id = $1 ORDER BY clubs.created_at, clubs.id`,
    [userId],
  );
  return rows;
}

export async function createClub(userId: string, name: string) {
  const id = randomUUID();
  await database.query(
    `WITH club AS (INSERT INTO clubs (id, name, owner_id) VALUES ($1, $2, $3) RETURNING id)
     INSERT INTO club_members (club_id, user_id) SELECT id, $3 FROM club`,
    [id, name, userId],
  );
  return id;
}

export async function createInvite(userId: string, clubId: string) {
  const token = randomBytes(24).toString("base64url");
  const result = await database.query(
    `INSERT INTO club_invites (token_hash, club_id, expires_at)
     SELECT $1, club_id, now() + interval '7 days' FROM club_members WHERE club_id = $2 AND user_id = $3`,
    [digest(token), clubId, userId],
  );
  return result.rowCount ? token : null;
}

export async function joinClub(userId: string, token: string) {
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    const tokenHash = digest(token);
    // Serialize redemptions with exclusion before reading the exclusion date.
    await client.query(
      `SELECT clubs.id FROM club_invites JOIN clubs ON clubs.id = club_id
       WHERE token_hash = $1 FOR NO KEY UPDATE OF clubs`, [tokenHash],
    );
    const { rows } = await client.query<ClubMembershipRow>(
      `WITH invitation AS (
         SELECT club_id FROM club_invites WHERE token_hash = $1 AND expires_at > now()
         AND NOT EXISTS (SELECT 1 FROM club_exclusions WHERE club_id = club_invites.club_id AND user_id = $2
           AND excluded_at >= club_invites.expires_at - interval '7 days')
       ), joined AS (
         INSERT INTO club_members (club_id, user_id) SELECT club_id, $2 FROM invitation
         ON CONFLICT DO NOTHING RETURNING club_id
       )
       SELECT club_id FROM joined UNION
       SELECT club_members.club_id FROM club_members JOIN invitation USING (club_id) WHERE user_id = $2`,
      [tokenHash, userId],
    );
    await client.query("COMMIT");
    return rows[0]?.club_id;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function saveCheckin(userId: string, clubId: string | null, day: string, entry: CheckinInput, workout?: Workout) {
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    const membership = clubId ? await client.query(
      `SELECT clubs.id FROM clubs JOIN club_members ON clubs.id = club_members.club_id
       JOIN "user" ON "user".id = club_members.user_id
       WHERE clubs.id = $1 AND club_members.user_id = $2 AND ${accountDay} <= $3
       FOR NO KEY UPDATE OF clubs, "user", club_members`,
      [clubId, userId, day],
    ) : await client.query(
      `SELECT id FROM "user" WHERE id = $1 AND ${accountDay} <= $2 FOR NO KEY UPDATE`, [userId, day],
    );
    if (!membership.rowCount) {
      await client.query("ROLLBACK");
      return null;
    }

    let rankDrop = null;
    if (clubId && entry.status === "missed" && entry.points < 0) {
      const members = await client.query<ClubMember>(clubMembers, [clubId]);
      const entries = await client.query<Checkin>(clubCheckins, [clubId]);
      const today = dayKey();
      rankDrop = rankAfterDodge(userId, members.rows, withAutomaticDodges(members.rows, entries.rows, today), today, day);
    }

    let savedWorkout = workout ?? null;
    if (entry.status === "done" && !workout) {
      const { rows } = await client.query<{ workout: Workout | null }>(
        "SELECT workout FROM user_checkins WHERE user_id = $1 AND day = $2", [userId, day],
      );
      const previous = rows[0]?.workout;
      if (previous) {
        const muscles = workoutMuscles(entry.muscles);
        let exercises = previous.exercises;
        if (previous.muscles.some((muscle) => !muscles.includes(muscle))) {
          const personal = exercises.some(({ id }) => isPersonalExercise(id))
            ? await listPersonalExercises(userId, client) : [];
          exercises = exercises.filter(({ id }) => {
            const exercise = exerciseById.get(id) ?? personal.find((item) => item.id === id);
            return !exercise?.muscles.length || exercise.muscles.some((muscle) => muscles.includes(muscle));
          });
        }
        savedWorkout = exercises.length ? { ...previous, muscles, exercises } : null;
      }
    }

    await client.query(
      `INSERT INTO user_checkins (user_id, day, status, muscles, reason, points, comment, workout)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (user_id, day) DO UPDATE SET
         status = EXCLUDED.status, muscles = EXCLUDED.muscles,
         reason = EXCLUDED.reason, points = EXCLUDED.points, comment = EXCLUDED.comment,
         workout = CASE WHEN EXCLUDED.status = 'done' THEN EXCLUDED.workout ELSE user_checkins.workout END`,
      [userId, day, entry.status, entry.muscles, entry.reason, entry.points, entry.comment ?? null, savedWorkout],
    );
    await client.query("COMMIT");
    return { rankDrop };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function readClub(userId: string, clubId: string) {
  const result = await database.query<ClubRow>(
    `SELECT clubs.id, name, owner_id FROM clubs JOIN club_members ON id = club_id
     WHERE id = $1 AND user_id = $2`,
    [clubId, userId],
  );
  const club = result.rows[0];
  if (!club) return null;
  const [members, entries] = await Promise.all([
    database.query<ClubMember>(clubMembers + ' ORDER BY "user".name, "user".id', [clubId]),
    database.query<Checkin>(clubCheckins, [clubId]),
  ]);
  return { ...club, members: members.rows, entries: entries.rows };
}

export async function readOwnedClub(owner: string, clubId: string) {
  const { rows } = await database.query<ClubSummary>(
    "SELECT id, name FROM clubs WHERE id = $1 AND owner_id = $2", [clubId, owner],
  );
  if (!rows[0]) return null;
  const members = await database.query<ClubMember>(clubMembers + ' ORDER BY "user".name, "user".id', [clubId]);
  return { ...rows[0], members: members.rows };
}

export async function readProfile(viewer: string, memberId: string, clubId: string | null = null) {
  const { rows } = await database.query<RegisteredMember>(
    `SELECT id, name, image, to_char(${accountDay}, 'YYYY-MM-DD') AS "accountSince"
     FROM "user" WHERE id = $2 AND (($3::uuid IS NULL AND $1 = $2) OR EXISTS (
       SELECT 1 FROM club_members AS theirs JOIN club_members AS mine USING (club_id)
       WHERE theirs.user_id = $2 AND mine.user_id = $1 AND mine.club_id = $3
     ))`, [viewer, memberId, clubId],
  );
  const member = rows[0];
  if (!member) return null;
  const entries = await database.query<Checkin>(`SELECT ${checkinColumns} FROM user_checkins WHERE user_id = $1`, [memberId]);
  return { member, entries: entries.rows };
}

export async function renameClub(owner: string, clubId: string, name: string) {
  const result = await database.query("UPDATE clubs SET name = $3 WHERE id = $1 AND owner_id = $2", [clubId, owner, name]);
  return Boolean(result.rowCount);
}

export async function removeClubMember(owner: string, clubId: string, memberId: string) {
  const result = await database.query(
    `WITH owned AS (
       SELECT id FROM clubs WHERE id = $1 AND owner_id = $2 FOR NO KEY UPDATE
     ), removed AS (
       DELETE FROM club_members USING owned
       WHERE club_id = owned.id AND user_id = $3 AND user_id <> $2
       RETURNING club_id, user_id
     )
     INSERT INTO club_exclusions (club_id, user_id) SELECT club_id, user_id FROM removed
     ON CONFLICT (club_id, user_id) DO UPDATE SET excluded_at = now()`,
    [clubId, owner, memberId],
  );
  return Boolean(result.rowCount);
}
