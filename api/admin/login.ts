import { getAuthService, getClientKey, isSessionSecretConfigured, readJsonBody, sendJson } from '../_lib/http.ts';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
    return;
  }
  if (!isSessionSecretConfigured()) {
    sendJson(res, 503, {
      ok: false,
      error: 'ADMIN_SESSION_SECRET is not configured on the server. Set it in Vercel environment variables and redeploy.'
    });
    return;
  }
  const body = await readJsonBody(req).catch(() => ({}));
  const result = await getAuthService().login(body?.password, getClientKey(req));
  if (!result.ok) {
    if (result.retryAfterSec) {
      res.setHeader('Retry-After', String(result.retryAfterSec));
    }
    sendJson(res, result.status, {
      ok: false,
      error: result.error,
      retryAfterSec: result.retryAfterSec
    });
    return;
  }
  sendJson(res, 200, { ok: true, token: result.token, expiresAt: result.expiresAt });
}
