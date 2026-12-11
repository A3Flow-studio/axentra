// Lists request-ish tables, then deletes the E2E probe request.
import { pool, query } from '../src/db/pool.js';

const t = await query(
  "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name LIKE '%request%'"
);
console.log('request tables:', JSON.stringify(t.rows.map((r) => r.table_name)));

const tenant = await query('SELECT id FROM tenants WHERE slug = $1', ['nusa']);
const tenantId = tenant.rows[0]?.id;
const tables = t.rows.map((r) => r.table_name);
for (const tbl of tables) {
  try {
    const cols = await query(
      `SELECT column_name FROM information_schema.columns WHERE table_name = $1`,
      [tbl]
    );
    const names = cols.rows.map((r) => r.column_name);
    if (names.includes('summary') && names.includes('tenant_id')) {
      const del = await query(`DELETE FROM ${tbl} WHERE tenant_id = $1 AND summary = $2`, [
        tenantId,
        'E2E probe request',
      ]);
      console.log(`deleted ${del.rowCount} probe row(s) from ${tbl}`);
    } else {
      console.log(`skip ${tbl} (cols: ${names.join(',')})`);
    }
  } catch (e) {
    console.log(`skip ${tbl}: ${e.message}`);
  }
}
await pool.end();
