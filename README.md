# LUDO ROYALE

LUDO ROYALE Telegram Mini App / FastAPI service.

## Included in this build
- Responsive Persian home screen and working navigation/settings/help dialogs.
- Playable local four-player mode and a basic computer opponent.
- Dice turns, legal token selection, captures on non-safe squares, exact finish and win detection in the browser.
- Python rule engine with unit tests.
- Telegram `/start`, `/help`, `/about` handling and automatic webhook registration at service startup.

## Important release status
This build is **not yet the final online multiplayer release**. Private rooms, friends matchmaking, persistent player profiles, authoritative server-side live matches, reconnect handling, anti-cheat validation, and production database migration still need to be completed and tested before enabling online play. The UI intentionally explains that online play requires server setup rather than pretending that it is live.

## Render environment variables
- `BOT_TOKEN`: token from BotFather (keep secret).
- `WEB_APP_URL`: public HTTPS URL of this Render service, e.g. `https://your-service.onrender.com`.
- `BOT_WEBHOOK_SECRET`: random 32+ character secret using letters, digits, `_` or `-`.
- `DATABASE_URL`: currently the existing SQLite helper uses SQLite only. For production online rooms/profiles, migrate to managed PostgreSQL before release; Render's ephemeral filesystem is not durable.

When `BOT_TOKEN` is set, startup registers `https://<WEB_APP_URL>/telegram/webhook` with Telegram. The webhook secret must be set as well.

## Local checks
```bash
python -m pip install -r requirements.txt
python -m unittest discover -s tests -v
python -m compileall -q app
```

## Board engine update (LUDO ROYALE)

The board client is organized into three browser modules:

- `static/js/board-layout.js` — the 15×15 board path, four home lanes, start squares and safe-star positions.
- `static/js/game-engine.js` — deterministic turn, dice, movement, capture, exact-finish, consecutive-six and ranking rules.
- `static/js/app.js` — Canvas board rendering, player interface, local play and the basic bot opponent.

The board currently uses a custom Canvas renderer with layered gradients, highlights and shadows for a raised, 2.5D appearance. It does not yet use a real Three.js/WebGL 3D scene; `static/three.min.js` in the original archive was an empty placeholder and is not loaded by this board.

### Board rule tests

Run the client-engine tests with Node.js 22 or later:

```bash
node --test tests/test_game_engine.mjs
```

Run the Python rules tests with:

```bash
python -m unittest discover -s tests -p 'test_*.py' -v
```

The browser-side game engine and Python rules are tested separately. The Telegram Web App still needs a real-device integration test after deployment.
