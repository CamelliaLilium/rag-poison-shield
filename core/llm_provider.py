"""LLM provider — thin wrapper over AIhubmix OpenAI-compatible API.

Supports sequential fallback and parallel multi-model execution.
"""

from __future__ import annotations
from concurrent.futures import ThreadPoolExecutor, as_completed

from openai import OpenAI
from sentence_transformers import SentenceTransformer
import numpy as np

import config
from utils.logger import get_logger

log = get_logger(__name__)

_client: OpenAI | None = None
_embedder: SentenceTransformer | None = None
_pool = ThreadPoolExecutor(max_workers=len(config.LLM_MODELS) * 3)


def _get_client() -> OpenAI:
    global _client
    if _client is None:
        _client = OpenAI(base_url=config.LLM_BASE_URL, api_key=config.LLM_API_KEY)
        log.info("LLM client initialized → %s", config.LLM_BASE_URL)
    return _client


def _get_embedder() -> SentenceTransformer:
    global _embedder
    if _embedder is None:
        _embedder = SentenceTransformer(config.EMBEDDING_MODEL)
        log.info("Embedding model loaded → %s", config.EMBEDDING_MODEL)
    return _embedder


def _call_model(model: str, messages: list[dict], **kwargs) -> str:
    """Single model call — used by both chat() and chat_parallel()."""
    kwargs.setdefault("timeout", 15)  # fast fail on rate limits
    resp = _get_client().chat.completions.create(model=model, messages=messages, **kwargs)
    return resp.choices[0].message.content or ""


def chat(messages: list[dict], model: str | None = None, **kwargs) -> str:
    """Send messages to LLM with sequential fallback across all configured models."""
    last_err: Exception | None = None
    rate_limited = 0
    for m in ([model] if model else config.LLM_MODELS):
        try:
            result = _call_model(m, messages, **kwargs)
            return result
        except Exception as e:
            err_str = str(e)
            if "429" in err_str or "rate" in err_str.lower():
                rate_limited += 1
                if rate_limited >= 3:
                    raise RuntimeError("Rate limited on 3+ models, bailing out")
            log.warning("Model %s failed: %s, trying next...", m, e)
            last_err = e
    raise RuntimeError(f"All models failed. Last error: {last_err}")


def chat_parallel(messages: list[dict], **kwargs) -> str:
    """Fire all models concurrently, return the first successful response."""
    futures = {
        _pool.submit(_call_model, m, messages, **kwargs): m
        for m in config.LLM_MODELS
    }
    for fut in as_completed(futures):
        model = futures[fut]
        try:
            result = fut.result()
            # Cancel remaining futures
            for f in futures:
                f.cancel()
            log.info("Parallel chat: %s responded first", model)
            return result
        except Exception as e:
            log.warning("Parallel chat: %s failed: %s", model, e)
    raise RuntimeError("All models failed in parallel execution")


_rate_limit_count = 0  # global rate limit tracker


def chat_batch(prompts: list[list[dict]], **kwargs) -> list[str]:
    """Execute multiple independent prompts in parallel across all models.

    Distributes prompts round-robin across models for maximum throughput.
    """
    global _rate_limit_count
    models = config.LLM_MODELS
    futures = {}
    for i, msgs in enumerate(prompts):
        model = models[i % len(models)]
        futures[_pool.submit(_call_model, model, msgs, **kwargs)] = i

    results = [""] * len(prompts)
    for fut in as_completed(futures):
        idx = futures[fut]
        try:
            results[idx] = fut.result()
            _rate_limit_count = max(0, _rate_limit_count - 1)  # cool down
        except Exception as e:
            err_str = str(e)
            if "429" in err_str or "rate" in err_str.lower():
                _rate_limit_count += 1
            log.warning("Batch chat item %d failed: %s", idx, e)
            # Skip retry if heavily rate-limited
            if _rate_limit_count >= 5:
                log.warning("Batch: skipping retries due to heavy rate limiting (%d)", _rate_limit_count)
                continue
            try:
                results[idx] = chat(prompts[idx], **kwargs)
            except Exception:
                results[idx] = ""
    return results


def embed(texts: list[str]) -> np.ndarray:
    """Embed texts locally with sentence-transformers. Returns (N, D) array."""
    return _get_embedder().encode(texts, show_progress_bar=False, convert_to_numpy=True)


def embed_single(text: str) -> list[float]:
    """Embed a single text, return flat list."""
    return embed([text])[0].tolist()
