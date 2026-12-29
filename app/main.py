
from contextlib import asynccontextmanager

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.bot import main_menu, send_message
from app.config import settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield


app = FastAPI(
    title="LUDO ROYALE",
    version="0.2.0",
    lifespan=lifespan,
)

app.mount(
    "/static",
    StaticFiles(directory="static"),
    name="static",
)


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "app": "LUDO ROYALE",
        "version": app.version,
    }


@app.get("/")
async def home():
    return FileResponse("static/index.html")


@app.post("/telegram/webhook")
async def telegram_webhook(
    request: Request,
    x_telegram_bot_api_secret_token: str | None = Header(
        default=None
    ),
):
    # Verify Telegram webhook secret.
    if settings.bot_token:
        if not settings.bot_webhook_secret:
            raise HTTPException(
                status_code=503,
                detail="Webhook secret is not configured.",
            )

        if (
            x_telegram_bot_api_secret_token
            != settings.bot_webhook_secret
        ):
            raise HTTPException(
                status_code=403,
                detail="Invalid webhook secret.",
            )

    try:
        update = await request.json()
    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Invalid update data.",
        )

    message = (
        update.get("message")
        or update.get("edited_message")
        or {}
    )

    chat = message.get("chat") or {}
    chat_id = chat.get("id")

    text = (message.get("text") or "").strip()

    if not chat_id or not text:
        return {"ok": True}

    if text.startswith("/start"):
        await send_message(
            chat_id,
            "🎲 Welcome to LUDO ROYALE!\n\n"
            "Ready to play? Open the game using the button below.",
            main_menu(),
        )

    elif text == "ℹ️ About Game":
        await send_message(
            chat_id,
            "👑 LUDO ROYALE\n\n"
            "A modern 3D Ludo game.\n"
            "Play with friends or challenge the computer.\n\n"
            "More game features are coming soon.",
            main_menu(),
        )

    elif text == "📖 How to Play" or text == "/help":
        await send_message(
            chat_id,
            "📖 HOW TO PLAY LUDO ROYALE\n\n"
            "1. Open the game using the Play button.\n"
            "2. Choose a game mode.\n"
            "3. Roll the dice.\n"
            "4. Move your tokens around the board.\n"
            "5. Get all four tokens home to win!\n\n"
            "Good luck! 🎲",
            main_menu(),
        )

    return {"ok": True}
