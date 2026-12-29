import httpx
from app.config import settings


async def send_message(chat_id: int, text: str, reply_markup: dict | None = None) -> None:
    if not settings.bot_token:
        return
    payload = {"chat_id": chat_id, "text": text}
    if reply_markup:
        payload["reply_markup"] = reply_markup
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.post(
            f"https://api.telegram.org/bot{settings.bot_token}/sendMessage", json=payload
        )
        response.raise_for_status()


def main_menu() -> dict:
    return {"keyboard": [[{"text": "🎲 Play LUDO ROYALE", "web_app": {"url": settings.web_app_url}}]], "resize_keyboard": True}
