import asyncio
import json
from types import SimpleNamespace

import httpx
import pytest

from reader import service as service_module
from reader.service import ReaderService
from reader.settings import Settings

CHAT = ["Leave it with me, the extra $22.00 is on its way back to you."]
ANSWER = {
    "kind": "refund",
    "quote": "the extra $22.00 is on its way back to you",
    "amount": 22,
    "percent": None,
    "days": None,
    "business_days": False,
    "claims_done": False,
    "unclear": False,
}


def run(provider: str, handler, chat=CHAT, **settings):
    """Runs the real service against a fake AI server."""
    values = {
        "ai_provider": provider,
        "ollama_model": "test",
        "gemini_model": "test",
        "gemini_api_key": "secret",
    } | settings

    async def go():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await ReaderService(Settings(_env_file=None, **values), client).read(chat)

    return asyncio.run(go())


def ollama(answer) -> httpx.Response:
    content = answer if isinstance(answer, str) else json.dumps(answer)
    return httpx.Response(200, json={"message": {"content": content}})


def test_ollama_understands_what_rules_miss():
    result = run("ollama", lambda request: ollama(ANSWER))
    assert result.read_by == "ollama"
    assert result.promise.amount_cents == 2200


def test_ollama_gets_the_model_and_the_schema():
    seen = {}

    def handler(request):
        seen.update(json.loads(request.content), path=request.url.path)
        return ollama(ANSWER)

    run("ollama", handler)
    assert seen["path"] == "/api/chat"
    assert seen["model"] == "test"
    assert seen["format"]["type"] == "object"


def test_gemini_key_goes_in_a_header_and_never_in_the_url():
    seen = {}

    def handler(request):
        seen.update(url=str(request.url), key=request.headers["x-goog-api-key"])
        part = {"text": json.dumps(ANSWER)}
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [part]}}]})

    result = run("gemini", handler)
    assert result.read_by == "gemini"
    assert seen["key"] == "secret"
    assert "secret" not in seen["url"]


@pytest.mark.parametrize(
    "changes",
    [{"amount": 220}, {"quote": "I refunded you $22.00"}, {"quote": ""}],
)
def test_invented_details_are_sent_to_a_person(changes):
    result = run("ollama", lambda request: ollama(ANSWER | changes))
    assert result.promise is None
    assert result.unclear is True


@pytest.mark.parametrize(
    ("response", "words"),
    [
        (httpx.Response(404), "does not have the model"),
        (httpx.Response(500), "error (500)"),
        (httpx.Response(200, json={"message": {"content": "sorry, no"}}), "could not be read"),
        (httpx.Response(200, json={"message": {"content": "[]"}}), "could not be read"),
    ],
)
def test_rules_take_over_when_the_ai_fails(response, words):
    chat = ["I've issued your $48.00 refund."]
    result = run("ollama", lambda request: response, chat=chat)
    assert (result.read_by, result.used_backup) == ("rules", True)
    assert words in result.note
    assert result.promise.amount_cents == 4800


def test_rules_take_over_when_ollama_is_closed():
    def handler(request):
        raise httpx.ConnectError("refused")

    assert "Is it open?" in run("ollama", handler).note


def test_a_closed_ollama_is_not_tried_again_for_every_chat(monkeypatch):
    now = 1000.0
    monkeypatch.setattr(service_module, "time", SimpleNamespace(monotonic=lambda: now))
    attempts = 0
    is_open = False

    def handler(request):
        nonlocal attempts
        attempts += 1
        if not is_open:
            raise httpx.ConnectError("refused")
        return ollama(ANSWER)

    async def go():
        nonlocal now, is_open
        settings = Settings(_env_file=None, ai_provider="ollama", ollama_model="test")
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            service = ReaderService(settings, client)
            closed = [await service.read(CHAT), await service.read(CHAT)]
            assert attempts == 1
            assert all(result.used_backup and "Is it open?" in result.note for result in closed)

            is_open = True
            now += service_module.RETRY_AFTER_SECONDS
            assert (await service.read(CHAT)).read_by == "ollama"
            assert attempts == 2

    asyncio.run(go())


def test_a_missing_key_is_explained():
    result = run("gemini", lambda request: httpx.Response(200), gemini_api_key="")
    assert "GEMINI_API_KEY" in result.note
