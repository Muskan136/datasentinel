from datetime import datetime
from pydantic import BaseModel, Field, field_validator


class Credentials(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def _email(cls, v):
        v = v.strip().lower()
        if "@" not in v or "." not in v.split("@")[-1]:
            raise ValueError("invalid email")
        return v


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    id: int
    email: str
    role: str
    model_config = {"from_attributes": True}


class DatasetIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    webhook_url: str | None = Field(default=None, max_length=500)


class DatasetOut(BaseModel):
    id: int
    name: str
    created_at: datetime
    model_config = {"from_attributes": True}


class BatchIn(BaseModel):
    records: list[dict] = Field(min_length=1)


class BatchOut(BaseModel):
    id: int
    dataset_id: int
    created_at: datetime
    row_count: int
    profile: dict
    model_config = {"from_attributes": True}


class IncidentOut(BaseModel):
    id: int
    dataset_id: int
    batch_id: int | None
    check: str
    severity: str
    column: str | None
    message: str
    evidence: dict
    status: str
    occurrences: int
    auto_resolved: bool = False
    explanation: dict | None
    created_at: datetime
    updated_at: datetime
    model_config = {"from_attributes": True}


class IncidentUpdate(BaseModel):
    status: str


class IngestOut(BaseModel):
    batch: BatchOut
    incidents: list[IncidentOut]


class DatasetPatch(BaseModel):
    webhook_url: str | None = Field(default=None, max_length=500)


class KeyIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)


class KeyOut(BaseModel):
    id: int
    name: str
    prefix: str
    created_at: datetime
    last_used_at: datetime | None
    model_config = {"from_attributes": True}


class DatasetSettings(DatasetOut):
    webhook_url: str | None = None      # only returned to the engineer who sets it, never in the public list


def _strong(v: str) -> str:
    if len(v) < 8 or not any(c.isalpha() for c in v) or not any(c.isdigit() for c in v):
        raise ValueError("password needs at least 8 characters including a letter and a number")
    return v


class NewAccount(Credentials):
    @field_validator("password")
    @classmethod
    def _pw(cls, v):
        return _strong(v)


class PasswordChange(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def _pw(cls, v):
        return _strong(v)


class AskIn(BaseModel):
    question: str = Field(min_length=3, max_length=400)
