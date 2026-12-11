import { test, expect } from "@playwright/test";

/**
 * Stage 6 spec: "create custom provider → model appears in /models query".
 *
 * The /api-keys page is now the source of truth for adding custom providers.
 * Adding a provider on /api-keys must result in it being visible on /models
 * (driven by the same React Query cache via shared queryKey invalidation).
 */
test.describe("/api-keys → custom provider", () => {
  test("adding a custom provider on /api-keys makes its models visible on /models", async ({
    page,
  }) => {
    // Initial empty state: no providers, no models.
    await page.route("**/api/providers", async (route) => {
      if (route.request().method() === "GET") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: [] }),
        });
        return;
      }
      await route.fallback();
    });

    await page.route("**/api/models", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [] }),
      });
    });

    // After creating the custom provider, subsequent /providers fetches include it.
    let created = false;
    await page.unroute("**/api/providers");
    await page.route("**/api/providers", async (route) => {
      if (route.request().method() === "GET") {
        const body = created
          ? {
              data: [
                {
                  id: "user-test-relay",
                  name: "Test Relay",
                  baseUrl: "https://relay.example.com/v1",
                  authType: "bearer",
                  envKey: null,
                  adapter: "openai_compatible",
                  enabled: true,
                  configured: false,
                  keySource: null,
                  source: "user",
                  metadata: {},
                },
              ],
            }
          : { data: [] };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(body),
        });
        return;
      }
      if (route.request().method() === "POST") {
        created = true;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: {
              provider: {
                id: "user-test-relay",
                name: "Test Relay",
                baseUrl: "https://relay.example.com/v1",
                authType: "bearer",
                envKey: null,
                adapter: "openai_compatible",
                enabled: true,
                configured: false,
                keySource: null,
                source: "user",
                metadata: {},
              },
              models: [
                {
                  id: "user-test-relay/relay-fast",
                  displayName: "relay-fast",
                  providerModelName: "relay-fast",
                },
                {
                  id: "user-test-relay/relay-pro",
                  displayName: "relay-pro",
                  providerModelName: "relay-pro",
                },
              ],
            },
          }),
        });
        return;
      }
      await route.fallback();
    });

    // /models response after the custom provider is added.
    await page.route("**/api/models**", async (route) => {
      const body = created
        ? {
            data: [
              {
                id: "user-test-relay/relay-fast",
                officialModelName: "relay-fast",
                displayName: "relay-fast",
                provider: "user-test-relay",
                category: "chat",
                runtime: "chat",
                capabilities: ["chat"],
                inputTypes: ["text"],
                outputTypes: ["text"],
                taskTypes: ["chat"],
                contextWindow: 8192,
                maxOutputTokens: 4096,
                async: false,
                paramsSchema: "openai_chat_v1",
                enabled: true,
                source: "user",
              },
              {
                id: "user-test-relay/relay-pro",
                officialModelName: "relay-pro",
                displayName: "relay-pro",
                provider: "user-test-relay",
                category: "chat",
                runtime: "chat",
                capabilities: ["chat"],
                inputTypes: ["text"],
                outputTypes: ["text"],
                taskTypes: ["chat"],
                contextWindow: 32768,
                maxOutputTokens: 8192,
                async: false,
                paramsSchema: "openai_chat_v1",
                enabled: true,
                source: "user",
              },
            ],
          }
        : { data: [] };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(body),
      });
    });

    // 1. Open /api-keys and create a custom provider.
    await page.goto("/api-keys");
    await expect(
      page.getByRole("heading", { name: "Providers" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Add Custom Provider/i }),
    ).toBeVisible();

    await page.getByRole("button", { name: /Add Custom Provider/i }).click();

    // The drawer opens with a custom-new state.
    await expect(
      page.getByRole("heading", { name: /Add Custom Provider/i }),
    ).toBeVisible();

    // Fill in the custom provider form.
    await page.getByPlaceholder("e.g. My Internal Gateway").fill("Test Relay");
    await page.getByPlaceholder("https://api.example.com/v1").fill("https://relay.example.com/v1");

    // Add two model IDs via the model chip input.
    const modelInput = page.getByPlaceholder(/gpt-4o, claude-sonnet-4-5/);
    await modelInput.fill("relay-fast");
    await modelInput.press("Enter");
    await modelInput.fill("relay-pro");
    await modelInput.press("Enter");

    // Submit
    await page.getByRole("button", { name: /Save provider/i }).click();

    // The custom provider card now shows up in the Custom filter.
    await expect(page.getByText("Test Relay").first()).toBeVisible({
      timeout: 5000,
    });

    // 2. Navigate to /models — both new models are visible, driven by the
    // same shared React Query cache.
    await page.getByRole("link", { name: /^Models$/ }).click();
    await expect(page).toHaveURL(/\/models/);

    await expect(page.getByText("relay-fast").first()).toBeVisible();
    await expect(page.getByText("relay-pro").first()).toBeVisible();
  });
});
