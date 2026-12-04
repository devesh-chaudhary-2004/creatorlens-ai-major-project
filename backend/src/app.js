import cors from 'cors';
import express from 'express';
import { getDatabaseStatus } from './config/database.js';
import analysisRoutes from './routes/analysis.js';
import youtubeRoutes from './routes/youtube.js';

const app = express();

app.use(cors({ origin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));

app.use('/api/analysis', analysisRoutes);
app.use('/api/youtube', youtubeRoutes);
app.get('/api/health', (_request, response) => {
  response.json({
    status: 'ok',
    service: 'creatorlens-backend',
    database: getDatabaseStatus(),
    timestamp: new Date().toISOString(),
  });
});

app.use((_request, response) => {
  response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found.' } });
});

app.use((error, _request, response, next) => {
  if (response.headersSent) return next(error);

  const isInvalidJson = error?.type === 'entity.parse.failed';
  const isPayloadTooLarge = error?.type === 'entity.too.large';
  const status = isInvalidJson ? 400 : isPayloadTooLarge ? 413 : 500;
  const code = isInvalidJson
    ? 'INVALID_JSON'
    : isPayloadTooLarge
      ? 'PAYLOAD_TOO_LARGE'
      : 'INTERNAL_SERVER_ERROR';
  const message = isInvalidJson
    ? 'Request body must contain valid JSON.'
    : isPayloadTooLarge
      ? 'Request body exceeds the 1 MB limit.'
      : 'An unexpected error occurred.';

  if (status === 500) console.error('Unhandled API error:', error?.name ?? 'Error');
  response.status(status).json({ error: { code, message } });
});

export default app;
