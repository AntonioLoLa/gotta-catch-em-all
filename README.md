# Gotta Catch 'Em All

[![CI](https://github.com/AntonioLoLa/gotta-catch-em-all/actions/workflows/ci.yml/badge.svg)](https://github.com/AntonioLoLa/gotta-catch-em-all/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Vue 3](https://img.shields.io/badge/vue-3-42b883.svg)](gotta-catch-em-all-FRONTEND/package.json)
[![Node 22](https://img.shields.io/badge/node-22-339933.svg)](gotta-catch-em-all-BACKEND/package.json)

**A tile-based 2D creature-catching web game in the style of the 90s handhelds. The client is
Vue 3 and the game rules run on an Express server.** Third-year university project.

![Gameplay: walking into tall grass, a wild Pidgey appears, it gets caught, then the Pokédex and the save menu](docs/gameplay.gif)

Walk around the map, step into the tall grass and wait. If you stay there for 4 seconds a wild
Pokémon jumps out. Throw a ball and hope it doesn't break free. Your position, facing direction
and Pokédex are saved on the server, so you pick up where you left off.

The browser only draws the game and sends input. The server decides **when** an encounter
happens and **whether** a capture succeeds. Both rules are written as JavaScript promises with
timeouts, and the client learns the result from the HTTP status code.

## Features

- Scrolling tile map with walls, bushes, paths and tall grass, and smooth movement in 4 directions.
- Random wild encounters: Pidgey or Rattata, plus a hidden **Unown** you get by reading the sign
  once you have seen two species.
- Battle screen with a capture animation that takes up to 3 ticks of 80 % each, so about 51 % of
  balls catch.
- Pokédex that tracks the Pokémon you have seen and caught.
- Start menu with Pokédex, Save and Exit. The game is saved server-side as JSON.
- Pixel-art text: every letter in the dialogs is rendered from sprite glyphs, not a font.
- Plays with the on-screen buttons **or the keyboard**.

### Controls

| Action | Keyboard | On screen |
|---|---|---|
| Move | Arrow keys / WASD | ↑ ↓ ← → |
| A (confirm, read sign) | `Z` / `Enter` | A |
| B (back) | `X` / `Backspace` | B |
| Menu | `Esc` / `M` | MENU |

## How it works

```
 Vue 3 client (browser)                         Express server (:8081)
 ──────────────────────                         ──────────────────────
 load game ───────────── GET  /initial_info ──▶ save.json, or a fresh game
 step into tall grass ── GET  /enter_grass ───▶ game.enterGrass()   ┐ held open
 step out of the grass ─ GET  /leave_grass ───▶ game.leaveGrass()   ┘ (long-poll)
        ◀── 200 left in time  |  400 after 4 s → wild encounter
 throw a ball ────────── GET  /capture ───────▶ game.capturePokemon()
        ◀── 200 caught        |  400 broke free
 read the sign ───────── GET  /my_status_code_is_unknown ──▶ 201 → Unown
 save ────────────────── POST /save ──────────▶ validated, written to save.json
```

**Tall grass as a long-poll.** `/enter_grass` does not answer straight away. The server creates
a promise that **rejects after 4 seconds**, which means an encounter, and keeps its `resolve`
function. If the player leaves the grass first, `/leave_grass` calls that `resolve` and cancels
the timer, so the pending `/enter_grass` request answers 200 and nothing happens. The rule lives
in one place, [`src/game.js`](gotta-catch-em-all-BACKEND/src/game.js), and the client only
reacts to the status code.

**Capture as a chain of promises.** Each tick waits 1 second and rolls `random() < 0.8`. A failed
roll rejects at once (the Pokémon broke free). Otherwise the next tick is chained. Three successes
resolve, so a capture takes 1 to 3 seconds and succeeds with probability 0.8³ ≈ 0.51.

**Client architecture.** The Vue components are split in two layers:
- `base_components/` draws: map, player, battle, menu, Pokédex and the button frame.
- `components/*Middleware.vue` holds the game state, reacts to input and talks to the API.

`App.vue` owns the shared state (position, direction, Pokédex, which screen is open) and passes
it down with `v-model`.

## Quickstart

Requires Node 18 or newer.

```bash
npm run setup   # install backend and frontend dependencies
npm run build   # build the client into gotta-catch-em-all-BACKEND/public
npm start       # http://localhost:8081
```

**Development with hot reload.** Run `npm start` in one terminal and `npm run dev` in another,
then open the URL Vite prints. The Vite dev server proxies the API calls to `:8081`.

**Docker:**

```bash
docker compose up --build   # http://localhost:8081, save kept in a named volume
```

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `8081` | HTTP port |
| `SAVE_FILE` | `gotta-catch-em-all-BACKEND/data/save.json` | Where the game is saved |
| `API_URL` | `http://localhost:8081` | Backend the Vite dev server proxies to |

## API

| Method | Path | Response |
|---|---|---|
| `GET` | `/initial_info` | `{x, y, direction, pokedex}`: the last save, or a new game |
| `GET` | `/enter_grass` | `200` if the player left the grass in time, `400` after 4 s (encounter) |
| `GET` | `/leave_grass` | `200`. Resolves a pending `/enter_grass` |
| `GET` | `/capture` | `200` caught, `400` broke free (1–3 s) |
| `POST` | `/save` | `200` saved, `400` invalid body. Body: `{x, y, direction, pokedex}` |
| `GET` | `/my_status_code_is_unknown` | `201`. Triggers the Unown encounter |

`pokedex` maps a Pokédex number to `true` (caught) or `false` (seen), for example
`{"16": true, "19": false}`.

## Testing

```bash
npm test
```

The backend tests use Node's built-in test runner (`node:test`), with no extra dependencies:

- **Game rules** (`test/game.test.js`): the grass promise rejects only after the timeout and
  resolves if the player leaves. A capture stops at the first failed tick. Over 2,000 seeded
  captures the success rate stays close to 0.8³. Timings and randomness are injected, so the tests
  run in milliseconds and give the same result every run.
- **HTTP API** (`test/server.test.js`): starts the app on a random port with a temporary save
  file. It checks every endpoint, the save and load round trip, and that malformed saves are
  rejected.

CI runs the tests, builds the client, then starts the server and checks that it serves both the
game and the API. It also builds the Docker image and runs the same check against the container.

## Project layout

```
.
├── gotta-catch-em-all-BACKEND/
│   ├── app.js               # entry point: reads env, starts the server
│   ├── src/game.js          # game rules: grass timeout and capture, as promises
│   ├── src/server.js        # Express app: API routes and static client
│   └── test/                # node:test suites for the rules and the API
├── gotta-catch-em-all-FRONTEND/
│   ├── src/App.vue          # shared game state, wires the screens together
│   ├── src/components/      # *Middleware.vue: state, input handling, API calls
│   ├── src/base_components/ # rendering: map, player, battle, menu, Pokédex, controls
│   ├── src/globals.js       # map layout and walkable tiles
│   └── src/assets/          # sprites, tiles and glyphs
├── docs/gameplay.gif
├── Dockerfile               # multi-stage: build the client, serve it with Express
├── docker-compose.yml
└── .github/workflows/ci.yml
```

## Tech stack

Vue 3 (Options API) · Vite · Node.js · Express · `node:test` · Docker · GitHub Actions

## Academic context

This was a third-year university assignment (2023–2024), built in a pair. The task was to make
a working browser game with a Vue client, write the server-side rules as promises and save the
game state on the server. I later cleaned it up for publication: I split the game rules from the
HTTP layer, added tests, keyboard controls, Docker and CI, and fixed a bug in the menu.

**What we learned**
- How to model time and chance on the server with promises: timeouts, cancelling a promise from
  outside it, and chaining recursive promises.
- Long-polling as a simple way for the server to tell the client that an event happened.
- Keeping state in one place in a Vue app and passing it through `v-model` across components.
- How making time and randomness injectable turns timing-dependent code into fast,
  deterministic tests.

## Limitations

- **One save slot per server.** There are no user accounts, so everyone who plays on the same
  server shares one save file.
- **The game rules are global to the server.** Two players in the grass at the same time would
  interfere with each other. This is fine for a single-player local game, not for a public server.
- **No client-side tests.** The tests cover the server rules and the API. The Vue components were
  checked by playing the game, not with automated tests.
- The map, the species and the encounter odds are fixed in code.

## License and disclaimer

The **source code** is released under the [MIT License](LICENSE).

The MIT license **does not cover** the Pokémon names, characters and sprites. Pokémon and all
related names and assets are © Nintendo / Creatures Inc. / GAME FREAK inc. / The Pokémon Company.
This is a non-commercial, fan-made educational project. It is not affiliated with, endorsed by or
sponsored by any of them.
