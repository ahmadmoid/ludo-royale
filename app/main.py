from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from app.bot import main_menu, send_message
from app.config import settings

app = FastAPI(title="LUDO ROYALE", version="0.1.0")
app.mount("/static", StaticFiles(directory="static"), name="static")


@app.get("/health")
async def health():
    return {"status": "ok", "app": "LUDO ROYALE", "version": app.version}


@app.get("/")
async def home():
    return FileResponse("static/index.html")


@app.post("/telegram/webhook")
async def telegram_webhook(request: Request, x_telegram_bot_api_secret_token: str | None = Header(default=None)):
    if settings.bot_token and x_telegram_bot_api_secret_token != settings.bot_webhook_secret:
        raise HTTPException(status_code=403, detail="Invalid webhook secret")
    update = await request.json()
    message = update.get("message") or update.get("edited_message") or {}
    text = (message.get("text") or "").strip()
    chat = message.get("chat") or {}
    if text.startswith("/start") and chat.get("id"):
        await send_message(chat["id"], "Welcome to LUDO ROYALE! Tap below to open the 3D Ludo game.", main_menu())
    return {"ok": True}
