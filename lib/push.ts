import webPush from "web-push";
import type { PushSubscription, RequestOptions } from "web-push";
import { database } from "./auth.ts";
import { dayKey } from "./activity.ts";

type Device = { endpoint: string; user_id: string; p256dh: string; auth: string };
type Message = { title: string; body: string; path: string; tag?: string };
type VapidDetails = NonNullable<RequestOptions["vapidDetails"]>;

function vapidDetails(): VapidDetails | null {
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !VAPID_SUBJECT) return null;
  return { publicKey: VAPID_PUBLIC_KEY, privateKey: VAPID_PRIVATE_KEY, subject: VAPID_SUBJECT };
}

export function pushPublicKey() {
  return vapidDetails()?.publicKey;
}

export async function savePushDevice(user: string, { endpoint, keys }: PushSubscription) {
  await database.query(
    `INSERT INTO push_subscriptions (endpoint, user_id, p256dh, auth) VALUES ($1, $2, $3, $4)
     ON CONFLICT (endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
       last_reminder = CASE WHEN push_subscriptions.user_id = excluded.user_id THEN push_subscriptions.last_reminder END,
       reminder_claimed_at = CASE WHEN push_subscriptions.user_id = excluded.user_id THEN push_subscriptions.reminder_claimed_at END`,
    [endpoint, user, keys.p256dh, keys.auth],
  );
}

export async function deletePushDevice(user: string, endpoint: string) {
  await database.query("DELETE FROM push_subscriptions WHERE endpoint = $1 AND user_id = $2", [endpoint, user]);
}

async function deliver(devices: Device[], message: Message, vapid: VapidDetails, day?: string) {
  let sent = 0;
  let failed = 0;
  for (let offset = 0; offset < devices.length; offset += 10) {
    await Promise.all(devices.slice(offset, offset + 10).map(async (device) => {
      const { endpoint, user_id, p256dh, auth } = device;
      try {
        await webPush.sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(message), {
          vapidDetails: vapid, timeout: 5000, TTL: day ? 3600 : 86400, ...(day && { topic: message.tag }),
        });
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await database.query(
            "DELETE FROM push_subscriptions WHERE endpoint = $1 AND user_id = $2 AND p256dh = $3 AND auth = $4",
            [endpoint, user_id, p256dh, auth],
          );
        } else {
          failed++;
          if (day) await database.query(
            "UPDATE push_subscriptions SET reminder_claimed_at = NULL WHERE endpoint = $1 AND user_id = $2",
            [endpoint, user_id],
          );
        }
        return;
      }
      if (day) await database.query(
        "UPDATE push_subscriptions SET last_reminder = $3, reminder_claimed_at = NULL WHERE endpoint = $1 AND user_id = $2",
        [endpoint, user_id, day],
      );
      sent++;
    }));
  }
  return { sent, failed };
}

export async function notifyClub(owner: string, club: string, body: string) {
  const vapid = vapidDetails();
  if (!vapid) return { error: "Notifications indisponibles pour le moment." };
  const { rows } = await database.query<Device & { name: string }>(
    `WITH notified AS (
       UPDATE clubs SET last_notification_at = now()
       WHERE id = $1 AND owner_id = $2
         AND (last_notification_at IS NULL OR last_notification_at <= now() - interval '1 minute')
       RETURNING id, name
     )
     SELECT notified.name, device.* FROM notified
     LEFT JOIN (
       SELECT club_id, push_subscriptions.* FROM club_members
       JOIN push_subscriptions USING (user_id)
     ) device ON device.club_id = notified.id`, [club, owner],
  );
  if (!rows.length) return { error: "Envoi indisponible. Seul le propriétaire peut envoyer une notification par minute." };
  const devices = rows.filter(({ endpoint }) => endpoint);
  const { sent, failed } = await deliver(devices, { title: rows[0].name, body, path: `/g/${club}` }, vapid);
  return { sent, failed };
}

const brusselsHour = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Brussels", hour: "2-digit", hourCycle: "h23",
});

export async function sendDailyReminders(now: Date) {
  const hour = Number(brusselsHour.format(now));
  if (hour < 19 || hour >= 22) return { sent: 0, failed: 0, skipped: "outside_window" };
  const vapid = vapidDetails();
  if (!vapid) return null;
  const day = dayKey(now);
  const { rows } = await database.query<Device>(
    `UPDATE push_subscriptions AS device SET reminder_claimed_at = now()
     WHERE (last_reminder IS NULL OR last_reminder < $1)
       AND (reminder_claimed_at IS NULL OR reminder_claimed_at < now() - interval '2 minutes')
       AND NOT EXISTS (SELECT 1 FROM user_checkins WHERE user_id = device.user_id AND day = $1)
     RETURNING endpoint, user_id, p256dh, auth`, [day],
  );
  return deliver(rows, {
    title: "Sasaoupa",
    body: "Séance, repos ou dodge ? Pense à déclarer ta journée.",
    path: "/",
    tag: `rappel-${day}`,
  }, vapid, day);
}
