import test from 'node:test';
import assert from 'node:assert/strict';
import { handleAdminContentRequest } from './serverContent.ts';

const allow = { verifyToken: (h?: string | null) => ({ ok: h === 'Bearer good' }) };
const deny = { verifyToken: () => ({ ok: false }) };

interface RecordedCall {
  table: string;
  op: string;
  rows?: any[];
  onConflict?: string;
  deletedId?: string;
}

function createFakeClient(
  tableRows: Record<string, any[]> = {},
  errorTables: string[] = [],
  failFirstUpsertError: any = null
) {
  const calls: RecordedCall[] = [];
  let upsertCount = 0;
  const schemaError = (table: string) => ({
    error: { message: `Could not find the table 'public.${table}' in the schema cache`, code: 'PGRST205' }
  });
  const client: any = {
    from(table: string) {
      const rows = tableRows[table] || [];
      const builder: any = {
        select: () => builder,
        eq: (_col: string, val: string) => {
          builder._eqVal = val;
          return builder;
        },
        order: () => builder,
        maybeSingle: async () => (errorTables.includes(table) ? schemaError(table) : { data: rows[0] ?? null, error: null }),
        upsert: async (upsertRows: any[], opts?: any) => {
          calls.push({ table, op: 'upsert', rows: upsertRows, onConflict: opts?.onConflict });
          upsertCount += 1;
          if (upsertCount === 1 && failFirstUpsertError) return { error: failFirstUpsertError };
          return errorTables.includes(table) ? schemaError(table) : { error: null };
        },
        delete: () => ({
          eq: async (_col: string, id: string) => {
            calls.push({ table, op: 'delete', deletedId: id });
            return errorTables.includes(table) ? schemaError(table) : { error: null };
          }
        }),
        then: (resolve: any, reject: any) =>
          Promise.resolve(errorTables.includes(table) ? schemaError(table) : { data: rows, error: null }).then(resolve, reject)
      };
      return builder;
    }
  };
  return { client, calls };
}

test('rejects unauthenticated content writes without touching the database', async () => {
  const { client, calls } = createFakeClient();
  const res = await handleAdminContentRequest(
    { method: 'POST', authHeader: 'Bearer bad', body: { table: 'projects', payload: { id: 'p1', title: 'X' } } },
    { ...deny, clientOverride: client }
  );
  assert.equal(res.status, 401);
  assert.equal(res.body.ok, false);
  assert.equal(calls.length, 0);
});

test('item upsert sanitizes camelCase aliases and upserts on id', async () => {
  const { client, calls } = createFakeClient();
  const res = await handleAdminContentRequest(
    {
      method: 'POST',
      authHeader: 'Bearer good',
      body: { table: 'projects', payload: { id: 'p9', title: 'New', desc: 'd', tech: 'React, TS', orderNum: 3 } }
    },
    { ...allow, clientOverride: client }
  );
  assert.equal(res.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].table, 'projects');
  assert.equal(calls[0].onConflict, 'id');
  const row = calls[0].rows![0];
  assert.equal(row.description, 'd');
  assert.equal(row.order_num, 3);
  assert.equal('orderNum' in row, false);
  assert.deepEqual(row.tech, ['React', 'TS']);
});

test('profile upsert forces the singleton id', async () => {
  const { client, calls } = createFakeClient();
  const res = await handleAdminContentRequest(
    { method: 'POST', authHeader: 'Bearer good', body: { table: 'profiles', payload: { id: 'whatever', name: 'Moghith B K' } } },
    { ...allow, clientOverride: client }
  );
  assert.equal(res.status, 200);
  assert.equal(calls[0].rows![0].id, 'main');
});

test('item delete removes the row by id', async () => {
  const { client, calls } = createFakeClient();
  const res = await handleAdminContentRequest(
    { method: 'POST', authHeader: 'Bearer good', body: { table: 'certificates', payload: 'c42', action: 'delete' } },
    { ...allow, clientOverride: client }
  );
  assert.equal(res.status, 200);
  assert.deepEqual(calls, [{ table: 'certificates', op: 'delete', deletedId: 'c42' }]);
});

test('full sync deletes stale list rows that are no longer in admin data', async () => {
  const { client, calls } = createFakeClient({
    projects: [{ id: 'p1' }, { id: 'stale-1' }, { id: 'stale-2' }],
    experiences: [],
    educations: [],
    certificates: []
  });
  const res = await handleAdminContentRequest(
    {
      method: 'POST',
      authHeader: 'Bearer good',
      body: {
        data: {
          profile: { id: 'main', name: 'Moghith B K' },
          contact: { id: 'main', email: 'a@b.c', socials: [] },
          experience: [],
          education: [],
          projects: [{ id: 'p1', title: 'Kept' }],
          certificates: []
        }
      }
    },
    { ...allow, clientOverride: client }
  );
  assert.equal(res.status, 200);
  const deletes = calls.filter((c) => c.op === 'delete').map((c) => c.deletedId).sort();
  assert.deepEqual(deletes, ['stale-1', 'stale-2']);
});

test('falls back to legacy singular tables when plural tables are missing (production dialect)', async () => {
  const { client, calls } = createFakeClient(
    { project: [], profile: [{ id: 'main', name: 'Legacy Name', skills: ['Python'] }] },
    ['profiles', 'experiences', 'educations', 'contacts']
  );
  const res = await handleAdminContentRequest(
    {
      method: 'POST',
      authHeader: 'Bearer good',
      body: { table: 'profiles', payload: { id: 'main', name: 'Legacy Name', effects: { typewriter: true } } }
    },
    { ...allow, clientOverride: client }
  );
  assert.equal(res.status, 200);
  assert.deepEqual(calls.map((c) => c.table), ['profiles', 'profile']);
  // Legacy dialect strips columns the singular schema does not have.
  assert.equal('effects' in calls[1].rows![0], false);
});

test('retries with legacy column mapping when a same-name table lacks a modern column', async () => {
  const { client, calls } = createFakeClient({}, [], {
    message: "Could not find the 'order_num' column of 'projects' in the schema cache",
    code: 'PGRST204'
  });
  const res = await handleAdminContentRequest(
    {
      method: 'POST',
      authHeader: 'Bearer good',
      body: { table: 'projects', payload: { id: 'p1', title: 'T', description: 'd', orderNum: 2 } }
    },
    { ...allow, clientOverride: client }
  );
  assert.equal(res.status, 200);
  assert.equal(calls.length, 2);
  const retryRow = calls[1].rows![0];
  assert.equal(retryRow.desc, 'd');
  assert.equal('description' in retryRow, false);
  assert.equal('order_num' in retryRow, false);
});

test('GET maps remote rows into portfolio data', async () => {
  const { client } = createFakeClient({
    profiles: [{ id: 'main', name: 'Live Name', skills: ['Python', 'SQL'] }],
    contacts: [{ id: 'main', email: 'live@example.com', socials: [{ label: 'GitHub', url: 'https://github.com/MOGHITH-B-K' }] }],
    projects: [{ id: 'p1', title: 'Live Project', tech: ['React'] }]
  });
  const res = await handleAdminContentRequest(
    { method: 'GET', authHeader: 'Bearer good' },
    { ...allow, clientOverride: client }
  );
  assert.equal(res.status, 200);
  assert.equal(res.body.data.profile.name, 'Live Name');
  assert.equal(res.body.data.contact.email, 'live@example.com');
  assert.equal(res.body.data.projects[0].title, 'Live Project');
});
