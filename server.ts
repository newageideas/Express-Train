import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Allowlisted validation domains for /api/atmosphere
const VALID_CARS = new Set(['car_01', 'car_02', 'car_03', 'car_04', 'car_05']);
const VALID_CREATURE_STATES = new Set([
  'DORMANT',
  'LURKING',
  'LISTENING',
  'INVESTIGATING',
  'SEARCHING',
  'STALKING',
  'HUNTING',
  'ATTACKING',
  'RETREATING',
]);

// Sliding-window in-memory rate limiter (12 requests per 60s per client IP)
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 12;
const requestBuckets = new Map<string, number[]>();

function isRateLimited(ipKey: string, nowMs: number): boolean {
  const prev = requestBuckets.get(ipKey) ?? [];
  const recent = prev.filter((ts) => nowMs - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_REQUESTS) {
    requestBuckets.set(ipKey, recent);
    return true;
  }
  recent.push(nowMs);
  requestBuckets.set(ipKey, recent);
  if (requestBuckets.size > 500) {
    // Evict stale keys to bound memory cleanly
    for (const [k, list] of requestBuckets.entries()) {
      if (list.every((ts) => nowMs - ts >= RATE_WINDOW_MS)) {
        requestBuckets.delete(k);
      }
    }
  }
  return false;
}

// Shared server-side Gemini client (never exposed to browser)
let cachedGeminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  if (!cachedGeminiClient) {
    cachedGeminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedGeminiClient;
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(getGeminiClient()),
    });
  });

  app.post('/api/atmosphere', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'local';
    if (isRateLimited(clientIp, Date.now())) {
      res.status(429).json({ ok: false, error: 'RATE_LIMITED' });
      return;
    }

    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ ok: false, error: 'INVALID_BODY' });
      return;
    }

    const carId = typeof body.carId === 'string' ? body.carId : '';
    const creatureState = typeof body.creatureState === 'string' ? body.creatureState : '';
    const creatureSameCar = Boolean(body.creatureSameCar);
    const proximity =
      typeof body.proximity === 'number' && Number.isFinite(body.proximity)
        ? Math.max(0, Math.min(1, body.proximity))
        : 0.2;
    const inventoryCount =
      typeof body.inventoryCount === 'number' && Number.isFinite(body.inventoryCount)
        ? Math.max(0, Math.min(30, Math.round(body.inventoryCount)))
        : 0;
    const playerHidden = Boolean(body.playerHidden);

    if (!VALID_CARS.has(carId) || !VALID_CREATURE_STATES.has(creatureState)) {
      res.status(400).json({ ok: false, error: 'INVALID_PARAMETERS' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        offline: true,
        error: 'GEMINI_NOT_CONFIGURED',
      });
      return;
    }

    const carNames: Record<string, string> = {
      car_01: 'Car 1 (Grand Pullman Saloon)',
      car_02: 'Car 2 (Art Deco Corner Bar & Lounge)',
      car_03: 'Car 3 (Pressurized Maintenance Boiler Car)',
      car_04: 'Car 4 (Sleeper Berths & Offset Corridor)',
      car_05: 'Car 5 (Subway Corridor & Dark Engine Cab)',
    };

    const prompt = [
      `Location: ${carNames[carId]}.`,
      `Entity state: ${creatureState} (${creatureSameCar ? 'in same car' : 'in an adjacent carriage'}).`,
      `Tension proximity: ${Math.round(proximity * 100)}%.`,
      `Player hidden: ${playerHidden ? 'yes' : 'no'}.`,
      `Recovered clues/items: ${inventoryCount}.`,
      'Generate one short, unsettling, diegetic train PA announcement or subtle psychological horror observation (1 sentence, <= 160 characters). Never break character or mention game mechanics.',
    ].join(' ');

    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('GEMINI_TIMEOUT')), 4500);
      });

      const interaction = await Promise.race([
        ai.interactions.create({
          model: 'gemini-helium',
          input: prompt,
          system_instruction:
            'You are the diegetic atmospheric director for Nightline 05, a grounded vintage railway psychological horror game. Emit concise, eerie, restrained railway intercom announcements or subtle environmental observations (1 sentence, under 160 characters). No gore, no memes, no breaking the fourth wall.',
          generation_config: { thinking_level: 'minimal' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                kind: {
                  type: 'string',
                  enum: [
                    'pa_announcement',
                    'environmental_whisper',
                    'reflection_anomaly',
                    'distant_signal',
                  ],
                },
                speaker: { type: 'string' },
                line: { type: 'string' },
                flickerBurst: { type: 'boolean' },
              },
              required: ['kind', 'speaker', 'line', 'flickerBurst'],
            },
          },
        }),
        timeoutPromise,
      ]);

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ ok: false, error: 'EMPTY_RESPONSE' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        kind?: string;
        speaker?: string;
        line?: string;
        flickerBurst?: boolean;
      };

      const allowedKinds = new Set([
        'pa_announcement',
        'environmental_whisper',
        'reflection_anomaly',
        'distant_signal',
      ]);

      res.json({
        ok: true,
        directive: {
          kind: allowedKinds.has(parsed.kind ?? '') ? parsed.kind : 'pa_announcement',
          speaker: String(parsed.speaker || 'PA INTERCOM').slice(0, 36).toUpperCase(),
          line: String(parsed.line || '').trim().slice(0, 200),
          flickerBurst: Boolean(parsed.flickerBurst),
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'UPSTREAM_ERROR';
      const status = msg === 'GEMINI_TIMEOUT' ? 504 : 502;
      res.status(status).json({ ok: false, error: msg });
    }
  });

  return app;
}

async function startServer() {
  const app = createApp();

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.info(`[Nightline 05] Server listening on http://0.0.0.0:${PORT}`);
  });
}

// Start HTTP server only when executed directly (allows unit testing createApp() cleanly)
const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isDirectRun) {
  void startServer();
}
