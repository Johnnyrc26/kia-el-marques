import { NextResponse } from 'next/server';
import { ALLOWED_DOMAIN, ADVISORS, OfficeRole, resolveOfficeUserFromRequest } from '@/lib/oficina-auth';
import { getOfficePool } from '@/lib/oficina-db';

const VALID_ROLES = new Set<OfficeRole>(['superadmin', 'advisor', 'administrativo', 'areas', 'team']);
const VALID_SLUGS = new Set(ADVISORS.map((a) => a.slug));

export async function GET(req: Request) {
  try {
    const user = resolveOfficeUserFromRequest(req);
    if (!user || user.role !== 'superadmin') {
      return NextResponse.json({ error: 'Solo Super Admin puede gestionar usuarios' }, { status: 403 });
    }
    const pool = getOfficePool();
    const res = await pool.query(
      `SELECT email, name, role, advisor_slug, updated_by, updated_at
       FROM office_users
       ORDER BY
         CASE role
           WHEN 'superadmin' THEN 1
           WHEN 'administrativo' THEN 2
           WHEN 'areas' THEN 3
           WHEN 'advisor' THEN 4
           ELSE 5
         END, name ASC`,
    );
    return NextResponse.json({ users: res.rows });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Error cargando usuarios' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = resolveOfficeUserFromRequest(req);
    if (!user || user.role !== 'superadmin') {
      return NextResponse.json({ error: 'Solo Super Admin puede gestionar usuarios' }, { status: 403 });
    }
    const body = await req.json().catch(() => ({}));
    const email = String(body.email || '').trim().toLowerCase();
    const name = String(body.name || '').trim();
    const role = String(body.role || 'team').trim() as OfficeRole;
    const advisorSlug = body.advisor_slug ? String(body.advisor_slug).trim() : null;

    if (!email.endsWith(`@${ALLOWED_DOMAIN}`)) {
      return NextResponse.json({ error: `El correo debe pertenecer a Google Workspace (@${ALLOWED_DOMAIN})` }, { status: 400 });
    }
    if (!name) return NextResponse.json({ error: 'Falta el nombre del usuario' }, { status: 400 });
    if (!VALID_ROLES.has(role)) return NextResponse.json({ error: 'Rol inválido' }, { status: 400 });
    if (advisorSlug && !VALID_SLUGS.has(advisorSlug)) {
      return NextResponse.json({ error: 'Slug de asesor inválido' }, { status: 400 });
    }

    const pool = getOfficePool();
    const res = await pool.query(
      `INSERT INTO office_users (email, name, role, advisor_slug, updated_by, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (email) DO UPDATE
       SET name = EXCLUDED.name,
           role = EXCLUDED.role,
           advisor_slug = EXCLUDED.advisor_slug,
           updated_by = EXCLUDED.updated_by,
           updated_at = NOW()
       RETURNING email, name, role, advisor_slug, updated_by, updated_at`,
      [email, name, role, role === 'advisor' ? advisorSlug : null, user.email],
    );
    return NextResponse.json({ user: res.rows[0] }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Error guardando usuario' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = resolveOfficeUserFromRequest(req);
    if (!user || user.role !== 'superadmin') {
      return NextResponse.json({ error: 'Solo Super Admin puede eliminar usuarios' }, { status: 403 });
    }
    const { searchParams } = new URL(req.url);
    const email = String(searchParams.get('email') || '').trim().toLowerCase();
    if (!email) return NextResponse.json({ error: 'Falta email' }, { status: 400 });
    if (email === user.email.toLowerCase()) {
      return NextResponse.json({ error: 'No puedes eliminar tu propio usuario' }, { status: 400 });
    }

    const pool = getOfficePool();
    await pool.query('DELETE FROM office_users WHERE email = $1', [email]);
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Error eliminando usuario' }, { status: 500 });
  }
}
