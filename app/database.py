
import sqlite3
from pathlib import Path
from app.config import settings


def get_database_path() -> str:
    url = settings.database_url or "sqlite:///./ludo_royale.db"

    if not url.startswith("sqlite:///"):
        raise ValueError(
            "This database module currently supports SQLite only."
        )

    return url.replace("sqlite:///", "", 1)


def get_connection():
    database_path = get_database_path()

    if database_path != ":memory:":
        Path(database_path).parent.mkdir(
            parents=True,
            exist_ok=True
        )

    connection = sqlite3.connect(database_path)
    connection.row_factory = sqlite3.Row
    return connection


def database_status() -> dict:
    return {
        "configured": bool(settings.database_url),
        "engine": "sqlite",
    }


def initialize_database() -> None:
    with get_connection() as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS games (
                game_id TEXT PRIMARY KEY,
                status TEXT NOT NULL DEFAULT 'waiting',
                game_state TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)


def save_game(
    game_id: str,
    game_state: str,
    status: str = "active"
) -> None:

    if not game_id or not isinstance(game_state, str):
        raise ValueError("Invalid game information.")

    with get_connection() as connection:
        connection.execute("""
            INSERT INTO games (game_id, status, game_state)
            VALUES (?, ?, ?)
            ON CONFLICT(game_id) DO UPDATE SET
                status = excluded.status,
                game_state = excluded.game_state,
                updated_at = CURRENT_TIMESTAMP
        """, (game_id, status, game_state))


def load_game(game_id: str):
    with get_connection() as connection:
        result = connection.execute(
            "SELECT * FROM games WHERE game_id = ?",
            (game_id,)
        ).fetchone()

    return dict(result) if result else None


def delete_game(game_id: str) -> None:
    with get_connection() as connection:
        connection.execute(
            "DELETE FROM games WHERE game_id = ?",
            (game_id,)
        )
