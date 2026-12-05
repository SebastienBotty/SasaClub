import { betterAuth } from "better-auth";
import pg from "pg";

export const database = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });

export const auth = betterAuth({
  database,
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  emailAndPassword: { enabled: true, minPasswordLength: 15 },
  rateLimit: { enabled: true, storage: "database" },
  advanced: {
    ipAddress: { ipAddressHeaders: process.env.VERCEL ? ["x-vercel-forwarded-for"] : ["x-forwarded-for"] },
  },
});
