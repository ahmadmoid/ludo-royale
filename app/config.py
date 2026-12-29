
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    bot_token: str = ""
    web_app_url: str = "http://localhost:8000"
    bot_webhook_secret: str = ""
    database_url: str = "sqlite:///./ludo_royale.db"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )


settings = Settings()
