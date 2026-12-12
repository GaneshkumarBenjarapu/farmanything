# FarmAnything 2.0 — Sampurn Kisan AI Assistant

**Sampurn Kisan AI Assistant (Kisan AI Sahayak)** is a full-stack agricultural intelligence platform and FastAPI microservice designed to support Indian farmers with AI-powered crop advisory, plant disease diagnosis, Soil Health Card (SHC) extraction, live mandi market prices, weather & spray advisories, multi-crop lifecycle tracking, and government scheme discovery.

---

## Key Features

- **Kisan AI Copilot (`LangGraph`-style Agent Orchestrator)**
  - Intent-routed orchestration (`IntentRouterNode`, `ToolExecutionNode`, `RAGRetrievalNode`, `ResponseSynthesisNode`) with per-stage latency tracking.
  - Synchronous chat (`POST /api/v1/chat`) and typed Server-Sent Events streaming (`POST /api/v1/chat/stream`).
  - Pluggable LLM providers (`openai-compatible`, `qwen`, `ollama`) configured via environment variables.
  - 4-tier memory system (`MemoryManager`): Working Memory, Short-Term sliding window (Redis), Long-Term farmer profiles (MongoDB), Semantic Memory, and token budget summarization.
  - Retrieval-Augmented Generation (RAG) backed by Qdrant vector search, `sentence-transformers` embeddings, and document ingestion (`PDF`, Markdown, plain text).
- **Crop Disease Doctor (38-Class Vision Model)**
  - Uses pretrained ResNet50 (`raysarocha/plant-resnet50-38classes` via Hugging Face Hub + Keras/PyTorch backend) to classify leaf images across 38 crop disease classes, returning organic, chemical, and preventive treatment guidance along with prediction history.
- **Soil Health Card (SHC) Extractor**
  - Multimodal vision LLM extraction (`SoilHealthCardExtractor`) for reading N, P, K, pH, Organic Carbon, EC, and location metadata from uploaded Soil Health Card photos/documents, with offline reference fallback.
- **Smart Farming ML Advisories**
  - **Crop Recommendation**: Scikit-learn / joblib model recommending optimal crops from soil nutrients (`N`, `P`, `K`, `pH`) and climate parameters.
  - **Fertilizer Advisor**: ML-powered fertilizer recommendations with persistent recommendation history.
  - **Weather, Satellite & FAOSTAT Analytics**: Regional weather & spray advisories, Sentinel-2 vegetation indices, and FAOSTAT India benchmarks.
- **Live AGMARKNET Mandi Prices**
  - Integrates with the official `Data.gov.in` AGMARKNET API with 15-minute in-memory caching, dynamic state/district/commodity filtering, and local `agmarknet_sample.csv` fallback.
- **Farmer Profile, Multi-Crop Tracking & Auth**
  - Email/OTP login, password auth, and Google sign-in endpoints (`SMTP` OTP delivery support).
  - Multi-crop management (register active crops, log harvests, track gross revenue and history).
- **Bilingual Web Dashboard (React + Vite + Tailwind CSS)**
  - Full English (`EN`) and Hindi (`हिंदी`) UI localization across 14 pages, location selector, and active-crop switcher.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend API** | Python 3.11+, FastAPI, Uvicorn, Gunicorn, Pydantic Settings |
| **AI & Orchestration** | LangGraph, LangChain, OpenAI-compatible / Qwen / Ollama providers |
| **RAG & Embeddings** | Qdrant (`qdrant-client`), Sentence Transformers, local knowledge corpus |
| **ML & Computer Vision** | Scikit-learn (`1.5.1`), XGBoost, Pandas, PyTorch, Keras 3 (`torch` backend), Hugging Face Hub, Pillow |
| **Storage & Caching** | MongoDB (`motor`), Redis (`redis`), JSON fallback stores in `data/` |
| **Frontend** | React 19, Vite 8, React Router 7, Tailwind CSS 3, Axios, Lucide Icons |
| **Infrastructure** | Docker, Docker Compose, Nginx (reverse proxy + SPA static server + SSE streaming) |
| **Testing & Quality** | Pytest, `pytest-asyncio`, `pytest-mock`, `pytest-cov`, Ruff, Mypy, Oxlint |

---

## Project Structure

```text
farmanything/
├── chat_cli.py                  # Interactive terminal client for ChatOrchestrationService
├── docker-compose.yml           # Multi-container stack (App, MongoDB, Redis, Qdrant, Nginx)
├── Dockerfile                   # Multi-stage Python 3.11 FastAPI container
├── pyproject.toml               # Package metadata, dependencies, pytest & ruff config
├── requirements.txt             # Pinned Python dependencies
├── RUN_STEPS.md                 # Quick-start commands for local and Docker runs
├── .env.example                 # Environment variable template
├── data/
│   ├── knowledge_base/          # Seed corpus (kisan_knowledge_corpus.txt, vector_store.json)
│   └── *.json                   # Local persistence fallback files (farmer store, histories)
├── dataset/                     # Pretrained .pkl models, encoders, and reference CSV/XLSX data
│   ├── AGMARKET/                # Mandi price datasets & encoders
│   ├── Crop rec/                # Crop recommendation model
│   ├── FAOSTAT/                 # FAOSTAT India sample data
│   ├── GOVT Schem/              # Government schemes dataset
│   ├── IMD Weather/             # IMD weather sample data
│   └── Sentinel/                # Sentinel-2 satellite indices sample
├── frontend/                    # React + Vite SPA
│   ├── src/
│   │   ├── App.jsx              # Routing, sidebar layout, language & crop switchers
│   │   ├── context/             # GlobalContext (auth, location, language, active crops)
│   │   ├── pages/               # Dashboard, Copilot, CropRec, CropDisease, MarketPrices, etc.
│   │   └── utils/               # API client, supported locations, EN/HI translations
│   └── vite.config.js           # Dev server on port 5175 with /api proxy to :8000
├── nginx/
│   ├── Dockerfile               # Builds frontend SPA and serves via Nginx
│   └── nginx.conf               # Reverse proxy (/api, /docs, /health, SSE /chat/stream)
├── src/
│   ├── api/
│   │   ├── app.py               # FastAPI factory, CORS/GZip/CorrelationId middleware, startup hooks
│   │   └── v1/                  # REST & SSE endpoints (auth, chat, agriculture, crops, etc.)
│   ├── core/                    # Settings, custom exceptions, structured logging
│   ├── integrations/            # External API clients & circuit breakers
│   ├── llm/                     # Base adapter, factory, OpenAI/Qwen/Ollama providers
│   ├── memory/                  # Working, short-term, long-term, semantic memory & summarizer
│   ├── orchestrator/            # AgentOrchestrator state machine, nodes, and state schemas
│   ├── prompts/                 # System prompts, prompt builder, few-shot examples
│   ├── rag/                     # Embeddings, text splitter, Qdrant store, retriever, ingest CLI
│   ├── schemas/                 # Pydantic request/response, chat, memory, farmer, feedback models
│   ├── services/                # Auth, chat orchestration, disease detection, SHC, market prices, ML loader
│   └── tools/                   # Tool registry & implementations (crop, disease, fertilizer, govt, market, weather)
└── tests/
    ├── integration/             # API endpoint and cross-module integration tests
    ├── mocks/                   # External API mocks
    └── unit/                    # Unit tests for auth, chat, config, ML services, RAG, memory, tools
```

---

## Getting Started

### Prerequisites

- **Python**: `3.11+`
- **Node.js**: `20+` (for frontend development; Docker uses `node:22-alpine`)
- **Optional backing services** (required for full persistence/vector search in production; Docker Compose provisions all of them):
  - MongoDB (`27017`)
  - Redis (`6379`)
  - Qdrant (`6333`)

---

### Option 1: Local Development (Fastest)

#### 1. Configure Environment Variables

```bash
cd farmanything
cp .env.example .env
```

Edit `.env` to set your keys (at minimum `PRIMARY_LLM_API_KEY` and optionally `DATA_GOV_API_KEY` and `SMTP_*` credentials).

#### 2. Start the Backend API

```bash
# Create & activate virtual environment if not already set up
python -m venv venv
source venv/bin/activate
pip install -e ".[dev]"   # or: pip install -r requirements.txt

# Run FastAPI with hot reload
uvicorn src.api.app:app --reload --port 8000
```

- **Backend API**: `http://127.0.0.1:8000`
- **Swagger UI**: `http://127.0.0.1:8000/docs`
- **ReDoc**: `http://127.0.0.1:8000/redoc`

#### 3. Start the Frontend Web App

In a second terminal:

```bash
cd farmanything/frontend
npm install
npm run dev
```

- **Frontend UI**: `http://localhost:5175` (proxies `/api/*` requests to `http://localhost:8000` via `vite.config.js`).

#### 4. Optional: Interactive Terminal Copilot

To test `ChatOrchestrationService` directly in your terminal:

```bash
cd farmanything
source venv/bin/activate
python chat_cli.py
```

---

### Option 2: Docker Compose (Full Stack)

Run FastAPI, MongoDB, Redis, Qdrant, and Nginx (serving the production React build) together:

```bash
cd farmanything
cp .env.example .env   # Configure API keys first
docker compose up --build
```

- **Web App (Nginx)**: `http://localhost`
- **API Docs (via Nginx or direct)**: `http://localhost/docs` or `http://localhost:8000/docs`
- **Health Check**: `http://localhost/health` or `http://localhost:8000/api/v1/health`

Stop all containers with:

```bash
docker compose down
```

---

## Environment Configuration

Key settings defined in `src/core/config.py` and `.env.example`:

| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `APP_ENV` | Runtime environment (`development` \| `testing` \| `production`) | `development` |
| `PORT` | Backend HTTP port | `8000` |
| `PRIMARY_LLM_PROVIDER` | LLM adapter (`openai-compatible`, `qwen`, `ollama`) | `openai-compatible` |
| `PRIMARY_LLM_BASE_URL` | Base URL for LLM API | `https://api.openai.com/v1` (Groq/vLLM/Ollama supported) |
| `PRIMARY_LLM_API_KEY` | API key for primary LLM & vision extraction | — |
| `PRIMARY_LLM_MODEL` | Chat/reasoning model identifier | `qwen/qwen3.8-27b` |
| `VISION_LLM_MODEL` | Vision model used for Soil Health Card extraction | `qwen/qwen3.8-27b` |
| `MONGODB_URI` / `MONGODB_DATABASE` | MongoDB connection string and database name | `mongodb://localhost:27017` / `sampurn_kisan_db` |
| `REDIS_URI` | Redis URI for short-term session cache | `redis://localhost:6379/0` |
| `QDRANT_HOST` / `QDRANT_PORT` | Qdrant vector store host & port | `localhost` / `6333` |
| `QDRANT_COLLECTION_NAME` | Target Qdrant collection | `agri_knowledge_v1` |
| `EMBEDDING_MODEL_NAME` | Hugging Face / Sentence-Transformers model | `all-MiniLM-L6-v2` (or `BAAI/bge-m3`) |
| `DATA_GOV_API_KEY` | Official Data.gov.in AGMARKNET API key | — |
| `WEATHER_API_URL` / `WEATHER_API_KEY` | Weather service endpoint and optional API key | `https://api.openweathermap.org/data/2.5` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | SMTP credentials for Email OTP delivery | `smtp.gmail.com` / `587` |

---

## Knowledge Base Ingestion (RAG)

Ingest PDF, Markdown, or plain text agricultural documents into Qdrant via the CLI or Admin API:

```bash
# CLI ingestion
python -m src.rag.ingest_cli data/knowledge_base/kisan_knowledge_corpus.txt

# Or via API
curl -X POST http://localhost:8000/api/v1/admin/ingest ...
```

---

## API Endpoints Overview

Interactive request/response schemas are available at `/docs`. Main route groups under `/api/v1`:

| Domain | Key Endpoints |
| :--- | :--- |
| **Chat & Memory** | `POST /api/v1/chat`, `POST /api/v1/chat/stream`, `GET /api/v1/history`, `POST /api/v1/feedback` |
| **Auth** | `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/login-request`, `POST /api/v1/auth/verify-otp`, `POST /api/v1/auth/google`, `GET /api/v1/auth/me` |
| **Farmer & Crops** | `GET/PUT /api/v1/farmer/profile`, `GET/POST /api/v1/farmer/crops`, `POST /api/v1/farmer/crops/{crop_id}/harvest` |
| **Smart Farming ML** | `POST /api/v1/crop-recommendation`, `POST /api/v1/fertilizer-recommendation`, `GET /api/v1/fertilizer/history` |
| **Disease Detection** | `POST /api/v1/disease-detection/predict`, `GET /api/v1/disease-detection/classes`, `GET /api/v1/disease-detection/history` |
| **Soil, Weather & Satellite** | `POST /api/v1/soil-health/extract`, `GET /api/v1/soil-health/sample`, `GET /api/v1/weather`, `GET /api/v1/satellite`, `GET /api/v1/schemes`, `GET /api/v1/faostat` |
| **Mandi Prices** | `GET /api/v1/market-prices`, `GET /api/v1/market-prices/filters`, `GET /api/v1/market-prices/status`, `POST /api/v1/market-price` |
| **Ops & Admin** | `GET /api/v1/health`, `GET /api/v1/health/integrations`, `GET /api/v1/metrics`, `POST /api/v1/admin/ingest` |

---

## Testing & Linting

### Backend Tests

```bash
cd farmanything
source venv/bin/activate
pytest tests/
```

With coverage:

```bash
pytest tests/ --cov=src --cov-report=html
```

### Backend Linting & Type Checking

```bash
ruff check src/ tests/
mypy src/
```

### Frontend Build & Lint

```bash
cd farmanything/frontend
npm run lint
npm run build
```
