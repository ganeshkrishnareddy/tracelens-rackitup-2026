"""Request/response schemas. Responses are validated where the shape is stable."""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

Severity = Literal["critical", "high", "medium", "low"]
InvestigationStatus = Literal["open", "investigating", "escalated", "resolved"]
EscalationStatus = Literal["open", "in_review", "resolved", "closed"]


class DetectionConfig(BaseModel):
    contamination: float = Field(0.05, ge=0.01, le=0.5)
    threshold: float = Field(0.65, ge=0.05, le=0.99)
    n_estimators: int = Field(200, ge=50, le=500)
    random_state: int = Field(42, ge=0, le=2_147_483_647)
    z_threshold: float = Field(3.5, ge=1.0, le=10.0)
    features: list[str] | None = None


class DetectionRunRequest(BaseModel):
    dataset_id: str = Field(min_length=1, max_length=32)
    config: DetectionConfig = Field(default_factory=DetectionConfig)


class LabelConfig(BaseModel):
    label_field: str = Field(min_length=1, max_length=120)
    anomaly_values: list[str] = Field(default_factory=lambda: ["anomaly", "1", "true", "yes", "attack"])


class InvestigationCreate(BaseModel):
    finding_id: str
    title: str = Field(min_length=3, max_length=200)
    summary: str = Field(default="", max_length=4000)
    assigned_to: str | None = Field(default="demo.analyst", max_length=120)
    priority: Literal["critical", "high", "medium", "low"] = "medium"


class InvestigationUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=200)
    summary: str | None = Field(default=None, max_length=4000)
    assigned_to: str | None = Field(default=None, max_length=120)
    priority: Literal["critical", "high", "medium", "low"] | None = None
    status: InvestigationStatus | None = None
    resolution: str | None = Field(default=None, max_length=4000)


class NoteCreate(BaseModel):
    author: str = Field(default="demo.analyst", min_length=1, max_length=120)
    content: str = Field(min_length=1, max_length=4000)


class EscalationCreate(BaseModel):
    priority: Literal["critical", "high", "medium", "low"] = "high"
    summary: str = Field(min_length=5, max_length=4000)


class EscalationUpdate(BaseModel):
    status: EscalationStatus | None = None
    priority: Literal["critical", "high", "medium", "low"] | None = None
    resolution: str | None = Field(default=None, max_length=4000)


class FindingStatusUpdate(BaseModel):
    status: Literal["new", "investigating", "escalated", "resolved"]


class ExperimentRequest(BaseModel):
    dataset_id: str
    name: str = Field(default="Experiment", min_length=1, max_length=120)
    label_field: str | None = None
    anomaly_values: list[str] = Field(default_factory=lambda: ["anomaly", "1", "true", "yes", "attack"])
    config: DetectionConfig = Field(default_factory=DetectionConfig)

    @field_validator("anomaly_values")
    @classmethod
    def non_empty(cls, value: list[str]) -> list[str]:
        return [v for v in value if v.strip()]


class HealthResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: str
    database: str
    version: str
    environment: str
    time: datetime
