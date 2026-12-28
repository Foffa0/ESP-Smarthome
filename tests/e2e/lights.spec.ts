import { db, expect, seedLight, seedPlug, test, until } from "./fixtures";

const quiet = () => new Promise((resolve) => setTimeout(resolve, 300));

test("lights that share a plug share one switch", async ({ page, esp, shelly }) => {
    const lights = [await esp({ name: "Strip", brightness: 153 }), await esp({ name: "Matrix", type: 2, brightness: 255 })];
    await shelly({ lights });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 of 2 lights on");
    const group = page.getByRole("region", { name: "Desk plug" });
    await expect(group.getByText("12 W")).toBeVisible();
    await expect(group.getByRole("article")).toHaveCount(2);
    const power = page.getByRole("switch");
    await expect(power).toHaveCount(1);

    await power.click();
    await expect(power).not.toBeChecked();
    await expect(group.getByText("Off", { exact: true })).toHaveCount(2);
    await expect(group.getByText("12 W")).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("0 of 2 lights on");

    await power.click();
    await expect(group.getByText("Starting…")).toHaveCount(2);
    await expect(group.getByText("60%")).toBeVisible();
    await expect(group.getByText("100%")).toBeVisible();
});

test("a light with its own plug has the switch in its tile", async ({ page, esp, shelly }) => {
    await shelly({ lights: [await esp({ name: "Rope", mode: 2, parameter: "0?90", brightness: 153 })] });
    await page.goto("/");
    const tile = page.getByRole("article", { name: "Rope" });
    await expect(tile.getByText("Ocean, 60%")).toBeVisible();
    await expect(tile.getByText("12 W")).toBeVisible();
    await tile.getByRole("switch").click();
    await expect(tile.getByText("Off", { exact: true })).toBeVisible();
    await expect(tile.getByText("12 W")).toBeHidden();
});

test("shows presses of the plug's own button", async ({ page, esp, shelly }) => {
    const plug = await shelly({ lights: [await esp()] });
    await page.goto("/");
    await expect(page.getByRole("switch")).toBeChecked();
    await plug.pressButton();
    await expect(page.getByRole("switch")).not.toBeChecked({ timeout: 4000 });
});

test("keeps refreshing at the same pace when the site answers slowly", async ({ page, esp, shelly }) => {
    const plug = await shelly({ lights: [await esp()] });
    await page.route("**/api/state", async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 800));
        await route.continue();
    });
    await page.goto("/");
    await expect(page.getByRole("switch")).toBeChecked();
    await plug.pressButton();
    await expect(page.getByRole("switch")).not.toBeChecked({ timeout: 3500 });
});

test("goes back when the plug doesn't respond, and ignores a second press meanwhile", async ({ page, esp, shelly }) => {
    const plug = await shelly({ lights: [await esp()] });
    plug.ignoreCommands = true;
    await page.goto("/");
    const power = page.getByRole("switch");
    await power.dblclick();
    await expect(power).toHaveAttribute("aria-busy", "true");
    await power.click();
    await expect(page.getByText("The plug didn't respond")).toBeVisible();
    await expect(power).toBeChecked();
    await expect(power).not.toHaveAttribute("aria-busy", "true");
    expect(plug.commands).toEqual(["off", "status_update"]);
});

test("gives up on a switch when the site never answers", async ({ page, esp, shelly }) => {
    await shelly({ lights: [await esp()] });
    await page.goto("/");
    await page.route("**/api/plug/setPower", () => {});
    const toggle = page.getByRole("switch");
    await toggle.click();
    await expect(page.getByText("Can't reach the smarthome site")).toBeVisible({ timeout: 13_000 });
    await expect(toggle).toBeEnabled();
    await expect(toggle).toBeChecked();
});

test("disables the switch of an offline plug", async ({ page }) => {
    const { id } = await seedPlug({ mqttPrefix: "nobody", online: false });
    await seedLight({ plugId: id });
    await page.goto("/");
    await expect(page.getByRole("switch")).toBeDisabled();
    await expect(page.getByText("Plug unreachable")).toBeVisible();
});

test("a plug without lights can still be switched", async ({ page, shelly }) => {
    await shelly({ name: "Spare" });
    await page.goto("/");
    await page.getByRole("switch", { name: "Spare" }).click();
    await expect(page.getByRole("switch", { name: "Spare" })).not.toBeChecked();
});

test("changes brightness on release, and not while a refresh comes in", async ({ page, esp }) => {
    const light = await esp({ brightness: 100 });
    await page.goto("/");
    const slider = page.getByRole("slider", { name: "Brightness of Light 1" });
    const box = (await slider.boundingBox())!;
    await page.mouse.move(box.x + 12 + (box.width - 24) * (100 / 255), box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 12, box.y + box.height / 2);
    await page.waitForResponse("**/api/state");
    await page.waitForResponse("**/api/state");
    expect(await slider.inputValue()).toBe("255");
    expect(light.received).toEqual([]);
    await page.mouse.up();
    await until(() => light.received.length === 1);
    expect(light.received[0]).toMatchObject({ brightness: 255, parameter: "255,200,0" });
    await slider.press("ArrowLeft");
    await until(() => light.received.length === 2);
    expect(light.received[1]).toMatchObject({ brightness: 254 });
});

test("puts the old brightness back when it can't be sent", async ({ page, esp }) => {
    await esp({ brightness: 153 });
    await page.goto("/");
    await expect(page.getByText("60%")).toBeVisible();
    await page.route("**/api/device/setData", (route) => route.abort());
    await page.getByRole("slider").press("End");
    await expect(page.getByText("Can't reach the smarthome site")).toBeVisible();
    await expect(page.getByText("60%")).toBeVisible();
});

test("opening the page sends nothing", async ({ page, esp, shelly }) => {
    const light = await esp({ mode: 1, parameter: "1,2,3,0|4,5,6,100" });
    const plug = await shelly({ lights: [light] });
    await page.goto("/");
    await expect(page.getByRole("article")).toBeVisible();
    await quiet();
    expect(light.received).toEqual([]);
    expect(plug.commands).toEqual([]);
});

test("fits long names on a small phone", async ({ page }) => {
    const { id } = await seedPlug({ name: "P".repeat(80), mqttPrefix: "x" });
    await seedLight({ id: 1, name: "W".repeat(80), plugId: id });
    await seedLight({ id: 2, name: "M".repeat(80), plugId: id });
    await seedLight({ id: 3, name: "N".repeat(80) });
    await page.setViewportSize({ width: 360, height: 700 });
    await page.goto("/");
    await expect(page.getByRole("article")).toHaveCount(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test("explains an empty page", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("A light appears here when it connects.")).toBeVisible();
});

test("keeps the last state but disables controls without a connection", async ({ page, esp, shelly }) => {
    await shelly({ lights: [await esp()] });
    await page.goto("/");
    await expect(page.getByRole("switch")).toBeEnabled();
    await page.route("**/api/state", (route) => route.abort());
    await expect(page.getByRole("switch")).toBeDisabled();
    await expect(page.getByRole("slider")).toBeDisabled();
    await expect(page.getByRole("article")).toBeVisible();
    await page.unroute("**/api/state");
    await expect(page.getByRole("switch")).toBeEnabled();
    expect(await db.plug.count()).toBe(1);
});
