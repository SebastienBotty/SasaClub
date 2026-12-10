import assert from "node:assert/strict";
import { createECDH, randomBytes } from "node:crypto";
import { test } from "node:test";
import { parsePushSubscription, pushEndpoint } from "../lib/push-subscription.ts";

test("accepts HTTPS Web Push endpoints from supported browser services", () => {
  for (const endpoint of [
    "https://fcm.googleapis.com/fcm/send/device",
    "https://fcm.googleapis.com/wp/device",
    "https://updates.push.services.mozilla.com/wpush/v2/device",
    "https://web.push.apple.com/QB/device",
    "https://wns2-par02p.notify.windows.com/device",
  ]) assert.equal(pushEndpoint(endpoint), endpoint);
});

test("rejects untrusted origins, ports, credentials and unrelated paths", () => {
  for (const endpoint of [
    "https://127.0.0.1/push",
    "http://web.push.apple.com/device",
    "https://web.push.apple.com.example.test/device",
    "https://user@web.push.apple.com/device",
    "https://web.push.apple.com:444/device",
    "https://fcm.googleapis.com/other/api",
  ]) assert.equal(pushEndpoint(endpoint), null);
});

test("accepts only usable subscription keys", () => {
  const key = createECDH("prime256v1");
  key.generateKeys();
  const subscription = {
    endpoint: "https://fcm.googleapis.com/fcm/send/device",
    keys: { auth: randomBytes(16).toString("base64url"), p256dh: key.getPublicKey("base64url") },
  };
  assert.deepEqual(parsePushSubscription(subscription), subscription);
  assert.equal(parsePushSubscription({ ...subscription, keys: { ...subscription.keys, p256dh: "A".repeat(87) } }), null);
  assert.equal(parsePushSubscription({ ...subscription, keys: { ...subscription.keys, auth: "invalide" } }), null);
});
