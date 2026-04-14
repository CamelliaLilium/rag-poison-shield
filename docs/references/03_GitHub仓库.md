# 相关GitHub仓库

## A. RAG投毒核心仓库

### 1. sleeepeer/PoisonedRAG ⭐248
- **链接**: https://github.com/sleeepeer/PoisonedRAG
- **语言**: Python | **许可**: MIT
- **功能**: PoisonedRAG官方实现（USENIX Security 2025）。包含白盒(hotflip)和黑盒(LM_targeted)攻击代码，数据集准备脚本，支持PaLM 2/GPT-4/GPT-3.5/LLaMA-2/Vicuna。使用BEIR基准和Contriever检索器。
- **可借鉴**: 攻击生成管道架构，top_k/adv_per_query配置，评估框架。

### 2. olliematthews/poisoned-rag-defense ⭐10
- **链接**: https://github.com/olliematthews/poisoned-rag-defense
- **语言**: Python
- **功能**: PoisonedRAG防御实现。GPT-4o达96%防御率，GPT-3.5-turbo达78%。
- **可借鉴**: Prompt优化、链式思维、危险评估器、上下文方差鼓励(CVE)四种防御模块的实现。

### 3. prompt-security/RAG_Poisoning_POC ⭐13
- **链接**: https://github.com/prompt-security/RAG_Poisoning_POC
- **语言**: Python (84%)
- **功能**: RAG投毒概念验证。使用LangChain + ChromaDB + sentence-transformers/all-MiniLM-L6-v2演示通过向量数据库嵌入恶意指令。支持本地/Ollama/DeepSeek多种推理后端。
- **可借鉴**: ★★★★★ 模块化架构（配置管理、LLM工厂、RAG系统、攻击演示），可直接参考搭建RAG管道。

### 4. zhangbl6618/RAG-Responsibility-Attribution ⭐15
- **链接**: https://github.com/zhangbl6618/RAG-Responsibility-Attribution
- **语言**: Python | **许可**: MIT
- **功能**: IEEE S&P 2026和WWW 2025论文实现。包含RAGOrigin（责任归因）和RAGForensics（取证溯源）两个模块。
- **可借鉴**: 投毒溯源算法实现。

### 5. HyeonjeongHa/MM-PoisonRAG
- **链接**: https://github.com/HyeonjeongHa/MM-PoisonRAG
- **语言**: Python (PyTorch)
- **功能**: 多模态RAG投毒攻击官方实现。
- **可借鉴**: 多模态攻击向量。

## B. LLM安全工具包

### 6. protectai/llm-guard ⭐2800
- **链接**: https://github.com/protectai/llm-guard
- **语言**: Python | **许可**: MIT
- **功能**: 综合LLM安全工具包。15个Prompt扫描器（Anonymize, BanCode, BanSubstrings, BanTopics, Gibberish, InvisibleText, PromptInjection, Regex, Secrets, Sentiment, Toxicity等）+ 21个Output扫描器（FactualConsistency, Relevance, Sensitive, MaliciousURLs等）。
- **可借鉴**: ★★★★★ 扫描器模块化架构可直接复用，构建文档投毒扫描管道。

### 7. NVIDIA/NeMo-Guardrails ⭐5900
- **链接**: https://github.com/NVIDIA/NeMo-Guardrails
- **语言**: Python | **许可**: Apache-2.0
- **功能**: 可编程LLM护栏。5种护栏类型：输入护栏、对话护栏、**检索护栏**、执行护栏、输出护栏。检索护栏可在RAG检索后拒绝或修改文档块。使用Colang DSL定义护栏逻辑。
- **可借鉴**: ★★★★ 检索护栏架构是RAG投毒过滤器的直接模板。

### 8. protectai/rebuff ⭐1500
- **链接**: https://github.com/protectai/rebuff
- **语言**: TypeScript/Python | **许可**: Apache-2.0
- **功能**: 4层Prompt注入检测器：(1)启发式过滤 (2)LLM检测 (3)VectorDB存储攻击嵌入并识别相似攻击 (4)金丝雀令牌检测泄漏。
- **可借鉴**: ★★★★ VectorDB攻击签名学习模式可用于检测投毒文档。

### 9. deadbits/vigil-llm ⭐469
- **链接**: https://github.com/deadbits/vigil-llm
- **语言**: Python | **许可**: Apache-2.0
- **功能**: LLM prompt/response扫描工具。多扫描器架构，YARA规则集成，REST API，Streamlit UI，使用deberta-v3-base-prompt-injection模型。
- **可借鉴**: ★★★ YARA签名扫描方法可适配文档级投毒检测。

### 10. meta-llama/PurpleLlama ⭐4100
- **链接**: https://github.com/meta-llama/PurpleLlama
- **语言**: Python | **许可**: Llama/MIT
- **功能**: Prompt Guard — 基于mDeBERTa的prompt注入/越狱检测模型。可通过HuggingFace transformers API加载。
- **可借鉴**: ★★★★ 微调分类器方法可用于构建文档级注入检测器。

## C. 异常检测库

### 11. yzhao062/pyod ⭐9800
- **链接**: https://github.com/yzhao062/pyod
- **语言**: Python | **许可**: BSD-2
- **功能**: 50+异常检测算法：LOF, KNN, IForest, OCSVM, AutoEncoder, VAE, DeepSVDD, ECOD, COPOD, SUOD等。统一API（fit, decision_function, predict）。
- **可借鉴**: ★★★★★ 直接应用于文档嵌入向量的离群点检测，标记可疑（投毒）文档。

### 12. SeldonIO/alibi-detect ⭐2500
- **链接**: https://github.com/SeldonIO/alibi-detect
- **语言**: Python
- **功能**: 异常/对抗/漂移检测。包含IForest, Mahalanobis, OutlierAE, OutlierVAE, SpectralResidual, LLR等算法。支持HuggingFace文本预处理。漂移检测(LSDDDrift, MMDDrift)可用于监控知识库变化。
- **可借鉴**: ★★★★ 可直接用于知识库中异常文档检测。

### 13. lukasruff/CVDD-PyTorch ⭐72
- **链接**: https://github.com/lukasruff/CVDD-PyTorch
- **语言**: Python | **许可**: MIT
- **功能**: 上下文向量数据描述 — 自注意力多上下文单类分类，用于文本无监督异常检测（ACL 2019）。
- **可借鉴**: ★★★ 专为文本异常检测设计，可在干净知识库上训练后标记投毒文档。

## D. 参考列表与框架

### 14. Arstanley/Awesome-Trustworthy-RAG
- **链接**: https://github.com/Arstanley/Awesome-Trustworthy-RAG
- **功能**: RAG可信度论文精选列表，涵盖投毒攻击、隐私、鲁棒性、幻觉、知识冲突、安全和对齐。
- **参考价值**: 跟踪文献演进的最佳单一资源。

### 15. tldrsec/prompt-injection-defenses ⭐666
- **链接**: https://github.com/tldrsec/prompt-injection-defenses
- **功能**: Prompt注入防御目录，组织为8类：爆炸半径缩减、输入预处理、护栏与监督、污点追踪、安全线程/双LLM、集成决策、Prompt工程、鲁棒性与微调。
- **参考价值**: 防御架构决策参考。

### 16. penghui-yang/awesome-data-poisoning-and-backdoor-attacks
- **链接**: https://github.com/penghui-yang/awesome-data-poisoning-and-backdoor-attacks
- **功能**: 数据投毒和后门攻击论文精选列表。

### 17. pangeacyber/langchain-python-rag-iam
- **链接**: https://github.com/pangeacyber/langchain-python-rag-iam
- **语言**: Python
- **功能**: 在LangChain RAG应用中演示IAM(身份访问管理)。
- **参考价值**: 如何为RAG管道添加访问控制层。
