import { defineConfig } from "@playwright/test";
import { devices } from "@playwright/test";

const TOUCH = /touch\.\w+\.spec\.ts$/;
const HOST = "127.0.0.1";
const PORT = 5174;
const ORIGIN = `http://${HOST}:${PORT}`;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: ORIGIN,
  },
  projects: [
    { name: "chrome", testIgnore: TOUCH, use: { ...devices["Desktop Chrome"], channel: "chrome" } },
    { name: "safari", testIgnore: TOUCH, use: { ...devices["Desktop Safari"] } },
    { name: "firefox", testIgnore: TOUCH, use: { ...devices["Desktop Firefox"] } },
    { name: "ipad", testMatch: TOUCH, use: { ...devices["iPad Pro 11"] } },
    { name: "iphone", testMatch: TOUCH, use: { ...devices["iPhone 15"] } },
    { name: "pixel", testMatch: TOUCH, use: { ...devices["Pixel 7"], channel: "chrome" } },
  ],
  webServer: {
    command: `npx vite build && npx vite preview --host ${HOST} --port ${PORT} --strictPort`,
    url: ORIGIN,
    reuseExistingServer: false,
  },
});
