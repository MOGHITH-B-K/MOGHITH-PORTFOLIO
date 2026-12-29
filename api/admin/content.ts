import { handleAdminContentRequest } from '../../serverContent.ts';
import { getAuthHeader, getAuthService, isSessionSecretConfigured, readJsonBody, sendJson } from '../_lib/http.ts';

export default async function handler(req: any, res: any) {
  if (!isSessionSecretConfigured()) {
    sendJson(res, 503, {
      ok: false,
      error: 'ADMIN_SESSION_SECRET is not configured on the server. Set it in Vercel environment variables and redeploy.'
    });
    return;
  }

  const method = String(req.method || 'GET').toUpperCase();
  const body = method === 'POST' || method === 'PUT' ? await readJsonBody(req).catch(() => ({})) : undefined;
  const authService = getAuthService();

  const result = await handleAdminContentRequest(
    { method, authHeader: getAuthHeader(req), body },
    {
      verifyToken: (authHeader) => authService.verifyToken(authHeader),
      supabaseUrl: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
      supabaseKey: process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
    }
  );

  sendJson(res, result.status, result.body);
}
