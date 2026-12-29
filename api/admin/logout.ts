import { getAuthHeader, getAuthService, sendJson } from '../_lib/http.ts';

export default function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
    return;
  }
  // Best-effort revocation within this function instance; the client also
  // drops the token from memory, and tokens expire after 2 hours regardless.
  try {
    getAuthService().revokeToken(getAuthHeader(req));
  } catch {
    // Ignore: logout must always succeed from the client's perspective.
  }
  sendJson(res, 200, { ok: true });
}
