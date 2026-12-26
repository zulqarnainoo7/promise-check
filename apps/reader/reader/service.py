import logging
import time

import httpx

from .models import Health, ReadResponse
from .providers.base import Provider, ProviderError, UnreachableError
from .providers.gemini import GeminiProvider
from .providers.ollama import OllamaProvider
from .rules import read_with_rules
from .settings import Settings

log = logging.getLogger("reader")

# Windows needs seconds to refuse a connection, which adds up when every chat tries again.
RETRY_AFTER_SECONDS = 10


def make_provider(settings: Settings, client: httpx.AsyncClient) -> Provider | None:
    """Returns None for rules, which need no provider."""
    if settings.ai_provider == "ollama":
        return OllamaProvider(client, settings.ollama_url, settings.ollama_model)
    if settings.ai_provider == "gemini":
        return GeminiProvider(
            client, settings.gemini_url, settings.gemini_model, settings.gemini_api_key
        )
    return None


class ReaderService:
    def __init__(self, settings: Settings, client: httpx.AsyncClient) -> None:
        self.name = settings.ai_provider
        self.provider = make_provider(settings, client)
        self.retry_at = 0.0
        self.last_problem: str | None = None

    async def read(self, bot_messages: list[str]) -> ReadResponse:
        note = None
        if self.provider is not None and time.monotonic() < self.retry_at:
            note = self.last_problem
        elif self.provider is not None:
            try:
                reading = await self.provider.read(bot_messages)
                return ReadResponse(**reading.model_dump(), read_by=self.name)
            except ProviderError as error:
                # The person still gets a result, clearly marked as the simpler kind.
                note = str(error)
                log.warning("%s failed, using rules: %s", self.name, note)
                if isinstance(error, UnreachableError):
                    self.last_problem = note
                    self.retry_at = time.monotonic() + RETRY_AFTER_SECONDS
        reading = read_with_rules(bot_messages)
        return ReadResponse(
            **reading.model_dump(), read_by="rules", used_backup=note is not None, note=note
        )

    async def health(self) -> Health:
        if self.provider is None:
            return Health(
                provider="rules", ready=True, message="Using simple rules. No AI is needed."
            )
        return await self.provider.health()
