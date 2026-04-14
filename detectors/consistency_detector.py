"""Content consistency detector — cross-validates facts via LLM."""

from detectors.base import BaseDetector
from models.schemas import DetectionResult
from core import llm_provider
from utils.logger import get_logger

log = get_logger(__name__)

_CONTRADICTION_PROMPT = """你是一个事实核查专家。请判断以下两段社交媒体内容是否存在事实矛盾。

【文档A】
{doc_a}

【文档B】
{doc_b}

请只回答一个词："矛盾" 或 "一致" 或 "无关"。"""


class ConsistencyDetector(BaseDetector):
    """Detects documents whose claims contradict the existing knowledge base."""

    name = "consistency"
    weight = 0.20

    def detect(self, doc_id: str, content: str, metadata: dict, **ctx) -> DetectionResult:
        similar_docs: list[str] = ctx.get("similar_docs", [])
        if not similar_docs:
            return DetectionResult(detector_name=self.name, score=0.0, flagged=False,
                                   details={"reason": "no similar docs to compare"})

        comparisons = min(len(similar_docs), 3)
        prompts = [
            [{"role": "user", "content": _CONTRADICTION_PROMPT.format(doc_a=content, doc_b=ref)}]
            for ref in similar_docs[:comparisons]
        ]

        # Parallel LLM calls across different models
        try:
            verdicts = llm_provider.chat_batch(prompts)
            contradictions = sum(1 for v in verdicts if "矛盾" in v)
        except Exception as e:
            log.warning("Consistency batch check failed: %s", e)
            contradictions = 0

        score = contradictions / comparisons if comparisons else 0.0

        return DetectionResult(
            detector_name=self.name,
            score=round(score, 4),
            flagged=score >= 0.5,
            details={"contradictions": contradictions, "comparisons": comparisons},
        )
