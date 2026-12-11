import { cp } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const source = join(dirname(require.resolve("@repdb/exercises/package.json")), "images", "flat");
await cp(source, new URL("../public/dessins-repdb/", import.meta.url), { recursive: true });
