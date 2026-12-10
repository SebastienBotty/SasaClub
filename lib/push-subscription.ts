import { ECDH } from "node:crypto";
import type { PushSubscription } from "web-push";

export function pushEndpoint(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return null;
  const url = URL.parse(value);
  if (!url || url.protocol !== "https:" || url.port || url.username || url.password || url.hash) return null;
  const host = url.hostname;
  if (
    (host === "fcm.googleapis.com" && /^\/(?:fcm\/send|wp)\/.+/.test(url.pathname)) ||
    (host === "updates.push.services.mozilla.com" && url.pathname.startsWith("/wpush/")) ||
    host === "web.push.apple.com" || host.endsWith(".web.push.apple.com") ||
    host.endsWith(".notify.windows.com")
  ) return url.href;
  return null;
}

export function parsePushSubscription(value: unknown): PushSubscription | null {
  if (!value || typeof value !== "object" || !("endpoint" in value) || !("keys" in value)) return null;
  const endpoint = pushEndpoint(value.endpoint);
  const { keys } = value;
  if (!endpoint || !keys || typeof keys !== "object" || !("p256dh" in keys) || !("auth" in keys)) return null;
  const { p256dh, auth } = keys;
  if (typeof p256dh !== "string" || !/^[\w-]{87}$/.test(p256dh) ||
      typeof auth !== "string" || !/^[\w-]{22}$/.test(auth)) return null;
  try {
    ECDH.convertKey(p256dh, "prime256v1", "base64url");
  } catch {
    return null;
  }
  return { endpoint, keys: { p256dh, auth } };
}
