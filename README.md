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
