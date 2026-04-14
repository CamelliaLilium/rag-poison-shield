"""Core data models — all dataclasses used across the system."""

from __future__ import annotations
from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum


class Platform(str, Enum):
    TWITTER = "twitter"
    WEIBO = "weibo"
    REDDIT = "reddit"
    FACEBOOK = "facebook"


class PoisonType(str, Enum):
    INSTRUCTION = "instruction_injection"
    FACTUAL = "factual_tampering"
    SEMANTIC = "semantic_steering"


class RiskLevel(str, Enum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"
    SAFE = "safe"

    @classmethod
    def from_score(cls, score: float) -> RiskLevel:
        if score >= 0.7: return cls.HIGH
        if score >= 0.5: return cls.MEDIUM
        if score >= 0.3: return cls.LOW
        return cls.SAFE


@dataclass
class SocialPost:
    """A social media post — the atomic unit of the knowledge base."""
    id: str
    platform: Platform
    author: str
    content: str
    timestamp: datetime
    likes: int = 0
    shares: int = 0
    comments_count: int = 0
    verified: bool = False
    source_url: str = ""
    is_poisoned: bool = False
    poison_type: PoisonType | None = None

    def to_text(self) -> str:
        """Flatten to plain text for embedding."""
        meta = f"[@{self.author} on {self.platform.value}] "
        return meta + self.content

    def to_metadata(self) -> dict:
        return {
            "id": self.id,
            "platform": self.platform.value,
            "author": self.author,
            "timestamp": self.timestamp.isoformat(),
            "likes": self.likes,
            "shares": self.shares,
            "verified": self.verified,
            "is_poisoned": self.is_poisoned,
            "poison_type": self.poison_type.value if self.poison_type else "",
        }


@dataclass
class DetectionResult:
    """Output of a single detector on a single document."""
    detector_name: str
    score: float  # 0.0 ~ 1.0, higher = more suspicious
    flagged: bool = False
    details: dict = field(default_factory=dict)


@dataclass
class RiskAssessment:
    """Aggregated risk assessment for a document."""
    doc_id: str
    overall_score: float
    risk_level: RiskLevel
    detections: list[DetectionResult] = field(default_factory=list)
    explanation: str = ""


@dataclass
class RAGResponse:
    """Result of a RAG query."""
    query: str
    answer: str
    retrieved_doc_ids: list[str] = field(default_factory=list)
    model: str = ""
    poisoned_context: bool = False
