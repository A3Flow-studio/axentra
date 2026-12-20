import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import pg from 'pg';
import { createAdminService } from '../src/services/admin.service.js';
import { syncJsmOrganizationsAndUsers } from '../src/services/sync.service.js';

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  try {
    const envText = fs.readFileSync(new URL('../.env', import.meta.url), 'utf8');
    const match = envText.match(/^DATABASE_URL=(.+)$/m);
    if (match) return match[1].trim().replace(/^["']|["']$/g, '');
  } catch {
    // No .env file: fall back to the default local database.
  }
  return 'postgres://postgres:dev@localhost:5432/axentra';
}

test('manual members: managed by admin and never pruned by the JSM sync', async (t) => {
  const pool = new pg.Pool({ connectionString: loadDatabaseUrl() });
  let client;
  try {
    client = await pool.connect();
  } catch (err) {
    await pool.end().catch(() => {});
    if (process.env.REQUIRE_DB_LEAKAGE_TESTS === 'true') throw err;
    t.skip(`PostgreSQL not available locally (${err.message})`);
    return;
  }

  const q = (sql, params = []) => client.query(sql, params);
  const silentLog = { info() {}, warn() {} };

  try {
    await client.query('BEGIN');
    // Migration 007 skips this index on databases that once held case variants; production has it.
    await q(
      'CREATE UNIQUE INDEX IF NOT EXISTS client_users_tenant_email_ci_idx ON client_users (tenant_id, lower(email))'
    );

    const tenantId = (
      await q(`INSERT INTO tenants (cloud_id, slug) VALUES ('members-test', 'members-test') RETURNING id`)
    ).rows[0].id;
    const orgId = (
      await q(
        `INSERT INTO client_orgs (tenant_id, jsm_org_id, name, code)
         VALUES ($1, '10', 'PT Alfa', 'alfa') RETURNING id`,
        [tenantId]
      )
    ).rows[0].id;
    const addUser = async (email, accountId, isDemo = false) =>
      (
        await q(
          `INSERT INTO client_users (tenant_id, email, jsm_account_id, is_demo)
           VALUES ($1, $2, $3, $4) RETURNING id`,
          [tenantId, email, accountId, isDemo]
        )
      ).rows[0].id;
    const link = (userId) =>
      q('INSERT INTO client_user_orgs (client_user_id, client_org_id) VALUES ($1, $2)', [userId, orgId]);

    // Rows as they existed before the migration: one typed in by SQL, one left over from a sync.
    const bySql = await addUser('By-SQL@client.test', null);
    const gone = await addUser('gone@client.test', 'acc-gone');
    await link(bySql);
    await link(gone);
    await addUser('persona@demo.test', null, true);

    // Running the migration again here also checks its backfill and that it is re-runnable.
    await q(fs.readFileSync(new URL('../src/db/migrations/010_manual_memberships.sql', import.meta.url), 'utf8'));

    const admin = createAdminService({ queryFn: q });
    const added = await admin.addOrgMember({
      tenantId,
      orgId,
      email: '  Hidden@Client.test ',
      name: 'Hidden Email',
    });
    assert.deepEqual(
      added.members.map((m) => [m.email, m.source]),
      [
        ['by-sql@client.test', 'manual'],
        ['gone@client.test', 'sync'],
        ['hidden@client.test', 'manual'],
      ]
    );

    const sync = (members) =>
      syncJsmOrganizationsAndUsers({
        tenantId,
        systemToken: 'token',
        apiBaseUrl: 'https://api.example.test',
        memberDelayMs: 0,
        fetchOrgsFn: async () => [{ id: '10', name: 'PT Alfa' }],
        fetchOrgUsersFn: async () => members,
        queryFn: q,
        log: silentLog,
      });
    const emails = async () =>
      (await admin.listOrgMembers({ tenantId, orgId })).members.map((m) => m.email);

    // One readable email turns pruning on: only the stale synced member is removed.
    await sync([{ accountId: 'acc-new', emailAddress: 'new@client.test', displayName: 'New' }]);
    assert.deepEqual(await emails(), ['by-sql@client.test', 'hidden@client.test', 'new@client.test']);

    // A hand-typed address that had capitals no longer breaks the sync once JSM returns it.
    await sync([{ accountId: 'acc-sql', emailAddress: 'by-sql@client.test', displayName: 'By SQL' }]);
    assert.ok((await emails()).includes('by-sql@client.test'));

    // An organization that JSM reports as empty must not wipe manual members either.
    await sync([]);
    assert.ok((await emails()).includes('hidden@client.test'));
    assert.ok((await emails()).includes('by-sql@client.test'));

    await assert.rejects(admin.addOrgMember({ tenantId, orgId, email: 'persona@demo.test' }), {
      code: 'DEMO_USER_CONFLICT',
    });
    await assert.rejects(admin.addOrgMember({ tenantId, orgId, email: 'not-an-email' }), {
      code: 'INVALID_EMAIL_ADDRESS',
    });
    await assert.rejects(admin.listOrgMembers({ tenantId: tenantId + 1, orgId }), {
      code: 'ORG_NOT_FOUND',
    });

    await sync([{ accountId: 'acc-new', emailAddress: 'new@client.test', displayName: 'New' }]);
    const list = (await admin.listOrgMembers({ tenantId, orgId })).members;
    const userIdOf = (email) => list.find((m) => m.email === email).userId;
    await assert.rejects(
      admin.removeOrgMember({ tenantId, orgId, userId: userIdOf('new@client.test') }),
      { code: 'MEMBER_FROM_JSM' }
    );
    const afterRemove = await admin.removeOrgMember({
      tenantId,
      orgId,
      userId: userIdOf('hidden@client.test'),
    });
    assert.ok(!afterRemove.members.some((m) => m.email === 'hidden@client.test'));
  } finally {
    await client.query('ROLLBACK').catch(() => {});
    client.release();
    await pool.end();
  }
});
