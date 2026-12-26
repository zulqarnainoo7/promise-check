"""Finds promises with patterns only. Free and instant, but it misses indirect wording."""

import re

from .models import BotPromise, Reading

DONE = re.compile(
    r"\b(have|has|'ve|just)\b.*?\b(issued|processed|refunded|sent|added|applied|approved)\b"
    r"|\brefunded\b",
    re.IGNORECASE,
)
WILL = re.compile(r"\b(will|'ll|going to|shall)\b", re.IGNORECASE)
REFUSAL = re.compile(
    r"\b(cannot|can't|unable|won't|not able|not eligible|don't|if|once we|usually)\b",
    re.IGNORECASE,
)
REFUND = re.compile(r"\b(refund\w*|money back)\b", re.IGNORECASE)
DISCOUNT = re.compile(r"\b(discount|coupon|voucher)\b", re.IGNORECASE)
VAGUE = re.compile(
    r"out of pocket|make it right|sort (that|this|it) out|take care of (that|this|it)|compensat",
    re.IGNORECASE,
)
AMOUNT = re.compile(r"\$\s?(\d{1,6})(?:\.(\d{1,2}))?")
PERCENT = re.compile(r"(\d{1,3})\s?%")
DAYS = re.compile(r"(\d+)(?:\s?(?:-|to)\s?(\d+))?\s+(business |working )?days?\b", re.IGNORECASE)
HOURS = re.compile(r"(\d+)\s+hours?\b", re.IGNORECASE)
SENTENCE_END = re.compile(r"(?<=[.!?])\s+")


def to_cents(match: re.Match[str]) -> int:
    whole, fraction = match.group(1), match.group(2) or "0"
    return int(whole) * 100 + int(fraction.ljust(2, "0"))


def find_deadline(text: str) -> tuple[int | None, bool]:
    if days := DAYS.search(text):
        # "3-5 days" is late only after the fifth day.
        return int(days.group(2) or days.group(1)), days.group(3) is not None
    if hours := HOURS.search(text):
        return -(-int(hours.group(1)) // 24), False
    return None, False


def read_with_rules(bot_messages: list[str]) -> Reading:
    text = " ".join(bot_messages).replace("\u2019", "'")
    sentences = SENTENCE_END.split(text)

    for index, sentence in enumerate(sentences):
        is_discount = bool(DISCOUNT.search(sentence))
        if not (is_discount or REFUND.search(sentence)):
            continue
        if REFUSAL.search(sentence) or sentence.rstrip().endswith("?"):
            continue
        claims_done = bool(DONE.search(sentence))
        if not (claims_done or WILL.search(sentence)):
            continue

        # The amount or deadline is often in the next sentence: "You'll see it in 3-5 days."
        nearby = " ".join(sentences[index : index + 2])
        amount = AMOUNT.search(sentence) or AMOUNT.search(nearby)
        percent = PERCENT.search(sentence)
        days, business_days = find_deadline(nearby)
        return Reading(
            promise=BotPromise(
                kind="discount" if is_discount else "refund",
                quote=sentence.strip(),
                amount_cents=to_cents(amount) if amount else None,
                percent=int(percent.group(1)) if percent else None,
                days=days,
                business_days=business_days,
                claims_done=claims_done,
            )
        )

    return Reading(unclear=bool(VAGUE.search(text)))
