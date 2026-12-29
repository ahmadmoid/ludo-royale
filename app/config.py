from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    bot_token: str = ""
    web_app_url: str = "http://localhost:8000"
    bot_webhook_secret: str = "change-this-secret"
    database_url: str = "sqlite:///./ludo_royale.db"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
