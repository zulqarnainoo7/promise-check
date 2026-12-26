from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI, Request

from .models import Health, ReadRequest, ReadResponse
from .service import ReaderService
from .settings import get_settings


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    async with httpx.AsyncClient(timeout=settings.ai_timeout_seconds) as client:
        app.state.service = ReaderService(settings, client)
        yield


app = FastAPI(title="Promise Check reader", version="1.0.0", lifespan=lifespan)


@app.post("/read")
async def read(body: ReadRequest, request: Request) -> ReadResponse:
    # Only the bot can make a promise. Leaving the customer out also means
    # a customer cannot trick the AI by typing "you promised me $500".
    bot_messages = [message.text for message in body.messages if message.sender == "bot"]
    return await request.app.state.service.read(bot_messages)


@app.get("/health")
async def health(request: Request) -> Health:
    return await request.app.state.service.health()
