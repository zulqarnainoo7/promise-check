import httpx

from ..models import Health, Reading
from .base import ProviderError, UnreachableError
from .prompt import INSTRUCTIONS, SCHEMA, build_prompt, parse_answer


class OllamaProvider:
    """Uses a model on this computer. Chats never leave it."""

    def __init__(self, client: httpx.AsyncClient, url: str, model: str) -> None:
        self.client = client
        self.url = url.rstrip("/")
        self.model = model

    async def read(self, bot_messages: list[str]) -> Reading:
        if not self.model:
            raise ProviderError("Set OLLAMA_MODEL in your .env file.")
        try:
            response = await self.client.post(
                f"{self.url}/api/chat",
                json={
                    "model": self.model,
                    "stream": False,
                    "format": SCHEMA,
                    # The same chat should get the same answer every time.
                    "options": {"temperature": 0, "seed": 7},
                    "messages": [
                        {"role": "system", "content": INSTRUCTIONS},
                        {"role": "user", "content": build_prompt(bot_messages)},
                    ],
                },
            )
        except httpx.TimeoutException as error:
            raise ProviderError("Ollama took too long. Try a smaller model.") from error
        except httpx.ConnectError as error:
            raise UnreachableError("Ollama is not answering. Is it open?") from error
        except httpx.HTTPError as error:
            raise ProviderError("Ollama is not answering. Is it open?") from error

        if response.status_code == 404:
            raise ProviderError(f'Ollama does not have the model "{self.model}".')
        if response.is_error:
            raise ProviderError(f"Ollama returned an error ({response.status_code}).")
        try:
            content = response.json()["message"]["content"]
        except (ValueError, KeyError, TypeError) as error:
            raise ProviderError("The AI gave an answer that could not be read.") from error
        return parse_answer(content, bot_messages)

    async def health(self) -> Health:
        def result(ready: bool, message: str) -> Health:
            return Health(provider="ollama", ready=ready, message=message)

        if not self.model:
            return result(False, "Set OLLAMA_MODEL in your .env file.")
        try:
            response = await self.client.get(f"{self.url}/api/tags", timeout=5)
            response.raise_for_status()
            names = {model["name"] for model in response.json()["models"]}
        except (httpx.HTTPError, ValueError, KeyError, TypeError):
            return result(False, "Ollama is not answering. Is it open?")
        # "llama3" and "llama3:latest" are the same model.
        if self.model in names or f"{self.model}:latest" in names:
            return result(True, f"Using {self.model}. Chats stay on this computer.")
        return result(False, f'Ollama does not have the model "{self.model}".')
