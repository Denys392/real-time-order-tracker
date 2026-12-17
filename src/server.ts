import express from 'express';
import { Redis } from 'ioredis';
import pg from 'pg';
import { z } from 'zod';

const env = z
  .object({
    PORT: z.coerce.number().default(3000),
    DATABASE_URL: z.string().min(1),
    REDIS_URL: z.string().min(1),
  })
  .parse(process.env);

const pool = new pg.Pool({ connectionString: env.DATABASE_URL });
const redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 1 });
redis.on('error', (err) => console.error('Redis:', err.message));

const app = express();
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/ready', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    await redis.ping();
    res.json({ status: 'ready', database: 'ok', redis: 'ok' });
  } catch (err) {
    res.status(503).json({ status: 'unavailable', error: (err as Error).message });
  }
});

app.listen(env.PORT, () => console.log(`API en http://localhost:${env.PORT}`));
