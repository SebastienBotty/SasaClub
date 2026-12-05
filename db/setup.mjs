import { readFile } from "node:fs/promises";
import { getMigrations } from "better-auth/db/migration";
import { auth, database } from "../lib/auth.mjs";

if (!process.env.DATABASE_URL || !process.env.BETTER_AUTH_SECRET || !process.env.BETTER_AUTH_URL) {
  throw new Error("Renseignez DATABASE_URL, BETTER_AUTH_SECRET et BETTER_AUTH_URL.");
}

try {
  const migrations = await getMigrations(auth.options);
  await migrations.runMigrations();
  await database.query(await readFile(new URL("./schema.sql", import.meta.url), "utf8"));
  console.log("Schéma SasaClub initialisé.");
} finally {
  await database.end();
}
