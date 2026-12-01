import 'server-only';
import { AzureCliCredential, ManagedIdentityCredential } from '@azure/identity';
import pg from 'pg';

const scope = 'https://ossrdbms-aad.database.windows.net/.default';
const required = ['PGHOST', 'PGDATABASE', 'PGUSER'];
let pool;

function createPool() {
  const { PGHOST, PGDATABASE, PGUSER, AZURE_CLIENT_ID, ENTRA_CREDENTIAL } = process.env;
  if (ENTRA_CREDENTIAL && !['azure-cli', 'managed-identity'].includes(ENTRA_CREDENTIAL)) {
    throw new Error('Unsupported ENTRA_CREDENTIAL');
  }
  const credential = ENTRA_CREDENTIAL === 'azure-cli' ? new AzureCliCredential() :
    AZURE_CLIENT_ID ? new ManagedIdentityCredential({ clientId: AZURE_CLIENT_ID }) :
      new ManagedIdentityCredential();
  const result = new pg.Pool({
    host: PGHOST, database: PGDATABASE, user: PGUSER, port: 5432,
    ssl: { rejectUnauthorized: true },
    password: async () => {
      const token = await credential.getToken(scope, { abortSignal: AbortSignal.timeout(6000) });
      if (!token?.token) throw new Error('PostgreSQL Entra token was not issued');
      return token.token;
    },
    max: 4, connectionTimeoutMillis: 8000, query_timeout: 8000, statement_timeout: 7000,
  });
  result.on('error', error => console.error('Northstar PostgreSQL pool error:', error.code ?? error.name));
  return result;
}

export async function loadDashboard() {
  const missing = required.filter(key => !process.env[key]?.trim());
  if (missing.length === required.length) return { rows: [], state: 'unconfigured' };
  if (missing.length) {
    console.error('Northstar PostgreSQL missing settings:', missing.join(', '));
    return { rows: [], state: 'unavailable' };
  }

  try {
    pool ??= createPool();
    const { rows } = await pool.query(`
      SELECT id, to_char(order_date, 'YYYY-MM-DD') AS date, account, region,
             channel, status, amount_cents AS amount
      FROM northstar.orders
      ORDER BY order_date DESC, id DESC
      LIMIT 500
    `);
    return { rows, state: 'connected' };
  } catch (error) {
    console.error('Northstar PostgreSQL read failed:', error.code ?? error.name);
    return { rows: [], state: 'unavailable' };
  }
}
