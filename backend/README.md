# Backend

Express REST API for CreatorLens AI.

## Setup

```powershell
npm ci
Copy-Item .env.example .env
npm run dev
```

Configure `MONGODB_URI` in `.env` to persist analysis records in MongoDB. Without a database connection, the demo endpoint uses temporary in-memory storage. These records are lost when the process restarts.

## Routes

- `GET /api/health`
- `POST /api/analysis`
- `GET /api/analysis`
- `GET /api/analysis/:id`

The current analysis route validates YouTube URL formats and returns illustrative sample insights. It does not retrieve live video metadata, transcripts, comments, or analytics yet.
