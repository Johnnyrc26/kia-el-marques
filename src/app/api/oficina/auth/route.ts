import { NextResponse } from 'next/server';
import {
  createSessionToken,
  getClearSessionCookieHeader,
  getSessionCookieHeader,
  resolveAuthenticatedOfficeUser,
  resolveUserFromEmail,
  verifyOfficePassword,
} from '@/lib/oficina-auth';

const NO_CACHE = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
};

export async function GET(req: Request) {
  const user = resolveAuthenticatedOfficeUser(req);
  if (!user) {
    return NextResponse.json({ authenticated: false, user: null }, { headers: NO_CACHE });
  }
  const adminKey =
    user.role === 'superadmin'
      ? (process.env.ADMIN_PASSWORD || 'kia2026').trim()
      : null;

  return NextResponse.json(
    {
      authenticated: true,
      user,
      canAccessAdmin: user.role === 'superadmin',
      adminKey,
    },
    { headers: NO_CACHE }
  );
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');

    const user = resolveUserFromEmail(email);
    if (!user) {
      return NextResponse.json(
        { error: 'Usa tu correo corporativo @kiaelmarques.com.' },
        { status: 403, headers: NO_CACHE }
      );
    }

    if (!verifyOfficePassword(email, password)) {
      return NextResponse.json(
        { error: 'Contraseña incorrecta.' },
        { status: 401, headers: NO_CACHE }
      );
    }

    const token = createSessionToken(user.email);
    const adminKey =
      user.role === 'superadmin'
        ? (process.env.ADMIN_PASSWORD || 'kia2026').trim()
        : null;

    const res = NextResponse.json(
      {
        authenticated: true,
        user,
        canAccessAdmin: user.role === 'superadmin',
        adminKey,
      },
      { headers: NO_CACHE }
    );
    res.headers.set('Set-Cookie', getSessionCookieHeader(token));
    return res;
  } catch {
    return NextResponse.json({ error: 'Solicitud inválida.' }, { status: 400, headers: NO_CACHE });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true }, { headers: NO_CACHE });
  res.headers.set('Set-Cookie', getClearSessionCookieHeader());
  return res;
}
