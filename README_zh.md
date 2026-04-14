# RAG Poison Shield

**检测、分析并防御针对 RAG 知识库的对抗性投毒攻击。**

[English](README.md)

RAG Poison Shield 是一个全栈安全研究系统，用于模拟和检测针对社交网络场景下检索增强生成（RAG）管道的投毒攻击。系统生成三类对抗性内容，运用四种互补检测算法，并通过交互式仪表盘可视化风险评估结果。

## 核心特性

- **3 种攻击向量** — 指令注入、事实篡改、语义引导
- **4 种检测算法** — 正则模式匹配、嵌入离群检测（IForest + LOF）、一致性分析、元数据异常评分
- **端到端流水线** — 从知识库构建到投毒查询对比再到风险报告
- **全栈可视化仪表盘** — React + ECharts，支持实时扫描和并排 QA 对比
- **可插拔架构** — 继承 `BaseDetector` 即可添加自定义检测器

## 系统架构

```mermaid
graph LR
    subgraph 攻击模拟
        PG[投毒生成器] -->|指令注入<br>事实篡改<br>语义引导| KB
    end

    subgraph 知识库
        SP[社交帖子] --> EMB[向量化<br>all-MiniLM-L6-v2]
        EMB --> KB[(ChromaDB)]
    end

    subgraph 检测引擎
        KB --> D1[指令检测器]
        KB --> D2[语义检测器]
        KB --> D3[一致性检测器]
        KB --> D4[元数据检测器]
    end

    subgraph 风险评估
        D1 & D2 & D3 & D4 --> RS[风险评分器]
        RS --> RPT[报告 & 仪表盘]
    end

    subgraph RAG 管道
        Q[用户查询] --> RET[检索器]
        KB --> RET
        RET --> LLM[LLM / GPT-4o]
        LLM --> A[回答]
    end
```

## 技术栈

| 层级 | 技术 |
|------|------|
| **后端** | Python, FastAPI, LangChain, ChromaDB, Sentence-Transformers |
| **前端** | React 19, TypeScript, Vite, Tailwind CSS, ECharts |
| **检测** | PyOD（Isolation Forest + LOF）, scikit-learn, 正则模式 |
| **LLM** | OpenAI 兼容 API（GPT-4o, Qwen, Kimi, MiniMax, GLM） |

## 快速开始

### 环境要求

- Python 3.10+
- Node.js 18+
- OpenAI 兼容 API 密钥（如 [AIhubmix](https://aihubmix.com)）

### 安装与运行

```bash
# 克隆
git clone https://github.com/CamelliaLilium/rag-poison-shield.git
cd rag-poison-shield

# 后端
pip install -r requirements.txt
cp .env.example .env  # 在 .env 中填入你的 API 密钥

# 前端
cd frontend && npm install && cd ..

# 启动后端（端口 8000）
uvicorn server.api:app --reload --port 8000

# 启动前端（端口 5173，另开终端）
cd frontend && npm run dev
```

### CLI 流水线

```bash
# 运行完整的 攻击 → 检测 → 报告 流水线
python main.py
```

## 项目结构

```
rag-poison-shield/
├── main.py                  # CLI 入口
├── config.py                # 全局配置
├── core/
│   ├── knowledge_base.py    # ChromaDB 向量存储管理
│   ├── rag_pipeline.py      # LangChain RAG 检索与问答
│   ├── poison_generator.py  # 对抗性内容生成
│   ├── detection_engine.py  # 检测编排器
│   ├── risk_scorer.py       # 风险聚合与报告
│   └── llm_provider.py      # LLM API 集成
├── detectors/
│   ├── base.py              # 抽象检测器接口
│   ├── instruction_detector.py
│   ├── semantic_detector.py
│   ├── consistency_detector.py
│   └── metadata_detector.py
├── models/
│   └── schemas.py           # 数据模型（SocialPost, RiskAssessment 等）
├── server/
│   └── api.py               # FastAPI REST 接口
├── frontend/                # React + TypeScript 仪表盘
│   └── src/
│       ├── pages/           # Dashboard, KBBrowser, PoisonLab, DetectionCenter, QACompare, Report
│       ├── components/      # Layout, StatCard, RiskBadge
│       └── api/             # HTTP 客户端
└── docs/                    # 设计文档与参考资料
```

## AI Agent 一键部署提示词

复制对应 AI 编程助手的提示词，即可自动完成项目部署。

### Cursor

```text
克隆仓库 https://github.com/CamelliaLilium/rag-poison-shield.git 到当前目录。使用 pip 安装 requirements.txt 中的 Python 依赖。进入 frontend/ 目录执行 npm install 安装前端依赖。在项目根目录创建 .env 文件，内容为 AIHUBMIX_API_KEY=<你的密钥> 和 LLM_MODEL=gpt-4o-free。使用 uvicorn server.api:app --reload --port 8000 启动 FastAPI 后端。在另一个终端中进入 frontend/ 执行 npm run dev 启动前端开发服务器。验证两个服务均已运行，并在浏览器打开 http://localhost:5173。
```

### VS Code (GitHub Copilot)

```text
@workspace 克隆仓库 https://github.com/CamelliaLilium/rag-poison-shield.git。配置 Python 后端：安装 requirements.txt 依赖，创建 .env 文件填入 AIHUBMIX_API_KEY=<你的密钥> 和 LLM_MODEL=gpt-4o-free。配置前端：在 frontend/ 中执行 npm install。使用 uvicorn server.api:app --reload --port 8000 启动后端，在 frontend/ 中执行 npm run dev 启动前端。两个服务需要同时运行。
```

### Claude Code

```text
克隆 https://github.com/CamelliaLilium/rag-poison-shield.git 并进入目录。执行 pip install -r requirements.txt 安装 Python 依赖。执行 cd frontend && npm install && cd .. 安装前端依赖。创建 .env 文件，包含 AIHUBMIX_API_KEY=<你的密钥> 和 LLM_MODEL=gpt-4o-free。后台启动后端：uvicorn server.api:app --reload --port 8000。后台启动前端：cd frontend && npm run dev。验证两个服务正常运行后打开 http://localhost:5173。
```

### Codex (OpenAI)

```text
克隆仓库 https://github.com/CamelliaLilium/rag-poison-shield.git。安装 Python 依赖：pip install -r requirements.txt。安装前端依赖：cd frontend && npm install。创建 .env 文件，内容为 AIHUBMIX_API_KEY=<你的密钥> 和 LLM_MODEL=gpt-4o-free。启动 FastAPI 服务：uvicorn server.api:app --reload --port 8000。启动 React 开发服务：cd frontend && npm run dev。确认后端 http://localhost:8000/docs 和前端 http://localhost:5173 均可访问。
```

### OpenCode

```text
克隆 https://github.com/CamelliaLilium/rag-poison-shield.git 并进入目录。使用 pip install -r requirements.txt 安装后端依赖。使用 cd frontend && npm install 安装前端依赖。创建 .env 文件，包含 AIHUBMIX_API_KEY=<你的密钥> 和 LLM_MODEL=gpt-4o-free。启动后端：uvicorn server.api:app --reload --port 8000。启动前端：cd frontend && npm run dev。验证系统在 http://localhost:5173 正常运行。
```

## 许可证

[MIT](LICENSE)
