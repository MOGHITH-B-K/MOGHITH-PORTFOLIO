import type { IncomingMessage, ServerResponse } from 'node:http';
import { createAdminAuthService } from '../../serverAuth.ts';

export type MiniRequest = IncomingMessage & { body?: any };
export type MiniResponse = ServerResponse & {
  status: (code: number) => MiniResponse;
  json: (payload: any) => void;
};

let cachedAuthService: ReturnType<typeof createAdminAuthService> | null = null;

export function getAuthService() {
  if (!cachedAuthService) {
    cachedAuthService = createAdminAuthService({
      envPassword: process.env.ADMIN_PASSWORD,
      sessionSecret: process.env.ADMIN_SESSION_SECRET
    });
  }
  return cachedAuthService;
}

export function sendJson(res: MiniResponse, status: number, payload: Record<string, any>): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.end(JSON.stringify(payload));
}

export function isSessionSecretConfigured(): boolean {
  return String(process.env.ADMIN_SESSION_SECRET || '').trim().length > 0;
}

/**
 * Vercel's Node runtime may pre-parse JSON bodies into req.body; fall back to
 * reading the raw stream when it has not.
 */
export async function readJsonBody(req: MiniRequest): Promise<any> {
  const existing = (req as any).body;
  if (existing && typeof existing === 'object' && Object.keys(existing).length > 0) {
    return existing;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as any));
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function getClientKey(req: MiniRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return forwarded[0];
  }
  return req.socket?.remoteAddress || 'unknown';
}

export function getAuthHeader(req: MiniRequest): string | undefined {
  const value = req.headers.authorization;
  return Array.isArray(value) ? value[0] : value;
}
