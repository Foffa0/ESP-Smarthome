import type { Page } from "@playwright/test";
import { db, expect, seedLight, seedPlug, test, until } from "./fixtures";

const dialog = (page: Page) => page.getByRole("dialog");

test("adds a plug for two lights", async ({ page, esp, shelly }) => {
    await esp({ name: "Strip" });
    await esp({ name: "Matrix", type: 2 });
    const plug = await shelly({ name: "Temporary" });
    await db.plug.deleteMany();
    await page.goto("/");
    await page.getByRole("button", { name: "Add plug" }).click();
    await expect(dialog(page).getByText("Turn on MQTT.")).toBeVisible();
    await dialog(page).getByLabel("Name").fill("Desk plug");
    await dialog(page).getByLabel("Topic prefix").fill(plug.prefix);
    await dialog(page).getByLabel("Strip").check();
    await dialog(page).getByLabel("Matrix").check();
    await dialog(page).getByRole("button", { name: "Add plug" }).click();
    await expect(dialog(page)).toBeHidden();
    const group = page.getByRole("region", { name: "Desk plug" });
    await expect(group.getByRole("article")).toHaveCount(2);
    await expect(group.getByRole("switch")).toBeEnabled();
});

test("keeps the form open when the prefix is taken", async ({ page }) => {
    await seedPlug({ mqttPrefix: "taken" });
    await page.goto("/");
    await page.getByRole("button", { name: "Add plug" }).click();
    await dialog(page).getByLabel("Name").fill("Other");
    await dialog(page).getByLabel("Topic prefix").fill("taken");
    await dialog(page).getByRole("button", { name: "Add plug" }).click();
    await expect(page.getByText("Another plug already uses this prefix")).toBeVisible();
    await expect(dialog(page).getByLabel("Name")).toHaveValue("Other");
    await expect(dialog(page).getByLabel("Topic prefix")).toHaveValue("taken");
});

test("explains what a prefix may contain", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Add plug" }).click();
    await dialog(page).getByLabel("Name").fill("Desk");
    await dialog(page).getByLabel("Topic prefix").fill("a/b");
    await dialog(page).getByRole("button", { name: "Add plug" }).click();
    await expect(page.getByText("The MQTT prefix can only contain letters, digits, _, - and .")).toBeVisible();
    expect(await db.plug.count()).toBe(0);
});

test("renames a plug and moves a light to it", async ({ page }) => {
    const desk = await seedPlug({ mqttPrefix: "a" });
    await seedPlug({ name: "Shelf", mqttPrefix: "b" });
    await seedLight({ id: 1, name: "Strip", plugId: desk.id });
    await page.goto("/");
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByRole("region", { name: "Shelf" }).getByRole("button", { name: "Edit plug" }).click();
    await expect(dialog(page).getByText("Now on Desk plug")).toBeVisible();
    await dialog(page).getByLabel("Name").fill("Window");
    await dialog(page).getByLabel("Strip").check();
    await dialog(page).getByRole("button", { name: "Save" }).click();
    await expect(dialog(page)).toBeHidden();
    await expect(page.getByRole("region", { name: "Desk plug" })).toContainText("No lights yet");
    const moved = await db.device.findFirstOrThrow({ include: { plug: true } });
    expect(moved.plug?.name).toBe("Window");
    await page.getByRole("button", { name: "Done" }).click();
    await expect(page.getByRole("button", { name: "Edit plug" })).toHaveCount(0);
});

test("deletes a plug but keeps its lights", async ({ page }) => {
    const { id } = await seedPlug({ mqttPrefix: "a" });
    await seedLight({ id: 1, name: "Strip", plugId: id });
    await page.goto("/");
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByRole("button", { name: "Edit plug" }).click();
    await dialog(page).getByRole("button", { name: "Delete plug" }).click();
    await expect(dialog(page).getByRole("heading", { name: "Delete Desk plug?" })).toBeVisible();
    await expect(dialog(page).getByText("Its lights stay, but can't be switched from here.")).toBeVisible();
    await dialog(page).getByRole("button", { name: "Delete", exact: true }).click();
    await until(async () => (await db.plug.count()) === 0);
    await expect(page.getByRole("article", { name: "Strip" })).toBeVisible();
    await expect(dialog(page)).toBeHidden();
});

test("asks before deleting a light", async ({ page }) => {
    await seedLight({ id: 4, name: "LED Rope" });
    await page.goto("/");
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    const remove = page.getByRole("button", { name: "Delete LED Rope" });
    await remove.click();
    await expect(dialog(page).getByRole("heading", { name: "Delete LED Rope?" })).toBeVisible();
    await expect(dialog(page).getByText("It comes back the next time it connects.")).toBeVisible();
    await dialog(page).getByRole("button", { name: "Cancel" }).click();
    await expect(dialog(page)).toBeHidden();
    await remove.click();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    expect(await db.device.count()).toBe(1);
    await remove.click();
    await dialog(page).getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByRole("article")).toHaveCount(0);
    expect(await db.device.count()).toBe(0);
});
