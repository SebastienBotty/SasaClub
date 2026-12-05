import { betterAuth } from "better-auth";
import pg from "pg";
import { minimumPasswordLength } from "./password.ts";
import { normalizeProfile } from "./profile-validation.ts";

export const missingAuthVariables = ["DATABASE_URL", "BETTER_AUTH_URL", "BETTER_AUTH_SECRET"]
  .filter((name) => !process.env[name]?.trim());

export const database = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });

export const auth = missingAuthVariables.length ? null : betterAuth({
  database,
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  emailAndPassword: { enabled: true, minPasswordLength: minimumPasswordLength },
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
