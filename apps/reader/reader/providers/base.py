from typing import Protocol

from ..models import Health, Reading


class ProviderError(Exception):
    """The AI could not answer. The message is shown to the person using the app."""


class UnreachableError(ProviderError):
    """Nothing is answering at all, so asking again for the next chat would only waste time."""


class Provider(Protocol):
    async def read(self, bot_messages: list[str]) -> Reading: ...

    async def health(self) -> Health: ...
