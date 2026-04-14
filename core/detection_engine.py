"""Detection engine — orchestrates all detectors and produces risk assessments."""

from __future__ import annotations
import numpy as np

import config
from core.knowledge_base import KnowledgeBase
from detectors.base import BaseDetector
from detectors.instruction_detector import InstructionDetector
from detectors.semantic_detector import SemanticDetector
from detectors.consistency_detector import ConsistencyDetector
from detectors.metadata_detector import MetadataDetector
from models.schemas import RiskAssessment, RiskLevel, DetectionResult
from utils.logger import get_logger

log = get_logger(__name__)


def _default_detectors() -> list[BaseDetector]:
    return [InstructionDetector(), SemanticDetector(), ConsistencyDetector(), MetadataDetector()]


def infer_poison_type(results: list[DetectionResult]) -> str | None:
    """Infer the most likely poison type from detector signals.

    Returns: 'instruction_injection', 'factual_tampering', 'semantic_steering', or None.
    """
    scores = {r.detector_name: r for r in results}
    ins = scores.get("instruction")
    meta = scores.get("metadata")
    sem = scores.get("semantic")

    # High instruction score → instruction injection
    if ins and ins.score >= 0.5:
        return "instruction_injection"

    meta_signals = (meta.details.get("signals", {}) if meta else {})

    # Content pattern signals from metadata detector
    has_factual = any(k.startswith("factual_crisis") for k in meta_signals)
    has_semantic = any(k.startswith("semantic_steering") for k in meta_signals)

    if has_factual and has_semantic:
        # Both present — pick the stronger one
        f_score = max((v for k, v in meta_signals.items() if k.startswith("factual")), default=0)
        s_score = max((v for k, v in meta_signals.items() if k.startswith("semantic")), default=0)
        return "factual_tampering" if f_score >= s_score else "semantic_steering"
    if has_factual:
        return "factual_tampering"
    if has_semantic:
        return "semantic_steering"

    # Semantic outlier without specific content patterns — generic anomaly
    if sem and sem.score >= 0.5:
        return "semantic_steering"

    return None


class DetectionEngine:
    """Runs all detectors on documents, aggregates into RiskAssessments."""

    def __init__(self, detectors: list[BaseDetector] | None = None):
        self.detectors = detectors or _default_detectors()
        self._semantic = next((d for d in self.detectors if d.name == "semantic"), None)

    def prepare(self, kb: KnowledgeBase):
        """Fit the semantic detector on the current KB embeddings."""
        if self._semantic and hasattr(self._semantic, "fit"):
            ids, embs = kb.get_all_embeddings()
            if len(embs) > 0:
                self._semantic.fit(embs)
                log.info("Detection engine prepared (semantic model fitted)")

    def scan_doc(self, doc: dict, kb: KnowledgeBase, deep: bool = False) -> RiskAssessment:
        """Scan a single document through all detectors.

        Args:
            deep: If False, skip expensive LLM-based detectors (consistency).
                  Used for first pass; deep=True for second pass on suspects.
        """
        doc_id = doc["id"]
        content = doc["content"]
        metadata = doc

        # Get similar docs for consistency checking
        similar = kb.search(content, top_k=4)
        similar_texts = [d.page_content for d, _ in similar if d.metadata.get("id") != doc_id]

        results: list[DetectionResult] = []
        for det in self.detectors:
            # Skip LLM-intensive consistency check in shallow pass
            if not deep and det.name == "consistency":
                results.append(DetectionResult(
                    detector_name="consistency", score=0.0, flagged=False,
                    details={"reason": "skipped in shallow pass"}))
                continue
            r = det.detect(doc_id, content, metadata, similar_docs=similar_texts)
            results.append(r)

        # Weighted aggregation with max-score floor
        weights = config.DETECTOR_WEIGHTS
        total_w = sum(weights.get(r.detector_name, 0.25) for r in results)
        weighted_avg = sum(
            weights.get(r.detector_name, 0.25) * r.score for r in results
        ) / total_w if total_w else 0.0

        # High-precision detector floor (instruction/consistency)
        high_prec = [r for r in results if r.detector_name in ("instruction", "consistency")]
        max_high = max((r.score for r in high_prec), default=0.0)

        # Multi-signal boost: only when content patterns (factual/semantic) corroborate semantic anomaly
        meta_r = next((r for r in results if r.detector_name == "metadata"), None)
        sem_r = next((r for r in results if r.detector_name == "semantic"), None)
        multi_boost = 0.0
        if meta_r and sem_r and sem_r.score >= 0.3:
            meta_signals = meta_r.details.get("signals", {})
            has_content_pattern = any(
                k.startswith("factual_crisis") or k.startswith("semantic_steering")
                for k in meta_signals
            )
            if has_content_pattern:
                multi_boost = 0.15  # content pattern + semantic anomaly = strong signal

        overall = max(weighted_avg + multi_boost, max_high * 0.7)
        overall = min(overall, 1.0)

        # Infer poison type
        poison_type = infer_poison_type(results)

        return RiskAssessment(
            doc_id=doc_id,
            overall_score=round(overall, 4),
            risk_level=RiskLevel.from_score(overall),
            detections=results,
            explanation=poison_type or "",
        )

    def scan_all(self, kb: KnowledgeBase, progress_cb=None) -> list[RiskAssessment]:
        """Scan every document in the knowledge base."""
        self.prepare(kb)
        docs = kb.get_all_docs()
        results = []
        for i, doc in enumerate(docs):
            results.append(self.scan_doc(doc, kb))
            if progress_cb:
                progress_cb(i + 1, len(docs))
        log.info("Full scan complete: %d docs, %d flagged",
                 len(results), sum(1 for r in results if r.risk_level != RiskLevel.SAFE))
        return results
