import { getAuthService, isSessionSecretConfigured, sendJson } from '../_lib/http.ts';

export default function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
    return;
  }
  const status = getAuthService().getStatus();
  sendJson(res, 200, { ...status, serverReady: isSessionSecretConfigured() });
}
