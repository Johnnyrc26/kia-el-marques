import { NextResponse } from 'next/server';
import { isOfficeAdmin, resolveOfficeUserFromRequest } from '@/lib/oficina-auth';
import { getOfficePool } from '@/lib/oficina-db';

export async function GET(req: Request) {
  const user = resolveOfficeUserFromRequest(req);
  if (!user || (!isOfficeAdmin(user.role) && user.role !== 'advisor')) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const clientId = String(searchParams.get('clientId') || '').trim();
  if (!clientId) return NextResponse.json({ error: 'Falta clientId' }, { status: 400 });

  const pool = getOfficePool();

  // If advisor, verify this lead is actually assigned to them
  if (user.role === 'advisor') {
    const check = await pool.query(
      `SELECT
         COALESCE(
           (SELECT advisor_slug FROM office_lead_assignments WHERE client_id = $1),
           (SELECT (regexp_matches(text, 'kiaelmarques\\.com/asesor/([a-z0-9-]+)', 'i'))[1]
            FROM turns WHERE client_id::text = $1 AND author IN ('agent', 'human') AND text ~* 'kiaelmarques\\.com/asesor/'
            ORDER BY at DESC LIMIT 1)
         ) AS assigned_slug`,
      [clientId],
    );
    if (check.rows[0]?.assigned_slug !== user.advisorSlug) {
      return NextResponse.json({ error: 'Esta conversación pertenece a otro asesor' }, { status: 403 });
    }
  }

  const turnsRes = await pool.query(
    `SELECT author, text, at
     FROM turns
     WHERE client_id::text = $1
     ORDER BY at ASC
     LIMIT 80`,
    [clientId],
  );

  return NextResponse.json({ turns: turnsRes.rows });
}
