import type { Page } from "@playwright/test";
import { db, expect, seedPlug, test, until } from "./fixtures";

const dialog = (page: Page) => page.getByRole("dialog");
const light = (id: number) => db.device.findUniqueOrThrow({ where: { id } });

test("saves a scene and brings it back", async ({ page, esp, shelly }) => {
    const strip = await esp({ parameter: "1,2,3", brightness: 40 });
    const rope = await esp({ parameter: "4,5,6", brightness: 50 });
    const plug = await shelly({ name: "Shelf plug", on: false, lights: [rope] });
    await page.goto("/");
    await page.getByRole("button", { name: "Save scene" }).click();
    await dialog(page).getByLabel("Name").fill("Movie");
    await dialog(page).getByRole("slider", { name: "Color fade" }).press("End");
    await dialog(page).getByRole("slider", { name: "Brightness fade" }).press("ArrowRight");
    await dialog(page).getByRole("switch", { name: "Control plugs" }).click();
    await dialog(page).getByRole("button", { name: "Save scene" }).click();
    await expect(dialog(page)).toBeHidden();
    const movie = page.getByRole("button", { name: "Movie" });
    await expect(movie).toBeVisible();

    await plug.pressButton();
    await until(async () => (await light(2)).status === 1, 4000);
    await db.device.updateMany({ data: { parameter: "9,9,9", brightness: 200 } });
    strip.received = [];
    await movie.click();
    await until(() => strip.received.length === 1);
    expect(strip.received[0]).toEqual({ mode: 0, parameter: "1,2,3", brightness: 40, fadeRate: 100, dimmerFadeRate: 2 });
    await until(() => !plug.on);
    expect(await light(2)).toMatchObject({ parameter: "4,5,6", brightness: 50 });
});

test("names the plugs that didn't respond", async ({ page, esp }) => {
    const strip = await esp({ parameter: "1,2,3" });
    const { id } = await seedPlug({ mqttPrefix: "nobody", online: false });
    await db.scene.create({
        data: {
            name: "Movie",
            controlsPlugs: true,
            devices: { create: [{ deviceId: 1, mode: 0, parameter: "7,7,7", brightness: 9 }] },
            plugs: { create: [{ plugId: id, on: false }] },
        },
    });
    await page.goto("/");
    await page.getByRole("button", { name: "Movie" }).click();
    await expect(page.getByText("Movie is on, but Desk plug didn't respond")).toBeVisible();
    await until(() => strip.received.length === 1);
});

test("needs a name", async ({ page, esp }) => {
    await esp();
    await page.goto("/");
    await page.getByRole("button", { name: "Save scene" }).click();
    await dialog(page).getByRole("button", { name: "Save scene" }).click();
    await expect(dialog(page)).toBeVisible();
    await dialog(page).getByLabel("Name").fill("   ");
    await dialog(page).getByRole("button", { name: "Save scene" }).click();
    await expect(dialog(page)).toBeVisible();
    expect(await db.scene.count()).toBe(0);
});

const openEditor = async (page: Page, name: string) => {
    await page.goto("/");
    await page.getByRole("region", { name: "Scenes" }).getByRole("button", { name: "Edit" }).click();
    await page.getByRole("button", { name: `Edit ${name}` }).click();
};

test("changes a scene's name and fades", async ({ page, esp }) => {
    const strip = await esp();
    await db.scene.create({
        data: {
            name: "Movie", fadeTime: 20, dimmerFadeTime: 10,
            devices: { create: [{ deviceId: 1, mode: 0, parameter: "7,7,7", brightness: 9 }] },
        },
    });
    await openEditor(page, "Movie");
    const color = dialog(page).getByRole("slider", { name: "Color fade" });
    const brightness = dialog(page).getByRole("slider", { name: "Brightness fade" });
    await expect(color).toHaveValue("20");
    await expect(brightness).toHaveValue("10");
    await dialog(page).getByLabel("Name").fill("Cinema");
    await color.press("End");
    await brightness.press("ArrowRight");
    await dialog(page).getByRole("button", { name: "Save" }).click();
    await expect(dialog(page)).toBeHidden();

    await page.getByRole("button", { name: "Edit Cinema" }).click();
    await expect(color).toHaveValue("100");
    await dialog(page).getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: "Done" }).click();
    strip.received = [];
    await page.getByRole("button", { name: "Cinema" }).click();
    await until(() => strip.received.length === 1);
    expect(strip.received[0]).toEqual({ mode: 0, parameter: "7,7,7", brightness: 9, fadeRate: 100, dimmerFadeRate: 11 });
});

test("lets a scene control the plugs, or not", async ({ page, esp, shelly }) => {
    const strip = await esp({ parameter: "1,2,3" });
    const plug = await shelly({ on: true, lights: [strip] });
    await db.scene.create({
        data: {
            name: "Night",
            devices: { create: [{ deviceId: 1, mode: 0, parameter: "7,7,7", brightness: 9 }] },
            plugs: { create: [{ plugId: plug.id, on: false }] },
        },
    });
    await page.goto("/");
    strip.received = [];
    await page.getByRole("button", { name: "Night" }).click();
    await until(() => strip.received.length === 1);
    expect(plug.commands).toEqual([]);

    await openEditor(page, "Night");
    const control = dialog(page).getByRole("switch", { name: "Control plugs" });
    await expect(control).not.toBeChecked();
    await control.click();
    await dialog(page).getByRole("button", { name: "Save" }).click();
    await expect(dialog(page)).toBeHidden();
    await page.getByRole("button", { name: "Edit Night" }).click();
    await expect(control).toBeChecked();
    await dialog(page).getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: "Done" }).click();
    await page.getByRole("button", { name: "Night" }).click();
    await until(() => !plug.on);
});

test("doesn't mention plugs when there are none", async ({ page }) => {
    await db.scene.create({ data: { name: "Movie" } });
    await openEditor(page, "Movie");
    await expect(dialog(page).getByRole("slider", { name: "Color fade" })).toBeVisible();
    await expect(dialog(page).getByRole("switch")).toHaveCount(0);
});

test("keeps Cancel and Save side by side on phones", async ({ page }) => {
    await db.scene.create({ data: { name: "Movie" } });
    await page.setViewportSize({ width: 320, height: 740 });
    await openEditor(page, "Movie");
    const top = async (name: string) => (await dialog(page).getByRole("button", { name }).boundingBox())!.y;
    expect(await top("Save")).toBe(await top("Cancel"));
    expect(await top("Delete scene")).toBeGreaterThan(await top("Save"));
});

test("asks before deleting a scene", async ({ page }) => {
    await db.scene.create({ data: { name: "Movie" } });
    await openEditor(page, "Movie");
    await dialog(page).getByRole("button", { name: "Delete scene" }).click();
    await expect(dialog(page).getByRole("heading", { name: "Delete Movie?" })).toBeVisible();
    expect(await db.scene.count()).toBe(1);
    await dialog(page).getByRole("button", { name: "Delete", exact: true }).click();
    await until(async () => (await db.scene.count()) === 0);
    await expect(page.getByRole("button", { name: "Edit Movie" })).toBeHidden();
});

test("scenes come after the lights and line up with them on every screen", async ({ page, esp }) => {
    await esp({ name: "Rope" });
    await esp({ name: "Strip" });
    for (const name of ["Movie", "Evening", "Reading"]) await db.scene.create({ data: { name } });
    await page.goto("/");
    const box = async (role: "button" | "article", name: string) =>
        (await page.getByRole(role, { name, exact: true }).boundingBox())!;
    for (const width of [320, 360, 600, 1000]) {
        await page.setViewportSize({ width, height: 740 });
        const [rope, strip] = [await box("article", "Rope"), await box("article", "Strip")];
        const [movie, evening, reading] = [await box("button", "Movie"), await box("button", "Evening"), await box("button", "Reading")];
        expect(movie.y, `at ${width}px`).toBeGreaterThan(rope.y + rope.height);
        expect([movie.x, movie.width], `at ${width}px`).toEqual([rope.x, rope.width]);
        expect([evening.x, evening.width], `at ${width}px`).toEqual([strip.x, strip.width]);
        // Nothing is hidden at the side
        expect(reading.x + reading.width, `at ${width}px`).toBeLessThanOrEqual(width);
    }
});
