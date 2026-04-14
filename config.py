"""Global configuration — single source of truth for all settings."""

from pathlib import Path
from dotenv import load_dotenv
import os

load_dotenv()

# === Paths ===
ROOT = Path(__file__).parent
DATA_DIR = ROOT / "data"
FIGURES_DIR = ROOT / "figures"
REPORTS_DIR = DATA_DIR / "reports"

# === LLM (AIhubmix) ===
LLM_BASE_URL = "https://aihubmix.com/v1"
LLM_API_KEY = os.getenv("AIHUBMIX_API_KEY", "")
LLM_MODEL = os.getenv("LLM_MODEL", "gpt-4o-free")
LLM_MODELS = [
    "gpt-4o-free",
    "qwen3.6-plus-preview-free",
    "coding-glm-5.1-free",
    "kimi-for-coding-free",
    "coding-minimax-m2.5-free",
]

# === Embedding ===
EMBEDDING_MODEL = "all-MiniLM-L6-v2"
EMBEDDING_DIM = 384

# === ChromaDB ===
CHROMA_DIR = str(DATA_DIR / "chromadb")
COLLECTION = "social_posts"

# === Knowledge Base ===
KB_SIZE = 500
POISON_PER_TYPE = 5  # 5 docs per poison type, 3 types = 15 total

# === Detection ===
RISK_THRESHOLDS = {"safe": 0.3, "low": 0.5, "medium": 0.7}
DETECTOR_WEIGHTS = {
    "instruction": 0.35,
    "semantic": 0.30,
    "consistency": 0.20,
    "metadata": 0.15,
}
