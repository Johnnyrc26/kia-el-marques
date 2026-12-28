import { Pool } from 'pg';

declare global {
  // eslint-disable-next-line no-var
  var __oficinaPgPool: Pool | undefined;
}

export function getOfficePool(): Pool {
  if (!global.__oficinaPgPool) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error('DATABASE_URL no configurado en el entorno');
    }
    global.__oficinaPgPool = new Pool({
      connectionString: url,
      max: 5,
      idleTimeoutMillis: 15_000,
    });
  }
  return global.__oficinaPgPool;
}
