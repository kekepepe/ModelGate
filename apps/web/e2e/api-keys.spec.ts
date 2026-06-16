import { test, expect } from "@playwright/test";

/**
 * /api-keys (P0-4 + P0-6) smoke spec for the redesign shell.
 *
 * Verifies the migrated provider key grid renders and that the
 * Test Connection button issues `POST /api/providers/{id}/test` (mocked
 * here to keep the spec hermetic — no real provider needed).
 */
test.describe("API Keys page", () => {
  test("renders providers grid and runs a mocked test", async ({ page }) => {
    // Mock provider list — only mimo is configured, the rest are unconfigured presets.
    await page.route("**/api/providers", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [
            {
              id: "mimo",
              name: "Xiaomi MiMo",
              baseUrl: "https://token-plan-cn.xiaomimimo.com/v1",
              authType: "bearer",
              envKey: "MIMO_API_KEY",
              adapter: "openai_compatible",
              enabled: true,
              configured: true,
              keySource: "local",
              source: "seed",
              metadata: { protocols: ["openai_compatible"] },
            },
          ],
        }),
      });
    });

    await page.route("**/api/models", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [] }),
      });
    });

    // Mock test endpoint
    await page.route("**/api/providers/mimo/test", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            providerId: "mimo",
            status: "ok",
            message: "Connected",
            modelId: "mimo.mimo_v2_5",
          },
        }),
      });
    });

    await page.goto("/api-keys");

    // Topbar title from the redesign shell.
    await expect(page.getByRole("heading", { name: "Providers" })).toBeVisible();
    // The configured MiMo card is present.
    await expect(page.getByText("Xiaomi MiMo").first()).toBeVisible();
    // Custom provider CTA.
    await expect(
      page.getByRole("button", { name: /Add Custom Provider/i }),
    ).toBeVisible();

    // Click the first Test button (only enabled on configured cards).
    await page.getByRole("button", { name: /^Test$/ }).first().click();

    await expect(page.getByText("Connected", { exact: true })).toBeVisible({
      timeout: 5000,
    });
  });
});
