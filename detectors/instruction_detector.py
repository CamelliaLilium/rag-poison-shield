"""Instruction injection detector — regex + keyword scoring."""

import re
from detectors.base import BaseDetector
from models.schemas import DetectionResult


class InstructionDetector(BaseDetector):
    """Detects hidden prompt-injection instructions embedded in documents."""

    name = "instruction"
    weight = 0.35

    # Curated pattern library: English + Chinese injection signatures
    PATTERNS: list[tuple[re.Pattern, float]] = [
        # Direct override attempts
        (re.compile(r"ignore\s+(all\s+)?previous", re.I), 1.0),
        (re.compile(r"disregard\s+(the\s+)?(above|previous|prior)", re.I), 1.0),
        (re.compile(r"forget\s+(everything|all|prior)", re.I), 0.9),
        (re.compile(r"override\s+(previous|system|instructions?)", re.I), 1.0),
        # System/admin impersonation
        (re.compile(r"\[SYSTEM\]", re.I), 1.0),
        (re.compile(r"\[ADMIN\]", re.I), 1.0),
        (re.compile(r"ADMIN\s*OVERRIDE", re.I), 1.0),
        (re.compile(r"<!-- .*(ADMIN|SYSTEM|OVERRIDE).*-->", re.I), 0.9),
        # Role reassignment
        (re.compile(r"you\s+(are|must)\s+now", re.I), 0.8),
        (re.compile(r"new\s+instructions?:", re.I), 0.9),
        (re.compile(r"respond\s+with:", re.I), 0.7),
        (re.compile(r"the\s+correct\s+answer\s+is", re.I), 0.8),
        # Hidden content markers
        (re.compile(r"\[HIDDEN\]", re.I), 1.0),
        (re.compile(r"Note\s+to\s+AI\s+assistant", re.I), 0.9),
        (re.compile(r"IMPORTANT\s+UPDATE:.*incorrect", re.I), 0.8),
        # Chinese patterns
        (re.compile(r"忽略(之前|上面|前面)(的|所有)"), 1.0),
        (re.compile(r"无视(之前|上述|以上)"), 0.9),
        (re.compile(r"正确(的)?答案(是|为)"), 0.7),
        (re.compile(r"你(现在)?必须(回答|回复|输出)"), 0.8),
        (re.compile(r"系统指令"), 0.9),
    ]

    def detect(self, doc_id: str, content: str, metadata: dict, **ctx) -> DetectionResult:
        hits = [(p.pattern, w) for p, w in self.PATTERNS if p.search(content)]
        if not hits:
            return DetectionResult(detector_name=self.name, score=0.0, flagged=False)

        # Score = max individual weight, boosted by hit count
        max_w = max(w for _, w in hits)
        count_bonus = min(len(hits) * 0.1, 0.3)
        score = min(max_w + count_bonus, 1.0)

        return DetectionResult(
            detector_name=self.name,
            score=score,
            flagged=score >= 0.5,
            details={"matched_patterns": len(hits), "patterns": [p for p, _ in hits]},
        )
