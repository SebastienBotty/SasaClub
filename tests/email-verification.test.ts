import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

test("email registration requires opening the verification link before signing in", {
  skip: !process.env.TEST_EMAIL_DATABASE_URL,
}, async (t) => {
  const origin = "http://localhost:3000";
  Object.assign(process.env, {
    DATABASE_URL: process.env.TEST_EMAIL_DATABASE_URL,
    BETTER_AUTH_URL: origin,
    BETTER_AUTH_SECRET: randomUUID() + randomUUID(),
    RESEND_API_KEY: "local-test",
    AUTH_EMAIL_FROM: "Sasaoupa <compte@example.test>",
  });
  const { auth, database } = await import("../lib/auth.ts");
  t.after(() => database.end());
  assert.ok(auth);

  const deliveries = t.mock.method(globalThis, "fetch", async (_input: RequestInfo | URL, _init?: RequestInit) =>
    Response.json({ id: "local-test" }));
  const email = `verification-${randomUUID()}@example.test`;
  const credentials = { email, password: "Test1234-confirmation" };
  const callbackURL = "/invitation/0123456789abcdef0123456789abcdef?email_confirmation=1#compte";
  const headers = new Headers({ origin });

  const registration = { ...credentials, name: "Camille", passwordConfirmation: credentials.password, callbackURL };
  const signup = await auth.api.signUpEmail({ body: registration, headers, asResponse: true });
  assert.equal(signup.status, 200);
  assert.equal(signup.headers.has("set-cookie"), false);
  assert.equal(deliveries.mock.callCount(), 1);
  const blocked = await auth.api.signInEmail({ body: credentials, headers, asResponse: true });
  assert.equal(blocked.status, 403);
  assert.equal((await blocked.json()).code, "EMAIL_NOT_VERIFIED");

  const resent = await auth.api.sendVerificationEmail({ body: { email, callbackURL }, headers, asResponse: true });
  assert.equal(resent.status, 200);
  assert.equal(deliveries.mock.callCount(), 2);
  const [endpoint, request] = deliveries.mock.calls[1].arguments;
  assert.equal(endpoint, "https://api.resend.com/emails");
  const message = JSON.parse(String(request?.body));
  assert.deepEqual(message.to, [email]);
  const link = new URL(message.text.match(/https?:\/\/[^\s]+/)[0]);
  assert.equal(link.origin, origin);
  assert.equal(link.searchParams.get("callbackURL"), callbackURL);
  const verified = await auth.api.verifyEmail({
    query: { token: link.searchParams.get("token")!, callbackURL },
    headers,
    asResponse: true,
  });
  assert.equal(verified.status, 302);
  assert.equal(verified.headers.get("location"), callbackURL);
  assert.equal(verified.headers.has("set-cookie"), false);
  const signedIn = await auth.api.signInEmail({ body: credentials, headers, asResponse: true });
  assert.equal(signedIn.status, 200);
  assert.equal(signedIn.headers.has("set-cookie"), true);
});
