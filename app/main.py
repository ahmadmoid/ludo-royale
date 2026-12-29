from contextlib import asynccontextmanager
from pathlib import Path

import httpx
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.bot import main_menu, send_message
from app.config import settings

BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = BASE_DIR / "static"


async def configure_telegram_webhook() -> None:
    """Register Telegram's webhook on startup when credentials are configured."""
    if not settings.bot_token:
        return
    if not settings.bot_webhook_secret:
        raise RuntimeError("BOT_WEBHOOK_SECRET is required when BOT_TOKEN is set")
    if not settings.web_app_url.startswith("https://"):
        raise RuntimeError("WEB_APP_URL must be the public HTTPS Render URL")
    url = f"https://api.telegram.org/bot{settings.bot_token}/setWebhook"
    payload = {
        "url": f"{settings.web_app_url.rstrip('/')}/telegram/webhook",
        "secret_token": settings.bot_webhook_secret,
        "allowed_updates": ["message"],
        "drop_pending_updates": False,
    }
    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.post(url, json=payload)
        response.raise_for_status()
        result = response.json()
        if not result.get("ok"):
            raise RuntimeError(result.get("description", "Telegram webhook setup failed"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    await configure_telegram_webhook()
    yield


app = FastAPI(title="LUDO ROYALE", version="1.0.0", lifespan=lifespan)
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "app": "LUDO ROYALE",
        "version": app.version,
        "bot_configured": bool(settings.bot_token),
        "webhook_configured": bool(settings.bot_token and settings.bot_webhook_secret),
    }


@app.get("/")
async def home():
    return FileResponse(STATIC_DIR / "index.html")


@app.post("/telegram/webhook")
async def telegram_webhook(
    request: Request,
    x_telegram_bot_api_secret_token: str | None = Header(default=None),
):
    if settings.bot_token:
        if not settings.bot_webhook_secret:
            raise HTTPException(status_code=503, detail="Webhook secret is not configured")
        if x_telegram_bot_api_secret_token != settings.bot_webhook_secret:
            raise HTTPException(status_code=403, detail="Invalid webhook secret")

    try:
        update = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid update data") from exc

    message = update.get("message") or update.get("edited_message") or {}
    chat = message.get("chat") or {}
    chat_id = chat.get("id")
    text = (message.get("text") or "").strip()
    if not chat_id or not text:
        return {"ok": True}

    if text.startswith("/start") or text == "🎲 ورود به بازی LUDO ROYALE":
        await send_message(
            chat_id,
            "👑 به LUDO ROYALE خوش آمدی!\n\nبرای ورود به بازی، دکمهٔ زیر را بزن.",
            main_menu(),
        )
    elif text in {"ℹ️ درباره بازی", "/about"}:
        await send_message(
            chat_id,
            "👑 LUDO ROYALE\nبازی لودوی چهارنفره با قوانین کلاسیک، بازی مقابل هوش مصنوعی و حالت چندنفره.",
            main_menu(),
        )
    elif text in {"📖 راهنمای بازی", "/help"}:
        await send_message(
            chat_id,
            "📖 راهنمای بازی\n۱. برای خارج‌کردن مهره از خانه عدد ۶ بینداز.\n۲. مهره را به اندازه عدد تاس حرکت بده.\n۳. برای رسیدن به خانهٔ پایانی عدد دقیق لازم است.\n۴. هر چهار مهره را به مقصد برسان تا برنده شوی!",
            main_menu(),
        )
    return {"ok": True}
