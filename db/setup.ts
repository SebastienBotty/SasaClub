import { readFile } from "node:fs/promises";
import { getMigrations } from "better-auth/db/migration";
import { auth, database, missingAuthVariables } from "../lib/auth.ts";

if (!auth) {
  throw new Error(`Variables manquantes : ${missingAuthVariables.join(", ")}.`);
}

try {
  const migrations = await getMigrations(auth.options);
  await migrations.runMigrations();
  await database.query(await readFile(new URL("./schema.sql", import.meta.url), "utf8"));
  console.log("Schéma Sasaoupa initialisé.");
} finally {
  await database.end();
}
