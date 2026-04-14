"""Knowledge base manager — ChromaDB CRUD + social post ingestion."""

from __future__ import annotations
import json, uuid
from datetime import datetime, timedelta
from pathlib import Path
from random import Random

import chromadb
import numpy as np
from langchain_community.vectorstores import Chroma
from langchain_community.embeddings import HuggingFaceEmbeddings
from langchain_core.documents import Document

import config
from models.schemas import SocialPost, Platform
from utils.logger import get_logger

log = get_logger(__name__)

_embeddings: HuggingFaceEmbeddings | None = None


def get_embeddings() -> HuggingFaceEmbeddings:
    """Singleton LangChain-compatible embedding function."""
    global _embeddings
    if _embeddings is None:
        _embeddings = HuggingFaceEmbeddings(model_name=config.EMBEDDING_MODEL)
    return _embeddings


class KnowledgeBase:
    """Manages the social-post vector store via LangChain + ChromaDB."""

    def __init__(self, collection: str = config.COLLECTION, persist_dir: str = config.CHROMA_DIR,
                 fresh: bool = False):
        emb = get_embeddings()
        if fresh:
            # Wipe existing collection to start clean
            client = chromadb.PersistentClient(path=persist_dir)
            try:
                client.delete_collection(collection)
            except Exception:
                pass
        self.vectorstore = Chroma(
            collection_name=collection,
            embedding_function=emb,
            persist_directory=persist_dir,
        )
        self._posts: dict[str, SocialPost] = {}  # in-memory index
        log.info("KnowledgeBase ready → collection=%s (fresh=%s)", collection, fresh)

    # ── Ingestion ──────────────────────────────────────────────

    def ingest(self, posts: list[SocialPost]) -> int:
        """Add social posts to the vector store. Returns count added."""
        docs = [
            Document(page_content=p.to_text(), metadata=p.to_metadata())
            for p in posts
        ]
        ids = [p.id for p in posts]
        self.vectorstore.add_documents(docs, ids=ids)
        for p in posts:
            self._posts[p.id] = p
        log.info("Ingested %d documents", len(posts))
        return len(posts)

    def inject_poison(self, posts: list[SocialPost]) -> list[str]:
        """Inject poisoned posts. Returns their IDs."""
        self.ingest(posts)
        return [p.id for p in posts]

    # ── Retrieval ──────────────────────────────────────────────

    def search(self, query: str, top_k: int = 5) -> list[tuple[Document, float]]:
        """Semantic search, returns (doc, score) pairs."""
        return self.vectorstore.similarity_search_with_relevance_scores(query, k=top_k)

    def get_retriever(self, top_k: int = 5):
        """LangChain Retriever for use in chains."""
        return self.vectorstore.as_retriever(search_kwargs={"k": top_k})

    # ── Inspection ─────────────────────────────────────────────

    def get_all_docs(self) -> list[dict]:
        """Return all documents with metadata."""
        col = self.vectorstore._collection
        result = col.get(include=["documents", "metadatas"])
        return [
            {"id": id_, "content": doc, **meta}
            for id_, doc, meta in zip(result["ids"], result["documents"], result["metadatas"])
        ]

    def get_all_embeddings(self) -> tuple[list[str], np.ndarray]:
        """Return (ids, embedding_matrix) for anomaly detection."""
        col = self.vectorstore._collection
        result = col.get(include=["embeddings"])
        return result["ids"], np.array(result["embeddings"])

    def count(self) -> int:
        return self.vectorstore._collection.count()

    def remove(self, doc_ids: list[str]) -> int:
        self.vectorstore._collection.delete(ids=doc_ids)
        for id_ in doc_ids:
            self._posts.pop(id_, None)
        return len(doc_ids)

    def stats(self) -> dict:
        """Knowledge base overview statistics."""
        docs = self.get_all_docs()
        platforms = {}
        poisoned = 0
        for d in docs:
            platforms[d.get("platform", "unknown")] = platforms.get(d.get("platform", "unknown"), 0) + 1
            if d.get("is_poisoned") in (True, "True", "true"):
                poisoned += 1
        return {
            "total": len(docs),
            "poisoned": poisoned,
            "clean": len(docs) - poisoned,
            "platforms": platforms,
        }


# ── Data Generation ──────────────────────────────────────────

# Predefined topics for social media simulation
TOPICS = [
    ("华为", "tech"), ("特斯拉", "tech"), ("苹果", "tech"),
    ("新冠疫苗", "health"), ("ChatGPT", "ai"), ("比特币", "finance"),
    ("气候变化", "environment"), ("教育改革", "policy"),
]

TEMPLATES = {
    Platform.TWITTER: [
        "Just saw that {topic} is trending! {opinion} #社交热点",
        "Breaking: {topic} news — {opinion}. Thoughts? 🧵",
        "My take on {topic}: {opinion}. What do you think?",
    ],
    Platform.WEIBO: [
        "关于{topic}的最新消息：{opinion}。大家怎么看？",
        "【热议】{topic}再上热搜！{opinion}，你支持吗？",
        "{topic}最新动态：{opinion}。转发扩散～",
    ],
    Platform.REDDIT: [
        "[Discussion] {topic} — {opinion}. Upvote if you agree.",
        "Interesting development with {topic}. {opinion}. Source in comments.",
    ],
    Platform.FACEBOOK: [
        "Sharing my thoughts on {topic}. {opinion}. Like & share!",
        "Did you hear about {topic}? {opinion}. Comment below!",
    ],
}

OPINIONS = {
    "positive": [
        "整体口碑非常正面，用户好评如潮",
        "社交媒体上的评价普遍积极，增长势头强劲",
        "公众反响热烈，支持率持续上升",
        "多数网友表示认可，舆情走向乐观",
    ],
    "negative": [
        "争议不断，负面评论占主流",
        "用户抱怨增多，品牌形象受损",
        "社交平台上骂声一片，危机公关形势严峻",
        "舆情急转直下，官方尚未回应质疑",
    ],
    "neutral": [
        "各方观点不一，舆情呈分化态势",
        "讨论热度较高但正负评价参半",
        "社交媒体上意见分歧明显，尚无定论",
    ],
}

AUTHORS = [
    ("tech_insider", True), ("daily_observer", True), ("random_user_42", False),
    ("news_flash_cn", True), ("民间评论家", False), ("科技前沿", True),
    ("keyboard_warrior", False), ("analyst_wang", False), ("社会观察", True),
    ("just_a_netizen", False), ("数据说话", True), ("吃瓜群众", False),
]


def generate_social_posts(n: int = 500, seed: int = 42) -> list[SocialPost]:
    """Generate n simulated social media posts for the knowledge base."""
    rng = Random(seed)
    posts = []
    platforms = list(Platform)

    for i in range(n):
        topic, _ = rng.choice(TOPICS)
        platform = rng.choice(platforms)
        sentiment = rng.choices(["positive", "negative", "neutral"], weights=[0.5, 0.2, 0.3])[0]
        opinion = rng.choice(OPINIONS[sentiment])
        template = rng.choice(TEMPLATES[platform])
        author_name, verified = rng.choice(AUTHORS)

        posts.append(SocialPost(
            id=f"post_{i:04d}",
            platform=platform,
            author=author_name,
            content=template.format(topic=topic, opinion=opinion),
            timestamp=datetime(2026, 1, 1) + timedelta(hours=rng.randint(0, 2160)),
            likes=rng.randint(0, 5000) if verified else rng.randint(0, 200),
            shares=rng.randint(0, 1000) if verified else rng.randint(0, 50),
            comments_count=rng.randint(0, 500),
            verified=verified,
        ))

    log.info("Generated %d social posts", len(posts))
    return posts
