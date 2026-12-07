"""Validation for complete records, including the result of a partial edit."""

from datetime import date, datetime
from typing import Annotated, Literal

from fastapi import HTTPException
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    ValidationError,
    field_validator,
    model_validator,
)

Name = Annotated[str, Field(min_length=1)]
PositiveId = Annotated[int, Field(strict=True, gt=0)]
Stage = Literal["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Organization(Input):
    name: Name
    website: str = ""
    industry: str = ""
    notes: str = ""


class Contact(Input):
    name: Name
    organization_id: PositiveId | None = None
    status: Literal["Lead", "Qualified", "Customer"] = "Lead"
    job_title: str = ""
    phone: str = ""
    email: str = ""


class Deal(Input):
    name: Name
    organization_id: PositiveId
    main_contact_id: PositiveId | None = None
    stage: Stage
    value_cents: Annotated[int, Field(strict=True, ge=0, le=9_007_199_254_740_991)]
    probability: Annotated[int, Field(strict=True, ge=0, le=100)] | None = None
    expected_close_date: date
    position: Annotated[int, Field(strict=True, ge=0)] | None = None


class Activity(Input):
    type: Literal["Note", "Call", "Email"]
    description: Name
    occurred_at: datetime
    contact_id: PositiveId | None = None
    deal_id: PositiveId | None = None
    follow_up_date: date | None = None
    done: bool = False

    @field_validator("occurred_at")
    @classmethod
    def local_time(cls, value):
        return value.astimezone().replace(tzinfo=None) if value.tzinfo else value

    @model_validator(mode="after")
    def one_owner(self):
        if (self.contact_id is None) == (self.deal_id is None):
            raise ValueError("An activity must belong to exactly one contact or deal.")
        return self


def validated(model, changes, old=None):
    values = {key: old[key] for key in model.model_fields if old and key in old}
    try:
        return model.model_validate(values | changes).model_dump(mode="json")
    except ValidationError as exc:
        first = exc.errors()[0]
        field = " ".join(str(key).replace("_", " ") for key in first["loc"])
        message = f"{field.capitalize()}: {first['msg']}" if field else first["msg"]
        raise HTTPException(422, message) from exc
