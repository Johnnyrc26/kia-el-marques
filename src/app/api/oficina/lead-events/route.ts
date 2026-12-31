import { NextResponse } from 'next/server';
import { isOfficeAdmin, resolveOfficeUserFromRequest } from '@/lib/oficina-auth';
import { getOfficePool } from '@/lib/oficina-db';

const ALLOWED_EVENTS = new Set([
  'lead_ingresado',
  'cualificado',
  'asesor_asignado',
  'whatsapp_compartido',
  'proforma_solicitada',
]);

export async function POST(req: Request) {
  try {
    const user = resolveOfficeUserFromRequest(req);
    if (!user || (!isOfficeAdmin(user.role) && user.role !== 'advisor')) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const clientId = String(body.clientId || '').trim();
    const eventType = String(body.eventType || '').trim();
    const source = body.source === 'web' ? 'web' : 'instagram';
    const advisorSlug = body.advisorSlug ? String(body.advisorSlug).trim() : null;
    const meta = body.meta && typeof body.meta === 'object' ? body.meta : {};

    if (!clientId || !ALLOWED_EVENTS.has(eventType)) {
      return NextResponse.json({ error: 'Evento o clientId inválido' }, { status: 400 });
    }

    const pool = getOfficePool();
    await pool.query(
      `INSERT INTO office_lead_events (client_id, event_type, source, advisor_slug, actor_email, meta)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
      [clientId, eventType, source, advisorSlug, user.email, JSON.stringify(meta)],
    );

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Error guardando evento' }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const user = resolveOfficeUserFromRequest(req);
    if (!user || !isOfficeAdmin(user.role)) {
      return NextResponse.json({ error: 'Solo administradores' }, { status: 403 });
    }

    const pool = getOfficePool();
    const res = await pool.query(`
      SELECT day_vet::text, source, event_type, advisor_slug, events_count, unique_leads
      FROM office_v_funnel_daily
      WHERE day_vet >= ((NOW() AT TIME ZONE 'America/Caracas')::date - INTERVAL '30 days')
      ORDER BY day_vet DESC
    `);

    return NextResponse.json({ rows: res.rows });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Error consultando embudo' }, { status: 500 });
  }
}
