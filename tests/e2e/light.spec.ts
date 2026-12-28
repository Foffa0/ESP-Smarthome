import { db, expect, seedLight, seedPlug, test, until } from "./fixtures";

const quiet = () => new Promise((resolve) => setTimeout(resolve, 300));
const light = (id = 1) => db.device.findUniqueOrThrow({ where: { id } });

for (const [name, mode, parameter] of [["color", 0, "1,2,3"], ["gradient", 1, "1,2,3,0|4,5,6,100"], ["effect", 2, "1?90"]] as const) {
    test(`opening a light in ${name} mode sends nothing`, async ({ page, esp }) => {
        const lamp = await esp({ mode, parameter });
        await page.goto("/devices/1");
        await expect(page.getByRole("tab", { selected: true })).toHaveText(new RegExp(name, "i"));
        await quiet();
        expect(lamp.received).toEqual([]);
        expect(await light()).toMatchObject({ mode, parameter });
    });
}

test("keeps the effect and its speed when the brightness changes", async ({ page, esp }) => {
    const lamp = await esp({ mode: 2, parameter: "1?90", brightness: 100 });
    await page.goto("/devices/1");
    await expect(page.getByRole("button", { name: "Lava" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("slider", { name: "Speed" })).toHaveValue("90");
    await page.getByRole("slider", { name: "Brightness" }).press("End");
    await until(() => lamp.received.length === 1);
    expect(lamp.received[0]).toMatchObject({ mode: 2, parameter: "1?90", brightness: 255 });
    await page.getByRole("button", { name: "Ocean" }).click();
    await until(() => lamp.received.length === 2);
    expect(lamp.received[1]).toMatchObject({ mode: 2, parameter: "0?90", brightness: 255 });
});

test("sends a swatch at once and the wheel on release", async ({ page, esp }) => {
    const lamp = await esp({ parameter: "0,0,0" });
    await page.goto("/devices/1");
    await page.getByRole("button", { name: "Warm white" }).click();
    await until(() => lamp.received.length === 1);
    expect(lamp.received[0]).toMatchObject({ mode: 0, parameter: "255,180,107" });

    const wheel = page.getByTestId("wheel");
    const box = (await wheel.boundingBox())!;
    const middle = [box.x + box.width / 2, box.y + box.height / 2] as const;
    await page.mouse.move(...middle);
    await page.mouse.down();
    for (let i = 1; i <= 5; i++) await page.mouse.move(middle[0] - i * 15, middle[1]);
    await quiet();
    expect(lamp.received).toHaveLength(1);
    await page.mouse.up();
    await until(() => lamp.received.length === 2);
    await quiet();
    expect(lamp.received).toHaveLength(2);
    const [r, g, b] = (lamp.received[1].parameter as string).split(",").map(Number);
    expect(r).toBe(255);
    expect(Math.max(g, b)).toBeLessThan(120);
});

test("edits a gradient within the firmware's limits", async ({ page, esp }) => {
    const lamp = await esp({ mode: 1, parameter: "0,0,0,0|200,200,200,100" });
    await page.goto("/devices/1");
    const stops = page.getByRole("slider", { name: /^Color stop/ });
    const add = page.getByRole("button", { name: "Add color" });
    const remove = page.getByRole("button", { name: "Remove color" });
    await expect(stops).toHaveCount(2);
    await stops.first().focus();
    await page.keyboard.press("ArrowRight");
    await expect(remove).toBeDisabled();
    await quiet();
    expect(lamp.received).toEqual([]);

    await add.click();
    await until(() => lamp.received.length === 1);
    expect(lamp.received[0].parameter).toBe("0,0,0,0|100,100,100,50|200,200,200,100");
    await stops.nth(1).press("ArrowRight");
    await until(() => lamp.received.length === 2);
    expect(lamp.received[1].parameter).toBe("0,0,0,0|100,100,100,51|200,200,200,100");
    await page.getByRole("button", { name: "Red", exact: true }).click();
    await until(() => lamp.received.length === 3);
    expect(lamp.received[2].parameter).toBe("0,0,0,0|255,0,0,51|200,200,200,100");
    await add.click();
    await expect(stops).toHaveCount(4);
    await add.click();
    await expect(stops).toHaveCount(5);
    await expect(add).toBeDisabled();
    await remove.click();
    await expect(stops).toHaveCount(4);
    await expect(add).toBeEnabled();
});

test("adds and drags gradient stops with the mouse", async ({ page, esp }) => {
    const lamp = await esp({ mode: 1, parameter: "0,0,0,0|200,200,200,100" });
    await page.goto("/devices/1");
    const bar = (await page.getByTestId("gradient-bar").boundingBox())!;
    const y = bar.y + bar.height / 2;
    await page.mouse.click(bar.x + bar.width * 0.25, y);
    await until(() => lamp.received.length === 1);
    expect(lamp.received[0].parameter).toBe("0,0,0,0|50,50,50,25|200,200,200,100");
    await page.mouse.move(bar.x + bar.width * 0.25, y);
    await page.mouse.down();
    await page.mouse.move(bar.x + bar.width * 0.5, y, { steps: 4 });
    await page.mouse.move(bar.x + bar.width * 0.75, y, { steps: 4 });
    await page.mouse.up();
    await until(() => lamp.received.length === 2);
    await quiet();
    expect(lamp.received).toHaveLength(2);
    expect(lamp.received[1].parameter).toBe("0,0,0,0|50,50,50,75|200,200,200,100");
});

test("remembers each mode's look, and offers no gradients for a matrix", async ({ page, esp }) => {
    const lamp = await esp({ parameter: "1,2,3" });
    await page.goto("/devices/1");
    await page.getByRole("tab", { name: "Effect" }).click();
    await until(() => lamp.received.length === 1);
    expect(lamp.received[0]).toMatchObject({ mode: 2, parameter: "0?128" });
    await page.getByRole("tab", { name: "Color" }).click();
    await until(() => lamp.received.length === 2);
    expect(lamp.received[1]).toMatchObject({ mode: 0, parameter: "1,2,3" });

    await esp({ id: 2, type: 2 });
    await page.goto("/devices/2");
    await expect(page.getByRole("tab")).toHaveText(["Color", "Effect"]);
});

test("edits a light without power, which gets its look when it comes back", async ({ page, esp, shelly }) => {
    const lamp = await esp({ name: "Strip" });
    const matrix = await esp({ name: "Matrix", type: 2 });
    await shelly({ lights: [lamp, matrix], on: false });
    await page.goto("/devices/1");
    await expect(page.getByText("Changes apply when it next connects")).toBeVisible();
    await expect(page.getByText("Also switches Matrix")).toBeVisible();
    await page.getByRole("button", { name: "Green", exact: true }).click();
    await until(async () => (await light()).parameter === "0,255,0");
    lamp.received = [];
    await page.getByRole("switch").click();
    await until(() => lamp.received.length > 0, 6000);
    expect(lamp.received[0]).toMatchObject({ parameter: "0,255,0" });
    await expect(page.getByText("Changes apply when it next connects")).toBeHidden();
});

test("says when a light doesn't exist", async ({ page }) => {
    for (const id of ["999", "abc"]) {
        await page.goto(`/devices/${id}`);
        await expect(page.getByRole("heading", { name: "Light not found" })).toBeVisible();
        await expect(page.getByRole("link", { name: "Back to all lights" })).toBeVisible();
    }
});

test("opens a light whose stored look doesn't fit its mode", async ({ page }) => {
    await seedLight({ mode: 2, parameter: "255,200,0", effects: { create: [{ name: "Ocean" }] } });
    await page.goto("/devices/1");
    await expect(page.getByRole("button", { name: "Ocean" })).toHaveAttribute("aria-pressed", "true");
});

test("fits a small phone with long names", async ({ page }) => {
    const { id } = await seedPlug({ mqttPrefix: "x" });
    await seedLight({ id: 1, name: "W".repeat(80), plugId: id, mode: 1, parameter: "1,2,3,0|4,5,6,100" });
    await seedLight({ id: 2, name: "M".repeat(80), plugId: id });
    await page.setViewportSize({ width: 360, height: 700 });
    await page.goto("/devices/1");
    await expect(page.getByRole("tab").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});
