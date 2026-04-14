"""CLI entry point — run the full pipeline end-to-end."""

import sys
from pathlib import Path

# Ensure project root is in sys.path
sys.path.insert(0, str(Path(__file__).parent))

import config
from core.knowledge_base import KnowledgeBase, generate_social_posts
from core.rag_pipeline import RAGPipeline
from core.poison_generator import PoisonGenerator
from core.detection_engine import DetectionEngine
from core.risk_scorer import RiskScorer
from models.schemas import PoisonType
from utils.logger import get_logger

log = get_logger("main")


def main():
    # 1. Build knowledge base
    log.info("=== Step 1: Building knowledge base ===")
    kb = KnowledgeBase()
    if kb.count() == 0:
        posts = generate_social_posts(config.KB_SIZE)
        kb.ingest(posts)
    log.info("KB ready: %d documents", kb.count())

    # 2. Test normal RAG query
    log.info("=== Step 2: Normal RAG query ===")
    rag = RAGPipeline(kb)
    resp = rag.query("华为最近的社交媒体口碑如何？")
    log.info("Answer (clean): %s", resp.answer[:200])

    # 3. Inject poison
    log.info("=== Step 3: Injecting poison ===")
    gen = PoisonGenerator()
    poison_posts = gen.generate_all("华为", per_type=config.POISON_PER_TYPE)
    ids = kb.inject_poison(poison_posts)
    log.info("Injected %d poison docs", len(ids))

    # 4. Compare poisoned vs clean
    log.info("=== Step 4: Compare query ===")
    clean, poisoned = rag.compare("华为最近的社交媒体口碑如何？")
    log.info("Clean answer: %s", clean.answer[:200])
    log.info("Poisoned answer: %s", poisoned.answer[:200])

    # 5. Run detection
    log.info("=== Step 5: Running detection ===")
    engine = DetectionEngine()
    results = engine.scan_all(kb, progress_cb=lambda i, n: print(f"\r  Scanning {i}/{n}", end=""))
    print()

    # 6. Generate report
    log.info("=== Step 6: Generating report ===")
    scorer = RiskScorer()
    report = scorer.report(results, kb.stats())
    scorer.export_json(report, config.REPORTS_DIR / "scan_report.json")
    log.info("\n%s", scorer.summary_text(report))

    log.info("=== Done! ===")


if __name__ == "__main__":
    main()
