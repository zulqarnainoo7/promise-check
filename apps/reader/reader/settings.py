from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

# One .env file at the root of the repository is shared by every app.
ROOT_ENV = Path(__file__).resolve().parents[3] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT_ENV, extra="ignore")

    ai_provider: Literal["rules", "ollama", "gemini"] = "rules"
    ollama_url: str = "http://localhost:11434"
    ollama_model: str = ""
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_url: str = "https://generativelanguage.googleapis.com/v1beta"
    # Local models can be slow on the first request because they load into memory.
    ai_timeout_seconds: float = 120


@lru_cache
def get_settings() -> Settings:
    return Settings()
