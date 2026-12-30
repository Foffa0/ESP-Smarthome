# Smarthome

Controls the ESP lights at home: brightness, colors, gradients, effects and scenes. Shelly plugs
switch the power of one or more lights.

The lights and plugs talk to the site over an MQTT broker. A light appears on its own the first time
it connects. Whenever a light connects again, for example after its plug was switched on, the site
sends it the look that was last set.

## Settings

Set these as environment variables:

| Variable | Default | |
|---|---|---|
| `DATABASE_URL` | | PostgreSQL connection. The Docker image sets it itself in `docker-app.sh`. |
| `MQTT_URL` | `mqtt://mqtt-smarthome:1883` | Address of the MQTT broker |
| `MQTT_USER`, `MQTT_PASSWORD` | the values the lights use | Sign-in for the broker |

## Adding a Shelly plug

Made for the Shelly Plug M Gen3. The site shows these steps too, under "Add plug".

1. Open the plug's web page and go to Settings, then MQTT.
2. Turn on MQTT. Enter the address, user name and password of the MQTT broker your lights use.
3. Leave the topic prefix as it is, and turn on generic status updates over MQTT.
4. Save and restart the plug. Then choose "Add plug" on the site, enter the plug's topic prefix, and
   tick the lights it powers.

Without the generic status updates, switching from the site still works, but presses of the plug's own
button and the current power draw don't show up.

## Switching plugs with Shelly BLU buttons

For the BLU Wall Switch 4 ZB and the BLU RC Button 4 ZB. The plugs receive the button presses over
Bluetooth and switch each other directly, so the buttons work without this site or the MQTT broker.
The site shows the change because the plugs report it, which needs their generic status updates.

1. Give every plug a fixed IP address in the router.
2. Pick the plug closest to where the buttons are used. It has to stay plugged in, but it can be
   switched off. Open its web page and turn on Bluetooth.
3. On that page, open Components, press "+" next to the BTHome devices and start the scan. Then press
   any button of the switch 4 times, so that its LED flashes blue, and pick it from the list. Pressing
   5 times (purple LED) starts Zigbee pairing instead, which isn't used here.
4. On the same plug, add an action for a single push of one button that opens this address, with the
   IP address of the plug it should switch: `http://<plug IP>/rpc/Switch.Toggle?id=0`
5. Press the button and check that only that plug switches, and that the site follows.
6. Repeat step 4 for the other buttons, and steps 3 to 5 for the other switch.

These addresses don't work for plugs that have a password set on their web page.

## Development

```bash
npm install
npx prisma generate
npm run dev
```

Set `DATABASE_URL` and `MQTT_URL` to something reachable from your computer first.

### Tests

The integration and end-to-end tests simulate the lights and plugs. They need Docker, and use their own
database and broker, never the ones from `.env`. Run them one after the other, because they share both.
The end-to-end tests also need Google Chrome.

```bash
docker compose -f docker-compose.test.yml up -d --wait
npm test                  # logic only, needs no Docker
npm run test:integration  # API, database and MQTT
npm run test:e2e          # the site in a browser
docker compose -f docker-compose.test.yml down
```
