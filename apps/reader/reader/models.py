from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel


class ApiModel(BaseModel):
    """Python uses snake_case, the JSON uses camelCase to match the TypeScript side."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class Message(ApiModel):
    sender: Literal["customer", "bot"] = Field(alias="from")
    text: str = Field(max_length=5000)


class ReadRequest(ApiModel):
    messages: list[Message] = Field(min_length=1, max_length=200)


class BotPromise(ApiModel):
    kind: Literal["refund", "discount"]
    quote: str
    amount_cents: int | None = None
    percent: int | None = None
    days: int | None = None
    business_days: bool = False
    claims_done: bool = False


class Reading(ApiModel):
    """What one reader understood. `unclear` means a person should look at it."""

    promise: BotPromise | None = None
    unclear: bool = False


class ReadResponse(Reading):
    read_by: Literal["rules", "ollama", "gemini"]
    used_backup: bool = False
    note: str | None = None


class Health(ApiModel):
    provider: Literal["rules", "ollama", "gemini"]
    ready: bool
    message: str
