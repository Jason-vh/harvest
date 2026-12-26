# Harvest

A Safari companion that reads a photo of your Catan board after each roll and announces who collects what.

## Run locally

Use Node 24.15+ LTS. In the project directory:

```sh
npm ci
npm run build
HOST=127.0.0.1 PORT=3131 npm start
```

Open http://127.0.0.1:3131 on the Mac. For development use `npm run dev`.

Set an OpenAI key in Settings or in the server’s environment (see .env.example). Photos are read by gpt-6.2-sol at medium reasoning through the Responses API.

## Voice

With an OpenAI key, Harvest uses gpt-4o-mini-tts. Settings → Announcer lets you preview Marin, Cedar or Coral, or select device speech to avoid voice API charges. The voice choice is saved locally. New AI announcements send the payout text to OpenAI. The numbers, the robber line and “Nobody collects” are recorded in `public/voice` as 24 kHz mono PCM, so they play at once. Payouts are spoken live and play as they stream in. The last 24 announcements are cached in tab memory; a failed request falls back to device speech.

## On iPhone

Safari needs a trusted HTTPS address for the live camera. An HTTP LAN IP isn't enough. For example, if both devices already use the same private Tailscale network and Serve is enabled, run this on the Mac in a second terminal:

```sh
tailscale serve --https=8443 http://127.0.0.1:3131
```

Open the printed HTTPS address in Safari on your phone. Stop the foreground proxy with Ctrl+C. Use only a trusted private network with access restricted to your devices. This prototype does not authenticate users: anyone with access can spend a configured server key. Do not use a public tunnel or deploy publicly as-is.

1. First try **Upload photo** with the full board and both dice visible. Tap **Scan** when ready. If prompted for a key, enter it and tap **Scan** again.
2. Tap **Start camera** and allow access. It opens in full screen and reconnects by itself after the phone locks. Hold the phone so the entire board and both dice are clearly visible.
3. Tap **Scan** after each roll, in normal or full-screen view. The photo is taken as you tap; once the screen freezes and says **Photo taken**, you can move the phone. Stop with × or tap **Replay** to hear a result again.

Only **Scan** sends the photo to OpenAI. One request returns the red and yellow dice and the buildings that touch a matching hex, using a strict schema. The dice arrive first, so the number is shown and called before the payouts. Busy boards can take 5–20 seconds. A scan gives up after 60 seconds. An unreadable die requires another scan. A building listed on a hex that does not match the dice is dropped and flagged. Each scan may incur charges. Entered keys pass through this server. Entered keys are never saved. When scan history is enabled, images and results persist as described below. Provider data policies apply.

The model reads the board afresh on every scan. TypeScript adds the dice, doubles cities and skips tiles blocked by the robber; it doesn't track bank shortages or validate the model against a saved board. A valid-looking misread can still be announced. A scan without two readable dice does not add a roll. Verify against your own board before relying on it.

## Inspect a scan

Expand **Last scan** above Roll history to inspect the JPEG sent to the provider, zoom to its actual pixels or save it. **Copy raw reply** copies the model’s JSON. A scan that fails validation still appears here without becoming a roll. Only the latest scan is held in tab memory; scanning again, closing the board or reloading clears it.

## Run on a server

Harvest ran on a private exe.dev VM behind its sign-in, which also provided HTTPS for the camera. To set that up again:

1. Copy the contents of `.output` to `/home/exedev/harvest` and install Node 24 at `/usr/local/bin/node`.
2. Install `deploy/harvest.service` in `/etc/systemd/system`, and optionally `deploy/history.conf` in `/etc/systemd/system/harvest.service.d`. Run `systemctl daemon-reload`, then `systemctl enable --now harvest`.
3. Install `deploy/harvest-key` in `/usr/local/sbin` and run `sudo harvest-key openai` to store the key in a root-only file.

## Private scan history

History is off unless HARVEST_HISTORY_DIR points to an existing private directory. The systemd drop-in `deploy/history.conf` sets it to `/var/lib/harvest`. Keep it outside the web root. The newest 20 completed scan attempts across all browsers are retained, including failed reads, original JPEGs and model replies. The oldest is deleted on insert. There is no time-based expiry.

The Scan history viewer and Delete saved scans use a browser-specific HTTP-only cookie. Clearing cookies loses browser access but does not erase the server's records, which its administrator can still read. Roll history and Last scan remain in memory and are separate from the archive.

## Tests

```sh
npm test
npm run check
npx playwright install chromium webkit
# With the app running on 127.0.0.1:3131
node tests/browser.mjs
IOS=1 node tests/browser.mjs
```

Browser checks use mocked vision responses. Chromium uses a synthetic video stream; WebKit checks the mobile upload flow. Neither needs a provider key.
