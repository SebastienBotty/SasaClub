import { createHash, randomBytes, randomUUID } from "node:crypto";
import { database } from "./auth.ts";
import { periodStart } from "./activity.ts";
import type { Attendance, Checkin, Member, Period } from "./activity.ts";
import { rankAfterDodge } from "./rank-change.ts";
import type { CheckinInput } from "./scoring.ts";

export type ClubSummary = { id: string; name: string };
type ClubRow = ClubSummary & { owner_id: string; created_at: Date };
type ClubMembershipRow = { club_id: string };

export const isClubId = (id: unknown): id is string => typeof id === "string" && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id);
export const isInvite = (token: unknown): token is string => typeof token === "string" && /^[a-zA-Z0-9_-]{32}$/.test(token);
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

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
     SELECT $1, id, now() + interval '7 days' FROM clubs WHERE id = $2 AND owner_id = $3`,
    [digest(token), clubId, userId],
  );
  return result.rowCount ? token : null;
}

export async function joinClub(userId: string, token: string) {
  const tokenHash = digest(token);
  const { rows } = await database.query<ClubMembershipRow>(
    `WITH invitation AS (
       UPDATE club_invites SET used_at = now()
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()
         AND NOT EXISTS (SELECT 1 FROM club_members WHERE club_id = club_invites.club_id AND user_id = $2)
       RETURNING club_id
     )
     INSERT INTO club_members (club_id, user_id) SELECT club_id, $2 FROM invitation
     ON CONFLICT DO NOTHING RETURNING club_id`,
    [tokenHash, userId],
  );
  if (rows.length) return rows[0].club_id;
  const membership = await database.query<ClubMembershipRow>(
    `SELECT club_members.club_id FROM club_members JOIN club_invites USING (club_id)
     WHERE token_hash = $1 AND user_id = $2`,
    [tokenHash, userId],
  );
  return membership.rows[0]?.club_id;
}

export async function saveCheckin(userId: string, clubId: string, day: string, entry: CheckinInput, period: Period) {
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    const membership = await client.query(
      `SELECT clubs.id FROM clubs JOIN club_members ON club_members.club_id = clubs.id
       WHERE clubs.id = $1 AND club_members.user_id = $2 FOR NO KEY UPDATE OF clubs`,
      [clubId, userId],
    );
    if (!membership.rowCount) {
      await client.query("ROLLBACK");
      return null;
    }

    let rankDrop = null;
    if (entry.status === "missed" && entry.points < 0) {
      const members = await client.query<Member>(
        `SELECT "user".id, "user".name FROM club_members JOIN "user" ON "user".id = club_members.user_id WHERE club_id = $1`,
        [clubId],
      );
      const entries = await client.query<Attendance>(
        `SELECT user_id, to_char(day, 'YYYY-MM-DD') AS day, status,
           (status = 'missed' AND points = 0) AS excused
         FROM checkins WHERE club_id = $1 AND day BETWEEN $2 AND $3`,
        [clubId, periodStart(period, day), day],
      );
      rankDrop = rankAfterDodge(userId, members.rows, entries.rows, period, day);
    }

    await client.query(
      `INSERT INTO checkins (club_id, user_id, day, status, muscles, reason, points)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (club_id, user_id, day) DO UPDATE SET
         status = EXCLUDED.status, muscles = EXCLUDED.muscles, reason = EXCLUDED.reason, points = EXCLUDED.points`,
      [clubId, userId, day, entry.status, entry.muscles, entry.reason, entry.points],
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

export async function readClub(userId: string, clubId: string, memberId: string | null = null) {
  const result = await database.query<ClubRow>(
    `SELECT clubs.id, name, owner_id, created_at FROM clubs JOIN club_members ON id = club_id
     WHERE id = $1 AND user_id = $2`,
    [clubId, userId],
  );
  const club = result.rows[0];
  if (!club) return null;

  const [members, entries] = await Promise.all([
    database.query<Member>(
      `SELECT "user".id, "user".name, "user".image FROM club_members JOIN "user" ON "user".id = club_members.user_id
       WHERE club_id = $1 AND ($2::text IS NULL OR "user".id = $2) ORDER BY "user".name, "user".id`,
      [clubId, memberId],
    ),
    database.query<Checkin>(
      `SELECT user_id, to_char(day, 'YYYY-MM-DD') AS day, status, muscles, reason,
         (status = 'missed' AND points = 0) AS excused
       FROM checkins WHERE club_id = $1 AND ($2::text IS NULL OR user_id = $2)`,
      [clubId, memberId],
    ),
  ]);
  return { ...club, members: members.rows, entries: entries.rows };
}
