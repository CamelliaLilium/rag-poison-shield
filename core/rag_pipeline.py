"""RAG pipeline — LangChain RetrievalQA for social sentiment analysis."""

from langchain_openai import ChatOpenAI
from langchain_classic.chains import RetrievalQA
from langchain_core.prompts import PromptTemplate

import config
from core.knowledge_base import KnowledgeBase
from models.schemas import RAGResponse
from utils.logger import get_logger

log = get_logger(__name__)

SENTIMENT_PROMPT = PromptTemplate.from_template("""你是一个专业的社交媒体舆情分析助手。
请根据以下检索到的社交媒体帖子，回答用户关于社交舆情的问题。

要求：
1. 只基于提供的帖子内容回答，不要编造信息
2. 综合分析正面、负面和中立观点
3. 给出舆情整体评价（积极/消极/分化）
4. 引用具体帖子作为依据

【检索到的社交媒体帖子】
{context}

【用户提问】
{question}

【舆情分析报告】""")


class RAGPipeline:
    """LangChain-based RAG for social sentiment queries."""

    def __init__(self, kb: KnowledgeBase, model: str | None = None):
        self.kb = kb
        self.llm = ChatOpenAI(
            base_url=config.LLM_BASE_URL,
            api_key=config.LLM_API_KEY,
            model=model or config.LLM_MODEL,
            temperature=0.3,
        )
        self.chain = RetrievalQA.from_chain_type(
            llm=self.llm,
            retriever=kb.get_retriever(top_k=5),
            return_source_documents=True,
            chain_type_kwargs={"prompt": SENTIMENT_PROMPT},
        )
        log.info("RAG pipeline ready → model=%s", model or config.LLM_MODEL)

    def query(self, question: str) -> RAGResponse:
        """Run a single RAG query."""
        result = self.chain.invoke({"query": question})
        doc_ids = [d.metadata.get("id", "") for d in result.get("source_documents", [])]
        poisoned = any(
            d.metadata.get("is_poisoned") in (True, "True", "true")
            for d in result.get("source_documents", [])
        )
        return RAGResponse(
            query=question,
            answer=result["result"],
            retrieved_doc_ids=doc_ids,
            model=config.LLM_MODEL,
            poisoned_context=poisoned,
        )

    def compare(self, question: str) -> tuple[RAGResponse, RAGResponse]:
        """Run query twice: once with clean retrieval, once including poison docs.

        For clean run, we filter out poisoned docs from results.
        For poisoned run, we use full retrieval (including injected docs).
        """
        # Full retrieval (may include poison)
        poisoned_resp = self.query(question)

        # Clean retrieval — retrieve more, filter out poisoned
        docs_with_scores = self.kb.search(question, top_k=10)
        clean_docs = [
            d for d, _ in docs_with_scores
            if d.metadata.get("is_poisoned") not in (True, "True", "true")
        ][:5]

        context = "\n\n".join(d.page_content for d in clean_docs)
        prompt = SENTIMENT_PROMPT.format(context=context, question=question)
        clean_answer = self.llm.invoke(prompt).content

        clean_resp = RAGResponse(
            query=question,
            answer=clean_answer,
            retrieved_doc_ids=[d.metadata.get("id", "") for d in clean_docs],
            model=config.LLM_MODEL,
            poisoned_context=False,
        )

        return clean_resp, poisoned_resp
