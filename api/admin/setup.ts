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
  // First-run in-memory setup cannot survive serverless cold starts, so on
  // Vercel the password must come from the ADMIN_PASSWORD env var instead.
  const isVercel = Boolean(process.env.VERCEL);
  const hasEnvPassword = String(process.env.ADMIN_PASSWORD || '').trim().length > 0;
  if (isVercel && !hasEnvPassword) {
    sendJson(res, 503, {
      ok: false,
      error: 'Set ADMIN_PASSWORD in Vercel environment variables, then redeploy. First-run setup is only available with the local dev server.'
    });
    return;
  }
  const body = await readJsonBody(req).catch(() => ({}));
  const result = await getAuthService().setup(body?.password, getClientKey(req));
  if (!result.ok) {
    sendJson(res, result.status, { ok: false, error: result.error });
    return;
  }
  sendJson(res, result.status, { ok: true, token: result.token, expiresAt: result.expiresAt });
}
