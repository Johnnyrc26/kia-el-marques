export interface UtmAttribution {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  fbclid?: string;
  landing_path?: string;
}

const STORAGE_KEY = 'kia_utm_attribution';
const UTM_KEYS: (keyof UtmAttribution)[] = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'fbclid',
];

export function captureUtms(): UtmAttribution | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const found: UtmAttribution = {};
    let hasAny = false;
    for (const key of UTM_KEYS) {
      const val = params.get(key)?.trim();
      if (val) {
        found[key] = val.slice(0, 200);
        hasAny = true;
      }
    }
    if (hasAny) {
      found.landing_path = window.location.pathname;
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(found));
      return found;
    }
    return getStoredUtms();
  } catch {
    return null;
  }
}

export function getStoredUtms(): UtmAttribution | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as UtmAttribution) : null;
  } catch {
    return null;
  }
}

export function formatUtmNote(utms: UtmAttribution | null): string {
  if (!utms) return '';
  const parts: string[] = [];
  if (utms.utm_source) parts.push(`Fuente: ${utms.utm_source}`);
  if (utms.utm_campaign) parts.push(`Campaña: ${utms.utm_campaign}`);
  if (utms.utm_content) parts.push(`Anuncio: ${utms.utm_content}`);
  if (utms.utm_medium) parts.push(`Medio: ${utms.utm_medium}`);
  return parts.length ? `[UTM] ${parts.join(' · ')}` : '';
}
