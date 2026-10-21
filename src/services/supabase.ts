import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { PortfolioData, Profile, Experience, Education, Project, Certificate, Contact, SupabaseConfig } from '../types/portfolio';
import { sortByOrder, sanitizeSectionOrder } from '../utils/order';

export const CONFIG_KEY = 'moghith_sb_credentials_v1';
export const ADMIN_PW = '2005';
export const SESSION_KEY = 'pf_admin_ok';

export const DEFAULT_CONFIG: SupabaseConfig = {
  url: 'https://totucsypcgydlnuaogby.supabase.co',
  key: 'sb_publishable_vFaCeWQWCy5OYfz5FBGIgw_PdAhgwiE'
};

export const DEFAULTS: PortfolioData = {
  profile: {
    id: 'main',
    name: 'Moghith B K',
    role: 'Full-Stack Developer',
    tagline: 'I build clean, reliable web experiences — from idea to deployment.',
    bio: "I'm a developer who enjoys turning problems into simple, elegant solutions.\n\nWhen I'm not coding, I'm learning a new tool, exploring cloud technology, or improving something I built last week.",
    photo: '',
    skills: ['Python', 'React', 'Node.js', 'PostgreSQL', 'Tailwind CSS', 'Git', 'REST APIs', 'Cloud & DevOps'],
    location: 'Chennai, India',
    resume: '',
    effects: { typewriter: true, slides: true, blink: true },
    section_order: ['about', 'projects', 'experience', 'certificates', 'contact']
  },
  experience: [
    {
      id: 'exp1',
      role: 'Web Development Intern',
      org: 'Tech Solutions Inc.',
      type: 'Internship',
      period: 'Jun 2025 — Aug 2025',
      location: 'Remote',
      link: '',
      description: 'Built responsive UI components, integrated RESTful APIs, and improved page speed scores.',
      order_num: 1,
      orderNum: 1
    }
  ],
  education: [
    {
      id: 'edu1',
      degree: 'B.Tech in Computer Science and Engineering',
      institution: 'College of Engineering',
      period: '2022 — 2026',
      grade: 'CGPA 8.5',
      description: 'Focus on web technologies, database systems, and software engineering principles.',
      order_num: 1,
      orderNum: 1
    }
  ],
  projects: [
    {
      id: 'p1',
      title: 'Portfolio & Admin Platform',
      description: 'A single-page application with a complete built-in content management system backed by Supabase.',
      tech: ['React', 'TypeScript', 'Tailwind CSS', 'Supabase', 'Node.js'],
      link: '',
      repo: 'https://github.com',
      image: '',
      order_num: 1,
      orderNum: 1
    }
  ],
  certificates: [
    {
      id: 'c1',
      title: 'Full-Stack Web Development',
      issuer: 'Coursera',
      date: 'May 2024',
      cred_id: 'ABC-12345',
      link: 'https://coursera.org/verify',
      image: '',
      order_num: 1,
      orderNum: 1
    }
  ],
  contact: {
    id: 'main',
    email: 'moghith@example.com',
    phone: '+91 98765 43210',
    location: 'Chennai, India',
    sub: 'Have a project in mind, a question, or just want to say hello? My inbox is always open.',
    socials: [
      { label: 'GitHub', url: 'https://github.com' },
      { label: 'LinkedIn', url: 'https://linkedin.com' }
    ]
  }
};

export const PORTFOLIO_CACHE_KEY = 'moghith_portfolio_cache_v2';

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
    console.warn('Error saving portfolio cache:', e);
  }
}

let clientInstance: SupabaseClient | null = null;

export function getSavedCredentials(): SupabaseConfig {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.url && parsed.key) {
        return { url: parsed.url.trim(), key: parsed.key.trim() };
      }
    }
  } catch {
    // Ignore error
  }
  return DEFAULT_CONFIG;
}

export function saveCredentials(config: SupabaseConfig): void {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  clientInstance = null; // Reset so next getClient recreates with new creds
}

export function getSupabaseClient(): SupabaseClient | null {
  if (clientInstance) return clientInstance;
  const creds = getSavedCredentials();
  if (creds.url && creds.key) {
    try {
      clientInstance = createClient(creds.url, creds.key, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false
        },
        global: {
          headers: {
            'x-client-info': 'moghith-portfolio'
          },
          fetch: (url, options = {}) => {
            return fetch(url, {
              ...options,
              keepalive: true
            });
          }
        }
      });
      return clientInstance;
    } catch (e) {
      console.warn('Could not initialize Supabase client:', e);
      return null;
    }
  }
  return null;
}

export async function fetchPortfolioFromSupabase(
  timeoutMs: number = 6000
): Promise<{ data: PortfolioData; ok: boolean; error?: string }> {
  const sb = getSupabaseClient();
  const cached = getCachedPortfolio();

  if (!sb) {
    return { data: cached, ok: false, error: 'Supabase credentials missing' };
  }

  try {
    const queryPromise = Promise.all([
      sb.from('profiles').select('*').eq('id', 'main').maybeSingle(),
      sb.from('experiences').select('*').order('created_at', { ascending: false }),
      sb.from('educations').select('*').order('created_at', { ascending: false }),
      sb.from('projects').select('*').order('created_at', { ascending: false }),
      sb.from('certificates').select('*').order('created_at', { ascending: false }),
      sb.from('contacts').select('*').eq('id', 'main').maybeSingle()
    ]);

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Connection timed out')), timeoutMs)
    );

    const [profileRes, expRes, eduRes, projRes, certRes, contactRes] = await Promise.race([
      queryPromise,
      timeoutPromise
    ]);

    const profileData = profileRes?.data;
    const mappedProfile: Profile = profileData
      ? {
          ...cached.profile,
          ...profileData,
          skills: Array.isArray(profileData.skills)
            ? profileData.skills
            : String(profileData.skills || '')
                .split(',')
                .map((s: string) => s.trim())
                .filter(Boolean),
          effects: profileData.effects || cached.profile.effects,
          section_order: sanitizeSectionOrder(
            profileData.section_order || profileData.sectionOrder || cached.profile.section_order
          )
        }
      : cached.profile;

    const rawExpData: Experience[] = (expRes?.data && expRes.data.length > 0)
      ? expRes.data.map((x: any) => ({
          ...x,
          description: x.description || x.desc || '',
          order_num: x.order_num !== undefined && x.order_num !== null ? Number(x.order_num) : (x.orderNum !== undefined && x.orderNum !== null ? Number(x.orderNum) : undefined),
          orderNum: x.order_num !== undefined && x.order_num !== null ? Number(x.order_num) : (x.orderNum !== undefined && x.orderNum !== null ? Number(x.orderNum) : undefined)
        }))
      : cached.experience;

    const mappedExp: Experience[] = sortByOrder(rawExpData);

    const rawEduData: Education[] = (eduRes?.data && eduRes.data.length > 0)
      ? eduRes.data.map((e: any) => ({
          ...e,
          description: e.description || e.desc || '',
          order_num: e.order_num !== undefined && e.order_num !== null ? Number(e.order_num) : (e.orderNum !== undefined && e.orderNum !== null ? Number(e.orderNum) : undefined),
          orderNum: e.order_num !== undefined && e.order_num !== null ? Number(e.order_num) : (e.orderNum !== undefined && e.orderNum !== null ? Number(e.orderNum) : undefined)
        }))
      : cached.education;

    const mappedEdu: Education[] = sortByOrder(rawEduData);

    const rawProjData: Project[] = (projRes?.data && projRes.data.length > 0)
      ? projRes.data.map((p: any) => ({
          ...p,
          description: p.description || p.desc || '',
          tech: Array.isArray(p.tech)
            ? p.tech
            : String(p.tech || '')
                .split(',')
                .map((s: string) => s.trim())
                .filter(Boolean),
          order_num: p.order_num !== undefined && p.order_num !== null ? Number(p.order_num) : (p.orderNum !== undefined && p.orderNum !== null ? Number(p.orderNum) : undefined),
          orderNum: p.order_num !== undefined && p.order_num !== null ? Number(p.order_num) : (p.orderNum !== undefined && p.orderNum !== null ? Number(p.orderNum) : undefined)
        }))
      : cached.projects;

    const mappedProj: Project[] = sortByOrder(rawProjData);

    const rawCertData: Certificate[] = (certRes?.data && certRes.data.length > 0)
      ? certRes.data.map((c: any) => ({
          ...c,
          cred_id: c.cred_id || c.credId || '',
          order_num: c.order_num !== undefined && c.order_num !== null ? Number(c.order_num) : (c.orderNum !== undefined && c.orderNum !== null ? Number(c.orderNum) : undefined),
          orderNum: c.order_num !== undefined && c.order_num !== null ? Number(c.order_num) : (c.orderNum !== undefined && c.orderNum !== null ? Number(c.orderNum) : undefined)
        }))
      : cached.certificates;

    const mappedCert: Certificate[] = sortByOrder(rawCertData);

    const contactData = contactRes?.data;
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

    saveCachedPortfolio(combined);

    return {
      data: combined,
      ok: true
    };
  } catch (err: any) {
    return { data: cached, ok: false, error: err.message || 'Supabase request error' };
  }
}

export async function persistItem(
  table: string,
  payload: any,
  action?: 'upsert' | 'delete'
): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabaseClient();
  if (!sb) {
    return { ok: false, error: 'Supabase client not connected' };
  }

  try {
    if (action === 'delete') {
      const { error } = await sb.from(table).delete().eq('id', payload);
      if (error) throw error;
      return { ok: true };
    }

    let row = { ...payload };

    // Standardize IDs
    if (table === 'experiences' || table === 'educations' || table === 'projects' || table === 'certificates') {
      if (!row.id) row.id = 'id_' + Math.random().toString(36).slice(2, 11);
    } else if (table === 'profiles' || table === 'contacts') {
      row.id = 'main';
      row.updated_at = new Date().toISOString();
    }

    // Sanitize schema keys to prevent PostgREST unknown-column rejection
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
    if (row.desc !== undefined) {
      delete row.desc;
    }

    let { error } = await sb.from(table).upsert(row);

    // Resilient fallback if table does not yet have order_num or section_order in remote DB
    if (error && (error.message.includes('order_num') || error.message.includes('section_order'))) {
      const fallbackRow = { ...row };
      delete fallbackRow.order_num;
      delete fallbackRow.section_order;
      const retry = await sb.from(table).upsert(fallbackRow);
      if (!retry.error) {
        return { ok: true };
      }
      error = retry.error;
    }

    if (error) throw error;
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message || 'Failed to save to Supabase' };
  }
}

export function subscribeRealtime(onChange: () => void): () => void {
  const sb = getSupabaseClient();
  if (!sb) return () => {};

  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  const debouncedOnChange = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      onChange();
    }, 300);
  };

  const tables = ['profiles', 'experiences', 'educations', 'projects', 'certificates', 'contacts'];
  let channel = sb.channel('portfolio-live-react');

  tables.forEach(table => {
    channel = channel.on(
      'postgres_changes' as any,
      { event: '*', schema: 'public', table },
      () => {
        debouncedOnChange();
      }
    );
  });

  channel.subscribe();

  return () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    if (channel) {
      sb.removeChannel(channel);
    }
  };
}
