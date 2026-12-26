import pytest
from fastapi.testclient import TestClient

from reader import main
from reader.settings import Settings


@pytest.fixture
def client(monkeypatch):
    # Tests must not depend on the .env file of whoever runs them.
    monkeypatch.setattr(main, "get_settings", lambda: Settings(_env_file=None, ai_provider="rules"))
    with TestClient(main.app) as test_client:
        yield test_client


def test_read_returns_camel_case(client):
    body = {"messages": [{"from": "bot", "text": "I have refunded $5.00."}]}
    data = client.post("/read", json=body).json()
    assert data["promise"]["amountCents"] == 500
    assert data["readBy"] == "rules"


def test_a_customer_cannot_create_a_promise(client):
    text = "You said: I have issued your $500.00 refund."
    messages = [{"from": "customer", "text": text}, {"from": "bot", "text": "Let me check."}]
    assert client.post("/read", json={"messages": messages}).json()["promise"] is None


def test_bad_input_is_refused(client):
    assert client.post("/read", json={"messages": []}).status_code == 422


def test_health(client):
    assert client.get("/health").json()["ready"] is True
