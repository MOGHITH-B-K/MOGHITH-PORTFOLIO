import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { PortfolioData, Profile, Experience, Education, Project, Certificate, Contact, SupabaseConfig } from '../types/portfolio';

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
    effects: { typewriter: true, slides: true, blink: true }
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
      description: 'Built responsive UI components, integrated RESTful APIs, and improved page speed scores.'
    }
  ],
  education: [
    {
      id: 'edu1',
      degree: 'B.Tech in Computer Science and Engineering',
      institution: 'College of Engineering',
      period: '2022 — 2026',
      grade: 'CGPA 8.5',
      description: 'Focus on web technologies, database systems, and software engineering principles.'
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
      image: ''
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
      image: ''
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
      clientInstance = createClient(creds.url, creds.key);
      return clientInstance;
    } catch (e) {
      console.warn('Could not initialize Supabase client:', e);
      return null;
    }
  }
  return null;
}

export async function fetchPortfolioFromSupabase(): Promise<{ data: PortfolioData; ok: boolean; error?: string }> {
  const sb = getSupabaseClient();
  if (!sb) {
    return { data: DEFAULTS, ok: false, error: 'Supabase credentials missing' };
  }

  try {
    const [profileRes, expRes, eduRes, projRes, certRes, contactRes] = await Promise.all([
      sb.from('profiles').select('*').eq('id', 'main').maybeSingle(),
      sb.from('experiences').select('*').order('created_at', { ascending: false }),
      sb.from('educations').select('*').order('created_at', { ascending: false }),
      sb.from('projects').select('*').order('created_at', { ascending: false }),
      sb.from('certificates').select('*').order('created_at', { ascending: false }),
      sb.from('contacts').select('*').eq('id', 'main').maybeSingle()
    ]);

    const error =
      (profileRes.error && profileRes.error.code !== 'PGRST116' && profileRes.error) ||
      expRes.error ||
      eduRes.error ||
      projRes.error ||
      certRes.error ||
      (contactRes.error && contactRes.error.code !== 'PGRST116' && contactRes.error);

    if (error) {
      return { data: DEFAULTS, ok: false, error: error.message };
    }

    const profileData = profileRes.data;
    const mappedProfile: Profile = profileData
      ? {
          ...DEFAULTS.profile,
          ...profileData,
          skills: Array.isArray(profileData.skills)
            ? profileData.skills
            : String(profileData.skills || '')
                .split(',')
                .map((s: string) => s.trim())
                .filter(Boolean),
          effects: profileData.effects || DEFAULTS.profile.effects
        }
      : DEFAULTS.profile;

    const mappedExp: Experience[] = (expRes.data && expRes.data.length > 0)
      ? expRes.data.map((x: any) => ({
          ...x,
          description: x.description || x.desc || ''
        }))
      : DEFAULTS.experience;

    const mappedEdu: Education[] = (eduRes.data && eduRes.data.length > 0)
      ? eduRes.data.map((e: any) => ({
          ...e,
          description: e.description || e.desc || ''
        }))
      : DEFAULTS.education;

    const mappedProj: Project[] = (projRes.data && projRes.data.length > 0)
      ? projRes.data.map((p: any) => ({
          ...p,
          description: p.description || p.desc || '',
          tech: Array.isArray(p.tech)
            ? p.tech
            : String(p.tech || '')
                .split(',')
                .map((s: string) => s.trim())
                .filter(Boolean)
        }))
      : DEFAULTS.projects;

    const mappedCert: Certificate[] = (certRes.data && certRes.data.length > 0)
      ? certRes.data.map((c: any) => ({
          ...c,
          cred_id: c.cred_id || c.credId || ''
        }))
      : DEFAULTS.certificates;

    const contactData = contactRes.data;
    const mappedContact: Contact = contactData
      ? {
          ...DEFAULTS.contact,
          ...contactData,
          socials: Array.isArray(contactData.socials) ? contactData.socials : DEFAULTS.contact.socials
        }
      : DEFAULTS.contact;

    return {
      data: {
        profile: mappedProfile,
        experience: mappedExp,
        education: mappedEdu,
        projects: mappedProj,
        certificates: mappedCert,
        contact: mappedContact
      },
      ok: true
    };
  } catch (err: any) {
    return { data: DEFAULTS, ok: false, error: err.message || 'Supabase request error' };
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
    if (table === 'experiences' || table === 'educations' || table === 'projects') {
      if (!row.id) row.id = 'id_' + Math.random().toString(36).slice(2, 11);
    } else if (table === 'profiles' || table === 'contacts') {
      row.id = 'main';
      row.updated_at = new Date().toISOString();
    }

    const { error } = await sb.from(table).upsert(row);
    if (error) throw error;
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message || 'Failed to save to Supabase' };
  }
}

export function subscribeRealtime(onChange: () => void): () => void {
  const sb = getSupabaseClient();
  if (!sb) return () => {};

  const tables = ['profiles', 'experiences', 'educations', 'projects', 'certificates', 'contacts'];
  let channel = sb.channel('portfolio-live-react');

  tables.forEach(table => {
    channel = channel.on(
      'postgres_changes' as any,
      { event: '*', schema: 'public', table },
      () => {
        onChange();
      }
    );
  });

  channel.subscribe();

  return () => {
    if (channel) {
      sb.removeChannel(channel);
    }
  };
}
