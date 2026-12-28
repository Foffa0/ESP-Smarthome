import { expect, test } from "./fixtures";

test("shows a page for addresses that don't exist", async ({ page }) => {
    await page.goto("/nope");
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await page.getByRole("link", { name: "Back to all lights" }).click();
    await expect(page).toHaveURL("/");
});

test("says when the site can't be reached, and recovers by itself", async ({ page }) => {
    await page.goto("/");
    const banner = page.getByText("Can't reach the smarthome site");
    await expect(banner).toBeHidden();
    await page.route("**/api/state", (route) => route.abort());
    await expect(banner).toBeVisible();
    await page.unroute("**/api/state");
    await expect(banner).toBeHidden();
});

test("says when the phone goes offline, and recovers by itself", async ({ page, context, esp }) => {
    await esp({ name: "Rope" });
    await page.goto("/");
    const banner = page.getByText("Can't reach the smarthome site");
    await expect(page.getByText("Rope")).toBeVisible(); // the first answer has arrived
    await context.setOffline(true);
    await expect(banner).toBeVisible({ timeout: 8000 });
    await context.setOffline(false);
    await expect(banner).toBeHidden({ timeout: 8000 });
});

test("says when the site never answers", async ({ page, esp }) => {
    await esp({ name: "Rope" });
    await page.goto("/");
    await expect(page.getByText("Rope")).toBeVisible();
    await page.route("**/api/state", () => {});
    await expect(page.getByText("Can't reach the smarthome site")).toBeVisible({ timeout: 10_000 });
});

test("says when there is no connection to the lights", async ({ page }) => {
    await page.route("**/api/state", (route) =>
        route.fulfill({ json: { connected: false, lights: [], plugs: [], scenes: [] } }));
    await page.goto("/");
    await expect(page.getByText("No connection to the lights")).toBeVisible();
});
