import httpx
from app.config import settings

TELEGRAM_API = "https://api.telegram.org"


async def telegram_request(method: str, payload: dict) -> dict:
    if not settings.bot_token:
        raise RuntimeError("Telegram bot token is not configured")
    url = f"{TELEGRAM_API}/bot{settings.bot_token}/{method}"
    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.post(url, json=payload)
        response.raise_for_status()
        result = response.json()
        if not result.get("ok"):
            raise RuntimeError(result.get("description", "Telegram API error"))
        return result


async def send_message(chat_id: int, text: str, reply_markup: dict | None = None):
    if not settings.bot_token:
        return None
    payload = {"chat_id": chat_id, "text": text}
    if reply_markup:
        payload["reply_markup"] = reply_markup
    return await telegram_request("sendMessage", payload)


def main_menu() -> dict:
    return {
        "keyboard": [[{
            "text": "🎲 ورود به بازی LUDO ROYALE",
            "web_app": {"url": settings.web_app_url},
        }], [{"text": "ℹ️ درباره بازی"}, {"text": "📖 راهنمای بازی"}]],
        "resize_keyboard": True,
        "is_persistent": True,
    }
