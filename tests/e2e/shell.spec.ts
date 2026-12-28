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

test("says when there is no connection to the lights", async ({ page }) => {
    await page.route("**/api/state", (route) =>
        route.fulfill({ json: { connected: false, lights: [], plugs: [], scenes: [] } }));
    await page.goto("/");
    await expect(page.getByText("No connection to the lights")).toBeVisible();
});
