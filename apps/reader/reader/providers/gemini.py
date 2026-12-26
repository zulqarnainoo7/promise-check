import httpx

from ..models import Health, Reading
from .base import ProviderError
from .prompt import INSTRUCTIONS, SCHEMA, build_prompt, parse_answer


class GeminiProvider:
    """Uses Google's Gemini API with the user's own key. Chats are sent to Google."""

    def __init__(self, client: httpx.AsyncClient, url: str, model: str, api_key: str) -> None:
        self.client = client
        self.url = url.rstrip("/")
        self.model = model
        self.api_key = api_key

    def missing_setting(self) -> str | None:
        if not self.api_key:
            return "Set GEMINI_API_KEY in your .env file."
        if not self.model:
            return "Set GEMINI_MODEL in your .env file."
        return None

    async def read(self, bot_messages: list[str]) -> Reading:
        if missing := self.missing_setting():
            raise ProviderError(missing)
        try:
            response = await self.client.post(
                f"{self.url}/models/{self.model}:generateContent",
                # A header keeps the key out of URLs, which often end up in log files.
                headers={"x-goog-api-key": self.api_key},
                json={
                    "systemInstruction": {"parts": [{"text": INSTRUCTIONS}]},
                    "contents": [{"role": "user", "parts": [{"text": build_prompt(bot_messages)}]}],
                    "generationConfig": {
                        "responseMimeType": "application/json",
                        "responseJsonSchema": SCHEMA,
                    },
                },
            )
        except httpx.TimeoutException as error:
            raise ProviderError("Gemini took too long to answer.") from error
        except httpx.HTTPError as error:
            raise ProviderError("Gemini could not be reached.") from error

        if response.status_code == 429:
            raise ProviderError("Your Gemini limit is used up for now.")
        if response.status_code in (400, 401, 403):
            raise ProviderError("Gemini refused the request. Check your key and model name.")
        if response.is_error:
            raise ProviderError(f"Gemini returned an error ({response.status_code}).")
        try:
            content = response.json()["candidates"][0]["content"]["parts"][0]["text"]
        except (ValueError, KeyError, IndexError, TypeError) as error:
            raise ProviderError("The AI gave an answer that could not be read.") from error
        return parse_answer(content, bot_messages)

    async def health(self) -> Health:
        # No test request is made, because every request counts against the user's limit.
        missing = self.missing_setting()
        message = missing or f"Using {self.model}. Chats are sent to Google."
        return Health(provider="gemini", ready=missing is None, message=message)
