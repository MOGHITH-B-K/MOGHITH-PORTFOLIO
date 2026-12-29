import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { PortfolioData, SupabaseConfig } from '../types/portfolio';
import { sortByOrder, sanitizeSectionOrder } from '../utils/order';
import {
  PortfolioTableName,
  PORTFOLIO_TABLES,
  SchemaDialect,
  getRemoteTableName,
  normalizeCredentials,
  normalizeSupabaseUrl,
  sanitizeRowForTable,
  detectMissingOptionalColumn,
  applyOptimisticUpdate,
  mapFetchedPortfolio,
  RawPortfolioResults
} from './portfolioSync';

export const CONFIG_KEY = 'moghith_sb_credentials_v2';

// Connected Supabase project credentials (publishable anon key for public client reads/RLS)
export const PRODUCTION_CONFIG: SupabaseConfig = {
  url: 'https://hqwtddpwmgoxghfaxkmg.supabase.co',
  key: 'sb_publishable_fXoEYlomK007NIhp0euILA_TSm4LhPP'
};

// Determine default credentials: avoid uninitialized empty instances that return 404
const envUrl = (import.meta.env.VITE_SUPABASE_URL as string)?.trim();
const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string)?.trim();

export const DEFAULT_CONFIG: SupabaseConfig =
  envUrl && envKey && !envUrl.includes('evkwbclvpauekczgqtqz')
    ? { url: normalizeSupabaseUrl(envUrl), key: envKey }
    : PRODUCTION_CONFIG;

export const DEFAULTS: PortfolioData = {
  profile: {
    id: 'main',
    name: 'Moghith B K',
    role: 'Full-Stack Developer',
    tagline: 'I build clean, reliable web experiences — from idea to deployment.',
    bio: 'Developer passionate about solving problems with Python, AI/ML, and data analytics. Always learning, building, and exploring new technologies.',
    photo: '',
    skills: ['Python', 'SQL', 'Excel', 'Power BI', 'Machine Learning', 'FastAPI', 'REST APIs', 'Git/GitHub'],
    location: 'Chennai, India',
    resume: 'https://drive.google.com/file/d/1wi_Yk6w69AyABPqL5M1Y14Zx8NkFvncO/view?usp=sharing',
    effects: { typewriter: true, slides: true, blink: true },
    section_order: ['about', 'projects', 'experience', 'certificates', 'contact']
  },
  experience: [
    {
      id: 'exp1',
      role: 'AI & Data Science Intern',
      org: 'Q Brain Technology',
      type: 'Internship',
      period: 'April 2026 — May 2026',
      location: 'Remote',
      link: '',
      description: 'Worked on predictive model pipelines, data preprocessing, and API integrations for intelligent web tools.',
      order_num: 1,
      orderNum: 1
    }
  ],
  education: [
    {
      id: 'edu1',
      degree: 'B.Tech AI&DS',
      institution: 'TAKSHASHILA UNIVERSITY',
      period: '2023 — 2027',
      grade: 'CGPA 8.0',
      description: 'Specializing in Artificial Intelligence and Data Science, database design, software engineering, and machine learning.',
      order_num: 1,
      orderNum: 1
    }
  ],
  projects: [
    {
      id: 'p1',
      title: 'Portfolio & Admin Platform',
      description: 'A single-page application with a complete built-in content management system backed by Supabase with live realtime synchronization.',
      tech: ['HTML5', 'CSS3', 'JavaScript', 'Supabase', 'Node.js', 'React', 'TypeScript'],
      link: '',
      repo: 'https://github.com/MOGHITH-B-K',
      image: '',
      order_num: 1,
      orderNum: 1
    }
  ],
  certificates: [
    {
      id: 'id_is04bzn5k',
      title: 'SQL and Relational Databases 101',
      issuer: 'IBM',
      date: 'JUNE 2024',
      cred_id: '',
      link: 'https://drive.google.com/file/d/1t7Pt9xckB0JGbldfqHaA8oS546gob7k3/view?usp=drive_link',
      image: '',
      order_num: 1,
      orderNum: 1
    },
    {
      id: 'c1',
      title: 'Python for Data Science',
      issuer: 'IBM',
      date: 'May 2024',
      cred_id: '',
      link: 'https://drive.google.com/file/d/1PvqvnaoDs3VyW536iaIbJELDNzlarQQa/view?usp=sharing',
      image: '',
      order_num: 2,
      orderNum: 2
    }
  ],
  contact: {
    id: 'main',
    email: 'bkmoghith@gmail.com',
    phone: '+91 9003591669',
    location: 'Chennai, Tamil Nadu, India',
    sub: 'Have a project in mind, a question, or just want to say hello? My inbox is always open.',
    socials: [
      { label: 'LinkedIn', url: 'https://www.linkedin.com/in/moghith-b-k-66b933309/' },
      { label: 'GitHub', url: 'https://github.com/MOGHITH-B-K' },
      { label: 'LeetCode', url: 'https://leetcode.com/u/MOGHITH_B_K/' }
    ]
  }
};

export const PORTFOLIO_CACHE_KEY = 'moghith_portfolio_cache_v3';

export function getCachedPortfolio(): PortfolioData {
  try {
    const raw = localStorage.getItem(PORTFOLIO_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.profile && parsed.profile.name) {
        return {
          profile: {
            ...DEFAULTS.profile,
            ...parsed.profile,
            section_order: sanitizeSectionOrder(parsed.profile.section_order || parsed.profile.sectionOrder)
          },
          experience: Array.isArray(parsed.experience) ? sortByOrder(parsed.experience) : DEFAULTS.experience,
          education: Array.isArray(parsed.education) ? sortByOrder(parsed.education) : DEFAULTS.education,
          projects: Array.isArray(parsed.projects) ? sortByOrder(parsed.projects) : DEFAULTS.projects,
          certificates: Array.isArray(parsed.certificates) ? sortByOrder(parsed.certificates) : DEFAULTS.certificates,
          contact: { ...DEFAULTS.contact, ...parsed.contact }
        };
      }
    }
  } catch (e) {
    console.warn('Error reading portfolio cache:', e);
  }
  return DEFAULTS;
}

export function saveCachedPortfolio(data: PortfolioData): void {
  try {
    localStorage.setItem(PORTFOLIO_CACHE_KEY, JSON.stringify(data));
  } catch (e) {
    console.warn('Error saving portfolio cache (possibly storage quota exceeded):', e);
  }
}

// Admin saves go through /api/admin/content (token-verified, service-role
// writes on the server) whenever an admin token is present. App.tsx keeps
// this in sync with the in-memory login token; it is never persisted.
let adminApiToken: string | null = null;

export function setAdminApiToken(token: string | null): void {
  adminApiToken = token && token.length > 0 ? token : null;
}

async function persistViaAdminApi(body: Record<string, any>): Promise<{ ok: boolean; count?: number; error?: string }> {
  if (!adminApiToken) {
    return { ok: false, error: 'Admin session missing. Sign in again.' };
  }
  try {
    const res = await fetch('/api/admin/content', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminApiToken}`
      },
      body: JSON.stringify(body),
      cache: 'no-store'
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok || payload.ok === false) {
      return { ok: false, count: payload.count, error: payload.error || `Admin API error (${res.status})` };
    }
    return { ok: true, count: payload.count };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Could not reach the admin API.' };
  }
}

let clientInstance: SupabaseClient | null = null;
let currentClientUrl = '';
let currentClientSignature = '';
let inFlightFetch: Promise<{ data: PortfolioData; ok: boolean; error?: string }> | null = null;
const missingColumnsCache = new Map<string, Set<string>>();
const schemaDialectCache = new Map<string, SchemaDialect>();

function getSchemaDialect(url: string): SchemaDialect {
  const normalized = normalizeSupabaseUrl(url);
  return schemaDialectCache.get(normalized) ?? (normalized.includes('hqwtddpwmgoxghfaxkmg') ? 'legacy' : 'modern');
}

function setSchemaDialect(url: string, dialect: SchemaDialect): void {
  schemaDialectCache.set(normalizeSupabaseUrl(url), dialect);
}

function getMissingColumnsKey(url: string, table: string): string {
  return `${normalizeSupabaseUrl(url)}::${table}`;
}

function getOmitColumns(url: string, table: string): Set<string> | undefined {
  return missingColumnsCache.get(getMissingColumnsKey(url, table));
}

function recordMissingColumns(url: string, table: string, cols: string[]): void {
  if (cols.length === 0) return;
  const key = getMissingColumnsKey(url, table);
  let set = missingColumnsCache.get(key);
  if (!set) {
    set = new Set<string>();
    missingColumnsCache.set(key, set);
  }
  cols.forEach((c) => set!.add(c));
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timer);
  });
}

export function getSavedCredentials(): SupabaseConfig {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      // Clean up old unseeded URL if previously stored
      if (parsed?.url && !String(parsed.url).includes('evkwbclvpauekczgqtqz') && parsed?.key) {
        return normalizeCredentials(parsed, DEFAULT_CONFIG);
      }
    }
  } catch {
    // Ignore error
  }
  return DEFAULT_CONFIG;
}

export function saveCredentials(config: SupabaseConfig): void {
  const normalized = normalizeCredentials(config, DEFAULT_CONFIG);
  localStorage.setItem(CONFIG_KEY, JSON.stringify(normalized));
  clientInstance = null;
  currentClientUrl = '';
  currentClientSignature = '';
  inFlightFetch = null;
  missingColumnsCache.clear();
}

export function createSupabaseClientFor(config: SupabaseConfig): SupabaseClient {
  const normalized = normalizeCredentials(config, DEFAULT_CONFIG);
  return createClient(normalized.url, normalized.key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    },
    global: {
      headers: {
        'x-client-info': 'moghith-portfolio'
      }
    }
  });
}

export function getSupabaseClient(): SupabaseClient | null {
  const creds = getSavedCredentials();
  if (creds.url && creds.key) {
    const signature = `${creds.url}|${creds.key}`;
    if (clientInstance && currentClientSignature === signature) {
      return clientInstance;
    }
    try {
      clientInstance = createSupabaseClientFor(creds);
      currentClientUrl = creds.url;
      currentClientSignature = signature;
      return clientInstance;
    } catch (e) {
      console.warn('Could not initialize Supabase client:', e);
      return null;
    }
  }
  return null;
}

// Fetch all portfolio data with request deduplication, clean timeout, auto-fallback, and partial-error resilience
export async function fetchPortfolioFromSupabase(
  timeoutMs: number = 5000,
  forceRefresh: boolean = false
): Promise<{ data: PortfolioData; ok: boolean; error?: string }> {
  if (inFlightFetch && !forceRefresh) {
    return inFlightFetch;
  }

  const run = async (): Promise<{ data: PortfolioData; ok: boolean; error?: string }> => {
    let sb = getSupabaseClient();
    const cached = getCachedPortfolio();

    if (!sb) {
      return { data: cached, ok: false, error: 'Supabase credentials missing' };
    }

    const runQueries = async (client: SupabaseClient, dialect: SchemaDialect): Promise<RawPortfolioResults> => {
      const [profileRes, expRes, eduRes, projRes, certRes, contactRes] = await Promise.all([
        client.from(getRemoteTableName('profiles', dialect)).select('*').eq('id', 'main').maybeSingle(),
        client.from(getRemoteTableName('experiences', dialect)).select('*').order('created_at', { ascending: false }),
        client.from(getRemoteTableName('educations', dialect)).select('*').order('created_at', { ascending: false }),
        client.from(getRemoteTableName('projects', dialect)).select('*').order('created_at', { ascending: false }),
        client.from(getRemoteTableName('certificates', dialect)).select('*').order('created_at', { ascending: false }),
        client.from(getRemoteTableName('contacts', dialect)).select('*').eq('id', 'main').maybeSingle()
      ]);
      return { profileRes, expRes, eduRes, projRes, certRes, contactRes };
    };

    try {
      const activeUrl = getSavedCredentials().url;
      let activeDialect = getSchemaDialect(activeUrl);
      let raw = await withTimeout(runQueries(sb, activeDialect), timeoutMs, 'Connection timed out');

      const hasTableNotFoundError = (results: RawPortfolioResults) =>
        [
          results.profileRes.error,
          results.expRes.error,
          results.eduRes.error,
          results.projRes.error,
          results.certRes.error,
          results.contactRes.error
        ]
          .filter(Boolean)
          .some(
            (err) =>
              err?.message?.includes('schema cache') ||
              err?.code === 'PGRST205' ||
              err?.message?.includes('does not exist')
          );

      // Automatically fall back between modern (plural) and legacy (singular) table names
      if (hasTableNotFoundError(raw)) {
        const alternateDialect: SchemaDialect = activeDialect === 'modern' ? 'legacy' : 'modern';
        const altRaw = await withTimeout(runQueries(sb, alternateDialect), timeoutMs, 'Connection timed out');
        if (!hasTableNotFoundError(altRaw)) {
          activeDialect = alternateDialect;
          setSchemaDialect(activeUrl, alternateDialect);
          raw = altRaw;
        }
      }

      const mapped = mapFetchedPortfolio(raw, cached);

      // Cache successful reads (preserving cached tables where a query errored)
      if (mapped.ok) {
        saveCachedPortfolio(mapped.data);
      }

      return mapped;
    } catch (err: any) {
      return { data: cached, ok: false, error: err?.message || 'Supabase request error' };
    }
  };

  const promise = run().finally(() => {
    if (inFlightFetch === promise) {
      inFlightFetch = null;
    }
  });

  inFlightFetch = promise;
  return promise;
}

async function upsertWithSchemaFallback(
  sb: SupabaseClient,
  url: string,
  table: PortfolioTableName,
  rows: Record<string, any>[]
): Promise<{ ok: boolean; error?: string }> {
  if (rows.length === 0) return { ok: true };

  const dialect = getSchemaDialect(url);
  const remoteTable = getRemoteTableName(table, dialect);
  const knownOmit = getOmitColumns(url, remoteTable);
  let payloadRows = rows.map((r) => sanitizeRowForTable(table, r, { omitColumns: knownOmit, dialect }));

  let { error } = await sb.from(remoteTable).upsert(payloadRows, { onConflict: 'id' });

  // Detect and remember missing optional columns (order_num / section_order / effects) to avoid repeat 400 errors
  if (error) {
    for (let attempt = 0; attempt < 2 && error; attempt++) {
      const missingCols = detectMissingOptionalColumn(error);
      if (missingCols.length === 0) break;
      recordMissingColumns(url, remoteTable, missingCols);
      const updatedOmit = getOmitColumns(url, remoteTable);
      payloadRows = rows.map((r) => sanitizeRowForTable(table, r, { omitColumns: updatedOmit, dialect }));
      const retry = await sb.from(remoteTable).upsert(payloadRows, { onConflict: 'id' });
      error = retry.error;
    }
  }

  if (error) {
    if (error.message.includes('schema cache') || error.code === 'PGRST205') {
      return {
        ok: false,
        error: `Table '${remoteTable}' not found in Supabase database. Run schema.sql in Supabase SQL editor or check the database URL.`
      };
    }
    return { ok: false, error: error.message || `Failed to save to '${remoteTable}'` };
  }

  return { ok: true };
}

// Persist single item to Supabase with correct optimistic local caching & schema resilience
export async function persistItem(
  table: PortfolioTableName,
  payload: any,
  action: 'upsert' | 'delete' = 'upsert'
): Promise<{ ok: boolean; error?: string }> {
  try {
    const cached = getCachedPortfolio();
    const nextCached = applyOptimisticUpdate(cached, table, payload, action);
    saveCachedPortfolio(nextCached);
  } catch (e) {
    console.warn('Optimistic cache update error:', e);
  }

  if (adminApiToken) {
    return persistViaAdminApi({ table, payload, action });
  }

  const sb = getSupabaseClient();
  const creds = getSavedCredentials();
  if (!sb) {
    return { ok: false, error: 'Supabase client not connected' };
  }

  try {
    if (action === 'delete') {
      const remoteTable = getRemoteTableName(table, getSchemaDialect(creds.url));
      const { error } = await sb.from(remoteTable).delete().eq('id', payload);
      if (error) {
        return { ok: false, error: error.message || `Failed to delete from '${remoteTable}'` };
      }
      return { ok: true };
    }

    return await upsertWithSchemaFallback(sb, creds.url, table, [payload]);
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Failed to save to Supabase' };
  }
}

// Persist multiple items in a single Supabase batch upsert per table
export async function persistBatch(
  table: Exclude<PortfolioTableName, 'profiles' | 'contacts'>,
  items: any[]
): Promise<{ ok: boolean; error?: string }> {
  try {
    let nextCached = getCachedPortfolio();
    for (const item of items) {
      nextCached = applyOptimisticUpdate(nextCached, table, item, 'upsert');
    }
    saveCachedPortfolio(nextCached);
  } catch (e) {
    console.warn('Optimistic batch cache update error:', e);
  }

  if (adminApiToken) {
    return persistViaAdminApi({ table, payload: items, action: 'upsert' });
  }

  const sb = getSupabaseClient();
  const creds = getSavedCredentials();
  if (!sb) {
    return { ok: false, error: 'Supabase client not connected' };
  }

  try {
    return await upsertWithSchemaFallback(sb, creds.url, table, items);
  } catch (err: any) {
    return { ok: false, error: err?.message || `Failed to batch save '${table}'` };
  }
}

// Diagnostic helper to test each table individually and measure latency
export interface ConnectionDiagnostic {
  ok: boolean;
  url: string;
  latencyMs: number;
  tables: {
    profiles: boolean;
    experiences: boolean;
    educations: boolean;
    projects: boolean;
    certificates: boolean;
    contacts: boolean;
  };
  error?: string;
}

export async function testSupabaseConnectivity(timeoutMs: number = 5000): Promise<ConnectionDiagnostic> {
  const sb = getSupabaseClient();
  const creds = getSavedCredentials();
  const start = performance.now();

  const result: ConnectionDiagnostic = {
    ok: false,
    url: creds.url,
    latencyMs: 0,
    tables: {
      profiles: false,
      experiences: false,
      educations: false,
      projects: false,
      certificates: false,
      contacts: false
    }
  };

  if (!sb) {
    result.error = 'No Supabase credentials configured';
    return result;
  }

  try {
    const activeDialect = getSchemaDialect(creds.url);
    const checkWithDialect = (dialect: SchemaDialect) =>
      Promise.all(
        PORTFOLIO_TABLES.map(async (tbl) => {
          try {
            const { error } = await sb.from(getRemoteTableName(tbl, dialect)).select('id').limit(1);
            return { table: tbl, ok: !error };
          } catch {
            return { table: tbl, ok: false };
          }
        })
      );

    let checks = await withTimeout(
      checkWithDialect(activeDialect),
      timeoutMs,
      'Diagnostic request timed out'
    );

    if (!checks.every((c) => c.ok)) {
      const alternateDialect: SchemaDialect = activeDialect === 'modern' ? 'legacy' : 'modern';
      const altChecks = await withTimeout(
        checkWithDialect(alternateDialect),
        timeoutMs,
        'Diagnostic request timed out'
      );
      if (altChecks.filter((c) => c.ok).length > checks.filter((c) => c.ok).length) {
        checks = altChecks;
        setSchemaDialect(creds.url, alternateDialect);
      }
    }

    checks.forEach((c) => {
      result.tables[c.table] = c.ok;
    });

    result.latencyMs = Math.round(performance.now() - start);
    result.ok = checks.every((c) => c.ok);
    if (!result.ok) {
      const missing = checks.filter((c) => !c.ok).map((c) => c.table);
      result.error = `Tables unreachable or missing: ${missing.join(', ')}`;
    }
  } catch (e: any) {
    result.latencyMs = Math.round(performance.now() - start);
    result.error = e?.message || 'Connection test failed';
  }

  return result;
}

// Sync entire current portfolio state to Supabase in parallel table batches (6 requests max instead of N serial ones)
export async function syncAllToSupabase(
  data: PortfolioData
): Promise<{ ok: boolean; count: number; error?: string }> {
  saveCachedPortfolio(data);

  if (adminApiToken) {
    const localCount =
      2 + data.experience.length + data.education.length + data.projects.length + data.certificates.length;
    const res = await persistViaAdminApi({ data });
    return { ok: res.ok, count: res.count ?? (res.ok ? localCount : 0), error: res.error };
  }

  const sb = getSupabaseClient();
  const creds = getSavedCredentials();
  if (!sb) {
    return { ok: false, count: 0, error: 'Supabase client not connected' };
  }

  const tasks: Array<{ table: PortfolioTableName; rows: any[] }> = [
    { table: 'profiles', rows: [data.profile] },
    { table: 'contacts', rows: [data.contact] },
    { table: 'experiences', rows: data.experience },
    { table: 'educations', rows: data.education },
    { table: 'projects', rows: data.projects },
    { table: 'certificates', rows: data.certificates }
  ];

  const results = await Promise.all(
    tasks.map(async (task) => {
      if (task.rows.length === 0) return { table: task.table, ok: true, count: 0 };
      const res = await upsertWithSchemaFallback(sb, creds.url, task.table, task.rows);
      return {
        table: task.table,
        ok: res.ok,
        count: res.ok ? task.rows.length : 0,
        error: res.error
      };
    })
  );

  const successCount = results.reduce((sum, r) => sum + r.count, 0);
  const failures = results.filter((r) => !r.ok);

  if (failures.length > 0) {
    return {
      ok: false,
      count: successCount,
      error: failures.map((f) => `${f.table}: ${f.error}`).join('; ')
    };
  }

  return { ok: true, count: successCount };
}

export function subscribeRealtime(onChange: () => void): () => void {
  const sb = getSupabaseClient();
  if (!sb) return () => {};

  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  const debouncedOnChange = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      onChange();
    }, 400);
  };

  const activeDialect = getSchemaDialect(getSavedCredentials().url);
  let channel = sb.channel(`portfolio-live-react-${Math.random().toString(36).slice(2, 7)}`);

  PORTFOLIO_TABLES.forEach((table) => {
    channel = channel.on(
      'postgres_changes' as any,
      { event: '*', schema: 'public', table: getRemoteTableName(table, activeDialect) },
      () => {
        debouncedOnChange();
      }
    );
  });

  channel.subscribe();

  return () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    sb.removeChannel(channel);
  };
}
