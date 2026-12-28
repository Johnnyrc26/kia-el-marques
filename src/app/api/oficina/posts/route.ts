import { NextResponse } from 'next/server';
import { isOfficeAdmin, resolveOfficeUserFromRequest } from '@/lib/oficina-auth';
import { getOfficePool } from '@/lib/oficina-db';

export async function POST(req: Request) {
  const user = resolveOfficeUserFromRequest(req);
  if (!user || !isOfficeAdmin(user.role)) {
    return NextResponse.json({ error: 'Solo administradores pueden publicar en el muro' }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const title = String(body.title || '').trim();
  const content = String(body.body || '').trim();
  const category = String(body.category || 'General').trim();
  const pinned = Boolean(body.pinned);

  if (!title || !content) {
    return NextResponse.json({ error: 'Faltan título o contenido' }, { status: 400 });
  }

  const pool = getOfficePool();
  const res = await pool.query(
    `INSERT INTO office_posts (author_email, author_name, category, title, body, pinned)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, author_email, author_name, category, title, body, pinned, created_at`,
    [user.email, user.name, category, title, content, pinned],
  );
  return NextResponse.json({ post: res.rows[0] }, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = resolveOfficeUserFromRequest(req);
  if (!user || !isOfficeAdmin(user.role)) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const id = Number(body.id);
  const pinned = Boolean(body.pinned);
  if (!id) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });

  const pool = getOfficePool();
  const res = await pool.query(
    `UPDATE office_posts SET pinned = $1 WHERE id = $2 RETURNING *`,
    [pinned, id],
  );
  return NextResponse.json({ post: res.rows[0] });
}

export async function DELETE(req: Request) {
  const user = resolveOfficeUserFromRequest(req);
  if (!user || !isOfficeAdmin(user.role)) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get('id'));
  if (!id) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });

  const pool = getOfficePool();
  await pool.query('DELETE FROM office_posts WHERE id = $1', [id]);
  return NextResponse.json({ ok: true });
}
