# Company-Specific RAG — Backend (Node.js)

## Setup
1) Copy `.env.example` to `.env` and fill your keys:
```
PORT=3001
GEMINI_API_KEY=...
PINECONE_API_KEY=...
PINECONE_INDEX_NAME=your_index_768dim
GROQ_API_KEY=...
```

> Your Pinecone index **must be 768-dim** (Gemini `embedding-001`).

2) Install deps
```bash
npm install
```

3) Run
```bash
npm start
```

## API
- `POST /upload` — form-data: `file` (PDF), `companyId` (string)
- `POST /ask` — JSON: `{ "companyId": "...", "question": "..." }`
