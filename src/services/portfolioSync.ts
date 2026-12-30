import {
  PortfolioData,
  Profile,
  Experience,
  Education,
  Project,
  Certificate,
  Contact,
  SupabaseConfig
} from '../types/portfolio.ts';
// Explicit .ts extensions: this module is also imported by the Vercel
// serverless content API (serverContent.ts), where Node ESM resolution
// requires them. Vite resolves them the same way in the browser bundle.
import { sortByOrder, sanitizeSectionOrder } from '../utils/order.ts';

export type SchemaDialect = 'modern' | 'legacy';

export type PortfolioTableName =
  | 'profiles'
  | 'experiences'
  | 'educations'
  | 'projects'
  | 'certificates'
  | 'contacts';

export const PORTFOLIO_TABLES: readonly PortfolioTableName[] = [
  'profiles',
  'experiences',
  'educations',
  'projects',
  'certificates',
  'contacts'
] as const;

const LEGACY_TABLE_MAP: Record<PortfolioTableName, string> = {
  profiles: 'profile',
  experiences: 'experience',
  educations: 'education',
  projects: 'projects',
  certificates: 'certificates',
  contacts: 'contact'
};

export function getRemoteTableName(
  table: PortfolioTableName,
  dialect: SchemaDialect = 'modern'
): string {
  return dialect === 'legacy' ? LEGACY_TABLE_MAP[table] : table;
}

export type PortfolioListCacheKey = 'experience' | 'education' | 'projects' | 'certificates';

const TABLE_TO_LIST_KEY: Record<string, PortfolioListCacheKey | undefined> = {
  experiences: 'experience',
  educations: 'education',
  projects: 'projects',
  certificates: 'certificates'
};

export function getCacheKeyForTable(
  table: string
): 'profile' | 'contact' | PortfolioListCacheKey | null {
  if (table === 'profiles' || table === 'profile') return 'profile';
  if (table === 'contacts' || table === 'contact') return 'contact';
  if (table === 'experience') return 'experience';
  if (table === 'education') return 'education';
  return TABLE_TO_LIST_KEY[table] ?? null;
}

export function normalizeSupabaseUrl(url: string): string {
  return String(url || '').trim().replace(/\/+$/, '');
}

export function normalizeCredentials(
  config: Partial<SupabaseConfig> | null | undefined,
  fallback: SupabaseConfig
): SupabaseConfig {
  const url = normalizeSupabaseUrl(config?.url || '');
  const key = String(config?.key || '').trim();
  if (url && key) {
    return { url, key };
  }
  return {
    url: normalizeSupabaseUrl(fallback.url),
    key: String(fallback.key).trim()
  };
}

export function generateRecordId(): string {
  return 'id_' + Math.random().toString(36).slice(2, 11);
}

function normalizeStringArray(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val.map((s) => String(s).trim()).filter(Boolean);
  }
  if (typeof val === 'string') {
    return val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function parseOrderNumber(row: any, fallback?: number): number | undefined {
  const raw = row?.order_num !== undefined && row?.order_num !== null
    ? row.order_num
    : row?.orderNum;
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return fallback;
  }
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

export function sanitizeRowForTable(
  table: PortfolioTableName,
  payload: Record<string, any>,
  options?: { omitColumns?: Set<string>; dialect?: SchemaDialect }
): Record<string, any> {
  const row: Record<string, any> = { ...payload };
  const omit = options?.omitColumns;
  const dialect: SchemaDialect = options?.dialect ?? 'modern';

  if (table === 'profiles' || table === 'contacts') {
    row.id = 'main';
    row.updated_at = new Date().toISOString();
  } else if (!row.id || String(row.id).trim() === '') {
    row.id = generateRecordId();
  }

  // Normalize camelCase aliases to PostgREST snake_case columns
  if (row.orderNum !== undefined) {
    if (row.order_num === undefined) row.order_num = row.orderNum;
    delete row.orderNum;
  }
  if (row.credId !== undefined) {
    if (row.cred_id === undefined) row.cred_id = row.credId;
    delete row.credId;
  }
  if (row.sectionOrder !== undefined) {
    if (row.section_order === undefined) row.section_order = row.sectionOrder;
    delete row.sectionOrder;
  }

  // Map description/desc and certificate image/file_url to match the active DB schema dialect
  if (table === 'experiences' || table === 'educations' || table === 'projects') {
    if (dialect === 'legacy') {
      if (row.description !== undefined) {
        if (row.desc === undefined) row.desc = row.description;
        delete row.description;
      }
    } else if (row.desc !== undefined) {
      if (row.description === undefined) row.description = row.desc;
      delete row.desc;
    }
  } else if (table === 'certificates') {
    if (dialect === 'legacy') {
      if (row.image !== undefined) {
        if (row.file_url === undefined) row.file_url = row.image;
        delete row.image;
      }
    } else if (row.file_url !== undefined) {
      if (row.image === undefined) row.image = row.file_url;
      delete row.file_url;
    }
  } else if (row.desc !== undefined) {
    if (row.description === undefined) row.description = row.desc;
    delete row.desc;
  }

  // Normalize array fields so Postgres TEXT[] always receives arrays
  if (table === 'profiles') {
    row.skills = normalizeStringArray(row.skills);
    if (row.section_order !== undefined) {
      row.section_order = sanitizeSectionOrder(row.section_order);
    }
    if (dialect === 'legacy') {
      delete row.effects;
      delete row.section_order;
    }
  } else if (table === 'projects') {
    row.tech = normalizeStringArray(row.tech);
  } else if (table === 'contacts') {
    row.socials = Array.isArray(row.socials) ? row.socials : [];
  }

  if (dialect === 'legacy') {
    delete row.order_num;
  }

  // Remove any columns known to be absent in the target database schema
  if (omit) {
    for (const col of omit) {
      delete row[col];
    }
  }

  return row;
}

export function detectMissingOptionalColumn(error: { message?: string; code?: string } | null | undefined): string[] {
  if (!error) return [];
  const msg = String(error.message || '');
  const found = new Set<string>();
  const postgrestMatch = msg.match(/Could not find the '([a-zA-Z0-9_]+)' column/);
  if (postgrestMatch && postgrestMatch[1]) {
    const col = postgrestMatch[1];
    if (['order_num', 'section_order', 'effects', 'link', 'cred_id', 'file_url', 'image'].includes(col)) {
      found.add(col);
    }
  }
  if (msg.includes('order_num')) found.add('order_num');
  if (msg.includes('section_order')) found.add('section_order');
  if (msg.includes("'effects'")) found.add('effects');
  return [...found];
}

export function applyOptimisticUpdate(
  current: PortfolioData,
  table: PortfolioTableName,
  payload: any,
  action: 'upsert' | 'delete' = 'upsert'
): PortfolioData {
  if (table === 'profiles') {
    return {
      ...current,
      profile: {
        ...current.profile,
        ...payload
      }
    };
  }
  if (table === 'contacts') {
    return {
      ...current,
      contact: {
        ...current.contact,
        ...payload
      }
    };
  }

  const listKey = TABLE_TO_LIST_KEY[table];
  if (!listKey) return current;

  const currentList = Array.isArray(current[listKey]) ? [...current[listKey]] : [];

  if (action === 'delete') {
    return {
      ...current,
      [listKey]: currentList.filter((item: any) => item.id !== payload)
    };
  }

  const idx = currentList.findIndex((item: any) => item.id === payload?.id);
  if (idx >= 0) {
    currentList[idx] = { ...currentList[idx], ...payload };
  } else {
    currentList.push(payload);
  }

  return {
    ...current,
    [listKey]: sortByOrder(currentList as any[])
  };
}

export interface TableQueryResult<T = any> {
  data: T | null;
  error: { message?: string; code?: string } | null;
}

export interface RawPortfolioResults {
  profileRes: TableQueryResult<any>;
  expRes: TableQueryResult<any[]>;
  eduRes: TableQueryResult<any[]>;
  projRes: TableQueryResult<any[]>;
  certRes: TableQueryResult<any[]>;
  contactRes: TableQueryResult<any>;
}

function buildOrderMap(items: Array<{ id?: string; order_num?: number; orderNum?: number }>): Map<string, number> {
  const map = new Map<string, number>();
  for (const item of items) {
    const order = parseOrderNumber(item);
    if (item.id && order !== undefined) {
      map.set(item.id, order);
    }
  }
  return map;
}

export function mapFetchedPortfolio(
  raw: RawPortfolioResults,
  cached: PortfolioData
): { data: PortfolioData; ok: boolean; error?: string } {
  const errors: string[] = [];

  if (raw.profileRes.error) errors.push(`profiles: ${raw.profileRes.error.message || raw.profileRes.error.code}`);
  if (raw.expRes.error) errors.push(`experiences: ${raw.expRes.error.message || raw.expRes.error.code}`);
  if (raw.eduRes.error) errors.push(`educations: ${raw.eduRes.error.message || raw.eduRes.error.code}`);
  if (raw.projRes.error) errors.push(`projects: ${raw.projRes.error.message || raw.projRes.error.code}`);
  if (raw.certRes.error) errors.push(`certificates: ${raw.certRes.error.message || raw.certRes.error.code}`);
  if (raw.contactRes.error) errors.push(`contacts: ${raw.contactRes.error.message || raw.contactRes.error.code}`);

  const profileData = raw.profileRes.error ? null : raw.profileRes.data;
  const mappedProfile: Profile = profileData
    ? {
        ...cached.profile,
        ...profileData,
        skills: normalizeStringArray(profileData.skills),
        effects: profileData.effects || cached.profile.effects,
        section_order: sanitizeSectionOrder(
          profileData.section_order || profileData.sectionOrder || cached.profile.section_order
        )
      }
    : cached.profile;

  // Preserve locally-assigned order numbers when remote DB tables lack the order_num column
  const expOrderMap = buildOrderMap(cached.experience);
  const eduOrderMap = buildOrderMap(cached.education);
  const projOrderMap = buildOrderMap(cached.projects);
  const certOrderMap = buildOrderMap(cached.certificates);

  const mappedExp: Experience[] =
    !raw.expRes.error && Array.isArray(raw.expRes.data)
      ? sortByOrder(
          raw.expRes.data.map((x: any) => {
            const ord = parseOrderNumber(x, expOrderMap.get(x.id));
            return {
              ...x,
              description: x.description ?? x.desc ?? '',
              order_num: ord,
              orderNum: ord
            };
          })
        )
      : cached.experience;

  const mappedEdu: Education[] =
    !raw.eduRes.error && Array.isArray(raw.eduRes.data)
      ? sortByOrder(
          raw.eduRes.data.map((e: any) => {
            const ord = parseOrderNumber(e, eduOrderMap.get(e.id));
            return {
              ...e,
              description: e.description ?? e.desc ?? '',
              order_num: ord,
              orderNum: ord
            };
          })
        )
      : cached.education;

  const mappedProj: Project[] =
    !raw.projRes.error && Array.isArray(raw.projRes.data)
      ? sortByOrder(
          raw.projRes.data.map((p: any) => {
            const ord = parseOrderNumber(p, projOrderMap.get(p.id));
            return {
              ...p,
              description: p.description ?? p.desc ?? '',
              tech: normalizeStringArray(p.tech),
              order_num: ord,
              orderNum: ord
            };
          })
        )
      : cached.projects;

  const mappedCert: Certificate[] =
    !raw.certRes.error && Array.isArray(raw.certRes.data)
      ? sortByOrder(
          raw.certRes.data.map((c: any) => {
            const ord = parseOrderNumber(c, certOrderMap.get(c.id));
            return {
              ...c,
              cred_id: c.cred_id ?? c.credId ?? '',
              image: c.image || c.file_url || '',
              order_num: ord,
              orderNum: ord
            };
          })
        )
      : cached.certificates;

  const contactData = raw.contactRes.error ? null : raw.contactRes.data;
  const mappedContact: Contact = contactData
    ? {
        ...cached.contact,
        ...contactData,
        socials: Array.isArray(contactData.socials) ? contactData.socials : cached.contact.socials
      }
    : cached.contact;

  const combined: PortfolioData = {
    profile: mappedProfile,
    experience: mappedExp,
    education: mappedEdu,
    projects: mappedProj,
    certificates: mappedCert,
    contact: mappedContact
  };

  if (errors.length > 0) {
    return {
      data: combined,
      ok: false,
      error: errors.join('; ')
    };
  }

  return {
    data: combined,
    ok: true
  };
}

export function sanitizeImportedBackup(
  parsed: any,
  fallback: PortfolioData
): PortfolioData | null {
  if (!parsed || typeof parsed !== 'object' || !parsed.profile || typeof parsed.profile !== 'object') {
    return null;
  }

  const profile: Profile = {
    ...fallback.profile,
    ...parsed.profile,
    id: 'main',
    skills: normalizeStringArray(parsed.profile.skills),
    effects: parsed.profile.effects || fallback.profile.effects,
    section_order: sanitizeSectionOrder(parsed.profile.section_order || parsed.profile.sectionOrder)
  };

  const contact: Contact = {
    ...fallback.contact,
    ...(parsed.contact && typeof parsed.contact === 'object' ? parsed.contact : {}),
    id: 'main',
    socials: Array.isArray(parsed.contact?.socials) ? parsed.contact.socials : fallback.contact.socials
  };

  return {
    profile,
    experience: Array.isArray(parsed.experience) ? sortByOrder(parsed.experience) : fallback.experience,
    education: Array.isArray(parsed.education) ? sortByOrder(parsed.education) : fallback.education,
    projects: Array.isArray(parsed.projects) ? sortByOrder(parsed.projects) : fallback.projects,
    certificates: Array.isArray(parsed.certificates) ? sortByOrder(parsed.certificates) : fallback.certificates,
    contact
  };
}
