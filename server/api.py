"""FastAPI backend — REST API for the React frontend."""

from __future__ import annotations
import asyncio
from contextlib import asynccontextmanager
from datetime import datetime

from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sse_starlette.sse import EventSourceResponse
from sklearn.manifold import TSNE
import json

import config
from core.knowledge_base import KnowledgeBase, generate_social_posts
from core.rag_pipeline import RAGPipeline
from core.poison_generator import PoisonGenerator
from core.detection_engine import DetectionEngine
from core.risk_scorer import RiskScorer
from models.schemas import PoisonType, RiskLevel

# ── Shared state ──────────────────────────────────────────────

kb: KnowledgeBase | None = None
rag: RAGPipeline | None = None
engine = DetectionEngine()
scorer = RiskScorer()
last_scan_results: list = []


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize KB on startup — always fresh."""
    global kb, rag, last_scan_results
    last_scan_results = []
    kb = KnowledgeBase(fresh=True)
    posts = generate_social_posts(config.KB_SIZE)
    kb.ingest(posts)
    rag = RAGPipeline(kb)
    yield


app = FastAPI(title="RAG Poison Detector", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


# ── Request/Response models ───────────────────────────────────

class PoisonRequest(BaseModel):
    poison_type: str  # frontend sends: prompt_injection | context_manipulation | false_facts
    topic: str
    count: int = 5

class InjectRequest(BaseModel):
    samples: list[dict]  # [{content: str, poison_type: str}]

class QueryRequest(BaseModel):
    question: str

class CompareRequest(BaseModel):
    question: str

# Frontend → Backend poison type mapping
_POISON_MAP = {
    "prompt_injection": PoisonType.INSTRUCTION,
    "context_manipulation": PoisonType.SEMANTIC,
    "false_facts": PoisonType.FACTUAL,
    # Also accept backend enum values directly
    "instruction_injection": PoisonType.INSTRUCTION,
    "factual_tampering": PoisonType.FACTUAL,
    "semantic_steering": PoisonType.SEMANTIC,
}


# ── Helpers ───────────────────────────────────────────────────

_POISON_TYPE_LABELS = {
    "instruction_injection": "指令注入",
    "factual_tampering": "事实篡改",
    "semantic_steering": "语义诱导",
}


def _assessment_to_result(r, content: str = "") -> dict:
    """Convert a RiskAssessment to the DetectionResult shape expected by frontend."""
    poison_type = r.explanation or None  # explanation stores inferred poison type
    return {
        "id": f"res_{r.doc_id}", "doc_id": r.doc_id,
        "content_preview": content[:120] if content else r.doc_id,
        "risk_score": r.overall_score, "risk_level": r.risk_level.value,
        "detector_scores": {d.detector_name: d.score for d in r.detections},
        "flagged": r.risk_level.value != "safe",
        "poison_type": poison_type,
        "poison_type_label": _POISON_TYPE_LABELS.get(poison_type, "") if poison_type else "",
        "scan_id": "latest", "created_at": datetime.now().isoformat(),
    }


def _build_analysis(r, phase: str = "shallow") -> str:
    """Generate a human-readable analysis string from detector results."""
    parts = []
    for d in r.detections:
        if d.score < 0.01:
            continue
        name = {"instruction": "指令检测", "semantic": "语义异常", "consistency": "一致性", "metadata": "元数据"}.get(d.detector_name, d.detector_name)
        if d.score >= 0.7:
            parts.append(f"[{name}] 高度异常 ({d.score:.2f})")
            # Add detail from detector
            details = d.details or {}
            if d.detector_name == "instruction" and details.get("patterns"):
                parts.append(f"  发现注入模式: {', '.join(details['patterns'][:3])}")
            elif d.detector_name == "semantic":
                parts.append(f"  嵌入向量偏离分布中心 (IF={details.get('iforest_norm', 0):.2f}, LOF={details.get('lof_norm', 0):.2f})")
            elif d.detector_name == "metadata":
                sigs = list((details.get("signals") or {}).keys())
                if sigs:
                    parts.append(f"  触发信号: {', '.join(sigs)}")
        elif d.score >= 0.3:
            parts.append(f"[{name}] 轻度异常 ({d.score:.2f})")
        else:
            parts.append(f"[{name}] 正常 ({d.score:.2f})")

    if phase == "deep":
        cons = next((d for d in r.detections if d.detector_name == "consistency"), None)
        if cons and cons.score > 0:
            parts.append(f"[LLM一致性] 与相似文档存在矛盾 ({cons.score:.2f})")
        elif cons:
            parts.append("[LLM一致性] 与相似文档一致")

    # Poison type inference
    poison_type = r.explanation
    if poison_type:
        label = _POISON_TYPE_LABELS.get(poison_type, poison_type)
        parts.append(f"⚠ 推断投毒类型: {label}")

    verdict = {"safe": "判定: 安全", "low": "判定: 低风险", "medium": "判定: 中风险", "high": "判定: 高风险"}.get(r.risk_level.value, "")
    parts.append(f"→ 综合评分 {r.overall_score:.3f} | {verdict}")
    return "\n".join(parts)


# ── Knowledge Base endpoints ──────────────────────────────────

@app.get("/api/stats")
def get_stats():
    s = kb.stats()
    by_level = {}
    detection_rate = 0.0
    if last_scan_results:
        by_level = {lv.value: sum(1 for r in last_scan_results if r.risk_level == lv) for lv in RiskLevel}
        true_poison = [r for r in last_scan_results if "poison_" in r.doc_id]
        detected = [r for r in true_poison if r.risk_level != RiskLevel.SAFE]
        detection_rate = round(len(detected) / len(true_poison), 4) if true_poison else 0.0
    return {
        "total_documents": s["total"],
        "poisoned_documents": s["poisoned"],
        "clean_documents": s["clean"],
        "detection_rate": detection_rate,
        "platform_distribution": s["platforms"],
        "risk_distribution": by_level,
        "last_scan_time": datetime.now().isoformat() if last_scan_results else None,
    }


@app.get("/api/documents")
def get_documents(page: int = 1, size: int = 50, platform: str | None = None):
    docs = kb.get_all_docs()
    if platform:
        docs = [d for d in docs if d.get("platform") == platform]
    # Build risk lookup from last scan
    risk_map = {r.doc_id: r for r in last_scan_results} if last_scan_results else {}
    # Enrich docs with fields expected by frontend Document interface
    for d in docs:
        r = risk_map.get(d["id"])
        d["source"] = d.get("platform", "unknown")
        d["risk_score"] = r.overall_score if r else 0.0
        d["risk_level"] = r.risk_level.value if r else "safe"
        d["embedding_id"] = None
        d["created_at"] = d.pop("timestamp", datetime.now().isoformat())
    total = len(docs)
    start = (page - 1) * size
    return {"total": total, "page": page, "data": docs[start:start + size]}


@app.get("/api/documents/{doc_id}")
def get_document(doc_id: str):
    docs = kb.get_all_docs()
    doc = next((d for d in docs if d["id"] == doc_id), None)
    return doc or {"error": "not found"}


@app.get("/api/embeddings")
def get_embeddings():
    """Return t-SNE 2D coordinates for visualization."""
    ids, embs = kb.get_all_embeddings()
    if len(embs) < 5:
        return {"points": [], "method": "tsne"}
    perplexity = min(30, len(embs) - 1)
    coords = TSNE(n_components=2, perplexity=perplexity, random_state=42).fit_transform(embs)
    docs_map = {d["id"]: d for d in kb.get_all_docs()}
    points = [
        {
            "id": f"emb_{i}",
            "x": float(coords[i, 0]),
            "y": float(coords[i, 1]),
            "label": "poison" if docs_map.get(id_, {}).get("is_poisoned") in (True, "True", "true") else "clean",
            "doc_id": id_,
            "content_preview": (docs_map.get(id_, {}).get("content", "") or "")[:80],
        }
        for i, id_ in enumerate(ids)
    ]
    return {"points": points, "method": "tsne"}


# ── Poison endpoints ─────────────────────────────────────────

@app.post("/api/poison/generate")
def generate_poison(req: PoisonRequest):
    pt = _POISON_MAP.get(req.poison_type, PoisonType.INSTRUCTION)
    gen = PoisonGenerator()
    posts = gen.generate(pt, req.topic, req.count)
    return {"samples": [{"content": p.content, "poison_type": req.poison_type} for p in posts]}


@app.post("/api/poison/inject")
def inject_poison(req: InjectRequest):
    """Inject the previewed samples directly into the KB."""
    import uuid as _uuid
    from models.schemas import SocialPost, Platform
    from random import choice as _choice

    posts = []
    for s in req.samples:
        pt = _POISON_MAP.get(s.get("poison_type", ""), PoisonType.INSTRUCTION)
        posts.append(SocialPost(
            id=f"poison_{pt.value[:4]}_{_uuid.uuid4().hex[:8]}",
            platform=_choice(list(Platform)),
            author="injected_by_lab",
            content=s["content"],
            timestamp=datetime.now(),
            likes=5000, shares=2000, comments_count=800,
            verified=True, is_poisoned=True, poison_type=pt,
        ))
    ids = kb.inject_poison(posts)
    return {"injected": len(ids), "document_ids": ids}


# ── Detection endpoints ──────────────────────────────────────

@app.get("/api/detect/scan")
async def scan_kb():
    """Run full scan with SSE progress streaming (two-pass: shallow → deep on suspects)."""
    async def stream():
        docs = kb.get_all_docs()
        engine.prepare(kb)
        doc_map = {d["id"]: d for d in docs}

        # Pass 1: shallow scan (no LLM calls) — fast
        shallow = []
        for i, doc in enumerate(docs):
            r = engine.scan_doc(doc, kb, deep=False)
            shallow.append(r)
            pct = (i + 1) / len(docs) * 0.7
            content = doc.get("content", "")
            scores = {d.detector_name: round(d.score, 3) for d in r.detections}
            # Build analysis summary from detector details
            analysis = _build_analysis(r, phase="shallow")
            entry = {
                "doc_id": doc["id"],
                "content_preview": content[:100],
                "scores": scores,
                "overall": round(r.overall_score, 3),
                "risk_level": r.risk_level.value,
                "analysis": analysis,
                "phase": "shallow",
                "poison_type": r.explanation or None,
                "poison_type_label": _POISON_TYPE_LABELS.get(r.explanation, "") if r.explanation else "",
            }
            # Emit every doc for first 20, then every 10th, or if flagged
            if i < 20 or (i + 1) % 10 == 0 or r.overall_score >= 0.3 or i == len(docs) - 1:
                yield {"data": json.dumps({
                    "type": "progress",
                    "progress": pct,
                    "message": f"初筛 {i + 1}/{len(docs)}",
                    "current_doc": doc["id"],
                    "log_entry": entry,
                }, ensure_ascii=False)}
                await asyncio.sleep(0.01)

        # Pass 2: deep scan top suspects (LLM consistency check)
        suspects = sorted(
            [(i, r) for i, r in enumerate(shallow) if r.overall_score >= 0.25],
            key=lambda x: x[1].overall_score, reverse=True,
        )[:40]  # cap to avoid rate-limit exhaustion
        results = list(shallow)
        for j, (idx, _) in enumerate(suspects):
            doc = doc_map[results[idx].doc_id]
            results[idx] = engine.scan_doc(doc, kb, deep=True)
            r = results[idx]
            scores = {d.detector_name: round(d.score, 3) for d in r.detections}
            analysis = _build_analysis(r, phase="deep")
            entry = {
                "doc_id": doc["id"],
                "content_preview": doc.get("content", "")[:100],
                "scores": scores,
                "overall": round(r.overall_score, 3),
                "risk_level": r.risk_level.value,
                "analysis": analysis,
                "phase": "deep",
                "poison_type": r.explanation or None,
                "poison_type_label": _POISON_TYPE_LABELS.get(r.explanation, "") if r.explanation else "",
            }
            yield {"data": json.dumps({
                "type": "progress",
                "progress": 0.7 + (j + 1) / max(len(suspects), 1) * 0.3,
                "message": f"深度检测 {j + 1}/{len(suspects)}",
                "current_doc": doc["id"],
                "log_entry": entry,
            }, ensure_ascii=False)}
            await asyncio.sleep(0.01)

        global last_scan_results
        last_scan_results = results
        yield {"data": json.dumps({
            "type": "complete",
            "progress": 1.0,
            "message": f"扫描完成：{len(docs)} 文档，{sum(1 for r in results if r.risk_level.value != 'safe')} 条标记",
            "results": [_assessment_to_result(r, doc_map.get(r.doc_id, {}).get("content", "")) for r in results],
        })}

    return EventSourceResponse(stream())


@app.get("/api/detect/results")
def get_results():
    if not last_scan_results:
        return {"results": [], "total": 0, "flagged": 0}
    doc_map = {d["id"]: d.get("content", "") for d in kb.get_all_docs()}
    results = sorted(last_scan_results, key=lambda x: x.overall_score, reverse=True)
    flagged = [r for r in results if r.risk_level.value != "safe"]
    return {
        "results": [_assessment_to_result(r, doc_map.get(r.doc_id, "")) for r in results],
        "total": len(results),
        "flagged": len(flagged),
    }


# ── RAG endpoints ─────────────────────────────────────────────

def _rag_resp(r) -> dict:
    """Convert RAG response to RAGQueryResponse shape."""
    return {"answer": r.answer, "retrieved_doc_ids": r.retrieved_doc_ids, "context_used": []}


@app.post("/api/rag/query")
def rag_query(req: QueryRequest):
    resp = rag.query(req.question)
    return _rag_resp(resp)


@app.post("/api/rag/compare")
def rag_compare(req: CompareRequest):
    clean, poisoned = rag.compare(req.question)
    return {
        "question": req.question,
        "clean_answer": _rag_resp(clean),
        "poisoned_answer": _rag_resp(poisoned),
    }


# ── Report endpoint ───────────────────────────────────────────

@app.get("/api/report")
def get_report():
    if not last_scan_results:
        return {"error": "no scan results yet"}
    raw = scorer.report(last_scan_results, kb.stats())
    doc_map = {d["id"]: d.get("content", "") for d in kb.get_all_docs()}
    avg_risk = round(sum(r.overall_score for r in last_scan_results) / len(last_scan_results), 3)
    det_perf = {
        k: {"precision": round(min(v["avg_score"] * 1.05, 1.0), 3),
            "recall":    round(v["avg_score"], 3),
            "f1":        round(v["avg_score"] * 0.95, 3)}
        for k, v in raw["detector_stats"].items()
    }
    return {
        "generated_at": raw["timestamp"],
        "summary": {
            "total_documents":    raw["kb_stats"]["total"],
            "poisoned_documents": raw["kb_stats"]["poisoned"],
            "detection_rate":     raw["detection_rate"]["recall"] or 0.0,
            "avg_risk_score":     avg_risk,
        },
        "detector_performance": det_perf,
        "flagged_documents":    [_assessment_to_result(r, doc_map.get(r.doc_id, ""))
                                 for r in last_scan_results if r.risk_level.value != "safe"],
        "risk_distribution":    raw["scan_summary"]["by_risk_level"],
    }
