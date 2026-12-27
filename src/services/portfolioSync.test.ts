import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getCacheKeyForTable,
  getRemoteTableName,
  normalizeSupabaseUrl,
  normalizeCredentials,
  sanitizeRowForTable,
  detectMissingOptionalColumn,
  applyOptimisticUpdate,
  mapFetchedPortfolio,
  sanitizeImportedBackup
} from './portfolioSync';
import type { PortfolioData } from '../types/portfolio';

const baseData: PortfolioData = {
  profile: {
    id: 'main',
    name: 'Moghith',
    role: 'Developer',
    tagline: 'Tagline',
    bio: 'Bio text',
    photo: '',
    skills: ['React', 'SQL'],
    location: 'India',
    resume: '',
    effects: { typewriter: true, slides: true, blink: true },
    section_order: ['projects', 'about', 'experience', 'certificates', 'contact']
  },
  experience: [
    {
      id: 'exp-1',
      role: 'Intern',
      org: 'Acme',
      type: 'Internship',
      period: '2024',
      location: 'Remote',
      description: 'Worked on APIs',
      order_num: 2,
      orderNum: 2
    }
  ],
  education: [
    {
      id: 'edu-1',
      degree: 'B.Tech',
      institution: 'MIT',
      period: '2022-2026',
      grade: '9.0',
      description: 'CS',
      order_num: 1,
      orderNum: 1
    }
  ],
  projects: [
    {
      id: 'proj-1',
      title: 'Site',
      description: 'Portfolio',
      tech: ['React'],
      link: '',
      repo: '',
      image: '',
      order_num: 1,
      orderNum: 1
    }
  ],
  certificates: [
    {
      id: 'cert-1',
      title: 'Cert',
      issuer: 'Org',
      date: '2024',
      cred_id: 'C-1',
      link: '',
      image: '',
      order_num: 1,
      orderNum: 1
    }
  ],
  contact: {
    id: 'main',
    email: 'test@example.com',
    phone: '123456',
    location: 'India',
    sub: 'Say hi',
    socials: [{ label: 'GitHub', url: 'https://github.com/test' }]
  }
};

test('getCacheKeyForTable maps plural DB table names to singular cache keys where needed', () => {
  assert.equal(getCacheKeyForTable('profiles'), 'profile');
  assert.equal(getCacheKeyForTable('contacts'), 'contact');
  assert.equal(getCacheKeyForTable('experiences'), 'experience');
  assert.equal(getCacheKeyForTable('educations'), 'education');
  assert.equal(getCacheKeyForTable('projects'), 'projects');
  assert.equal(getCacheKeyForTable('certificates'), 'certificates');
  assert.equal(getCacheKeyForTable('unknown'), null);
});

test('normalizeSupabaseUrl and normalizeCredentials trim and fall back safely', () => {
  assert.equal(normalizeSupabaseUrl('  https://example.supabase.co/// '), 'https://example.supabase.co');
  assert.deepEqual(
    normalizeCredentials(
      { url: 'https://custom.supabase.co/', key: '  abc  ' },
      { url: 'https://prod.supabase.co', key: 'fallback' }
    ),
    { url: 'https://custom.supabase.co', key: 'abc' }
  );
  assert.deepEqual(
    normalizeCredentials(
      { url: 'https://custom.supabase.co', key: '' },
      { url: 'https://prod.supabase.co/', key: 'fallback ' }
    ),
    { url: 'https://prod.supabase.co', key: 'fallback' }
  );
});

test('sanitizeRowForTable normalizes aliases, arrays, singleton ids, and omitColumns', () => {
  const profileRow = sanitizeRowForTable(
    'profiles',
    {
      id: 'custom',
      skills: 'React, TypeScript, , Node',
      sectionOrder: ['projects', 'about']
    },
    { omitColumns: new Set(['section_order']) }
  );
  assert.equal(profileRow.id, 'main');
  assert.ok(typeof profileRow.updated_at === 'string');
  assert.deepEqual(profileRow.skills, ['React', 'TypeScript', 'Node']);
  assert.equal('sectionOrder' in profileRow, false);
  assert.equal('section_order' in profileRow, false);

  const certRow = sanitizeRowForTable(
    'certificates',
    { title: 'AWS', credId: 'AWS-1', orderNum: 2 },
    { omitColumns: new Set(['order_num']) }
  );
  assert.equal(certRow.cred_id, 'AWS-1');
  assert.equal('credId' in certRow, false);
  assert.equal('orderNum' in certRow, false);
  assert.equal('order_num' in certRow, false);
  assert.ok(String(certRow.id).startsWith('id_'));

  const projRow = sanitizeRowForTable('projects', {
    id: 'p1',
    desc: 'Nice app',
    tech: 'Vite, Tailwind'
  });
  assert.equal(projRow.description, 'Nice app');
  assert.equal('desc' in projRow, false);
  assert.deepEqual(projRow.tech, ['Vite', 'Tailwind']);
});

test('detectMissingOptionalColumn identifies missing order_num and section_order', () => {
  assert.deepEqual(
    detectMissingOptionalColumn({ message: "Could not find the 'order_num' column of 'projects'" }),
    ['order_num']
  );
  assert.deepEqual(
    detectMissingOptionalColumn({ message: "Could not find the 'section_order' column of 'profiles'" }),
    ['section_order']
  );
  assert.deepEqual(detectMissingOptionalColumn(null), []);
});

test('applyOptimisticUpdate updates singular experience/education keys without mutating input', () => {
  const updated = applyOptimisticUpdate(baseData, 'experiences', {
    id: 'exp-2',
    role: 'Engineer',
    order_num: 1
  });
  assert.equal(baseData.experience.length, 1);
  assert.deepEqual(
    updated.experience.map((x) => x.id),
    ['exp-2', 'exp-1']
  );

  const afterDelete = applyOptimisticUpdate(updated, 'educations', 'edu-1', 'delete');
  assert.equal(baseData.education.length, 1);
  assert.equal(afterDelete.education.length, 0);
});

test('mapFetchedPortfolio respects valid empty arrays, isolates partial errors, and preserves local order numbers', () => {
  const res = mapFetchedPortfolio(
    {
      profileRes: {
        data: { id: 'main', name: 'Moghith Live', skills: ['Python'] },
        error: null
      },
      expRes: {
        data: [{ id: 'exp-1', role: 'Intern Live', desc: 'Updated desc' }],
        error: null
      },
      eduRes: {
        data: [], // explicit deletion should persist
        error: null
      },
      projRes: {
        data: null,
        error: { message: 'timeout' }
      },
      certRes: {
        data: [],
        error: null
      },
      contactRes: {
        data: null,
        error: null
      }
    },
    baseData
  );

  assert.equal(res.ok, false);
  assert.match(String(res.error), /projects: timeout/);
  assert.equal(res.data.profile.name, 'Moghith Live');
  // local section_order preserved when remote lacks column
  assert.deepEqual(res.data.profile.section_order, baseData.profile.section_order);
  // local order_num preserved when remote lacks order_num
  assert.equal(res.data.experience[0].order_num, 2);
  assert.equal(res.data.experience[0].description, 'Updated desc');
  // empty array persists (does not resurrect cached edu-1)
  assert.deepEqual(res.data.education, []);
  // errored projects table preserves cached data
  assert.deepEqual(res.data.projects, baseData.projects);
});

test('sanitizeImportedBackup validates structure and normalizes fields', () => {
  assert.equal(sanitizeImportedBackup(null, baseData), null);
  assert.equal(sanitizeImportedBackup({}, baseData), null);

  const imported = sanitizeImportedBackup(
    {
      profile: { name: 'Imported', skills: 'Go, Rust', sectionOrder: ['contact'] },
      projects: [{ id: 'p2', order_num: 2 }, { id: 'p1', order_num: 1 }],
      contact: { email: 'new@example.com' }
    },
    baseData
  );
  assert.ok(imported);
  if (!imported) throw new Error('expected imported backup');
  assert.equal(imported.profile.id, 'main');
  assert.equal(imported.profile.name, 'Imported');
  assert.deepEqual(imported.profile.skills, ['Go', 'Rust']);
  assert.equal(imported.profile.section_order?.[0], 'contact');
  assert.deepEqual(
    imported.projects.map((p) => p.id),
    ['p1', 'p2']
  );
  assert.equal(imported.contact.email, 'new@example.com');
  assert.deepEqual(imported.contact.socials, baseData.contact.socials);
});

test('legacy schema dialect maps singular tables, desc/file_url columns, and strips unsupported optional fields', () => {
  assert.equal(getRemoteTableName('profiles', 'legacy'), 'profile');
  assert.equal(getRemoteTableName('experiences', 'legacy'), 'experience');
  assert.equal(getRemoteTableName('educations', 'legacy'), 'education');
  assert.equal(getRemoteTableName('projects', 'legacy'), 'projects');
  assert.equal(getRemoteTableName('certificates', 'legacy'), 'certificates');
  assert.equal(getRemoteTableName('contacts', 'legacy'), 'contact');
  assert.equal(getRemoteTableName('profiles', 'modern'), 'profiles');

  assert.equal(getCacheKeyForTable('profile'), 'profile');
  assert.equal(getCacheKeyForTable('experience'), 'experience');
  assert.equal(getCacheKeyForTable('education'), 'education');
  assert.equal(getCacheKeyForTable('contact'), 'contact');

  const expRow = sanitizeRowForTable(
    'experiences',
    { id: 'e1', role: 'Dev', description: 'Built APIs', order_num: 2 },
    { dialect: 'legacy' }
  );
  assert.equal(expRow.desc, 'Built APIs');
  assert.equal('description' in expRow, false);
  assert.equal('order_num' in expRow, false);

  const certRow = sanitizeRowForTable(
    'certificates',
    { id: 'c1', title: 'AWS', image: 'https://example.com/c.png', orderNum: 1 },
    { dialect: 'legacy' }
  );
  assert.equal(certRow.file_url, 'https://example.com/c.png');
  assert.equal('image' in certRow, false);
  assert.equal('order_num' in certRow, false);

  const profileRow = sanitizeRowForTable(
    'profiles',
    { id: 'main', name: 'Test', skills: ['JS'], effects: { blink: true }, section_order: ['about'] },
    { dialect: 'legacy' }
  );
  assert.equal('effects' in profileRow, false);
  assert.equal('section_order' in profileRow, false);
});

