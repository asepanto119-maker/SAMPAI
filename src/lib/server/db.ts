// Koneksi MySQL (mysql2). Hanya dipakai di server (Route Handler & skrip).

import mysql, { type Pool, type PoolConnection, type RowDataPacket } from "mysql2/promise";

const g = globalThis as unknown as { __sampaiPool?: Pool };

export function dbConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function db(): Pool {
  if (!g.__sampaiPool) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL belum diisi.");
    g.__sampaiPool = mysql.createPool({
      uri: process.env.DATABASE_URL,
      connectionLimit: 5,
      supportBigNumbers: true,
      bigNumberStrings: false,
      charset: "utf8mb4",
      connectTimeout: 5_000,
    });
  }
  return g.__sampaiPool;
}

/** Jalankan fungsi di dalam transaksi; rollback otomatis bila gagal */
export async function tx<T>(fn: (c: PoolConnection) => Promise<T>): Promise<T> {
  const c = await db().getConnection();
  try {
    await c.beginTransaction();
    const r = await fn(c);
    await c.commit();
    return r;
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.release();
  }
}

/** Nomor urut global untuk sinkronisasi bertahap (klien hanya mengambil baris dengan seq lebih besar) */
export async function nextSeq(c: PoolConnection): Promise<number> {
  await c.query("UPDATE meta SET v = LAST_INSERT_ID(v + 1) WHERE k = 'seq'");
  const [rows] = await c.query<RowDataPacket[]>("SELECT LAST_INSERT_ID() AS v");
  return Number(rows[0].v);
}

export async function currentSeq(): Promise<number> {
  const [rows] = await db().query<RowDataPacket[]>("SELECT v FROM meta WHERE k = 'seq'");
  return rows.length ? Number(rows[0].v) : 0;
}
