import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import pg from "pg";
import { minimumPasswordLength } from "./password.ts";
import { profileNameLimit } from "./profile.ts";
import { normalizeProfile } from "./profile-validation.ts";
import { emailVerificationEnabled, sendVerificationEmail, verificationLinkLifetime } from "./verification-email.ts";

export const missingAuthVariables = ["DATABASE_URL", "BETTER_AUTH_URL", "BETTER_AUTH_SECRET"]
  .filter((name) => !process.env[name]?.trim());

export const database = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });

const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
export const googleEnabled = Boolean(googleClientId && googleClientSecret);

export const auth = missingAuthVariables.length ? null : betterAuth({
  database,
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: minimumPasswordLength,
    requireEmailVerification: emailVerificationEnabled,
  },
  emailVerification: emailVerificationEnabled ? {
    sendVerificationEmail,
    sendOnSignUp: true,
    autoSignInAfterVerification: false,
    expiresIn: verificationLinkLifetime,
  } : undefined,
  hooks: {
    before: createAuthMiddleware(async ({ path, body }) => {
      if (path === "/sign-up/email" && typeof body?.password === "string" && body.passwordConfirmation !== body.password) {
        throw new APIError("BAD_REQUEST", { message: "Les mots de passe ne correspondent pas." });
      }
      if (path === "/sign-up/email" && process.env.VERCEL_ENV === "production" && !emailVerificationEnabled) {
        throw new APIError("SERVICE_UNAVAILABLE", { message: "Inscription par e-mail indisponible." });
      }
    }),
  },
  socialProviders: {
    ...(googleClientId && googleClientSecret && {
      google: {
        clientId: googleClientId,
        clientSecret: googleClientSecret,
        mapProfileToUser: ({ name }) => ({
          name: name?.trim().slice(0, profileNameLimit) || "Membre",
          image: undefined,
        }),
      },
    }),
  },
  // Require an explicit link from the signed-in profile for existing accounts.
  account: { accountLinking: { disableImplicitLinking: true } },
  databaseHooks: {
    user: {
      create: { before: normalizeProfile },
      update: { before: normalizeProfile },
    },
  },
  rateLimit: { enabled: true, storage: "database" },
  advanced: {
    ipAddress: { ipAddressHeaders: process.env.VERCEL ? ["x-vercel-forwarded-for"] : ["x-forwarded-for"] },
  },
});
