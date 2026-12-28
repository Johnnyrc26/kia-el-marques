export type OfficeRole = 'admin' | 'advisor' | 'team';

export interface OfficeUser {
  email: string;
  name: string;
  role: OfficeRole;
  advisorSlug: string | null;
}

export const ALLOWED_DOMAIN = 'kiaelmarques.com';

export const ADMIN_EMAILS = new Set([
  'manuel.pimentel@kiaelmarques.com',
  'jorge.croquer@kiaelmarques.com',
  'johnny.rojas@kiaelmarques.com',
]);

export const ADMIN_NAMES: Record<string, string> = {
  'manuel.pimentel@kiaelmarques.com': 'Manuel Pimentel',
  'jorge.croquer@kiaelmarques.com': 'Jorge Croquer',
  'johnny.rojas@kiaelmarques.com': 'Johnny Rojas',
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

export function resolveUserFromEmail(rawEmail: string | null | undefined): OfficeUser | null {
  if (!rawEmail) return null;
  const email = rawEmail.trim().toLowerCase();
  if (!email.endsWith(`@${ALLOWED_DOMAIN}`)) return null;

  if (ADMIN_EMAILS.has(email)) {
    return {
      email,
      name: ADMIN_NAMES[email] || email.split('@')[0],
      role: 'admin',
      advisorSlug: null,
    };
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

export function resolveOfficeUserFromRequest(req: Request): OfficeUser | null {
  const headerEmail = req.headers.get('x-oficina-user');
  if (process.env.NODE_ENV !== 'production') {
    const devEmail = headerEmail || 'johnny.rojas@kiaelmarques.com';
    return resolveUserFromEmail(devEmail);
  }
  return resolveUserFromEmail(headerEmail);
}
