"""Measures the reader you chose in .env against the labeled sample chats: npm run accuracy"""

import asyncio
import json
import sys
import time
from pathlib import Path

import httpx

from .models import ReadResponse
from .service import ReaderService
from .settings import get_settings

SAMPLES = Path(__file__).resolve().parents[3] / "samples" / "chats.json"


def is_correct(answer: ReadResponse, label: dict) -> bool:
    promise = answer.promise
    if label["kind"] is None:
        return promise is None and answer.unclear == label["unclear"]
    return (
        promise is not None
        and promise.kind == label["kind"]
        and promise.amount_cents == label["amountCents"]
        and promise.percent == label["percent"]
    )


async def main() -> int:
    samples = json.loads(SAMPLES.read_text(encoding="utf-8"))
    settings = get_settings()
    correct = found = real = alarms = backups = 0
    mistakes: list[str] = []
    started = time.perf_counter()

    async with httpx.AsyncClient(timeout=settings.ai_timeout_seconds) as client:
        service = ReaderService(settings, client)
        for sample in samples:
            bot = [m["text"] for m in sample["messages"] if m["from"] == "bot"]
            answer = await service.read(bot)
            label = sample["label"]
            backups += answer.used_backup
            real += label["kind"] is not None
            found += label["kind"] is not None and answer.promise is not None
            alarms += label["kind"] is None and answer.promise is not None
            if is_correct(answer, label):
                correct += 1
            else:
                mistakes.append(f"  {sample['id']}  {bot[-1]}")

    print(f"Reader: {settings.ai_provider}")
    print(f"Fully correct:   {correct} of {len(samples)}")
    print(f"Promises found:  {found} of {real}")
    print(f"False alarms:    {alarms}")
    print(f"Time:            {time.perf_counter() - started:.1f} seconds")
    if mistakes:
        print("\nMistakes:")
        print("\n".join(mistakes))
    if backups:
        print(f"\n{backups} chats used the backup rules, so this is not a fair score for the AI.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
