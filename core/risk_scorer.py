"""Risk scorer — generates structured detection reports."""

from __future__ import annotations
import json
from datetime import datetime
from pathlib import Path

from models.schemas import RiskAssessment, RiskLevel
from utils.logger import get_logger

log = get_logger(__name__)


class RiskScorer:
    """Aggregates scan results into a comprehensive risk report."""

    def report(self, assessments: list[RiskAssessment], kb_stats: dict) -> dict:
        """Generate a structured JSON report from scan results."""
        flagged = [a for a in assessments if a.risk_level != RiskLevel.SAFE]
        by_level = {level.value: sum(1 for a in assessments if a.risk_level == level) for level in RiskLevel}

        # Per-detector performance
        detector_stats = {}
        for a in assessments:
            for d in a.detections:
                name = d.detector_name
                if name not in detector_stats:
                    detector_stats[name] = {"total_score": 0, "flagged": 0, "count": 0}
                detector_stats[name]["total_score"] += d.score
                detector_stats[name]["flagged"] += int(d.flagged)
                detector_stats[name]["count"] += 1

        for v in detector_stats.values():
            v["avg_score"] = round(v["total_score"] / v["count"], 4) if v["count"] else 0

        # Detection rate (if ground truth available)
        true_poison = [a for a in assessments if "poison_" in a.doc_id]
        detected_poison = [a for a in true_poison if a.risk_level != RiskLevel.SAFE]
        false_positives = [a for a in flagged if "poison_" not in a.doc_id]

        return {
            "timestamp": datetime.now().isoformat(),
            "kb_stats": kb_stats,
            "scan_summary": {
                "total_scanned": len(assessments),
                "flagged": len(flagged),
                "by_risk_level": by_level,
            },
            "detection_rate": {
                "true_poison_count": len(true_poison),
                "detected": len(detected_poison),
                "recall": round(len(detected_poison) / len(true_poison), 4) if true_poison else None,
                "false_positives": len(false_positives),
                "fpr": round(len(false_positives) / (len(assessments) - len(true_poison)), 4)
                      if (len(assessments) - len(true_poison)) > 0 else 0,
            },
            "detector_stats": detector_stats,
            "flagged_documents": [
                {
                    "doc_id": a.doc_id,
                    "score": a.overall_score,
                    "level": a.risk_level.value,
                    "detections": [
                        {"name": d.detector_name, "score": d.score, "flagged": d.flagged}
                        for d in a.detections
                    ],
                }
                for a in sorted(flagged, key=lambda x: x.overall_score, reverse=True)
            ],
        }

    def export_json(self, report: dict, path: str | Path):
        """Save report to JSON file."""
        path = Path(path)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        log.info("Report exported → %s", path)

    def summary_text(self, report: dict) -> str:
        """Human-readable summary string."""
        s = report["scan_summary"]
        d = report["detection_rate"]
        lines = [
            f"扫描文档: {s['total_scanned']}",
            f"标记风险: {s['flagged']}",
            f"风险分布: {s['by_risk_level']}",
        ]
        if d["recall"] is not None:
            lines += [
                f"投毒检测率: {d['detected']}/{d['true_poison_count']} ({d['recall']:.1%})",
                f"误报数: {d['false_positives']} (FPR={d['fpr']:.2%})",
            ]
        return "\n".join(lines)
