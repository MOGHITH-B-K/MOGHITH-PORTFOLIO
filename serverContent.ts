import { createClient } from '@supabase/supabase-js';
import {
  PORTFOLIO_TABLES,
  PortfolioTableName,
  SchemaDialect,
  getRemoteTableName,
  sanitizeRowForTable,
  mapFetchedPortfolio,
  RawPortfolioResults
} from './src/services/portfolioSync.ts';
import type { PortfolioData } from './src/types/portfolio.ts';

/**
 * Server-side portfolio content API core.
 *
 * Shared by:
 *  - Vercel serverless functions (api/admin/content.ts)
 *  - The local Express dev server (server.ts)
 *
 * Writes go to Supabase with the service-role key (server-only env var),
 * so the database can keep public-read-only RLS policies. Every request
 * must present a verified admin bearer token issued by serverAuth.ts.
 *
 * The live production project uses the legacy singular table names
 * (profile/experience/education/contact) while projects/certificates
 * are plural. This mirrors the client's dialect fallback: try modern
 * (plural) first, and on "table not found" retry with legacy names
 * (and legacy column mapping via sanitizeRowForTable).
 */

// Publishable (anon) fallback matching PRODUCTION_CONFIG in src/services/supabase.ts.
// Used only so reads keep working when no server env vars are configured;
// writes require SUPABASE_SERVICE_ROLE_KEY under locked-down RLS.
const FALLBACK_SUPABASE_URL = 'https://hqwtddpwmgoxghfaxkmg.supabase.co';
const FALLBACK_SUPABASE_KEY = 'sb_publishable_fXoEYlomK007NIhp0euILA_TSm4LhPP';

export interface AdminContentDeps {
  verifyToken: (authHeader?: string | null) => { ok: boolean };
  supabaseUrl?: string;
  supabaseKey?: string;
  /** Test seam: inject a fake Supabase client. */
  clientOverride?: any;
}

export interface AdminContentResult {
  status: number;
  body: Record<string, any>;
}

const LIST_TABLES: Array<{ table: PortfolioTableName; listKey: 'experience' | 'education' | 'projects' | 'certificates' }> = [
  { table: 'experiences', listKey: 'experience' },
  { table: 'educations', listKey: 'education' },
  { table: 'projects', listKey: 'projects' },
  { table: 'certificates', listKey: 'certificates' }
];

const EMPTY_PORTFOLIO: PortfolioData = {
  profile: {
    id: 'main',
    name: '',
    role: '',
    tagline: '',
    bio: '',
    photo: '',
    skills: [],
    location: '',
    resume: '',
    effects: { typewriter: true, slides: true, blink: true },
    section_order: ['about', 'projects', 'experience', 'certificates', 'contact']
  },
  experience: [],
  education: [],
  projects: [],
  certificates: [],
  contact: { id: 'main', email: '', phone: '', location: '', sub: '', socials: [] }
};

function resolveSupabaseConfig(deps: AdminContentDeps): { url: string; key: string } {
  const url =
    deps.supabaseUrl ||
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    FALLBACK_SUPABASE_URL;
  const key =
    deps.supabaseKey ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    FALLBACK_SUPABASE_KEY;
  return { url: String(url).replace(/\/+$/, ''), key: String(key) };
}

function createServiceClient(deps: AdminContentDeps): any {
  if (deps.clientOverride) return deps.clientOverride;
  const { url, key } = resolveSupabaseConfig(deps);
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });
}

function isTableNotFound(error: any): boolean {
  if (!error) return false;
  return (
    error.code === 'PGRST205' ||
    String(error.message || '').includes('schema cache') ||
    String(error.message || '').includes('does not exist')
  );
}

interface DialectState {
  current: SchemaDialect;
}

async function runQueries(sb: any, dialect: SchemaDialect): Promise<RawPortfolioResults> {
  const [profileRes, expRes, eduRes, projRes, certRes, contactRes] = await Promise.all([
    sb.from(getRemoteTableName('profiles', dialect)).select('*').eq('id', 'main').maybeSingle(),
    sb.from(getRemoteTableName('experiences', dialect)).select('*').order('created_at', { ascending: false }),
    sb.from(getRemoteTableName('educations', dialect)).select('*').order('created_at', { ascending: false }),
    sb.from(getRemoteTableName('projects', dialect)).select('*').order('created_at', { ascending: false }),
    sb.from(getRemoteTableName('certificates', dialect)).select('*').order('created_at', { ascending: false }),
    sb.from(getRemoteTableName('contacts', dialect)).select('*').eq('id', 'main').maybeSingle()
  ]);
  return { profileRes, expRes, eduRes, projRes, certRes, contactRes };
}

function hasTableNotFound(raw: RawPortfolioResults): boolean {
  return [raw.profileRes.error, raw.expRes.error, raw.eduRes.error, raw.projRes.error, raw.certRes.error, raw.contactRes.error].some(isTableNotFound);
}

async function handleGet(sb: any, state: DialectState): Promise<AdminContentResult> {
  let raw = await runQueries(sb, state.current);
  if (hasTableNotFound(raw)) {
    const alternate: SchemaDialect = state.current === 'modern' ? 'legacy' : 'modern';
    const altRaw = await runQueries(sb, alternate);
    if (!hasTableNotFound(altRaw)) {
      state.current = alternate;
      raw = altRaw;
    }
  }
  const mapped = mapFetchedPortfolio(raw, EMPTY_PORTFOLIO);
  return {
    status: 200,
    body: { ok: mapped.ok, data: mapped.data, error: mapped.error }
  };
}

async function upsertRowsOnce(
  sb: any,
  table: PortfolioTableName,
  payloadRows: Array<Record<string, any>>,
  dialect: SchemaDialect,
  omitColumns?: Set<string>
): Promise<{ error: any }> {
  if (payloadRows.length === 0) return { error: null };
  const remote = getRemoteTableName(table, dialect);
  const rows = payloadRows.map((r) => sanitizeRowForTable(table, r, { dialect, omitColumns }));
  const { error } = await sb.from(remote).upsert(rows, { onConflict: 'id' });
  return { error };
}

function parseMissingColumn(error: any): string | null {
  const match = String(error?.message || '').match(/Could not find the '([A-Za-z0-9_]+)' column/);
  return match ? match[1] : null;
}

/**
 * Upsert with dialect + missing-column fallback. The production project
 * mixes dialects (singular table names; projects/certificates keep plural
 * names but legacy columns), so on a table-not-found OR missing-column
 * error we first retry with the other dialect's sanitization (which maps
 * desc/file_url and strips order_num etc.), then strip offending columns
 * one by one. Records the working dialect in state.
 */
async function upsertRows(
  sb: any,
  table: PortfolioTableName,
  payloadRows: Array<Record<string, any>>,
  state: DialectState
): Promise<string | null> {
  if (payloadRows.length === 0) return null;
  let dialect = state.current;
  let triedAlternate = false;
  const omit = new Set<string>();

  for (let attempt = 0; attempt < 8; attempt++) {
    const { error } = await upsertRowsOnce(sb, table, payloadRows, dialect, omit);
    if (!error) {
      state.current = dialect;
      return null;
    }
    const missingColumn = parseMissingColumn(error);
    if ((isTableNotFound(error) || missingColumn) && !triedAlternate) {
      dialect = dialect === 'modern' ? 'legacy' : 'modern';
      triedAlternate = true;
      continue;
    }
    if (missingColumn && !omit.has(missingColumn)) {
      omit.add(missingColumn);
      continue;
    }
    if (isTableNotFound(error)) {
      return `Table '${table}' not found in Supabase (tried plural and singular names). Run schema.sql in the Supabase SQL editor.`;
    }
    return `${table}: ${error.message || 'upsert failed'}`;
  }
  return `${table}: upsert failed after schema fallbacks`;
}

async function deleteRow(sb: any, table: PortfolioTableName, id: string, state: DialectState): Promise<string | null> {
  let { error } = await sb.from(getRemoteTableName(table, state.current)).delete().eq('id', id);
  if (error && isTableNotFound(error)) {
    const alternate: SchemaDialect = state.current === 'modern' ? 'legacy' : 'modern';
    const retry = await sb.from(getRemoteTableName(table, alternate)).delete().eq('id', id);
    if (!retry.error) {
      state.current = alternate;
      return null;
    }
    error = retry.error;
  }
  if (error) {
    if (isTableNotFound(error)) {
      return `Table '${table}' not found in Supabase (tried plural and singular names). Run schema.sql in the Supabase SQL editor.`;
    }
    return `${table}: ${error.message || 'delete failed'}`;
  }
  return null;
}

async function handleItemWrite(sb: any, body: any, state: DialectState): Promise<AdminContentResult> {
  const table = body?.table as PortfolioTableName | undefined;
  const action = body?.action === 'delete' ? 'delete' : 'upsert';

  if (!table || !(PORTFOLIO_TABLES as readonly string[]).includes(table)) {
    return { status: 400, body: { ok: false, error: 'Invalid table.' } };
  }

  if (action === 'delete') {
    const id = body?.payload;
    if (typeof id !== 'string' || id.length === 0) {
      return { status: 400, body: { ok: false, error: 'Missing id to delete.' } };
    }
    const err = await deleteRow(sb, table, id, state);
    if (err) return { status: 500, body: { ok: false, error: err } };
    return { status: 200, body: { ok: true, count: 1 } };
  }

  const payload = body?.payload;
  const rows = Array.isArray(payload) ? payload : payload && typeof payload === 'object' ? [payload] : null;
  if (!rows || rows.some((r) => !r || typeof r !== 'object' || Array.isArray(r))) {
    return { status: 400, body: { ok: false, error: 'Missing row payload.' } };
  }

  const err = await upsertRows(sb, table, rows, state);
  if (err) return { status: 500, body: { ok: false, error: err } };
  return { status: 200, body: { ok: true, count: rows.length } };
}

async function handleFullSync(sb: any, data: PortfolioData, state: DialectState): Promise<AdminContentResult> {
  if (!data || typeof data !== 'object' || !data.profile || typeof data.profile !== 'object') {
    return { status: 400, body: { ok: false, error: 'Missing portfolio data.' } };
  }

  let count = 0;
  const failures: string[] = [];

  const singleton = async (table: PortfolioTableName, row: any) => {
    if (!row || typeof row !== 'object') return;
    const err = await upsertRows(sb, table, [row], state);
    if (err) failures.push(err);
    else count += 1;
  };

  await singleton('profiles', data.profile);
  await singleton('contacts', data.contact);

  for (const { table, listKey } of LIST_TABLES) {
    const items = Array.isArray(data[listKey]) ? (data[listKey] as Array<Record<string, any>>) : [];
    const err = await upsertRows(sb, table, items, state);
    if (err) {
      failures.push(err);
      continue;
    }
    count += items.length;

    // Delete rows that were removed in admin so deletions reach the DB.
    const keepIds = new Set(items.map((i) => String(i.id)).filter(Boolean));
    const remote = getRemoteTableName(table, state.current);
    const { data: existing, error } = await sb.from(remote).select('id');
    if (error) {
      failures.push(`${table}: ${error.message || 'failed to list existing rows'}`);
      continue;
    }
    const staleIds = (existing || []).map((r: any) => String(r.id)).filter((id: string) => !keepIds.has(id));
    for (const staleId of staleIds) {
      const delErr = await deleteRow(sb, table, staleId, state);
      if (delErr) {
        failures.push(delErr);
      } else {
        count += 1;
      }
    }
  }

  if (failures.length > 0) {
    return { status: 500, body: { ok: false, count, error: failures.join('; ') } };
  }
  return { status: 200, body: { ok: true, count } };
}

export async function handleAdminContentRequest(
  input: { method?: string; authHeader?: string | null; body?: any },
  deps: AdminContentDeps
): Promise<AdminContentResult> {
  const method = String(input.method || 'GET').toUpperCase();

  if (method !== 'GET' && method !== 'POST' && method !== 'PUT') {
    return { status: 405, body: { ok: false, error: 'Method not allowed.' } };
  }

  const verified = deps.verifyToken(input.authHeader);
  if (!verified.ok) {
    return { status: 401, body: { ok: false, error: 'Admin session expired or invalid. Sign in again.' } };
  }

  try {
    const sb = createServiceClient(deps);
    const state: DialectState = { current: 'modern' };
    if (method === 'GET') {
      return await handleGet(sb, state);
    }
    const body = input.body || {};
    if (body.data) {
      return await handleFullSync(sb, body.data as PortfolioData, state);
    }
    return await handleItemWrite(sb, body, state);
  } catch (err: any) {
    return { status: 500, body: { ok: false, error: err?.message || 'Content request failed.' } };
  }
}
