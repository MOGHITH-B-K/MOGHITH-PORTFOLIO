import dotenv from 'dotenv';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAdminAuthService } from './serverAuth.ts';
import { handleAdminContentRequest } from './serverContent.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProd = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

const authService = createAdminAuthService({
  sessionSecret: process.env.ADMIN_SESSION_SECRET
});

function getClientKey(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers (avoid X-Frame-Options because preview runs inside an iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Content payloads can include compressed profile-photo data URLs.
  app.use('/api/admin/content', express.json({ limit: '8mb' }));
  app.use('/api', express.json({ limit: '100kb' }));
  app.use('/api/admin', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  // Admin auth status (never reveals secrets or hashes)
  app.get('/api/admin/status', (_req, res) => {
    res.json(authService.getStatus());
  });

  // First-run one-time admin password setup (disabled when ADMIN_PASSWORD env var is set or already claimed)
  app.post('/api/admin/setup', async (req, res) => {
    const result = await authService.setup(req.body?.password, getClientKey(req));
    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.error });
      return;
    }
    res.status(result.status).json({
      ok: true,
      token: result.token,
      expiresAt: result.expiresAt
    });
  });

  // Rate-limited server-side admin login
  app.post('/api/admin/login', async (req, res) => {
    const result = await authService.login(req.body?.password, getClientKey(req));
    if (!result.ok) {
      if (result.retryAfterSec) {
        res.setHeader('Retry-After', String(result.retryAfterSec));
      }
      res.status(result.status).json({
        ok: false,
        error: result.error,
        retryAfterSec: result.retryAfterSec
      });
      return;
    }
    res.status(200).json({
      ok: true,
      token: result.token,
      expiresAt: result.expiresAt
    });
  });

  // Verify active bearer token
  app.get('/api/admin/verify', (req, res) => {
    const verified = authService.verifyToken(req.headers.authorization);
    if (!verified.ok) {
      res.status(401).json({ ok: false, error: 'Session expired or invalid.' });
      return;
    }
    res.json({ ok: true, expiresAt: verified.expiresAt });
  });

  // Revoke active bearer token on logout
  app.post('/api/admin/logout', (req, res) => {
    authService.revokeToken(req.headers.authorization);
    res.json({ ok: true });
  });

  // Admin content read/write (token-verified; writes via Supabase service role)
  app.all('/api/admin/content', async (req, res) => {
    const result = await handleAdminContentRequest(
      { method: req.method, authHeader: req.headers.authorization, body: req.body },
      {
        verifyToken: (authHeader) => authService.verifyToken(authHeader),
        supabaseUrl: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
        supabaseKey:
          process.env.SUPABASE_SERVICE_ROLE_KEY ||
          process.env.SUPABASE_ANON_KEY ||
          process.env.VITE_SUPABASE_ANON_KEY
      }
    );
    res.status(result.status).json(result.body);
  });

  // Catch-all for unknown /api routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ ok: false, error: 'Not found' });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { dotfiles: 'ignore' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
