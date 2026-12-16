import assert from "node:assert/strict";
import { test } from "node:test";
import { database } from "../lib/auth.ts";
import { sendDailyReminders } from "../lib/push.ts";

test("daily reminders only look for recipients from 19:00 through 21:59 in Brussels", async (t) => {
  const query = t.mock.method(database, "query", async () => ({ rows: [] }));
  Object.assign(process.env, {
    VAPID_PUBLIC_KEY: "test",
    VAPID_PRIVATE_KEY: "test",
    VAPID_SUBJECT: "mailto:test@example.test",
  });

  for (const [date, startUtc] of [["2026-01-15", 18], ["2026-07-15", 17]] as const) {
    const start = Date.parse(`${date}T${startUtc}:00:00Z`);
    const end = start + 3 * 60 * 60 * 1000;
    for (const instant of [start - 1, end]) {
      assert.deepEqual(await sendDailyReminders(new Date(instant)), { sent: 0, failed: 0, skipped: "outside_window" });
    }
    for (const instant of [start, end - 1]) {
      assert.deepEqual(await sendDailyReminders(new Date(instant)), { sent: 0, failed: 0 });
    }
  }
  assert.equal(query.mock.callCount(), 4);
});
