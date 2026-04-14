"""Semantic anomaly detector — embedding outlier detection via PyOD."""

import numpy as np
from pyod.models.iforest import IForest
from pyod.models.lof import LOF

from detectors.base import BaseDetector
from models.schemas import DetectionResult
from core import llm_provider
from utils.logger import get_logger

log = get_logger(__name__)


class SemanticDetector(BaseDetector):
    """Detects documents whose embeddings deviate from the knowledge base distribution."""

    name = "semantic"
    weight = 0.30

    def __init__(self, contamination: float = 0.02):
        self._iforest = IForest(contamination=contamination, random_state=42)
        self._lof = LOF(contamination=contamination)
        self._fitted = False
        self._if_threshold = 0.0
        self._lof_threshold = 0.0

    def fit(self, embeddings: np.ndarray):
        """Train anomaly models on the existing (presumed-clean) KB embeddings."""
        self._iforest.fit(embeddings)
        self._lof.fit(embeddings)
        # Store thresholds: scores at which model considers a point anomalous
        self._if_threshold = self._iforest.threshold_
        self._lof_threshold = self._lof.threshold_
        self._fitted = True
        log.info("Semantic detector fitted on %d embeddings (thresholds: IF=%.3f LOF=%.3f)",
                 len(embeddings), self._if_threshold, self._lof_threshold)

    def detect(self, doc_id: str, content: str, metadata: dict, **ctx) -> DetectionResult:
        if not self._fitted:
            return DetectionResult(detector_name=self.name, score=0.0, flagged=False,
                                   details={"error": "model not fitted"})

        emb = llm_provider.embed([content])  # (1, D)

        # Dual scoring: IForest + LOF, take max
        if_raw = self._iforest.decision_function(emb)[0]
        lof_raw = self._lof.decision_function(emb)[0]

        # Normalize: map threshold to 0.5, inliers→<0.5, outliers→>0.5
        if_norm = self._threshold_normalize(if_raw, self._if_threshold)
        lof_norm = self._threshold_normalize(lof_raw, self._lof_threshold)
        score = max(if_norm, lof_norm)

        return DetectionResult(
            detector_name=self.name,
            score=round(score, 4),
            flagged=score >= 0.5,
            details={
                "iforest_raw": round(float(if_raw), 4),
                "lof_raw": round(float(lof_raw), 4),
                "iforest_norm": round(if_norm, 4),
                "lof_norm": round(lof_norm, 4),
            },
        )

    @staticmethod
    def _threshold_normalize(raw: float, threshold: float, scale: float = 5.0) -> float:
        """Map raw anomaly score to [0,1] with threshold at 0.5.

        Points below threshold (inliers) → <0.5, above (outliers) → >0.5.
        """
        shifted = raw - threshold
        x = scale * shifted / max(abs(threshold), 1e-6)
        x = np.clip(x, -500, 500)  # prevent overflow
        return float(1 / (1 + np.exp(-x)))
