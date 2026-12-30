# Smarthome redesign and Shelly plug power control

Date: 2026-12-28
Status: draft, awaiting approval

Items marked **(my call)** were proposed by Claude and not explicitly decided by the owner.

## Intent

The owner wants a complete UI/UX overhaul of the smarthome site, and wants to turn the lights on and off from it. The lights are ESP-based LED strips, bulbs and matrices. Shelly Plug M Gen3 plugs sit upstream of them: a plug cuts power to the whole ESP and its LEDs. Some lights will share one plug.

Assumed purpose, stated to the owner and not corrected: quick everyday control at home, from a phone or a computer.

## Goals

- Replace every screen with one coherent, fast, phone-friendly design.
- Switch plugs on and off, with the site showing the state the plug actually reports.
- Treat "powered off" as a normal state, distinct from "offline".
- Restore each light's saved look when it gets power back.
- Let scenes include power.

## Non-goals

- Logins, timers, schedules, energy history.
- Plugs that power something other than ESP lights known to the site. A plug with no lights assigned is still allowed and switchable.
- ESP firmware changes.
- Configuring the plug's own settings from the site; the site shows the steps instead.

## Anti-goals

- The switch must never claim a state the plug has not confirmed.
- A light must never look broken just because its plug is off.
- Merely opening a screen must never send anything to a light.

## Constraints

- Existing stack: Next.js 16, React 19, Tailwind 3, SWR, Prisma 5 with PostgreSQL, MQTT.js, standalone Docker build.
- ESP firmware is not in this repo; it is in `D:\Dokumente\PlatformIO\Projects` and must not be changed. Its topics and payloads must stay exactly as they are:
  - `/device/<id>/register`, `/device/<id>/status` (inbound), `/device/<id>/set` (outbound).
  - `parameter` formats, all integers: color `r,g,b`; gradient `r,g,b,pos|r,g,b,pos|...`; effect `index?speed`.
  - Direct changes publish the full device object as today. Scene changes publish `brightness`, `mode`, `parameter`, `fadeRate`, `dimmerFadeRate` as today.
- Facts from the firmware of the four lights in use (1 LED Strip Monitor, 2 LED Matrix, 3 LED Strip Bett, 4 LED Rope):
  - On every broker connection, not only at boot, the light subscribes to its topics and then publishes `register`. A reply to `register` therefore reaches it.
  - The light never publishes status 1. Status 0 is its last will. Neither `register` nor status is retained.
  - The client id is empty, so each connection is a new session. After a quick power cycle, the old session's 0 can arrive after the new `register`. Keepalive is 15 seconds, so expect it up to about 23 seconds after power is lost.
  - Lights 1 to 3 use the MQTT library's default 256-byte packet limit and silently drop larger messages.
  - The strips and the rope handle at most 5 gradient stops. They force the first to position 0 and read past the end of memory if the last isn't at 100.
  - The matrix ignores gradients. Lights 3 and 4 ignore effect speed.
  - `fadeRate` and `dimmerFadeRate` are milliseconds per fade step, so higher is slower and 1 is instant.
  - The lights already keep part of their look through a power cut, but `register` always reports the color 255,200,0, not the real one.
- Existing data must survive. The migration only adds.
- `.env` has the owner's uncommitted change. Do not edit it, and do not run migrations against its database during development.

## Approaches

### How the switch works when lights share a plug

- **A. One switch per plug. Chosen by the owner.** The switch does exactly what the plug does. Trade-off: one light cannot be powered off separately; its brightness can be set to 0.
- **B. One switch per light, plug cut when all are off.** Separate control, but "off" has two meanings, and neighbors may flash when one light is turned on.

### Who restores a light's look after power returns

- **The site re-sends it when the light registers. Chosen (my call).** Needs no firmware change, and also delivers edits and scenes saved while the light was off.
- **Rely on the ESP's own memory.** It covers only part of the look and can't know about changes made while it had no power.

## Behavior

### Plugs

- A plug has a name, an MQTT prefix and a set of lights. A light belongs to at most one plug.
- Adding a plug asks for the name, the prefix and which lights it powers. All three can be edited later. The prefix must be unique, and may contain only letters, digits, `_`, `-` and `.` **(my call: this keeps it to one topic level)**.
- The dialog shows the setup steps for the Shelly: enable MQTT, enter the broker's address and credentials, leave the default topic prefix, enable generic status updates over MQTT, then copy the prefix into the site. The password is not displayed.
- Deleting a plug asks first. Its lights remain and behave as lights without a plug. Deleting does not switch the plug.

### Switching

- Pressing the switch sends an explicit on or off, never a toggle, then requests a status update.
- The switch shows a pending state until the plug reports the requested state. After 3 seconds without that report it returns to the last reported state and shows "The plug didn't respond" **(my call: 3 seconds)**.
- The switch is disabled while the plug is offline.
- If the broker is unreachable, the request fails immediately and nothing is queued, so a light can't switch unexpectedly later.
- Presses of the physical button appear on the site within about 3 seconds.

### Light states

For a light on a plug, evaluated in this order:

| Condition | Shown |
|---|---|
| Plug offline | Plug unreachable |
| Plug off | Off |
| Plug on, light connected | On, with its look |
| Plug on for under 30 seconds, light not connected | Starting… |
| Plug on longer, light not connected | Offline |

30 seconds is **my call**. While the site has no connection to the broker, none of this can be known: a banner says "No connection to the lights", controls are disabled, and the last known states are dimmed **(my call)**. A light without a plug shows On or Offline, as today.

When a plug reports off, its lights are marked not connected immediately, because the broker may take a while to notice the ESP has gone.

A status 0 arriving within 30 seconds of a light's `register` is ignored, because it belongs to the previous session.

Known limit: a light without a plug that connects or drops while the site itself is down shows its previous state until it next connects or drops. The firmware offers no way to ask.

### Editing and restoring looks

- Every light can be edited in any state while the site is connected to the broker. The look is saved, and also sent unless the plug is off. Without a broker connection the edit is rejected and the previous look restored **(my call)**.
- If a light isn't connected, the page says the change will apply when it next connects. Editing never turns a plug on.
- Whenever a known light registers, the site sends its saved look. This applies to every light, with or without a plug.
- A light registering for the first time keeps the look it reports, as today.
- Changes are sent when a slider or color control is released, not continuously, as today.

### Scenes

- Saving a scene records each light's look and each plug's last reported state, even if the plug is offline at that moment. A plug that has never reported is not recorded **(my call)**.
- A scene has the setting "Control plugs", which is off by default. The points about plugs below only apply when it is on. Otherwise a scene leaves all plugs alone, and lights without power get their look when they next start.
- Activating a scene switches its plugs, saves each light's look, and sends it with the scene's fades to lights whose plug isn't being turned off.
- Lights that are starting receive their look when they register, without a fade.
- Lights whose plug the scene turns off get their look saved but not sent.
- A plug not recorded in the scene is turned on if it powers any light in that scene, and otherwise left alone. This covers scenes saved before plugs were added.
- If some plugs are offline or don't confirm, the rest of the scene still applies, and a message names the plugs that failed.
- With the broker unreachable, activation fails and changes nothing.

## Screens

### Look

- Light is the only color. Backgrounds, text and controls are neutral, and follow the device's light or dark setting.
- Each light is drawn as its fixture (strip, bulb or matrix) against a dark wall, glowing in its real color or gradient at its brightness. The wall is dark in both themes so the glow reads.
- Effects have no known colors, so they use a fixed multicolor glow and show the effect's name.
- The existing logo stays, in the header. Drawing details, type and exact neutrals are left to the builder.

### Main screen

```
[logo] Smarthome

3 of 4 lights on

Scenes                                    [Edit]
[Movie] [Evening] [+ Save scene]

Lights                       [+ Add plug] [Edit]
┌─ Desk plug ─────────────── 18 W  [ON] ┐
│ ┌──────────────┐  ┌──────────────┐    │
│ │ ~ red glow ~ │  │ ~ blue glow ~│    │
│ │ Desk strip   │  │ Matrix       │    │
│ │ ───●─── 60%  │  │ ─────●─ 80%  │    │
│ └──────────────┘  └──────────────┘    │
└───────────────────────────────────────┘
┌──────────────┐  ┌──────────────┐
│ ~ warm glow ~│  │    (dark)    │
│ Shelf        │  │ Bulb         │
│ ───●─── 60%  │  │ Off          │
│ 6 W     [ON] │  │        [OFF] │
└──────────────┘  └──────────────┘
```

- A plug with two or more lights is a frame with one switch. A plug with one light merges into that light's tile. A plug with none is a small tile with its name and switch.
- A light counts as on when it is connected and its brightness is above 0.
- Power draw is shown per plug, only while on.
- Scene buttons show small swatches of the looks they contain.
- Saving a scene asks for a name, a color fade and a brightness fade. The fade sliders run from "Instant" to "Slow". If there are plugs, it also asks whether the scene controls them. All of this can be changed later.
- Edit mode offers deletion of scenes and lights, and editing or deletion of plugs. Deleting asks first.

### Light page

- A large preview, the state, the plug's switch if it has one (naming the other lights it affects), brightness, and Color, Gradient and Effect tabs.
- Color: wheel, preset swatches and an exact color picker.
- Gradient: a bar with 2 to 5 stops. The end stops are fixed at 0 and 100; stops between them can be dragged, added and removed, and every stop can be recolored. Not offered for matrices, as today.
- Effect: the light's effects and a speed slider, although lights 3 and 4 ignore speed. The saved effect and speed are shown, and changing brightness keeps them.

### Everywhere

- Loading, empty, error and not-found states; failed actions explain what went wrong and restore the previous value.
- Works from 360px wide to desktop, by keyboard, and with reduced motion.
- The site works at whatever address it is served from.

## Technical shape

- **Plug table:** name, unique MQTT prefix, reported on/off (unknown until first report), online, power in watts, and the time it last turned on. Lights get an optional link to a plug; deleting a plug clears it.
- **Scene plug table:** scene, plug and on/off.
- **Shelly topics:** publish `on`, `off` and `status_update` to `<prefix>/command/switch:0`. Subscribe to `+/online` and `+/status/switch:0`, ignoring unknown prefixes. In a status message, use `output` and `apower`. Any status message means the plug is online.
- **On connecting to the broker:** mark plugs offline, subscribe, then request status from each. Shelly's documentation doesn't say whether its messages are retained, so nothing depends on it.
- **MQTT client:** one per server process, started with the server instead of on first use. Messages are handled in order, and a bad message is logged without stopping later ones. Broker address and credentials can be set by environment variables, defaulting to today's values.
- **Gradients sent to a light:** always 2 to 5 stops, with the first at 0 and the last at 100. Looks already saved outside those limits are corrected when sent.
- **Message size:** every message to a light, including its topic, stays under 256 bytes.
- **Freshness:** the browser refreshes state every 2 to 3 seconds. A refresh never overwrites a control being dragged.

### Existing bugs fixed along the way

- Online/offline updates reach the wrong light when an id has more than one digit.
- Opening a light in color mode re-sends its color.
- Changing brightness during an effect resets the effect and its speed.
- Opening a light that doesn't exist crashes the page.
- Gradients can be sent with more than 5 stops or without a stop at 100, which the firmware mishandles.
- Effects are read without a fixed order, although their position is what gets sent to the ESP.

## Verification

- Run against temporary PostgreSQL and Mosquitto containers, with simulated ESPs (including an id of 10 or higher) and a simulated Shelly.
- Migrate a database that already contains lights and scenes.
- Simulated ESPs copy the real firmware: subscribe, then register; an unretained last will; a new client id each time; nothing published in reply.
- Exercise: a power cycle where the old session's 0 arrives late, saved gradients outside the limits, switching, physical button, no response, plug offline, broker down, two lights on one plug, restore on register, editing while off, and scenes both new and old.
- Confirm that opening pages publishes nothing.
- Production build, and screenshots at phone and desktop widths in both themes.
- Not covered: a real Shelly plug and real ESPs. The owner checks those.

## Left to the builder

File layout, component boundaries, API route shapes, exact visual details, and which now-unused packages and images to remove.
