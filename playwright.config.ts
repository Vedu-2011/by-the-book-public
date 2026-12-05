// Browser checks for the site (live data, accessibility and layout).
//   PORT=3011 npm run start
//   BASE_URL=http://localhost:3011 npx playwright test
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/ui/e2e",
  timeout: 60_000,
  reporter: "list",
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3011" },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 375, height: 812 } } },
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
  ],
});
