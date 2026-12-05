import { defineConfig } from "@playwright/test";

const baseURL = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
const local = new URL(baseURL);
if (local.protocol !== "http:" || !["localhost", "127.0.0.1"].includes(local.hostname) || !local.port) {
  throw new Error("BETTER_AUTH_URL doit désigner un serveur de test local avec un port explicite.");
}

export default defineConfig({
  testDir: "./tests/browser",
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  },
  webServer: {
    command: `npm run start -- --port ${local.port}`,
    url: baseURL,
    reuseExistingServer: false,
  },
});
