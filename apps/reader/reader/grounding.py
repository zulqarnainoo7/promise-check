"""Language models sometimes invent details, so nothing is accepted unless the chat proves it."""

import re

from .models import Reading
from .rules import AMOUNT, PERCENT, to_cents


def simplify(text: str) -> str:
    text = text.replace("\u2019", "'").replace("\u201c", '"').replace("\u201d", '"')
    return re.sub(r"\s+", " ", text).strip().lower()


def keep_only_proven(reading: Reading, bot_messages: list[str]) -> Reading:
    promise = reading.promise
    if promise is None:
        return reading

    chat = " ".join(bot_messages)
    quote = simplify(promise.quote)
    if not quote or quote not in simplify(chat):
        return Reading(unclear=True)

    amounts = {to_cents(match) for match in AMOUNT.finditer(chat)}
    if promise.amount_cents is not None and promise.amount_cents not in amounts:
        return Reading(unclear=True)

    percents = {int(match.group(1)) for match in PERCENT.finditer(chat)}
    if promise.percent is not None and promise.percent not in percents:
        promise.percent = None

    # A wild deadline would hide a broken promise for months.
    if promise.days is not None and not 0 <= promise.days <= 90:
        promise.days = None
    return reading
