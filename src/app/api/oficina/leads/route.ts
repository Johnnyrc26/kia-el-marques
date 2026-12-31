import { NextResponse } from 'next/server';
import { ADVISORS, isOfficeAdmin, resolveOfficeUserFromRequest } from '@/lib/oficina-auth';
import { getOfficePool } from '@/lib/oficina-db';
import { updateLead } from '@/lib/leadsStorage';

const VALID_STATUSES = new Set(['pendiente', 'contactado', 'en_gestion', 'cerrado']);
const VALID_SLUGS = new Set(ADVISORS.map((a) => a.slug));

export async function PATCH(req: Request) {
  const user = resolveOfficeUserFromRequest(req);
  if (!user || (!isOfficeAdmin(user.role) && user.role !== 'advisor')) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const clientId = String(body.clientId || '').trim();
  const status = body.status ? String(body.status).trim() : undefined;
  const advisorSlug = body.advisorSlug ? String(body.advisorSlug).trim() : undefined;

  if (!clientId) return NextResponse.json({ error: 'Falta clientId' }, { status: 400 });
  if (status && !VALID_STATUSES.has(status)) {
    return NextResponse.json({ error: 'Estado inválido' }, { status: 400 });
  }
  if (advisorSlug && !VALID_SLUGS.has(advisorSlug)) {
    return NextResponse.json({ error: 'Asesor inválido' }, { status: 400 });
  }

  if (clientId.startsWith('web:')) {
    const webId = clientId.slice(4);
    const updates: Record<string, unknown> = {};
    if (status) {
      updates.status = status === 'pendiente' ? 'nuevo' : status === 'en_gestion' ? 'en_seguimiento' : status;
    }
    if (isOfficeAdmin(user.role) && advisorSlug) {
      const adv = ADVISORS.find((a) => a.slug === advisorSlug);
      updates.advisor_slug = advisorSlug;
      if (adv) updates.advisor_name = adv.name;
    }
    await updateLead(webId, updates as any);
    try {
      const pool = getOfficePool();
      if (advisorSlug) {
        await pool.query(
          `INSERT INTO office_lead_events (client_id, event_type, source, advisor_slug, actor_email, meta)
           VALUES ($1, 'asesor_asignado', 'web', $2, $3, '{}'::jsonb)`,
          [clientId, advisorSlug, user.email],
        );
      }
      if (status === 'en_gestion') {
        await pool.query(
          `INSERT INTO office_lead_events (client_id, event_type, source, advisor_slug, actor_email, meta)
           VALUES ($1, 'proforma_solicitada', 'web', $2, $3, $4::jsonb)`,
          [clientId, advisorSlug || null, user.email, JSON.stringify({ status })],
        );
      }
    } catch {}
    return NextResponse.json({ ok: true, clientId, advisorSlug, status });
  }

  const pool = getOfficePool();

  // Non-admins can ONLY update status of leads assigned to themselves
  if (user.role === 'advisor') {
    if (advisorSlug && advisorSlug !== user.advisorSlug) {
      return NextResponse.json({ error: 'Solo los administradores pueden reasignar leads' }, { status: 403 });
    }
    const targetSlug = user.advisorSlug!;
    await pool.query(
      `INSERT INTO office_lead_assignments (client_id, advisor_slug, status, assigned_by, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (client_id) DO UPDATE SET status = EXCLUDED.status, updated_at = NOW()`,
      [clientId, targetSlug, status || 'pendiente', user.email],
    );
    if (status === 'en_gestion') {
      try {
        await pool.query(
          `INSERT INTO office_lead_events (client_id, event_type, source, advisor_slug, actor_email, meta)
           VALUES ($1, 'proforma_solicitada', 'instagram', $2, $3, $4::jsonb)`,
          [clientId, targetSlug, user.email, JSON.stringify({ status })],
        );
      } catch {}
    }
    return NextResponse.json({ ok: true, clientId, advisorSlug: targetSlug, status: status || 'pendiente' });
  }

  // Admin: can assign/reassign advisor and/or update status
  const existing = await pool.query('SELECT advisor_slug, status FROM office_lead_assignments WHERE client_id = $1', [clientId]);
  const finalSlug = advisorSlug || existing.rows[0]?.advisor_slug || 'gabriel-petit';
  const finalStatus = status || existing.rows[0]?.status || 'pendiente';

  await pool.query(
    `INSERT INTO office_lead_assignments (client_id, advisor_slug, status, assigned_by, updated_at)
     VALUES ($1, $2, $3, $4, NOW())
     ON CONFLICT (client_id) DO UPDATE
     SET advisor_slug = EXCLUDED.advisor_slug,
         status = EXCLUDED.status,
         assigned_by = EXCLUDED.assigned_by,
         updated_at = NOW()`,
    [clientId, finalSlug, finalStatus, user.email],
  );

  try {
    if (advisorSlug) {
      await pool.query(
        `INSERT INTO office_lead_events (client_id, event_type, source, advisor_slug, actor_email, meta)
         VALUES ($1, 'asesor_asignado', 'instagram', $2, $3, '{}'::jsonb)`,
        [clientId, finalSlug, user.email],
      );
    }
    if (status === 'en_gestion') {
      await pool.query(
        `INSERT INTO office_lead_events (client_id, event_type, source, advisor_slug, actor_email, meta)
         VALUES ($1, 'proforma_solicitada', 'instagram', $2, $3, $4::jsonb)`,
        [clientId, finalSlug, user.email, JSON.stringify({ status })],
      );
    }
  } catch {}

  return NextResponse.json({ ok: true, clientId, advisorSlug: finalSlug, status: finalStatus });
}
