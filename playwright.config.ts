import { defineConfig } from "@playwright/test";
import { devices } from "@playwright/test";

const TOUCH = /touch\.spec\.ts$/;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: "http://localhost:5174",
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
    command: "npx vite build && npx vite preview --port 5174 --strictPort",
    url: "http://localhost:5174",
    reuseExistingServer: false,
  },
});
