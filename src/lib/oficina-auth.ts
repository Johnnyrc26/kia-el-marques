import crypto from 'crypto';

export type OfficeRole = 'superadmin' | 'admin' | 'advisor' | 'administrativo' | 'areas' | 'team';

export interface OfficeUser {
  email: string;
  name: string;
  role: OfficeRole;
  advisorSlug: string | null;
}

export const ALLOWED_DOMAIN = 'kiaelmarques.com';
export const SESSION_COOKIE_NAME = 'kia_office_session';
const SESSION_MAX_AGE_SEC = 7 * 24 * 60 * 60; // 7 días

export const SUPERADMIN_EMAILS = new Set([
  'johnny.rojas@kiaelmarques.com',
  'manuel.pimentel@kiaelmarques.com',
  'jorge.croquer@kiaelmarques.com',
]);

export const ADMIN_EMAILS = new Set<string>([]);

export const ADMINISTRATIVO_EMAILS = new Set([
  'isabel@kiaelmarques.com',
  'carla@kiaelmarques.com',
]);

export const AREAS_EMAILS = new Set([
  'leonardo@kiaelmarques.com',
  'mauricio@kiaelmarques.com',
]);

export const ADMIN_NAMES: Record<string, string> = {
  'johnny.rojas@kiaelmarques.com': 'Johnny Rojas',
  'manuel.pimentel@kiaelmarques.com': 'Manuel Pimentel',
  'jorge.croquer@kiaelmarques.com': 'Jorge Croquer',
};

export interface AdvisorEntry {
  slug: string;
  name: string;
  email: string;
  url: string;
}

export const ADVISORS: AdvisorEntry[] = [
  { slug: 'gabriel-petit', name: 'Gabriel Petit', email: 'gabriel.petit@kiaelmarques.com', url: 'https://kiaelmarques.com/asesor/gabriel-petit' },
  { slug: 'homar-bonilla', name: 'Homar Bonilla', email: 'homar.bonilla@kiaelmarques.com', url: 'https://kiaelmarques.com/asesor/homar-bonilla' },
  { slug: 'heber-ibanez', name: 'Heber Ibáñez', email: 'heber.ibanez@kiaelmarques.com', url: 'https://kiaelmarques.com/asesor/heber-ibanez' },
  { slug: 'eduardo-revollo', name: 'Eduardo Revollo', email: 'eduardo.revollo@kiaelmarques.com', url: 'https://kiaelmarques.com/asesor/eduardo-revollo' },
  { slug: 'ricardo-carrasco', name: 'Ricardo Carrasco', email: 'ricardo.carrasco@kiaelmarques.com', url: 'https://kiaelmarques.com/asesor/ricardo-carrasco' },
  { slug: 'carlos-arias', name: 'Carlos Arias', email: 'carlos.arias@kiaelmarques.com', url: 'https://kiaelmarques.com/asesor/carlos-arias' },
];

export const INVENTORY_SEMAPHORE = [
  { model: 'Soluto', status: 'green' as const, label: '¡Tenemos en Caracas!', units: 4, price: 'Desde USD 23.000 (MT) / USD 27.500 (AT)', note: 'Entrega inmediata de contado' },
  { model: 'Picanto', status: 'yellow' as const, label: 'En Valencia', units: 2, price: 'USD 26.100 (AT 2027)', note: 'Traslado rápido a Caracas' },
  { model: 'Tasman', status: 'yellow' as const, label: 'En Valencia', units: 2, price: 'Desde USD 61.900 (4x4)', note: '2.5 Turbo 277 HP · 7 airbags' },
  { model: 'Sonet', status: 'yellow' as const, label: 'Llega este mes', units: 2, price: 'USD 34.500 (AT 2027)', note: 'Preventa / reserva abierta' },
  { model: 'Carnival', status: 'yellow' as const, label: 'Llega en enero', units: 1, price: 'Consultar proforma', note: '8 puestos · unidad única' },
  { model: 'Sorento', status: 'yellow' as const, label: 'Llega en enero', units: 1, price: 'Desde USD 65.900', note: '7 puestos V6 · unidad única' },
  { model: 'Seltos', status: 'yellow' as const, label: 'Llega en febrero', units: 10, price: 'Desde USD 38.900', note: 'Ideal para precalificación bancaria' },
  { model: 'Sportage', status: 'yellow' as const, label: 'Llega en febrero', units: 10, price: 'GT USD 47.900 / GTL USD 56.400', note: 'Ideal para precalificación bancaria' },
];

export function isSuperAdmin(role: OfficeRole | undefined | null): boolean {
  return role === 'superadmin';
}

export function isOfficeAdmin(role: OfficeRole | undefined | null): boolean {
  return role === 'superadmin' || role === 'admin';
}

export function resolveUserFromEmail(rawEmail: string | null | undefined): OfficeUser | null {
  if (!rawEmail) return null;
  const email = rawEmail.trim().toLowerCase();
  if (!email.endsWith(`@${ALLOWED_DOMAIN}`)) return null;

  if (SUPERADMIN_EMAILS.has(email)) {
    return {
      email,
      name: ADMIN_NAMES[email] || 'Johnny Rojas',
      role: 'superadmin',
      advisorSlug: null,
    };
  }

  if (ADMIN_EMAILS.has(email)) {
    return {
      email,
      name: ADMIN_NAMES[email] || email.split('@')[0],
      role: 'admin',
      advisorSlug: null,
    };
  }

  if (ADMINISTRATIVO_EMAILS.has(email)) {
    const localPart = email.split('@')[0].replace(/[._-]+/g, ' ');
    return { email, name: localPart.replace(/\b\w/g, (c) => c.toUpperCase()), role: 'administrativo', advisorSlug: null };
  }

  if (AREAS_EMAILS.has(email)) {
    const localPart = email.split('@')[0].replace(/[._-]+/g, ' ');
    return { email, name: localPart.replace(/\b\w/g, (c) => c.toUpperCase()), role: 'areas', advisorSlug: null };
  }

  const adv = ADVISORS.find((a) => a.email.toLowerCase() === email);
  if (adv) {
    return {
      email,
      name: adv.name,
      role: 'advisor',
      advisorSlug: adv.slug,
    };
  }

  const localPart = email.split('@')[0].replace(/[._-]+/g, ' ');
  const name = localPart.replace(/\b\w/g, (c) => c.toUpperCase());
  return { email, name, role: 'team', advisorSlug: null };
}

function getSessionSecret(): string {
  return (
    process.env.OFICINA_SESSION_SECRET ||
    process.env.ADMIN_PASSWORD ||
    'kia2026-elmarques-secret-key'
  );
}

export function createSessionToken(email: string): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SEC;
  const payload = Buffer.from(JSON.stringify({ email: email.trim().toLowerCase(), exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | null | undefined): string | null {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed?.email || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return String(parsed.email).trim().toLowerCase();
  } catch {
    return null;
  }
}

export function extractCookieValue(req: Request, name: string): string | null {
  const cookieHeader = req.headers.get('cookie');
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

export function verifyOfficePassword(email: string, password: string): boolean {
  const cleanEmail = email.trim().toLowerCase();
  const cleanPass = (password || '').trim();
  if (!cleanPass) return false;

  const user = resolveUserFromEmail(cleanEmail);
  if (!user) return false;

  // 1. Claves individuales opcionales por correo en env OFICINA_PASSWORDS_JSON
  if (process.env.OFICINA_PASSWORDS_JSON) {
    try {
      const map = JSON.parse(process.env.OFICINA_PASSWORDS_JSON) as Record<string, string>;
      if (map[cleanEmail]) {
        return cleanPass === String(map[cleanEmail]).trim();
      }
    } catch {}
  }

  // 2. Superadmin: clave exclusiva SUPERADMIN_PASSWORD o ADMIN_PASSWORD
  if (user.role === 'superadmin') {
    const expected = (process.env.SUPERADMIN_PASSWORD || process.env.ADMIN_PASSWORD || 'kia2026').trim();
    return cleanPass === expected;
  }

  // 3. Resto del equipo (admin, advisor, team): OFICINA_TEAM_PASSWORD o fallback ADMIN_PASSWORD
  const expectedTeam = (process.env.OFICINA_TEAM_PASSWORD || process.env.ADMIN_PASSWORD || 'kia2026').trim();
  return cleanPass === expectedTeam;
}

export function resolveAuthenticatedOfficeUser(req: Request): OfficeUser | null {
  // 1. SSO centralizado de Google Workspace (Cloudflare Access / proxy interno de Jorge)
  const ssoEmail =
    req.headers.get('cf-access-authenticated-user-email') ||
    (process.env.OFICINA_TRUST_SSO_HEADERS === 'true'
      ? req.headers.get('x-forwarded-email') ||
        req.headers.get('x-user-email') ||
        req.headers.get('x-auth-request-email')
      : null);
  if (ssoEmail) {
    const ssoUser = resolveUserFromEmail(ssoEmail);
    if (ssoUser) return ssoUser;
  }

  // 2. Sesión propia firmada por cookie HttpOnly
  const token = extractCookieValue(req, SESSION_COOKIE_NAME);
  const emailFromCookie = verifySessionToken(token);
  if (emailFromCookie) {
    return resolveUserFromEmail(emailFromCookie);
  }
  return null;
}

export function resolveOfficeUserFromRequest(req: Request): OfficeUser | null {
  const authed = resolveAuthenticatedOfficeUser(req);
  if (authed) {
    // Permitir a Superadmin previsualizar otra cuenta en consultas GET (sin elevar permisos)
    const previewEmail = req.headers.get('x-oficina-preview');
    if (authed.role === 'superadmin' && previewEmail && req.method === 'GET') {
      const previewUser = resolveUserFromEmail(previewEmail);
      if (previewUser) return previewUser;
    }
    return authed;
  }

  // Solo en desarrollo local se permite header de prueba si no hay sesión
  if (process.env.NODE_ENV !== 'production') {
    const headerEmail = req.headers.get('x-oficina-user');
    if (headerEmail) return resolveUserFromEmail(headerEmail);
  }

  return null;
}

export function getSessionCookieHeader(token: string): string {
  const isProd = process.env.NODE_ENV === 'production';
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MAX_AGE_SEC}${isProd ? '; Secure' : ''}`;
}

export function getClearSessionCookieHeader(): string {
  const isProd = process.env.NODE_ENV === 'production';
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isProd ? '; Secure' : ''}`;
}
