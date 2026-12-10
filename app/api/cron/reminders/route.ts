import { createHash, timingSafeEqual } from "node:crypto";
import { sendDailyReminders } from "../../../../lib/push.ts";

export const maxDuration = 60;

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  const hash = (value: string) => createHash("sha256").update(value).digest();
  if (!secret || !timingSafeEqual(hash(request.headers.get("authorization") ?? ""), hash(`Bearer ${secret}`))) {
    return new Response(null, { status: 401 });
  }

  const result = await sendDailyReminders(new Date());
  if (!result) return Response.json({ error: "Web Push unavailable" }, { status: 503 });
  return Response.json(result, { status: result.failed ? 503 : 200 });
}
