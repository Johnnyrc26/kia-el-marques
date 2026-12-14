import { NextResponse } from 'next/server';

const BASE_URL = (process.env.KIA_AGENT_BASE_URL || 'https://kia-agent-production-lh7u1u.laravel.cloud').replace(/\/$/, '');

function adminKey(): string {
  return (process.env.KIA_AGENT_ADMIN_KEY || process.env.INSTAGRAM_OAUTH_SETUP_KEY || '').trim();
}

export async function GET() {
  const key = adminKey();
  if (!key) {
    return NextResponse.json(
      { error: 'Falta KIA_AGENT_ADMIN_KEY en .env.local', configured: false },
      { status: 500 },
    );
  }
  try {
    const res = await fetch(`${BASE_URL}/admin/handoff`, {
      headers: {
        Authorization: `Bearer ${key}`,
        Accept: 'application/json',
        'User-Agent': 'kia-el-marques-admin/1.0',
      },
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json({ ...data, configured: true, status: res.status }, { status: res.ok ? 200 : res.status });
  } catch (err) {
    return NextResponse.json({ error: String(err), configured: true }, { status: 502 });
  }
}

export async function POST(req: Request) {
  const key = adminKey();
  if (!key) {
    return NextResponse.json(
      { error: 'Falta KIA_AGENT_ADMIN_KEY en .env.local', configured: false },
      { status: 500 },
    );
  }
  try {
    const body = await req.json();
    const res = await fetch(`${BASE_URL}/admin/handoff`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'kia-el-marques-admin/1.0',
      },
      body: JSON.stringify({
        enabled: Boolean(body.enabled),
        ...(body.resumeExisting !== undefined && { resumeExisting: Boolean(body.resumeExisting) }),
      }),
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json({ ...data, configured: true }, { status: res.ok ? 200 : res.status });
  } catch (err) {
    return NextResponse.json({ error: String(err), configured: true }, { status: 502 });
  }
}
