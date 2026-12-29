# Persistent multiplayer storage will be introduced in the next milestone.
from app.config import settings


def database_status() -> dict:
    return {
        "configured": bool(settings.database_url),
        "engine": "sqlite" if settings.database_url.startswith("sqlite") else "external",
    }
