import { NextResponse } from 'next/server';
import { isOfficeAdmin, resolveOfficeUserFromRequest } from '@/lib/oficina-auth';
import { getOfficePool } from '@/lib/oficina-db';

const VALID_TYPES = new Set(['cita', 'entrega', 'guardia', 'vacaciones']);

export async function GET(req: Request) {
  try {
    const user = resolveOfficeUserFromRequest(req);
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    if (!process.env.DATABASE_URL) {
      return NextResponse.json({ events: [], error: 'Falta DATABASE_URL en Netlify' }, { status: 500 });
    }

    const pool = getOfficePool();
    const res = await pool.query(
      `SELECT id, creator_email, creator_name, title, event_type,
              TO_CHAR(event_date, 'YYYY-MM-DD') AS event_date,
              start_time, end_time, notes, created_at
       FROM office_events
       ORDER BY event_date ASC, start_time ASC
       LIMIT 300`,
    );
    return NextResponse.json({ events: res.rows });
  } catch (err: any) {
    return NextResponse.json({ events: [], error: err?.message || 'Error cargando eventos' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const user = resolveOfficeUserFromRequest(req);
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const title = String(body.title || '').trim();
  const eventType = VALID_TYPES.has(body.event_type) ? body.event_type : 'cita';
  const eventDate = String(body.event_date || '').trim();
  const startTime = String(body.start_time || '09:00').trim();
  const endTime = String(body.end_time || '10:00').trim();
  const notes = String(body.notes || '').trim();

  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
    return NextResponse.json({ error: 'Faltan título o fecha válida (YYYY-MM-DD)' }, { status: 400 });
  }

  const pool = getOfficePool();
  const res = await pool.query(
    `INSERT INTO office_events (creator_email, creator_name, title, event_type, event_date, start_time, end_time, notes)
     VALUES ($1, $2, $3, $4, $5::date, $6, $7, $8)
     RETURNING id, creator_email, creator_name, title, event_type,
               TO_CHAR(event_date, 'YYYY-MM-DD') AS event_date,
               start_time, end_time, notes, created_at`,
    [user.email, user.name, title, eventType, eventDate, startTime, endTime, notes],
  );
  return NextResponse.json({ event: res.rows[0] }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = resolveOfficeUserFromRequest(req);
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get('id'));
  if (!id) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });

  const pool = getOfficePool();
  const existing = await pool.query('SELECT creator_email FROM office_events WHERE id = $1', [id]);
  if (!existing.rows.length) return NextResponse.json({ error: 'Evento no encontrado' }, { status: 404 });

  if (!isOfficeAdmin(user.role) && existing.rows[0].creator_email.toLowerCase() !== user.email.toLowerCase()) {
    return NextResponse.json({ error: 'Solo puedes eliminar tus propios eventos' }, { status: 403 });
  }

  await pool.query('DELETE FROM office_events WHERE id = $1', [id]);
  return NextResponse.json({ ok: true });
}
