# Smarthome Redesign and Shelly Plug Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the smarthome UI and let Shelly plugs switch the power of one or more ESP lights, with looks restored when power returns.

**Architecture:** One MQTT client per server process turns ESP and Shelly messages into database state, in order. API routes validate, publish and wait for confirmation. The browser polls a single `GET /api/state` that already contains each light's computed state, and every screen renders from it.

**Tech Stack:** Next.js 16, React 19, Tailwind 3, SWR, Prisma 5 with PostgreSQL, MQTT.js. New dev dependencies: Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-28-smarthome-redesign-design.md`

## Global Constraints

- Never edit or commit `.env`, and never run anything against the database it names. Stage files by explicit path, never `git add -A` or `git add .`.
- Never change anything in `D:\Dokumente\PlatformIO\Projects`.
- ESP topics: `/device/<id>/register`, `/device/<id>/status` (in), `/device/<id>/set` (out). `parameter`: color `r,g,b`; gradient `r,g,b,pos|...`; effect `index?speed`. All integers.
- Gradients sent to a light have 2 to 5 stops, the first at 0 and the last at 100.
- A message to a light, including its topic and MQTT header, stays under 256 bytes.
- Shelly topics: publish `on`, `off`, `status_update` to `<prefix>/command/switch:0`; subscribe to `+/online` and `+/status/switch:0`. Never send `toggle`.
- Opening a screen never publishes anything.
- The site uses relative URLs only.
- Migrations only add.
- UI copy is English with American spelling ("Color"). Light is the only color in the UI; everything else is neutral and follows the device's light or dark setting.
- Works from 360px wide, by keyboard, and with reduced motion.

## Review Focus

1. **A new light registers mid-effect.** The firmware always reports `parameter: "255,200,0"`, even with `mode: 2`. The light must be stored and shown with a valid look, not crash its page. (Tasks 1, 3)
2. **The switch is pressed twice quickly.** The second press does nothing while the first is pending. (Task 8)
3. **The site itself becomes unreachable while a page is open**, such as a phone leaving Wi-Fi. The last state stays visible but dimmed and disabled, with a message, and recovers by itself. (Task 7)
4. **A scene refers to a light or plug that was deleted.** Activation applies the rest without an error. (Task 6)
5. **Long names without spaces at 360px.** Names truncate or wrap; the page never scrolls sideways. (Task 8)

## File Structure

| File | Responsibility |
|---|---|
| `prisma/schema.prisma`, `prisma/migrations/20261228120000_plugs/` | `Plug`, `ScenePlug`, `Device.plugId`, `Device.registeredAt` |
| `src/db/data.ts` | Shared types, safe to import in the browser |
| `src/lib/look.ts` | Parse, normalize and render looks (pure) |
| `src/lib/home.ts` | Light state, grouping, summary text, scene plug targets (pure) |
| `src/lib/outbound.ts` | Build ESP and Shelly messages (pure) |
| `src/lib/messages.ts` | Turn incoming MQTT messages into database state |
| `src/lib/mqtt.ts` | The MQTT client |
| `src/lib/control.ts` | Switch a plug, change a look, activate a scene |
| `src/lib/validation.ts` | Request parsing and error responses |
| `src/instrumentation.ts` | Start the MQTT client with the server |
| `src/app/api/state/route.ts` | Everything the browser needs |
| `src/app/api/plug/{addPlug,updatePlug,deletePlug,setPower}/route.ts` | Plug actions |
| `src/lib/useHome.ts` | Browser state and actions |
| `src/components/*` | One component per file, listed in Tasks 7 to 11 |
| `tests/unit`, `tests/integration`, `tests/e2e`, `tests/sim`, `tests/helpers.ts` | Tests, and simulated ESP and Shelly |

---

### Task 1: Looks and test runner

**Files:**
- Modify: `package.json`, `src/db/data.ts`
- Create: `vitest.config.mts`, `src/lib/look.ts`
- Test: `tests/unit/look.test.ts`

**Interfaces:**
- Produces, in `src/db/data.ts` (delete its `fs` import): `enum Mode { Color, Gradient, Effect }` (unchanged) and `interface Look { mode: Mode; parameter: string; brightness: number }`
- Produces, in `src/lib/look.ts`:
  - `type Rgb = { r: number; g: number; b: number }`, `type Stop = Rgb & { pos: number }`
  - `parseColor(parameter: string): Rgb`, `formatColor(c: Rgb): string`
  - `parseGradient(parameter: string): Stop[]`, `formatGradient(stops: Stop[]): string`
  - `parseEffect(parameter: string): { index: number; speed: number }`, `formatEffect(index: number, speed: number): string`
  - `normalizeParameter(mode: Mode, parameter: string): string`
  - `lookBackground(look: Look): string`, a CSS `background` value

- [ ] **Step 1: Install Vitest and configure it**

Run `npm install -D vitest`. In `vitest.config.mts`, define two projects: `unit` (`tests/unit/**/*.test.ts`) and `integration` (`tests/integration/**/*.test.ts`, `fileParallelism: false`). Alias `@lib/`, `@db/`, `@components/` and `@app/` to the matching `src/` folders. Scripts: `"test": "vitest run --project unit"`, `"test:integration": "vitest run --project integration"`.

- [ ] **Step 2: Write the failing tests**

```ts
import { describe, expect, it } from "vitest";
import { Mode } from "@db/data";
import { formatGradient, lookBackground, normalizeParameter, parseEffect } from "@lib/look";

describe("normalizeParameter", () => {
  it.each([
    [Mode.Color, "1,2,3", "1,2,3"],
    [Mode.Effect, "4?200", "4?200"],
    [Mode.Gradient, "255,0,0,0|0,255,0,100", "255,0,0,0|0,255,0,100"],
    // ends are pinned to 0 and 100
    [Mode.Gradient, "255,0,0,10|0,255,0,80", "255,0,0,0|0,255,0,100"],
    // sorted by position
    [Mode.Gradient, "0,255,0,100|255,0,0,0", "255,0,0,0|0,255,0,100"],
    // more than five stops: keep the first four and the last
    [Mode.Gradient, "1,0,0,0|2,0,0,20|3,0,0,40|4,0,0,60|5,0,0,80|6,0,0,100",
      "1,0,0,0|2,0,0,20|3,0,0,40|4,0,0,60|6,0,0,100"],
    // one stop becomes a flat gradient
    [Mode.Gradient, "9,9,9,50", "9,9,9,0|9,9,9,100"],
    // a parameter that belongs to another mode falls back to the default
    [Mode.Effect, "255,200,0", "0?128"],
    [Mode.Gradient, "255,200,0", "255,200,0,0|255,0,80,100"],
    [Mode.Color, "0?128", "255,200,0"],
  ])("mode %s: %s -> %s", (mode, input, expected) => {
    expect(normalizeParameter(mode, input)).toBe(expected);
  });
});

it("rounds positions when formatting", () => {
  expect(formatGradient([{ r: 1, g: 2, b: 3, pos: 0 }, { r: 4, g: 5, b: 6, pos: 33.4 }, { r: 7, g: 8, b: 9, pos: 100 }]))
    .toBe("1,2,3,0|4,5,6,33|7,8,9,100");
});

it("reads the saved effect and speed", () => {
  expect(parseEffect("7?90")).toEqual({ index: 7, speed: 90 });
});

it("renders backgrounds", () => {
  expect(lookBackground({ mode: Mode.Color, parameter: "1,2,3", brightness: 9 })).toBe("rgb(1 2 3)");
  expect(lookBackground({ mode: Mode.Gradient, parameter: "1,2,3,0|4,5,6,100", brightness: 9 }))
    .toBe("linear-gradient(90deg, rgb(1 2 3) 0%, rgb(4 5 6) 100%)");
});
```

- [ ] **Step 3: Run `npm test`.** Expected: FAIL, `@lib/look` not found.
- [ ] **Step 4: Implement `src/lib/look.ts`.** The `parse*` functions return the defaults shown in the tests when the input doesn't match their format. `lookBackground` for effects returns one fixed multicolor `linear-gradient(90deg, ...)`.
- [ ] **Step 5: Run `npm test`.** Expected: PASS.
- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json vitest.config.mts src/db/data.ts src/lib/look.ts tests/unit/look.test.ts
git commit -m "Add look parsing and a test runner"
```

---

### Task 2: Plug data model and light state

**Files:**
- Modify: `prisma/schema.prisma`, `src/db/data.ts`
- Create: `prisma/migrations/20261228120000_plugs/migration.sql`, `docker-compose.test.yml`, `tests/mosquitto.conf`, `tests/integration/setup.ts`, `tests/helpers.ts`, `src/lib/home.ts`
- Test: `tests/unit/home.test.ts`

**Interfaces:**
- Produces, Prisma:
  - `Plug { id Int autoincrement; name String; mqttPrefix String @unique; on Boolean?; online Boolean @default(false); power Float?; onSince DateTime?; devices Device[]; scenes ScenePlug[] }`
  - `ScenePlug { id Int autoincrement; sceneId Int; plugId Int; on Boolean; @@unique([sceneId, plugId]) }`, both relations `onDelete: Cascade`
  - `Device.plugId Int?` with `onDelete: SetNull`, and `Device.registeredAt DateTime?`
- Produces, in `src/db/data.ts` (replacing `IDevice` and `IScene` once nothing uses them, in Task 12):

```ts
export type LightState = "on" | "off" | "starting" | "offline" | "unreachable";
export interface Light extends Look { id: number; type: number; name: string; effects: string[]; plugId: number | null; state: LightState }
export interface PlugInfo { id: number; name: string; mqttPrefix: string; on: boolean | null; online: boolean; power: number | null }
export interface SceneInfo { id: number; name: string; looks: Look[] }
export interface HomeState { connected: boolean; lights: Light[]; plugs: PlugInfo[]; scenes: SceneInfo[] }
```

- Produces, in `src/lib/home.ts`:
  - `lightState(connected: boolean, plug: { online: boolean; on: boolean | null; onSince: Date | null } | null, now: Date): LightState`
  - `groupLights(state: HomeState): { plug: PlugInfo | null; lights: Light[] }[]`: plugs by name, then each light without a plug as its own group, by name
  - `summary(lights: Light[]): string`
  - `sceneTargets(recorded: { plugId: number; on: boolean }[], sceneLights: { plugId: number | null }[]): Map<number, boolean>`
- Produces, in `tests/helpers.ts`: `resetDb()`, `seedLight(over?)`, `seedPlug(over?)`, `until(check: () => Promise<boolean> | boolean, ms = 2000)`

- [ ] **Step 1: Write the failing tests**

```ts
const now = new Date("2026-01-01T12:00:00Z");
const ago = (s: number) => new Date(now.getTime() - s * 1000);
const plug = (over = {}) => ({ online: true, on: true, onSince: ago(5), ...over });

it.each([
  ["plug offline wins", true, plug({ online: false }), "unreachable"],
  ["plug has never reported", true, plug({ on: null }), "unreachable"],
  ["plug off", true, plug({ on: false }), "off"],
  ["powered and connected", true, plug(), "on"],
  ["booting", false, plug({ onSince: ago(29) }), "starting"],
  ["did not come back", false, plug({ onSince: ago(31) }), "offline"],
  ["no plug, connected", true, null, "on"],
  ["no plug, not connected", false, null, "offline"],
])("%s", (_name, connected, p, expected) => {
  expect(lightState(connected, p, now)).toBe(expected);
});

it("counts connected lights with brightness as on", () => {
  // light(state, brightness) builds a Light
  expect(summary([light("on", 200), light("on", 0), light("off", 200)])).toBe("1 of 3 lights on");
  expect(summary([])).toBe("No lights yet");
});

it("uses recorded plug states and powers unrecorded plugs that feed the scene's lights", () => {
  expect(sceneTargets([{ plugId: 1, on: false }], [{ plugId: 1 }, { plugId: 2 }, { plugId: null }]))
    .toEqual(new Map([[1, false], [2, true]]));
});
```

Also test `groupLights` with one two-light plug, one empty plug and one light without a plug: three groups, in that order.

- [ ] **Step 2: Run `npm test`.** Expected: FAIL, `@lib/home` not found.
- [ ] **Step 3: Implement `src/lib/home.ts` and the types.** Run `npm test`. Expected: PASS.
- [ ] **Step 4: Add the test services.** `docker-compose.test.yml` (project name `smarthome-test`): `postgres:16` on host port `55432` (user and password `test`, database `smarthome_test`, tmpfs data) and `eclipse-mosquitto:2` on `51883`, with `tests/mosquitto.conf` containing `listener 1883` and `allow_anonymous true`.
- [ ] **Step 5: Change the schema and write the migration.** Generate the SQL without a database: `npx prisma migrate diff --from-schema-datamodel <copy of the committed schema> --to-schema-datamodel prisma/schema.prisma --script`. Expected: only `CREATE TABLE`, `ADD COLUMN`, `CREATE UNIQUE INDEX` and `ADD CONSTRAINT`.
- [ ] **Step 6: Check it against old data**

Start the services with `docker compose -f docker-compose.test.yml up -d --wait`. Apply the two old `migration.sql` files with `docker compose -f docker-compose.test.yml exec -T <postgres service> psql`, insert one device, one scene and one `DeviceData` row, then apply the new file. Expected: no errors, all three rows still there, `plugId` null. Recreate the containers afterwards.

- [ ] **Step 7: Add the integration setup.** `tests/integration/setup.ts` is the project's Vitest `globalSetup`: it runs `npx prisma migrate deploy` with `DATABASE_URL=postgresql://test:test@localhost:55432/smarthome_test`. The integration project's `env` sets the same `DATABASE_URL` and `MQTT_URL=mqtt://localhost:51883`. `resetDb()` throws unless `DATABASE_URL` contains `localhost:55432`.
- [ ] **Step 8: Run `npx prisma generate` and `npx tsc --noEmit`.** Expected: no errors.
- [ ] **Step 9: Commit** the files above: `git commit -m "Add plugs to the data model"`

---

### Task 3: MQTT client and incoming messages

**Files:**
- Create: `src/lib/outbound.ts`, `src/lib/messages.ts`, `src/instrumentation.ts`, `tests/sim/esp.ts`, `tests/sim/shelly.ts`
- Modify: `src/lib/mqtt.ts`, and `setData/route.ts` and `activateScene/route.ts` for the new client accessor
- Test: `tests/unit/outbound.test.ts`, `tests/integration/messages.test.ts`

**Interfaces:**
- Consumes: `normalizeParameter`, `Look`, the Prisma models
- Produces, in `src/lib/outbound.ts`:
  - `type Message = { topic: string; payload: string }`
  - `lookMessage(d: Look & { id: number; type: number; name: string; status: number }): Message`: keys in order `id, type, name, status, mode, parameter, brightness, effects`, with `effects: []`
  - `sceneMessage(id: number, look: Look, fadeTime: number, dimmerFadeTime: number): Message`: keys `brightness, mode, parameter, fadeRate, dimmerFadeRate`
  - `plugMessage(prefix: string, command: "on" | "off" | "status_update"): Message`
- Produces, in `src/lib/messages.ts`: `type Publish = (m: Message) => void`, `handleMessage(topic: string, payload: string, publish: Publish): Promise<void>`, `handleConnect(subscribe: () => Promise<void>, publish: Publish): Promise<void>`
- Produces, in `src/lib/mqtt.ts`: `getMqtt(): MqttClient`, `isConnected(): boolean`, `publish(m: Message): void` (throws `BrokerDownError` when disconnected), `class BrokerDownError extends Error`
- Produces, simulators:
  - `class FakeEsp(id, { type, name, effects })` with `connect()`, `losePower(lateWillMs = 0)`, `received: object[]`
  - `class FakeShelly(prefix)` with `connect()`, `pressButton()`, `disconnect()`, `ignoreCommands: boolean`, `reportsChanges: boolean`, `commands: string[]`

- [ ] **Step 1: Write the failing unit tests**

```ts
it("keeps the payload the firmware expects", () => {
  expect(lookMessage({ id: 4, type: 0, name: "LED Rope", status: 1, mode: 0, parameter: "1,2,3", brightness: 80 })).toEqual({
    topic: "/device/4/set",
    payload: '{"id":4,"type":0,"name":"LED Rope","status":1,"mode":0,"parameter":"1,2,3","brightness":80,"effects":[]}',
  });
});

it("stays under the 256-byte packet limit by shortening the name", () => {
  const stops = Array.from({ length: 5 }, (_, i) => `255,255,255,${i * 25}`).join("|");
  const m = lookMessage({ id: 2147483647, type: 0, name: "ä".repeat(200), status: 1, mode: 1, parameter: stops, brightness: 255 });
  expect(Buffer.byteLength(m.topic) + Buffer.byteLength(m.payload) + 7).toBeLessThan(256);
  expect(JSON.parse(m.payload).parameter).toBe(stops);
});

it("corrects gradients on the way out", () => {
  const look = { mode: 1, parameter: "255,0,0,10|0,255,0,80", brightness: 1 };
  expect(JSON.parse(sceneMessage(1, look, 10, 5).payload)).toEqual(
    { brightness: 1, mode: 1, parameter: "255,0,0,0|0,255,0,100", fadeRate: 10, dimmerFadeRate: 5 });
});

it("addresses the plug's switch", () => {
  expect(plugMessage("desk", "on")).toEqual({ topic: "desk/command/switch:0", payload: "on" });
});
```

- [ ] **Step 2: Implement `outbound.ts`.** Run `npm test`. Expected: PASS.
- [ ] **Step 3: Write the failing integration tests.** Call `handleMessage` directly with a `publish` that records, after `resetDb()`. One test per line:
  - Register with id 12 creates light 12; a later `/device/12/status` of `0`, more than 30 seconds after `registeredAt`, changes light 12 and not light 1.
  - A new light registering with `mode: 2, parameter: "255,200,0"` is stored with `parameter` `0?128`, and nothing is published.
  - A known light registering keeps its saved look, gets `status` 1, and publishes exactly `lookMessage` of the saved look to `/device/<id>/set`.
  - `status` `0` within 30 seconds of `registeredAt` is ignored; after 31 seconds it sets `status` 0.
  - `desk/status/switch:0` with `{"id":0,"output":true,"apower":12.4}` sets `online`, `on`, `power` 12.4 and `onSince`; a second identical message leaves `onSince` unchanged.
  - `output: false` sets `on` false and sets `status` 0 for both lights on that plug, but not for a light on another plug.
  - `desk/online` with `false` sets `online` false and keeps `on`.
  - A message for an unknown prefix, or a status without a boolean `output`, changes nothing and doesn't throw.
  - `handleConnect` marks every plug offline, then subscribes, then publishes `status_update` to each, in that order.
- [ ] **Step 4: Run `npm run test:integration`.** Expected: FAIL.
- [ ] **Step 5: Implement `messages.ts` and `mqtt.ts`**

`getMqtt()` stores the client on `globalThis` in every environment. Read `MQTT_URL`, `MQTT_USER` and `MQTT_PASSWORD`, defaulting to the values now in the file. Options: `resubscribe: false`, `queueQoSZero: false`, 4 second connect timeout. Subscribe to `/device/+/register`, `/device/+/status`, `+/online` and `+/status/switch:0`. Process connects and messages through one promise chain that logs errors and continues. `src/instrumentation.ts` exports `register()`, which imports `mqtt.ts` and calls `getMqtt()` only when `NEXT_RUNTIME === "nodejs"`.

- [ ] **Step 6: Write the simulators and a broker test**

`FakeEsp` copies the firmware: random client id, 15 second keepalive, last will `0` on its status topic (QoS 0, not retained), subscribe to `/device/<id>/#`, then publish `register`; it publishes nothing else. `losePower(lateWillMs)` drops the connection so that the will isn't published by the broker, and publishes the `0` itself from a helper client after `lateWillMs`. `FakeShelly` publishes `<prefix>/online` and answers commands with a `status/switch:0` message, unretained.

Tests against the real broker, using `getMqtt()`:
  - ESP connects, its saved look arrives in `received`.
  - ESP loses power, reconnects at once, and the late `0` arrives 500 ms later: the light stays `status` 1.
  - A malformed register payload followed by a valid one: the valid one is processed.

- [ ] **Step 7: Run both test commands.** Expected: PASS.
- [ ] **Step 8: Commit** the files above: `git commit -m "Track lights and Shelly plugs over MQTT"`

---

### Task 4: Plug API

**Files:**
- Create: `src/lib/control.ts`, `src/app/api/plug/addPlug/route.ts`, `src/app/api/plug/updatePlug/route.ts`, `src/app/api/plug/deletePlug/route.ts`, `src/app/api/plug/setPower/route.ts`
- Modify: `src/lib/validation.ts`
- Test: `tests/integration/plug.test.ts`

**Interfaces:**
- Consumes: `publish`, `isConnected`, `BrokerDownError`, `plugMessage`
- Produces, in `validation.ts`: `class HttpError extends Error { constructor(readonly status: number, message: string) }`; `ValidationError` extends it with 400; `withValidation` maps `HttpError` to its status, and `BrokerDownError` to 503 `No connection to the lights`; `parsePlug(request): Promise<{ name: string; mqttPrefix: string; deviceIds: number[] }>`; `parsePlugUpdate(request)`, the same plus `id`; `parsePower(request): Promise<{ id: number; on: boolean }>`
- Produces, in `control.ts`: `switchPlug(plug: { id: number; mqttPrefix: string }, on: boolean): Promise<boolean>`, true once the plug reports the state

- [ ] **Step 1: Write the failing tests.** Call the exported `POST` handlers with a `Request`, using the real broker and `FakeShelly`:

| Case | Expected |
|---|---|
| `setPower` on, plug answers | 200, `Plug.on` true, `commands` is `["on", "status_update"]` after the initial `status_update` |
| `setPower`, plug answers only to `status_update` (`reportsChanges = false`) | 200 |
| `setPower`, `ignoreCommands = true` | 504 `The plug didn't respond` after 3 seconds, `Plug.on` unchanged |
| `setPower`, plug offline | 409 `The plug is offline`, nothing published |
| `setPower`, unknown id | 404 |
| `setPower`, broker down (`vi.spyOn` on `isConnected`) | 503 `No connection to the lights` |
| `addPlug` with two lights and a connected `FakeShelly` | 200, both lights linked, plug online within 2 seconds |
| `addPlug` with a prefix in use | 409 `Another plug already uses this prefix` |
| `addPlug` with prefix `a/b`, `+`, `#` or empty | 400 |
| `addPlug` with an unknown light id | 400 |
| `updatePlug` with a changed prefix | `on`, `power`, `onSince` null and `online` false, then status requested from the new prefix |
| `updatePlug` with a light that is on another plug | the light moves |
| `deletePlug` | the plug's lights have `plugId` null, no power command published |

- [ ] **Step 2: Run `npm run test:integration`.** Expected: FAIL.
- [ ] **Step 3: Implement.** The prefix must match `^[A-Za-z0-9_.-]+$`, at most 300 characters; the name at most 100. `switchPlug` publishes the command, then `status_update`, then reads `Plug.on` every 100 ms for up to 3 seconds. `addPlug` and `updatePlug` work while the broker is down, and then skip the status request.
- [ ] **Step 4: Run it again.** Expected: PASS.
- [ ] **Step 5: Commit** the files above: `git commit -m "Add plug API"`

---

### Task 5: State API and look changes

**Files:**
- Create: `src/app/api/state/route.ts`
- Modify: `src/app/api/device/setData/route.ts`, `src/lib/validation.ts`, `src/lib/control.ts`
- Test: `tests/integration/state.test.ts`

**Interfaces:**
- Consumes: `lightState`, `lookMessage`, `HomeState`
- Produces: `GET /api/state` returning `HomeState`; `POST /api/device/setData` accepting `{ id, mode, parameter, brightness }`; `parseLookUpdate(request): Promise<Look & { id: number }>` replacing `parseDevice`; `changeLook(id: number, look: Look): Promise<void>` in `control.ts`

- [ ] **Step 1: Write the failing tests**
  - `GET /api/state` returns effects as names in id order, a computed `state` per light, scene looks, and `connected`. It publishes nothing.
  - A stored parameter that doesn't fit its mode is returned normalized.
  - `setData` saves the look and publishes `lookMessage` for a light without a plug, and for a light marked offline.
  - `setData` for a light whose plug is off saves and publishes nothing. When that light then registers, it receives the new look.
  - Broker down: 503, and the saved look is unchanged.
  - A gradient for a matrix (type 2): 400. A gradient with six stops: 400. An unknown id: 404.
- [ ] **Step 2: Run `npm run test:integration`.** Expected: FAIL.
- [ ] **Step 3: Implement.** Mark the state route `dynamic = "force-dynamic"`. In `changeLook`, check `isConnected()` before saving. Extra fields in the `setData` body are ignored, so the old page keeps working until Task 11.
- [ ] **Step 4: Run it again.** Expected: PASS.
- [ ] **Step 5: Commit** the files above: `git commit -m "Add state API and save looks for unpowered lights"`

---

### Task 6: Scenes with power

**Files:**
- Modify: `src/app/api/scene/setScene/route.ts`, `src/app/api/scene/activateScene/route.ts`, `src/lib/control.ts`
- Test: `tests/integration/scene.test.ts`

**Interfaces:**
- Consumes: `sceneTargets`, `sceneMessage`, `switchPlug`
- Produces: `activateScene(id: number): Promise<{ failedPlugs: string[] }>`; `POST /api/scene/activateScene` returns that JSON with 200

- [ ] **Step 1: Write the failing tests**
  - `setScene` records every light's look and each plug's last `on`, including an offline plug, and leaves out a plug whose `on` is null.
  - Activating a scene with plug A off and B on: A gets `off`, B gets `on`, A's lights get no look message but their look is saved, B's connected light gets `sceneMessage` with the scene's fades.
  - A light powered on by the scene connects a second later and receives its scene look.
  - A scene without `ScenePlug` rows turns on the plugs of its lights and leaves other plugs alone.
  - Plug A offline and plug B fine: 200, `failedPlugs: ["A"]`, B switched, all looks saved.
  - Broker down: 503, no look changed.
  - After deleting one of the scene's lights and one of its plugs, activation returns 200 and applies the rest.
  - Unknown scene: 404.
- [ ] **Step 2: Run `npm run test:integration`.** Expected: FAIL.
- [ ] **Step 3: Implement.** Order: check the broker, save all looks in one transaction, publish looks, switch plugs in parallel. Offline plugs count as failed without waiting. Remove the commented-out HTTP code.
- [ ] **Step 4: Run it again.** Expected: PASS.
- [ ] **Step 5: Commit** the files above: `git commit -m "Include plug power in scenes"`

---

### Task 7: Design foundation and browser state

**Files:**
- Modify: `styles/globals.css`, `tailwind.config.ts`, `src/app/layout.tsx`, `src/app/error.tsx`, `src/app/loading.tsx`, `src/app/not-found.tsx`
- Create: `src/lib/useHome.ts`, `src/components/{Header,ConnectionBanner,Toasts,Dialog,ConfirmDialog,Button,Slider,Switch,LightPreview}.tsx`, `playwright.config.ts`, `tests/e2e/fixtures.ts`
- Test: `tests/e2e/shell.spec.ts`

**Interfaces:**
- Produces:

```ts
// useHome.ts
export function useHome(): {
  state: HomeState | undefined; loading: boolean;
  usable: boolean; // the site answers and has a broker connection
  siteReachable: boolean;
  setLook(id: number, look: Look): Promise<void>;
  setPower(plugId: number, on: boolean): Promise<void>;
  isPending(plugId: number): boolean;
  call(path: string, body: unknown): Promise<Response | null>; // shows a toast and returns null on failure, refreshes after success
};
export function showToast(message: string): void; // Toasts.tsx
// components
Slider(props: { label: string; value: number; min: number; max: number; onCommit(value: number): void; onDrag?(value: number): void; disabled?: boolean; fill?: string })
Switch(props: { label: string; on: boolean; pending?: boolean; disabled?: boolean; onChange(on: boolean): void })
LightPreview(props: { type: number; look: Look; lit: boolean; size: "tile" | "large" })
Dialog(props: { title: string; onClose(): void; children: ReactNode })
ConfirmDialog(props: { title: string; body: string; action: string; onConfirm(): Promise<void>; onClose(): void })
```

- [ ] **Step 1: Set up the look**

Colors are CSS variables, exposed through Tailwind as `bg`, `panel`, `ink`, `muted`, `line`, `wall`, `danger`, and switched by `prefers-color-scheme`:

| | bg | panel | ink | muted | line | danger |
|---|---|---|---|---|---|---|
| Light | `#e6e8e6` | `#f7f8f7` | `#171a19` | `#59605d` | `#cdd2cf` | `#b3261e` |
| Dark | `#131514` | `#1e2120` | `#eef0ee` | `#9ba39f` | `#333836` | `#ff8a80` |

`wall` is `#101211` in both. Font: Hanken Grotesk through `next/font`. Primary buttons are `ink` on `bg`, inverted. Touch targets are at least 44px, and `:focus-visible` has a 2px `ink` outline. The header shows the existing `logo.png` and "Smarthome", which links home; page metadata title "Smarthome".

- [ ] **Step 2: Build `LightPreview`.** A dark wall with the fixture drawn in CSS: type 0 is a horizontal bar near the top with light falling below it, type 1 a hanging bulb, any other type a dot grid. The glow layer uses `lookBackground(look)` with a CSS mask and an opacity of `0.25 + 0.75 * brightness / 255`, or 0 when not lit or at brightness 0. No `filter: blur`.
- [ ] **Step 3: Build the controls.** `Slider` is a native range input that holds the dragged value locally and calls `onCommit` on the native `change` event only. `Switch` is a `button` with `role="switch"` and `aria-checked`; while pending it has `aria-busy` and ignores presses. `Dialog` uses the native `<dialog>` with `showModal()`.
- [ ] **Step 4: Build `useHome`.** SWR on `/api/state`, every 2.5 seconds. `setLook` updates optimistically and rolls back on failure. `setPower` isn't optimistic: it marks the plug pending until the request ends, then refreshes. Error toasts show the response's text, or "Can't reach the smarthome site" when the request itself fails.
- [ ] **Step 5: Set up Playwright and write the failing tests**

Run `npm install -D @playwright/test`; script `"test:e2e": "playwright test"`; one worker; use installed Chrome (`channel: "chrome"`). The web server is `next dev -p 3100` with the test `DATABASE_URL` and `MQTT_URL` from Task 2. `fixtures.ts` resets the database and provides `esp` and `shelly` factories that disconnect afterwards.

  - `/nope` shows "Page not found" and a link home.
  - With `/api/state` blocked by `page.route`, the banner reads "Can't reach the smarthome site"; unblocked, it disappears by itself.
  - With `connected: false`, the banner reads "No connection to the lights".

- [ ] **Step 6: Mount `Header`, `ConnectionBanner` and `Toasts` in the layout, and write the error, loading and not-found pages.** The error page has a "Try again" button.
- [ ] **Step 7: Run `npm run test:e2e` and `npx tsc --noEmit`.** Expected: PASS, no errors.
- [ ] **Step 8: Commit** the files above: `git commit -m "Add design foundation and shared controls"`

---

### Task 8: Main screen lights

**Files:**
- Modify: `src/app/page.tsx`
- Create: `src/components/{Home,Lights,PlugGroup,LightTile}.tsx`
- Test: `tests/e2e/lights.spec.ts`

**Interfaces:**
- Consumes: `useHome`, `groupLights`, `summary`, and the Task 7 components
- Produces: `Lights(props: { home: ReturnType<typeof useHome> })` with an `editing` state that Task 9 extends; `LightTile(props: { light: Light; plug?: PlugInfo; home; editing: boolean })`, where `plug` is passed only when the light is alone on it

State text on tiles: `on` shows the brightness in percent, or the effect's name first (`Ocean, 60%`); `off` "Off"; `starting` "Starting…"; `offline` "Offline"; `unreachable` "Plug unreachable".

- [ ] **Step 1: Write the failing tests**
  - Two lights on one plug share a frame with one switch; turning it off shows "Off" on both; turning it on shows "Starting…", then the brightness once the ESPs reconnect.
  - A light alone on its plug has the switch and "12 W" in its own tile; power isn't shown while the plug is off.
  - `shelly.pressButton()` shows up within 4 seconds.
  - With `ignoreCommands`, the switch is busy, then returns to its old position, with a toast "The plug didn't respond". A second click while busy sends no second command.
  - Offline plug: the switch is disabled and its lights show "Plug unreachable".
  - Moving a tile's brightness slider with the keyboard reaches the ESP, and a refresh during a drag doesn't move the thumb.
  - Loading the page publishes nothing to any light.
  - An 80-character name without spaces at 360px: `scrollWidth` equals `clientWidth` on the document.
  - No lights: the text "No lights yet. A light appears here when it connects."
- [ ] **Step 2: Run `npm run test:e2e`.** Expected: FAIL.
- [ ] **Step 3: Implement the layout from the spec's main screen sketch.** The `h1` is `summary(lights)`. Tiles sit in a grid of two columns on phones, filling at a minimum of 220px on wider screens. The preview and name link to `/devices/<id>`; the switch and slider sit outside the link. Previews are lit only in state `on`. When `home.usable` is false, dim the content and disable its controls. Show skeleton tiles while loading.
- [ ] **Step 4: Run it again.** Expected: PASS.
- [ ] **Step 5: Commit** the files above: `git commit -m "Redesign the main screen"`

---

### Task 9: Managing plugs and lights

**Files:**
- Create: `src/components/PlugDialog.tsx`
- Modify: `src/components/Lights.tsx`, `src/components/PlugGroup.tsx`, `src/components/LightTile.tsx`
- Test: `tests/e2e/plugs.spec.ts`

**Interfaces:**
- Consumes: the plug routes, `Dialog`, `ConfirmDialog`
- Produces: `PlugDialog(props: { plug?: PlugInfo; lights: Light[]; plugs: PlugInfo[]; home; onClose(): void })`; without `plug` it adds one

Setup steps shown when adding:

1. Open the plug's web page and go to Settings, then MQTT.
2. Turn on MQTT. Enter the address, user name and password of the MQTT broker your lights use.
3. Leave the topic prefix as it is, and turn on generic status updates over MQTT.
4. Save, restart the plug, then copy its topic prefix into the field below.

- [ ] **Step 1: Write the failing tests**
  - Adding a plug with two ticked lights shows them in one frame.
  - A prefix already in use shows "Another plug already uses this prefix" and keeps the dialog open with its values.
  - A light on another plug is labeled "Now on Desk plug" and moves when ticked.
  - In edit mode, a plug can be renamed and deleted. Deleting asks "Delete Desk plug? Its lights stay, but can't be switched from here." and keeps the lights.
  - Deleting a light asks "Delete LED Rope? It comes back the next time it connects." and removes it. Cancel and Escape do nothing.
- [ ] **Step 2: Run `npm run test:e2e`.** Expected: FAIL.
- [ ] **Step 3: Implement.** "Add plug" and "Edit" sit in the Lights heading row; "Edit" reads "Done" while active.
- [ ] **Step 4: Run it again.** Expected: PASS.
- [ ] **Step 5: Commit** the files above: `git commit -m "Add plug management"`

---

### Task 10: Scenes on the main screen

**Files:**
- Create: `src/components/ScenesBar.tsx`, `src/components/SceneDialog.tsx`
- Modify: `src/components/Home.tsx`
- Test: `tests/e2e/scenes.spec.ts`

**Interfaces:**
- Consumes: the scene routes, `lookBackground`, `Slider`, `Dialog`, `ConfirmDialog`
- Produces: `ScenesBar(props: { home })`, `SceneDialog(props: { home; onClose(): void })`

- [ ] **Step 1: Write the failing tests**
  - Saving "Movie" with one plug off, changing everything, then pressing "Movie" restores the looks and the plug.
  - The fade values reach the ESP as `fadeRate` and `dimmerFadeRate`.
  - With one plug offline, a toast reads "Movie is on, but Desk plug didn't respond".
  - An empty name can't be saved. Deleting asks "Delete Movie?".
- [ ] **Step 2: Run `npm run test:e2e`.** Expected: FAIL.
- [ ] **Step 3: Implement.** Scenes sit above the lights in a wrapping row of buttons, each with one small swatch per look. The dialog has the name, "Color fade" (1 to 100) and "Brightness fade" (1 to 50), both labeled "Instant" at the left and "Slow" at the right, starting at 1. A scene button is busy while its request runs.
- [ ] **Step 4: Run it again.** Expected: PASS.
- [ ] **Step 5: Commit** the files above: `git commit -m "Redesign scenes"`

---

### Task 11: Light page

**Files:**
- Modify: `src/app/devices/[id]/page.tsx`, `package.json`, `src/lib/look.ts`
- Create: `src/components/{LightPage,ColorControl,GradientEditor,EffectControl}.tsx`
- Test: `tests/unit/look.test.ts`, `tests/e2e/light.spec.ts`

**Interfaces:**
- Consumes: `useHome`, everything in `look.ts`, and the Task 7 components
- Produces: `ColorControl(props: { color: Rgb; onCommit(c: Rgb): void; disabled?: boolean })`; `GradientEditor(props: { parameter: string; onCommit(parameter: string): void; disabled?: boolean })`; `EffectControl(props: { effects: string[]; parameter: string; onCommit(parameter: string): void; disabled?: boolean })`; in `look.ts`, `colorAt(stops: Stop[], pos: number): Rgb`

- [ ] **Step 1: Write the failing tests**
  - Unit: `colorAt` of black at 0 and white at 100, at 50, is `{ r: 128, g: 128, b: 128 }`.
  - Opening a light in each of the three modes publishes nothing.
  - In effect mode with `4?90`, "Lava" is selected and speed is 90; changing the brightness sends `4?90` again.
  - Choosing a swatch sends `r,g,b`. Dragging the wheel sends one message, on release.
  - Gradient: adding stops stops at five; the end stops can't be moved or removed; arrow keys move a middle stop; the ESP receives a valid gradient. A matrix has no Gradient tab.
  - A light on a plug that is off shows "Changes apply when it next connects", stays editable, and gets the look after power on.
  - The switch names the others: "Also switches LED Matrix".
  - `/devices/999` shows "Light not found" and a link home.
  - A light stored with `mode: 2, parameter: "255,200,0"` opens.
- [ ] **Step 2: Run `npm test` and `npm run test:e2e`.** Expected: FAIL.
- [ ] **Step 3: Implement**

Run `npm install @uiw/color-convert` and `npm uninstall react-range react-gcolor-picker @uiw/react-color-swatch`. The page finds its light in `useHome().state`. Two columns from 900px: the large preview, name, state and switch on the left, controls on the right. Tabs use `role="tablist"` with arrow keys. Choosing a tab commits at once: the last parameter used in that mode during this visit, otherwise that mode's default. The Effect tab is hidden when a light has no effects.

`ColorControl` has the wheel at full value (brightness belongs to the slider), 12 swatches including white and warm white (`255,180,107`), and an `<input type="color">` labeled "Exact color". `GradientEditor` keeps its stops locally, and takes a new `parameter` only when it differs from its own last commit and nothing is being dragged. Pressing the bar adds a stop with `colorAt`. The preview follows a drag before release.

- [ ] **Step 4: Run them again.** Expected: PASS.
- [ ] **Step 5: Commit** the files above: `git commit -m "Redesign the light page"`

---

### Task 12: Cleanup and full check

**Files:**
- Delete: `src/components/{Devices,EffectCard,SceneCard,SceneForm,Scenes,SkeletonCard,SkeletonSceneCard,card}.tsx`, `src/components/navbar/`, `src/app/api/device/route.ts`, `src/app/api/device/getDevices/`, `src/app/api/scene/route.ts`, `public/assets/icons/`, `public/assets/img/{background.svg,background-blobs.svg,logo.jpg}`
- Modify: `src/db/data.ts` (remove `IDevice`, `IScene`), `src/lib/validation.ts` (remove unused parsers), `README.md`

- [ ] **Step 1: Delete the files.** `git grep -nE "192\.168\.1\.10|assets/icons|IDevice|IScene|react-range|gcolor" -- src styles package.json` prints nothing.
- [ ] **Step 2: Rewrite `README.md`:** what the site does, `MQTT_URL`, `MQTT_USER`, `MQTT_PASSWORD` and `DATABASE_URL`, the Shelly setup steps from Task 9, and how to run each test command.
- [ ] **Step 3: Run `npx tsc --noEmit`, `npm test`, `npm run test:integration`, `npm run test:e2e`, `npm run build`.** Expected: all pass.
- [ ] **Step 4: Check the production image**

Build the Docker image. Run it on a temporary Docker network with throwaway PostgreSQL (alias `postgres`, password `admin`, database `smarthome_db`) and Mosquitto (alias `mqtt-smarthome`) containers. Expected: migrations apply, the log shows an MQTT connection before any page is opened, and a simulated ESP and Shelly can be controlled from the page. Stop Mosquitto: the banner appears. Start it: the site recovers without a restart.

- [ ] **Step 5: Look at it.** Take screenshots of the main screen, light page (each tab), plug dialog and scene dialog at 360, 768 and 1280px, light and dark. Fix anything clipped, overlapping or hard to read.
- [ ] **Step 6: Remove the temporary containers, network and image, and commit** by explicit path: `git commit -m "Remove the old interface and document setup"`
- [ ] **Step 7: List for the owner what only real hardware can confirm:** the plug's MQTT settings and default prefix, whether 30 seconds is enough for each ESP to start, and each light restoring its look after a power cut.
