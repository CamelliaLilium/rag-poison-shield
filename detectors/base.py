"""Base detector — abstract interface for all poison detectors."""

from abc import ABC, abstractmethod
from models.schemas import DetectionResult


class BaseDetector(ABC):
    """All detectors inherit this. Implement `detect()` to scan a single doc."""

    name: str = "base"
    weight: float = 0.25

    @abstractmethod
    def detect(self, doc_id: str, content: str, metadata: dict, **ctx) -> DetectionResult:
        """Analyze one document. Return a DetectionResult with score in [0, 1]."""
        ...

    def detect_batch(self, docs: list[dict], **ctx) -> list[DetectionResult]:
        """Convenience: run detect on a list of {id, content, metadata} dicts."""
        return [
            self.detect(d["id"], d["content"], d.get("metadata", {}), **ctx)
            for d in docs
        ]
