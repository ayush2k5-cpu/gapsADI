# GAPS-ADI

GAPS-ADI is a pre-production tool for film ideas. You enter a short story idea, a genre, a language and a tone (mass commercial to arthouse). It writes a five-scene screenplay and then builds planning material around it.

- Live app: https://gapsadi.vercel.app
- API docs: https://gapsadi-backend.onrender.com/docs

The API runs on a free server that sleeps when idle, so the first request can take about a minute.

## What it does

| Feature | How it works |
|---|---|
| Screenplay (5 scenes) | LLM on Groq, with a retrieved reference scene added to the prompt |
| Character profiles | LLM on Groq, with a regex fallback |
| AD (assistant director) analysis: pacing, character balance, tension curve, flags | LLM on Groq in JSON mode; the health score is a weighted average computed in Python |
| Dialogue translation (Hindi, Tamil, Telugu, Bengali, Kannada, Marathi) | Sarvam `mayura:v1`; scene headings and action lines stay in English |
| Moodboards (one per act) and character portraits | Images from Pollinations.ai (no API key) |
| Estimated CBFC rating (U, UA, A) | Keyword rules in Python, no LLM. An estimate, not a certification |
| Export | PDF, DOCX or TXT |
| MCP server | Generation, analysis and moodboard tools for MCP clients |

Stack: Next.js 16, React 19 and Tailwind CSS 4 on the frontend; FastAPI, SQLite and ChromaDB on the backend.

## Screenshots

**1. Story input**

![Story idea, genre, language and tone](docs/screenshots/input.png)

**2. Screenplay and AD analysis**

![Screenplay beside pacing, balance and tension scores](docs/screenshots/analysis.png)

**3. Hindi dialogue translation**

![Dialogue translated to Hindi with scene headings kept in English](docs/screenshots/multilingual.png)

**4. Estimated CBFC rating**

![Estimated rating with a content breakdown](docs/screenshots/cbfc.png)

## Pipeline

```mermaid
flowchart TD
    A[Story idea, genre, language, tone] --> B[Retrieve closest reference scene<br/>ChromaDB, all-MiniLM-L6-v2]
    B --> C[Write five-scene screenplay<br/>Groq]
    C --> D[Extract characters<br/>Groq JSON mode]
    C --> E[AD analysis<br/>Groq JSON mode]
    C --> F[Moodboards<br/>Pollinations.ai]
    C -. on request .-> G[Translate dialogue<br/>Sarvam, Groq fallback]
    C -. on request .-> H[CBFC estimate<br/>keyword rules]
    C -. on request .-> I[Export PDF, DOCX, TXT]
```

## Architecture

```mermaid
flowchart LR
    UI[Next.js frontend] -->|HTTP JSON| API[FastAPI backend]
    MCP[MCP client] -->|stdio| SRV[mcp_server.py]

    API --> RAG[(ChromaDB<br/>reference scenes)]
    SRV --> RAG
    API --> DB[(SQLite<br/>projects)]
    SRV --> DB

    API --> GROQ[Groq<br/>screenplay, characters, analysis]
    SRV --> GROQ
    API --> SARVAM[Sarvam<br/>translation]
    API --> POLL[Pollinations.ai<br/>images]
    SRV -->|builds image URL only| POLL
    API --> LOCAL[Local Python<br/>CBFC rules, export]
```

## LLM pipeline

1. **Indexing.** On startup, the backend splits the text files in `backend/scripts/` at `INT.` and `EXT.` headings and stores the chunks in a local ChromaDB collection. It skips this step if the collection already has documents. The same step can be run ahead of time with `python -m rag.load_scripts`, as the Render build does. Embeddings use ChromaDB's default ONNX `all-MiniLM-L6-v2` model, which is downloaded on first use.
2. **Retrieval.** The story idea and genre form the query. The closest chunk is retrieved and its first 800 characters go into the generation prompt as a structure and pacing reference.
3. **Generation.** Groq (model `qwen/qwen3.8-27b`, set in `backend/ai_client.py`) writes the screenplay.
4. **Extraction and analysis.** Further Groq calls in JSON mode produce character profiles (from the first 2,500 characters of the script) and the AD analysis. The analysis is cached in SQLite.
5. **Translation.** Dialogue lines are sent to Sarvam in one request, capped at 5,000 characters.

Several Groq and Sarvam keys can be configured (`GROQ_API_KEY_1`, `GROQ_API_KEY_2` and so on). The backend rotates between them, and retries Groq with a backoff when every key is rate limited.

### Fallbacks and limitations

- If retrieval fails, the screenplay is generated without a reference scene.
- If character extraction fails, names are read from the script with a regex. Roles are then assigned by order of appearance and the bios are placeholder text.
- If the AD analysis fails twice, the app shows **default scores of 50**. They are not a real analysis.
- If Sarvam is unavailable, translation falls back to Groq. If that also fails, you get the original English script.
- If an image cannot be fetched, its card is left without a picture.
- There is no Groq fallback for generation: without a valid key, no screenplay is produced.
- There are no user accounts or authentication.

## Run locally

Requirements: Python 3.10 or later (tested on 3.12), Node.js 22.12 or later, a [Groq API key](https://console.groq.com), and a Sarvam API key if you want translation.

Backend:

```bash
cd backend
python -m venv venv
venv\Scripts\activate          # macOS or Linux: source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env           # then add your keys
python main.py                 # http://localhost:8000
```

Frontend, in a second terminal:

```bash
cd frontend
npm install
npm run dev                    # http://localhost:3000
```

On Windows, `start-gapsadi.ps1` starts both once the dependencies are installed.

| Variable | Where | Purpose |
|---|---|---|
| `GROQ_API_KEY` | backend | Required for generation and analysis |
| `SARVAM_API_KEY` | backend | Translation |
| `POLLINATIONS_API_KEY` | backend | Optional. Without it, images arrive about one per 45 seconds |
| `DATABASE_URL` | backend | SQLite file path, default `./gapsadi.db` |
| `ALLOWED_ORIGINS` | backend | Frontend origins allowed by CORS |
| `NEXT_PUBLIC_API_URL` | frontend | Backend URL, default `http://localhost:8000` |

`generate`, `analyze` and `translate` are rate limited to 10 requests per minute per IP, shared across the three; a caller over the limit gets HTTP 429. The counter is held in memory, so it assumes a single server process. The other endpoints are not limited.

### API

All endpoints are `POST` under `/api`: `generate`, `analyze`, `moodboard`, `character-portraits`, `translate`, `cbfc` and `export`. Interactive documentation is served at `/docs` on the backend.

### MCP server

`backend/mcp_server.py` exposes `generate_screenplay`, `analyze_script` and `generate_moodboard` over stdio. The MCP SDK is not in `requirements.txt`, so install it first:

```bash
cd backend
pip install "mcp<2"
python mcp_server.py
```

Run it from `backend/`, because the database and vector store paths are relative. The reference scenes are indexed by the API server, so start that once beforehand to give the MCP server retrieval.

## Deploy

**Backend on Render**

`render.yaml` in the repository root defines the web service (free plan, Python 3.12.3), so it can be created as a Render Blueprint. It uses:

- Root directory: `backend`
- Build command: `pip install -r requirements.txt && python -m rag.load_scripts`
- Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`

Set these in the Render dashboard: `ALLOWED_ORIGINS=https://gapsadi.vercel.app`, `GROQ_API_KEY` and `SARVAM_API_KEY_1`. `GROQ_API_KEY_1` and `SARVAM_API_KEY_2` are optional extra keys.

SQLite and ChromaDB write to local disk. Without a persistent disk, saved projects are lost on every restart or redeploy. Free services also sleep when idle; if the backend has not answered within 5 seconds, the generate and loading pages say that the server is waking up.

**Frontend on Vercel**

- Root directory: `frontend`
- Environment: `NEXT_PUBLIC_API_URL=https://gapsadi-backend.onrender.com` (read at build time, so redeploy after changing it)

## Tests

```bash
cd backend
python -m pytest

cd ../frontend
npm test
```

The backend tests cover validation, key handling, parsing helpers, some endpoint error paths, rate limiting and event loop blocking. The frontend tests cover the loading page, the translation tab and server connection handling. They do not check the quality of model output.
