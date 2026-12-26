<img src="docs/images/island.webp" alt="An illustrated Catan island with both 8 tiles lit up">

# Harvest

We kept missing resources when playing Catan. A 9 comes up, there are four 9s on the board, and nobody spots that they had a settlement on one of them.

Harvest sorts that out. Take a photo of the board after each roll, and your phone calls the number and says who gets what:

> Nine! Orange gets 1 wood. Blue gets 1 brick. Brown gets 1 brick and 1 sheep. Red gets 1 brick.

<p align="center">
  <img src="docs/images/start.webp" width="31%" alt="The start screen, with buttons to start the camera or upload a photo">
  <img src="docs/images/photo-taken.webp" width="31%" alt="The frozen photo, with a message saying you can move your phone">
  <img src="docs/images/payouts.webp" width="31%" alt="The board with a roll of 9 and the payouts for four players">
</p>

## How it works

That roll, on our actual board:

<p align="center">
  <img src="docs/images/nines.webp" width="480" alt="A photo of the board with the dice circled and all four 9 tiles outlined">
</p>

The photo goes to OpenAI's `gpt-6.2-sol`, which reads the dice and lists every settlement and city touching a 9. The mountains at the bottom are a 9 too, but nobody has built there.

The model only reports what it sees. The rules are ordinary TypeScript: add the dice, count cities twice, skip the robber's tile. The number is a recording, so it plays as soon as the dice are read, and the payouts follow.

## Running it

You need Node 24 (24.15 or later) and an OpenAI API key.

```sh
npm ci
cp .env.example .env    # add your key
npm run build
HOST=127.0.0.1 PORT=3131 npm start
```

Open http://127.0.0.1:3131. You can also leave `.env` empty and paste a key into Settings, where it lasts until you reload.

On an iPhone, Safari only allows the camera over HTTPS. If your phone and computer share a Tailscale network, this is enough:

```sh
tailscale serve --https=8443 http://127.0.0.1:3131
```

Harvest has no login, so anyone who can open it can spend your API credit. Keep it on a private network. [Running it on a server](docs/server.md) covers a more permanent setup.

## Before you rely on it

It does get rolls wrong. In two tests on 15 photos from our own games, it got the dice and every payout right on 12 and 14 of them, and it announces a wrong answer as confidently as a right one. Shooting from directly above helps, because low angles hide the number tokens at the far side of the board.

It also slows down as the board fills up. Early in a game a scan usually takes a few seconds, but a busy board can take 5 to 20.

Each scan costs about 1.5 to 3 cents, plus a little for the voice. The photo only goes to OpenAI when you tap Scan.

You need one red die and one yellow die, because that's how it tells them apart.

## What we tried first

The first version had the phone mounted over the table, watching for the dice to stop moving. We ended up just taking a photo by hand.

The first model we used for the photos was small and quick, but it kept counting the dots on the sides of the dice as well as the top. Rewording the question didn't fix that, and zooming in on the dice only helped sometimes. A larger model did. We also tried a voice model that goes straight from photo to speech, which got all eight test photos wrong.

Two ideas for making it faster are still open: read the dice in a separate, quicker request, and remember the board between rolls, since the tiles never move.

## Tests

```sh
npm test
npm run check
```

The browser tests need the app running on port 3131. They use made-up replies, so they don't cost anything.

```sh
npx playwright install chromium webkit
node tests/browser.mjs
IOS=1 node tests/browser.mjs
```

---

Harvest is an unofficial hobby project. It isn't affiliated with or endorsed by Catan GmbH or Catan Studio.
