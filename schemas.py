from pydantic import BaseModel, Field, ConfigDict, field_validator


class UserCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    username: str = Field(min_length=3, max_length=50, pattern=r"^[a-zA-Z0-9_]+$")
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=100)

    @field_validator("username", "full_name", mode="before")
    @classmethod
    def trim_text(cls, value):
        return value.strip() if isinstance(value, str) else value


class StudentCreate(UserCreate):
    roll_number: str = Field(min_length=1, max_length=20)

    @field_validator("roll_number", mode="before")
    @classmethod
    def trim_roll_number(cls, value):
        return value.strip() if isinstance(value, str) else value


class ResultUpdate(BaseModel):
    # Reject unknown fields, strings, booleans and decimal marks.
    model_config = ConfigDict(extra="forbid")

    english: int = Field(strict=True, ge=0, le=100)
    mathematics: int = Field(strict=True, ge=0, le=100)
    science: int = Field(strict=True, ge=0, le=100)
    social_science: int = Field(strict=True, ge=0, le=100)
    marathi: int = Field(strict=True, ge=0, le=100)


class ResultCreate(ResultUpdate):
    student_id: int = Field(strict=True, gt=0, le=2147483647)
