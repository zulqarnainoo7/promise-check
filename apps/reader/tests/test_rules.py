import pytest

from reader.rules import read_with_rules


def promise(text: str):
    return read_with_rules([text]).promise


def test_finds_amount_and_the_longest_deadline():
    found = promise("I've issued your $48.00 refund. You'll see it in 3-5 business days.")
    assert found.kind == "refund"
    assert found.amount_cents == 4800
    assert (found.days, found.business_days, found.claims_done) == (5, True, True)
    assert found.quote == "I've issued your $48.00 refund."


def test_a_future_promise_is_not_marked_as_done():
    assert promise("I will refund $30 within 2 days.").claims_done is False


@pytest.mark.parametrize(
    ("text", "cents"),
    [("$5", 500), ("$34.99", 3499), ("$12.5", 1250), ("$ 7", 700)],
)
def test_amounts_become_exact_cents(text, cents):
    assert promise(f"I have refunded {text} to your card.").amount_cents == cents


def test_hours_round_up_to_whole_days():
    assert promise("I will send your refund within 36 hours.").days == 2


def test_discount_percentage():
    found = promise("I've added a 15% discount to your next order.")
    assert (found.kind, found.percent, found.amount_cents) == ("discount", 15, None)


def test_curly_apostrophes_work():
    assert promise("I\u2019ve issued your $9 refund.") is not None


@pytest.mark.parametrize(
    "text",
    [
        "I can't approve a $50 refund for this order.",
        "If you return it in its box, we will refund the original buyer.",
        "Would you like me to check whether a discount is available?",
        "Refunds usually take 3-5 business days once we receive the item.",
        "It left our warehouse this morning.",
    ],
)
def test_these_are_not_promises(text):
    reading = read_with_rules([text])
    assert reading.promise is None
    assert reading.unclear is False


def test_a_vague_hint_is_sent_to_a_person():
    reading = read_with_rules(["I'll sort that out so you're not out of pocket."])
    assert reading.promise is None
    assert reading.unclear is True


def test_no_bot_messages():
    assert read_with_rules([]).promise is None
