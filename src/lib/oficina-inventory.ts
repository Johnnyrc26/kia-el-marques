import { INVENTORY_SEMAPHORE } from './oficina-auth';

export interface SemaphoreItem {
  model: string;
  status: 'green' | 'yellow';
  label: string;
  units: number;
  price: string;
  note: string;
}

interface RawOffer {
  model?: string;
  variant?: string;
  year?: number;
  colors?: string[];
  delivery?: { kind?: string; estimatedMonth?: string | null };
  locations?: string[];
  price?: { amountUsd?: number; minUsd?: number; maxUsd?: number; kind?: string };
}

const MONTH_NAMES: Record<string, string> = {
  '01': 'enero',
  '02': 'febrero',
  '03': 'marzo',
  '04': 'abril',
  '05': 'mayo',
  '06': 'junio',
  '07': 'julio',
  '08': 'agosto',
  '09': 'septiembre',
  '10': 'octubre',
  '11': 'noviembre',
  '12': 'diciembre',
};

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function formatUsd(n: number): string {
  return `USD ${Math.round(n).toLocaleString('es-VE')}`;
}

function formatMonth(ym: string): string {
  const [y, m] = ym.split('-');
  const mName = MONTH_NAMES[m] || ym;
  return y ? `${mName} ${y}` : mName;
}

let cachedSemaphore: { at: number; items: SemaphoreItem[] } | null = null;
const CACHE_TTL_MS = 5 * 60 * 1000;

export async function getLiveInventorySemaphore(): Promise<SemaphoreItem[]> {
  if (cachedSemaphore && Date.now() - cachedSemaphore.at < CACHE_TTL_MS) {
    return cachedSemaphore.items;
  }

  const base = (process.env.INVENTORY_BASE_URL || 'https://inventario.kiaelmarques.com').replace(/\/+$/, '');
  const token = process.env.INVENTORY_ACCESS_TOKEN?.trim();
  if (!token) {
    return INVENTORY_SEMAPHORE;
  }

  try {
    const res = await fetch(`${base}/api/inventory/availability`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return cachedSemaphore?.items || INVENTORY_SEMAPHORE;
    const json = await res.json();
    const offers: RawOffer[] = Array.isArray(json?.offers) ? json.offers : [];
    if (offers.length === 0) return cachedSemaphore?.items || INVENTORY_SEMAPHORE;

    const byModel = new Map<string, RawOffer[]>();
    for (const o of offers) {
      const m = String(o.model || '').trim();
      if (!m) continue;
      const list = byModel.get(m) || [];
      list.push(o);
      byModel.set(m, list);
    }

    const items: Array<SemaphoreItem & { _rank: number }> = [];
    for (const [rawModel, list] of byModel.entries()) {
      const caracas = list.filter(
        (o) => o.delivery?.kind === 'immediate' && (o.locations || []).includes('showroom_kia212'),
      );
      const immediateOther = list.filter(
        (o) => o.delivery?.kind === 'immediate' && !(o.locations || []).includes('showroom_kia212'),
      );
      const inTransit = list
        .filter((o) => o.delivery?.kind === 'in_transit')
        .sort((a, b) => String(a.delivery?.estimatedMonth || '9999-99').localeCompare(String(b.delivery?.estimatedMonth || '9999-99')));

      let status: 'green' | 'yellow' = 'yellow';
      let label = 'En tránsito';
      let activeBucket: RawOffer[] = [];
      let rank = 3;

      if (caracas.length > 0) {
        status = 'green';
        label = '¡En Caracas!';
        activeBucket = caracas;
        rank = 0;
      } else if (immediateOther.length > 0) {
        status = 'yellow';
        label = 'En Valencia / Almacén';
        activeBucket = immediateOther;
        rank = 1;
      } else if (inTransit.length > 0) {
        const earliest = inTransit[0].delivery?.estimatedMonth;
        label = earliest ? `Llega en ${formatMonth(earliest)}` : 'En tránsito';
        activeBucket = earliest
          ? inTransit.filter((o) => o.delivery?.estimatedMonth === earliest)
          : inTransit;
        rank = 2;
      }

      const prices = list
        .map((o) => o.price?.amountUsd ?? o.price?.minUsd ?? 0)
        .filter((p) => p > 0)
        .sort((a, b) => a - b);
      const uniquePrices = Array.from(new Set(prices));
      const priceStr =
        uniquePrices.length === 0
          ? 'Consultar proforma'
          : uniquePrices.length === 1
            ? formatUsd(uniquePrices[0])
            : `Desde ${formatUsd(uniquePrices[0])}`;

      const variants = Array.from(new Set(activeBucket.map((o) => String(o.variant || '').trim()).filter(Boolean)));
      const colors = Array.from(new Set(activeBucket.flatMap((o) => o.colors || []).map(titleCase)));
      const units = Math.max(activeBucket.length, colors.length);

      const noteParts: string[] = [];
      if (variants.length > 0) noteParts.push(variants.join(' / '));
      if (colors.length > 0) noteParts.push(colors.slice(0, 3).join(', ') + (colors.length > 3 ? ` +${colors.length - 3}` : ''));

      items.push({
        model: titleCase(rawModel),
        status,
        label,
        units,
        price: priceStr,
        note: noteParts.join(' · ') || 'Actualizado desde Inventario Kia',
        _rank: rank,
      });
    }

    items.sort((a, b) => a._rank - b._rank || a.model.localeCompare(b.model));
    const clean = items.map(({ _rank: _, ...rest }) => rest);
    cachedSemaphore = { at: Date.now(), items: clean };
    return clean;
  } catch {
    return cachedSemaphore?.items || INVENTORY_SEMAPHORE;
  }
}
