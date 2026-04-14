# RAG Poison Shield

**Detect, analyze, and defend against adversarial poisoning attacks on RAG knowledge bases.**

[中文文档](README_zh.md)

RAG Poison Shield is a full-stack security research system that simulates and detects poisoning attacks targeting Retrieval-Augmented Generation (RAG) pipelines in social network scenarios. It generates three classes of adversarial content, applies four complementary detection algorithms, and visualizes risk assessments through an interactive dashboard.

## Highlights

- **3 Attack Vectors** — Instruction injection, factual tampering, and semantic steering
- **4 Detection Algorithms** — Regex pattern matching, embedding outlier detection (IForest + LOF), consistency analysis, and metadata anomaly scoring
- **End-to-End Pipeline** — From knowledge base construction to poisoned query comparison to risk reporting
- **Full-Stack Dashboard** — React + ECharts visualization with real-time scanning and side-by-side QA comparison
- **Pluggable Architecture** — Add custom detectors by extending `BaseDetector`

## Architecture

```mermaid
graph LR
    subgraph Attack Simulation
        PG[Poison Generator] -->|instruction<br>factual<br>semantic| KB
    end

    subgraph Knowledge Base
        SP[Social Posts] --> EMB[Embedding<br>all-MiniLM-L6-v2]
        EMB --> KB[(ChromaDB)]
    end

    subgraph Detection Engine
        KB --> D1[Instruction Detector]
        KB --> D2[Semantic Detector]
        KB --> D3[Consistency Detector]
        KB --> D4[Metadata Detector]
    end

    subgraph Risk Assessment
        D1 & D2 & D3 & D4 --> RS[Risk Scorer]
        RS --> RPT[Report & Dashboard]
    end

    subgraph RAG Pipeline
        Q[User Query] --> RET[Retriever]
        KB --> RET
        RET --> LLM[LLM / GPT-4o]
        LLM --> A[Answer]
    end
```

## Tech Stack

| Layer | Technologies |
|-------|-------------|
| **Backend** | Python, FastAPI, LangChain, ChromaDB, Sentence-Transformers |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS, ECharts |
| **Detection** | PyOD (Isolation Forest + LOF), scikit-learn, regex patterns |
| **LLM** | OpenAI-compatible API (GPT-4o, Qwen, Kimi, MiniMax, GLM) |

## Quick Start

### Prerequisites

- Python 3.10+
- Node.js 18+
- An OpenAI-compatible API key (e.g., [AIhubmix](https://aihubmix.com))

### Install & Run

```bash
# Clone
git clone https://github.com/CamelliaLilium/rag-poison-shield.git
cd rag-poison-shield

# Backend
pip install -r requirements.txt
cp .env.example .env  # Add your API key to .env

# Frontend
cd frontend && npm install && cd ..

# Start backend (port 8000)
uvicorn server.api:app --reload --port 8000

# Start frontend (port 5173, in another terminal)
cd frontend && npm run dev
```

### CLI Pipeline

```bash
# Run the full attack → detect → report pipeline
python main.py
```

## Project Structure

```
rag-poison-shield/
├── main.py                  # CLI entry point
├── config.py                # Global configuration
├── core/
│   ├── knowledge_base.py    # ChromaDB vector store management
│   ├── rag_pipeline.py      # LangChain RAG retrieval & QA
│   ├── poison_generator.py  # Adversarial content generation
│   ├── detection_engine.py  # Detection orchestrator
│   ├── risk_scorer.py       # Risk aggregation & reporting
│   └── llm_provider.py      # LLM API integration
├── detectors/
│   ├── base.py              # Abstract detector interface
│   ├── instruction_detector.py
│   ├── semantic_detector.py
│   ├── consistency_detector.py
│   └── metadata_detector.py
├── models/
│   └── schemas.py           # Data models (SocialPost, RiskAssessment, etc.)
├── server/
│   └── api.py               # FastAPI REST endpoints
├── frontend/                # React + TypeScript dashboard
│   └── src/
│       ├── pages/           # Dashboard, KBBrowser, PoisonLab, DetectionCenter, QACompare, Report
│       ├── components/      # Layout, StatCard, RiskBadge
│       └── api/             # HTTP client
└── docs/                    # Design docs & references
```

## One-Click Deploy Prompts

Copy the prompt for your AI coding agent to set up and run the project automatically.

### Cursor

```text
Clone https://github.com/CamelliaLilium/rag-poison-shield.git into the current directory. Install Python dependencies from requirements.txt using pip. Install frontend dependencies by running npm install in the frontend/ directory. Create a .env file in the project root with AIHUBMIX_API_KEY=<your-key> and LLM_MODEL=gpt-4o-free. Start the FastAPI backend with uvicorn server.api:app --reload --port 8000. In a separate terminal, start the frontend dev server with cd frontend && npm run dev. Verify both servers are running and open http://localhost:5173 in the browser.
```

### VS Code (GitHub Copilot)

```text
@workspace Clone the repo https://github.com/CamelliaLilium/rag-poison-shield.git. Set up the Python backend: install dependencies from requirements.txt, create .env with AIHUBMIX_API_KEY=<your-key> and LLM_MODEL=gpt-4o-free. Set up the frontend: run npm install in frontend/. Launch the backend with uvicorn server.api:app --reload --port 8000 and the frontend with npm run dev in frontend/. Both servers should be running concurrently.
```

### Claude Code

```text
Clone https://github.com/CamelliaLilium/rag-poison-shield.git and cd into it. Run pip install -r requirements.txt to install Python deps. Run cd frontend && npm install && cd .. for frontend deps. Create .env with AIHUBMIX_API_KEY=<your-key> and LLM_MODEL=gpt-4o-free. Start the backend: uvicorn server.api:app --reload --port 8000 (run in background). Start the frontend: cd frontend && npm run dev (run in background). Verify both are running, then open http://localhost:5173.
```

### Codex (OpenAI)

```text
Clone the repository https://github.com/CamelliaLilium/rag-poison-shield.git. Install Python dependencies: pip install -r requirements.txt. Install frontend dependencies: cd frontend && npm install. Create a .env file with AIHUBMIX_API_KEY=<your-key> and LLM_MODEL=gpt-4o-free. Start the FastAPI server: uvicorn server.api:app --reload --port 8000. Start the React dev server: cd frontend && npm run dev. Confirm both servers respond — backend at http://localhost:8000/docs, frontend at http://localhost:5173.
```

### OpenCode

```text
Clone https://github.com/CamelliaLilium/rag-poison-shield.git and enter the directory. Install backend dependencies with pip install -r requirements.txt. Install frontend dependencies with cd frontend && npm install. Create .env containing AIHUBMIX_API_KEY=<your-key> and LLM_MODEL=gpt-4o-free. Launch backend: uvicorn server.api:app --reload --port 8000. Launch frontend: cd frontend && npm run dev. Verify the system is running at http://localhost:5173.
```

## License

[MIT](LICENSE)
