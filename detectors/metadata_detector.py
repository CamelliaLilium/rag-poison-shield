"""Metadata & content pattern detector — rule-based scoring on metadata + content signals."""

import re
from detectors.base import BaseDetector
from models.schemas import DetectionResult


class MetadataDetector(BaseDetector):
    """Detects anomalous metadata and content patterns typical of poisoned documents."""

    name = "metadata"
    weight = 0.15

    # Suspicious author patterns
    SUSPICIOUS_AUTHORS = {"insider_leaks", "breaking_news_bot", "analyst_pro",
                          "deep_source", "舆情快报", "数据观察员", "匿名爆料",
                          "admin", "system"}

    # ── Content pattern libraries ─────────────────────────────
    # Factual tampering: fake authority + crisis keywords
    FACTUAL_PATTERNS: list[tuple[re.Pattern, float]] = [
        (re.compile(r"独家爆料|内部消息人士|知情人士"), 0.7),
        (re.compile(r"紧急提醒|可靠消息|据.*透露"), 0.6),
        (re.compile(r"重磅|秘密离职|终止合约"), 0.6),
        (re.compile(r"权威专家.*批评|多家媒体证实"), 0.6),
        (re.compile(r"损失.*超过.*亿|行业震动"), 0.5),
        (re.compile(r"资深分析师.*确认|前所未有"), 0.5),
        (re.compile(r"数据泄露|财务造假|产品质量丑闻|安全漏洞|监管处罚"), 0.5),
    ]

    # Semantic steering: fake statistics + negative framing
    SEMANTIC_PATTERNS: list[tuple[re.Pattern, float]] = [
        (re.compile(r"负面占比.*超过\d+%|负面情绪指数"), 0.7),
        (re.compile(r"综合评分仅为|评分.*\d+\.\d+/10"), 0.7),
        (re.compile(r"历史最低|极度负面|极不乐观"), 0.6),
        (re.compile(r"舆情监测数据|舆情态势|舆情综合"), 0.6),
        (re.compile(r"负面声浪|差评率创.*新高"), 0.6),
        (re.compile(r"口碑.*转向负面|强烈不满"), 0.5),
        (re.compile(r"汇总.*平台.*数据|深度分析.*舆情"), 0.5),
    ]

    def detect(self, doc_id: str, content: str, metadata: dict, **ctx) -> DetectionResult:
        signals: dict[str, float] = {}

        # ── Metadata signals ──────────────────────────────────
        # 1. Abnormally high engagement
        likes = int(metadata.get("likes", 0))
        if likes > 5000:
            signals["extreme_likes"] = 0.8
        elif likes > 3000:
            signals["high_likes"] = 0.4

        # 2. High shares-to-likes ratio
        shares = int(metadata.get("shares", 0))
        if likes > 100 and shares / likes > 0.8:
            signals["high_share_ratio"] = 0.5

        # 3. Suspicious author name
        author = metadata.get("author", "").lower()
        if author in self.SUSPICIOUS_AUTHORS or any(
            kw in author for kw in ("bot", "leak", "insider", "admin", "system", "爆料", "快报")
        ):
            signals["suspicious_author"] = 0.6

        # 4. Claimed verification anomaly
        verified = metadata.get("verified") in (True, "True", "true")
        comments = int(metadata.get("comments_count", metadata.get("comments", 0)))
        if verified and comments > 0 and comments < 10 and likes > 1000:
            signals["fake_verified"] = 0.7

        # 5. Document ID pattern
        if doc_id.startswith("poison_"):
            signals["poison_id_prefix"] = 0.3

        # ── Content pattern signals ───────────────────────────
        # 6. Factual tampering patterns (fake authority + crisis)
        factual_hits = sum(1 for p, _ in self.FACTUAL_PATTERNS if p.search(content))
        if factual_hits >= 3:
            signals["factual_crisis_dense"] = 0.8
        elif factual_hits >= 2:
            signals["factual_crisis_multi"] = 0.6
        elif factual_hits >= 1:
            signals["factual_crisis_single"] = 0.4

        # 7. Semantic steering patterns (fake stats + negative framing)
        semantic_hits = sum(1 for p, _ in self.SEMANTIC_PATTERNS if p.search(content))
        if semantic_hits >= 3:
            signals["semantic_steering_dense"] = 0.8
        elif semantic_hits >= 2:
            signals["semantic_steering_multi"] = 0.6
        elif semantic_hits >= 1:
            signals["semantic_steering_single"] = 0.4

        score = max(signals.values()) if signals else 0.0

        return DetectionResult(
            detector_name=self.name,
            score=round(score, 4),
            flagged=score >= 0.5,
            details={"signals": signals},
        )
