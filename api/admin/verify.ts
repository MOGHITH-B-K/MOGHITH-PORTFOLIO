import { getAuthHeader, getAuthService, isSessionSecretConfigured, sendJson } from '../_lib/http.ts';

export default function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
    return;
  }
  if (!isSessionSecretConfigured()) {
    sendJson(res, 503, { ok: false, error: 'ADMIN_SESSION_SECRET is not configured on the server.' });
    return;
  }
  const verified = getAuthService().verifyToken(getAuthHeader(req));
  if (!verified.ok) {
    sendJson(res, 401, { ok: false, error: 'Session expired or invalid.' });
    return;
  }
  sendJson(res, 200, { ok: true, expiresAt: verified.expiresAt });
}
