import pg from "pg";

pg.types.setTypeParser(1082, (v) => v); // dates stay as "YYYY-MM-DD"
pg.types.setTypeParser(20, (v) => Number(v)); // counts are plain numbers

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
export const hasDb = Boolean(url);
const g = globalThis as unknown as { pool?: pg.Pool };
const pool = () => (g.pool ??= new pg.Pool({ connectionString: url, max: 5, idleTimeoutMillis: 10_000 }));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;
export type Query = <T = Row>(text: string, params?: unknown[]) => Promise<T[]>;

export const q: Query = async (text, params) => (await pool().query(text, params)).rows as never;
export const one = async <T = Row>(text: string, params?: unknown[]): Promise<T | undefined> => (await q<T>(text, params))[0];

export async function tx<T>(fn: (q: Query) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  try {
    await c.query("begin");
    const out = await fn(async (t, p) => (await c.query(t, p)).rows as never);
    await c.query("commit");
    return out;
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
}
