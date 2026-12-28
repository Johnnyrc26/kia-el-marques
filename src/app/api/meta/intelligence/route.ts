import { NextResponse } from 'next/server';
import { getStore } from '@netlify/blobs';
import { getOfficePool } from '@/lib/oficina-db';
import fs from 'fs';
import path from 'path';
import os from 'os';

const LOCAL_INDEX_PATH = path.join(os.tmpdir(), 'kia_dm_index_v2.json');

const NO_CACHE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
  Pragma: 'no-cache',
};

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutos
const BLOB_KEY = 'meta_intelligence_v4';
const INDEX_BLOB_KEY = 'meta_dm_index_v2';

let memoryCache: { timestamp: number; data: any } | null = null;
let memoryIndexState: {
  records: Record<string, StoredConvSummary>;
  backfillCursor: string | null;
  backfillComplete: boolean;
} | null = null;

function getBlobStore() {
  try {
    return getStore('kia_meta_cache');
  } catch {
    return null;
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

async function readCache(): Promise<{ timestamp: number; data: any } | null> {
  if (memoryCache && Date.now() - memoryCache.timestamp < CACHE_TTL_MS) {
    return memoryCache;
  }
  const store = getBlobStore();
  if (!store) return null;
  try {
    const raw = await withTimeout(store.get(BLOB_KEY, { type: 'json' }), 1500, null);
    if (raw && typeof raw === 'object' && raw.timestamp && Date.now() - raw.timestamp < CACHE_TTL_MS) {
      memoryCache = raw;
      return raw;
    }
  } catch {}
  return null;
}

async function writeCache(data: any) {
  const entry = { timestamp: Date.now(), data };
  memoryCache = entry;
  const store = getBlobStore();
  if (!store) return;
  try {
    await withTimeout(store.setJSON(BLOB_KEY, entry), 1500, undefined);
  } catch {}
}

async function readDmIndex(): Promise<{
  records: Record<string, StoredConvSummary>;
  backfillCursor: string | null;
  backfillComplete: boolean;
}> {
  if (memoryIndexState) {
    return {
      records: { ...memoryIndexState.records },
      backfillCursor: memoryIndexState.backfillCursor,
      backfillComplete: memoryIndexState.backfillComplete,
    };
  }
  const store = getBlobStore();
  if (store) {
    try {
      const raw = await withTimeout(store.get(INDEX_BLOB_KEY, { type: 'json' }), 1500, null);
      if (raw && typeof raw === 'object' && raw.records) {
        memoryIndexState = {
          records: raw.records,
          backfillCursor: raw.backfillCursor || null,
          backfillComplete: !!raw.backfillComplete,
        };
        return {
          records: { ...raw.records },
          backfillCursor: raw.backfillCursor || null,
          backfillComplete: !!raw.backfillComplete,
        };
      }
    } catch {}
  }
  try {
    if (fs.existsSync(LOCAL_INDEX_PATH)) {
      const raw = JSON.parse(fs.readFileSync(LOCAL_INDEX_PATH, 'utf8'));
      if (raw && typeof raw === 'object' && raw.records) {
        memoryIndexState = {
          records: raw.records,
          backfillCursor: raw.backfillCursor || null,
          backfillComplete: !!raw.backfillComplete,
        };
        return {
          records: { ...raw.records },
          backfillCursor: raw.backfillCursor || null,
          backfillComplete: !!raw.backfillComplete,
        };
      }
    }
  } catch {}
  return { records: {}, backfillCursor: null, backfillComplete: false };
}

async function writeDmIndex(
  records: Record<string, StoredConvSummary>,
  backfillCursor: string | null,
  backfillComplete: boolean
) {
  memoryIndexState = { records, backfillCursor, backfillComplete };
  const payload = {
    updatedAt: new Date().toISOString(),
    backfillCursor,
    backfillComplete,
    records,
  };
  const store = getBlobStore();
  if (store) {
    try {
      await withTimeout(store.setJSON(INDEX_BLOB_KEY, payload), 1500, undefined);
      return;
    } catch {}
  }
  try {
    fs.writeFileSync(LOCAL_INDEX_PATH, JSON.stringify(payload), 'utf8');
  } catch {}
}

const EXCLUDED_ACCOUNTS = new Set([
  'kiaelmarques',
  'yorchcroquer',
  'manuelpimentel',
  'johnnyrc',
]);

const ADVISOR_KEYWORDS: Record<string, string[]> = {
  'Carlos Arias': ['carlos arias', '4243500312', '424-3500312'],
  'Ricardo Carrasco': ['ricardo carrasco', 'carrasco', '4222027578', '422-2027578'],
  'Heber Ibáñez': ['heber', 'ibañez', 'ibanez', '4225422130', '422-5422130'],
  'Gabriel Petit': ['gabriel petit', 'willfreddy', 'petit', '4225422125', '422-5422125'],
  'Eduardo Revollo': ['eduardo revollo', 'revollo', '4225422121', '422-5422121'],
  'Homar Bonilla': ['homar', 'bonilla', '4225422127', '422-5422127'],
};

const MODEL_KEYWORDS: Record<string, string[]> = {
  'Financiamiento / Crédito': ['financ', 'banesco', 'credicarro', 'provincial', 'inicial', 'cuota', 'credito', 'crédito', 'cashea'],
  Seltos: ['seltos', 'selto'],
  Soluto: ['soluto'],
  Tasman: ['tasman', 'pickup', 'pick-up', 'pick up', '4x4'],
  Picanto: ['picanto'],
  Sonet: ['sonet'],
  Sportage: ['sportage'],
  Carnival: ['carnival'],
};

interface StoredConvSummary {
  id: string;
  username: string;
  name: string;
  phone: string;
  amt: number | null;
  tags: string[];
  models: string[];
  banks: string[];
  objections: string[];
  updated: string;
  snippet: string;
  lastMessage: string;
  advisorAssigned: string | null;
  msgCount: number;
  multiTurn: boolean;
  lastFrom: 'brand' | 'user';
  botPaused: boolean;
  isContado: boolean;
  mentionsMT: boolean;
  mentionsAT: boolean;
}

export interface SegmentedIgLead {
  id: string;
  username: string;
  name: string;
  phone: string;
  amt: number | null;
  tags: string[];
  updated: string;
  snippet: string;
  advisorAssigned: string | null;
  msgCount: number;
  lastFrom: 'brand' | 'user';
  botPaused: boolean;
}

export interface BotAlertItem {
  id: string;
  username: string;
  name: string;
  phone: string;
  amt: number | null;
  updated: string;
  type: 'unanswered' | 'bot_paused' | 'vip_ready' | 'hot_phone';
  reason: string;
  lastMessage: string;
  tags: string[];
}

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) {
    return '+58' + digits.slice(1);
  }
  if (digits.length === 10 && /^4(12|14|16|22|24|26)/.test(digits)) {
    return '+58' + digits;
  }
  if (digits.length === 12 && digits.startsWith('58')) {
    return '+' + digits;
  }
  if (digits.length >= 10 && digits.length <= 14) {
    return '+' + digits;
  }
  return '';
}

function extractPhone(userText: string): string {
  const regex = /(?:\+?58[\s.-]?|0)?(?:412|414|416|422|424|426|212)[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}/g;
  const matches = userText.match(regex);
  if (matches && matches.length > 0) {
    for (const m of matches) {
      const norm = normalizePhone(m);
      if (norm) return norm;
    }
  }
  const intl = userText.match(/\+\d{10,14}/);
  if (intl) return intl[0];
  return '';
}

function extractBudgetUSD(userMessages: string[]): number | null {
  const joined = userMessages.join(' | ');
  const cleaned = joined
    .replace(/(?:\+?58[\s.-]?|0)?(?:412|414|416|422|424|426|212)[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}/g, ' ')
    .replace(/\b(?:c\.?i\.?|cedula|cédula|rif|v-?)\s*[:.-]?\s*\d[\d.]{5,9}\b/gi, ' ')
    .replace(/\b202[4-8]\b/g, ' ');

  const candidates: number[] = [];

  const p1 = /(?:\$\s*|usd\s*)(\d{1,2}[.,]\d{3}|\d{4,5})\b|\b(\d{1,2}[.,]\d{3}|\d{4,5})\s*(?:\$|usd|d[oó]lares?|dolares?)/gi;
  let m: RegExpExecArray | null;
  while ((m = p1.exec(cleaned)) !== null) {
    const raw = (m[1] || m[2] || '').replace(/[.,]/g, '');
    const n = Number(raw);
    if (n >= 500 && n <= 80000) candidates.push(n);
  }

  const p2 = /\b(\d{1,2}(?:[.,]\d)?)\s*(?:k\b|mil\b)/gi;
  while ((m = p2.exec(cleaned)) !== null) {
    const raw = (m[1] || '').replace(',', '.');
    const n = Math.round(Number(raw) * 1000);
    if (n >= 500 && n <= 80000) candidates.push(n);
  }

  const p3 = /(?:tengo|inicial|cuento con|disponible|presupuesto|aprox|unos?)\s+(?:de\s+)?(?:\$\s*)?(\d{4,5})\b/gi;
  while ((m = p3.exec(cleaned)) !== null) {
    const n = Number(m[1]);
    if (n >= 500 && n <= 80000) candidates.push(n);
  }

  for (const msg of userMessages) {
    const trimmed = msg.trim();
    if (/^\$?\s*\d{4,5}\s*\$?$/.test(trimmed)) {
      const n = Number(trimmed.replace(/\D/g, ''));
      if (n >= 500 && n <= 80000 && n !== 2026 && n !== 2027) candidates.push(n);
    }
  }

  if (candidates.length === 0) return null;
  return candidates[candidates.length - 1];
}

function toTitleCase(str: string): string {
  return str
    .split(/\s+/)
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ''))
    .join(' ');
}

function extractName(userMessages: string[], fromName?: string): string {
  const nonNameWords = /^(de|en|un|una|el|la|los|las|con|para|por|del|al|que|si|sí|no|hola|buenas|buenos|dias|días|tardes|noches|quiero|busco|tengo|cliente|interesado|interesada|empresa|persona|natural|juridica|jurídica|soluto|seltos|sonet|picanto|tasman|banesco|provincial|mercantil|financiamiento|contado|automatico|automático|sincronico|sincrónico)$/i;

  for (const msg of userMessages) {
    const explicit = msg.match(/(?:me llamo|mi nombre es|nombre\s*[:\-])\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+){0,2})/i);
    if (explicit && explicit[1]) {
      const cand = explicit[1].trim();
      const firstWord = cand.split(/\s+/)[0];
      if (!nonNameWords.test(firstWord) && cand.length >= 3) return toTitleCase(cand);
    }
    const withPhone = msg.match(/([A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2,}(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2,}){1,2})\s*[,.\-\n]*\s*(?:\+?58|0)?(?:412|414|416|422|424|426)/);
    if (withPhone && withPhone[1]) {
      const cand = withPhone[1].trim();
      const words = cand.split(/\s+/);
      if (words.every((w) => !nonNameWords.test(w))) return toTitleCase(cand);
    }
  }

  if (fromName && fromName.trim().length >= 2 && fromName.trim().toLowerCase() !== 'instagram user') {
    return fromName.trim();
  }
  return '';
}

function getCaracasDateParts(iso: string): { dayKey: string; hour: number; dow: number } | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const vetMs = d.getTime() - 4 * 3600 * 1000;
  const vet = new Date(vetMs);
  const yyyy = vet.getUTCFullYear();
  const mm = String(vet.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(vet.getUTCDate()).padStart(2, '0');
  return {
    dayKey: `${yyyy}-${mm}-${dd}`,
    hour: vet.getUTCHours(),
    dow: vet.getUTCDay(),
  };
}

function summarizeConversation(c: any): StoredConvSummary | null {
  const participants: any[] = Array.isArray(c.participants?.data) ? c.participants.data : [];
  const otherParticipant = participants.find(
    (p) => String(p.username || '').toLowerCase() !== 'kiaelmarques'
  );
  const msgs: any[] = Array.isArray(c.messages?.data) ? c.messages.data : [];
  const userMsgsObj = msgs.filter(
    (m) => String(m.from?.username || '').toLowerCase() !== 'kiaelmarques'
  );
  const brandMsgsObj = msgs.filter(
    (m) => String(m.from?.username || '').toLowerCase() === 'kiaelmarques'
  );

  const username = String(
    otherParticipant?.username || userMsgsObj[0]?.from?.username || ''
  ).trim();
  const unameLower = username.toLowerCase();

  if (!username || EXCLUDED_ACCOUNTS.has(unameLower)) {
    return null;
  }

  let lastFrom: 'brand' | 'user' = 'brand';
  if (msgs.length > 0) {
    const lastSender = String(msgs[0]?.from?.username || '').toLowerCase();
    lastFrom = lastSender === 'kiaelmarques' ? 'brand' : 'user';
  }

  const userTextsChrono = [...userMsgsObj]
    .reverse()
    .map((m) => String(m.message || '').trim())
    .filter(Boolean);
  const allText = msgs.map((m) => String(m.message || '')).join(' ').toLowerCase();
  const userTextLower = userTextsChrono.join(' ').toLowerCase();
  const brandText = brandMsgsObj
    .map((m) => String(m.message || ''))
    .join(' ')
    .toLowerCase();
  const lastBrandMsg = String(brandMsgsObj[0]?.message || '').toLowerCase();
  const lastMessage = String(msgs[0]?.message || '').trim().slice(0, 150);

  let advisorAssigned: string | null = null;
  for (const [advName, kws] of Object.entries(ADVISOR_KEYWORDS)) {
    if (kws.some((k) => brandText.includes(k))) {
      advisorAssigned = advName;
      break;
    }
  }

  const models: string[] = [];
  for (const [modelName, kws] of Object.entries(MODEL_KEYWORDS)) {
    if (kws.some((k) => allText.includes(k))) {
      models.push(modelName);
    }
  }

  // Detectar bancos SOLO en mensajes del cliente (evita falsos positivos del menú del bot)
  const banks: string[] = [];
  if (/banesco|credicarro/.test(userTextLower)) banks.push('Banesco');
  if (/provincial|bbva/.test(userTextLower)) banks.push('Provincial');
  if (/mercantil/.test(userTextLower)) banks.push('Mercantil');
  if (/financiera|aliad[ao]|d[oó]lares|usd|privada/.test(userTextLower)) banks.push('Financiera USD');

  // Radar de objeciones y motivos de consulta reales
  const objections: string[] = [];
  if (/inicial|cuota|mensual|financ|cr[eé]dito|plazo|porcentaje/.test(userTextLower)) {
    objections.push('Inicial y cuotas');
  }
  if (/banesco|provincial|mercantil|banco|bol[ií]vares|bcv|financiera/.test(userTextLower)) {
    objections.push('Banco / Moneda (Bs vs USD)');
  }
  if (/disponib|entrega|inmediata|colores|cuando llega|cu[aá]ndo llega|showroom|verlo|visita/.test(userTextLower)) {
    objections.push('Disponibilidad y entrega');
  }
  if (/requisito|rif|c[eé]dula|planilla|ingreso|constancia|recibo|jur[ií]dic|natural|cuenta/.test(userTextLower)) {
    objections.push('Requisitos y recaudos');
  }
  if (/precio|cu[aá]nto|cuesta|valor|cotiz|proforma/.test(userTextLower)) {
    objections.push('Precio / Cotización');
  }
  if (/autom[aá]tic|sincr[oó]nic|manual|caja|at\b|mt\b/.test(userTextLower)) {
    objections.push('Transmisión (AT vs MT)');
  }
  if (/usado|parte de pago|reciben|cambio|vender mi|entregar mi/.test(userTextLower)) {
    objections.push('Carro usado / Parte de pago');
  }

  const mentionsAT = /\b(autom[aá]tic[oa]|at|caja autom[aá]tica)\b/i.test(userTextLower);
  const mentionsMT = /\b(sincr[oó]nic[oa]|mt|manual|est[aá]ndar)\b/i.test(userTextLower);

  const phone = extractPhone(userTextsChrono.join(' '));
  const amt = extractBudgetUSD(userTextsChrono);
  const name = extractName(userTextsChrono, otherParticipant?.name || userMsgsObj[0]?.from?.name);
  const isContado = /\b(de contado|al contado|en efectivo|pago total|pago completo|sin financiamiento|sin cr[eé]dito)\b/i.test(userTextLower);

  const botPaused =
    lastFrom === 'brand' &&
    /sigo pendiente de confirmarte|d[eé]jame confirmarlo|dame un momento para confirmar|confirmar el precio con el equipo|pendiente de confirmarte/i.test(
      lastBrandMsg
    );

  const tags: string[] = [];
  if (amt !== null) {
    if (amt < 5000) tags.push('lt5k');
    else if (amt <= 8000) tags.push('b5_8');
    else tags.push('gt8k');
  }
  if (isContado) tags.push('contado');
  if (banks.includes('Banesco')) tags.push('banesco');
  if (banks.includes('Provincial')) tags.push('provincial');
  if (banks.includes('Mercantil')) tags.push('mercantil');
  if (banks.includes('Financiera USD')) tags.push('usd');
  if (/soluto/.test(allText)) tags.push('soluto');
  if (/seltos|selto/.test(allText)) tags.push('seltos');
  if (/picanto|sonet/.test(allText)) tags.push('picanto_sonet');
  if (/tasman|pickup|4x4/.test(allText)) tags.push('tasman');
  if (mentionsAT) tags.push('at');

  return {
    id: String(c.id),
    username,
    name,
    phone,
    amt,
    tags,
    models,
    banks,
    objections,
    updated: String(c.updated_time || ''),
    snippet: userTextsChrono.join(' · ').slice(0, 180),
    lastMessage,
    advisorAssigned,
    msgCount: msgs.length,
    multiTurn: msgs.length >= 2 && userMsgsObj.length >= 2,
    lastFrom,
    botPaused,
    isContado,
    mentionsMT,
    mentionsAT,
  };
}

async function loadDmsFromPostgres(): Promise<Record<string, StoredConvSummary> | null> {
  if (!process.env.DATABASE_URL) return null;
  try {
    const pool = getOfficePool();
    const res = await pool.query(`
      WITH latest_turn AS (
        SELECT DISTINCT ON (t.client_id)
          t.client_id,
          t.author AS last_author,
          t.text AS last_text,
          t.at AS last_at
        FROM turns t
        ORDER BY t.client_id, t.at DESC
      ),
      latest_brand AS (
        SELECT DISTINCT ON (t.client_id)
          t.client_id,
          t.text AS last_brand_text
        FROM turns t
        WHERE t.author IN ('agent', 'human')
        ORDER BY t.client_id, t.at DESC
      ),
      agg AS (
        SELECT
          t.client_id,
          COUNT(*)::int AS total_msgs,
          COUNT(*) FILTER (WHERE t.author = 'client')::int AS user_msgs,
          STRING_AGG(CASE WHEN t.author = 'client' THEN t.text ELSE NULL END, ' · ' ORDER BY t.at ASC) AS user_text,
          STRING_AGG(CASE WHEN t.author IN ('agent', 'human') THEN t.text ELSE NULL END, ' ' ORDER BY t.at ASC) AS brand_text
        FROM turns t
        GROUP BY t.client_id
      )
      SELECT
        cl.id::text AS id,
        COALESCE(cl.username, '') AS username,
        p.draft,
        lt.last_author,
        lt.last_text,
        lt.last_at,
        lb.last_brand_text,
        a.total_msgs,
        a.user_msgs,
        a.user_text,
        a.brand_text
      FROM clients cl
      INNER JOIN agg a ON a.client_id = cl.id
      LEFT JOIN latest_turn lt ON lt.client_id = cl.id
      LEFT JOIN latest_brand lb ON lb.client_id = cl.id
      LEFT JOIN instagram_financing_preferences p ON p.client_id = cl.id
      WHERE LOWER(COALESCE(cl.username, '')) NOT IN ('kiaelmarques', 'yorchcroquer', 'manuelpimentel', 'johnnyrc')
      ORDER BY lt.last_at DESC NULLS LAST
    `);

    const records: Record<string, StoredConvSummary> = {};
    for (const row of res.rows) {
      const username = String(row.username || '').trim();
      if (!username || EXCLUDED_ACCOUNTS.has(username.toLowerCase())) continue;

      const draft = (row.draft && typeof row.draft === 'object') ? row.draft : {};
      const userText = String(row.user_text || '');
      const brandText = String(row.brand_text || '');
      const userTextLower = userText.toLowerCase();
      const brandTextLower = brandText.toLowerCase();
      const allText = `${userTextLower} ${brandTextLower}`;
      const lastBrandMsg = String(row.last_brand_text || '').toLowerCase();
      const lastFrom: 'brand' | 'user' = row.last_author === 'client' ? 'user' : 'brand';

      let advisorAssigned: string | null = null;
      for (const [advName, kws] of Object.entries(ADVISOR_KEYWORDS)) {
        if (kws.some((k) => brandTextLower.includes(k))) {
          advisorAssigned = advName;
          break;
        }
      }

      const models: string[] = [];
      const draftModel = String(draft.vehicleModel || '').toLowerCase();
      for (const [modelName, kws] of Object.entries(MODEL_KEYWORDS)) {
        if (kws.some((k) => allText.includes(k) || draftModel.includes(k))) {
          models.push(modelName);
        }
      }

      const draftLender = String(draft.lender || '').toLowerCase();
      const banks: string[] = [];
      if (/banesco|credicarro/.test(userTextLower) || draftLender.includes('banesco')) banks.push('Banesco');
      if (/provincial|bbva/.test(userTextLower) || draftLender.includes('provincial')) banks.push('Provincial');
      if (/mercantil/.test(userTextLower) || draftLender.includes('mercantil')) banks.push('Mercantil');
      if (/financiera|aliad[ao]|d[oó]lares|usd|privada/.test(userTextLower) || /usd|igf|carvia|financiera/.test(draftLender)) {
        banks.push('Financiera USD');
      }

      const objections: string[] = [];
      if (/inicial|cuota|mensual|financ|cr[eé]dito|plazo|porcentaje/.test(userTextLower)) objections.push('Inicial y cuotas');
      if (/banesco|provincial|mercantil|banco|bol[ií]vares|bcv|financiera/.test(userTextLower)) objections.push('Banco / Moneda (Bs vs USD)');
      if (/disponib|entrega|inmediata|colores|cuando llega|cu[aá]ndo llega|showroom|verlo|visita/.test(userTextLower)) objections.push('Disponibilidad y entrega');
      if (/requisito|rif|c[eé]dula|planilla|ingreso|constancia|recibo|jur[ií]dic|natural|cuenta/.test(userTextLower)) objections.push('Requisitos y recaudos');
      if (/precio|cu[aá]nto|cuesta|valor|cotiz|proforma/.test(userTextLower)) objections.push('Precio / Cotización');
      if (/autom[aá]tic|sincr[oó]nic|manual|caja|at\b|mt\b/.test(userTextLower)) objections.push('Transmisión (AT vs MT)');
      if (/usado|parte de pago|reciben|cambio|vender mi|entregar mi/.test(userTextLower)) objections.push('Carro usado / Parte de pago');

      const mentionsAT = /\b(autom[aá]tic[oa]|at|caja autom[aá]tica)\b/i.test(userTextLower);
      const mentionsMT = /\b(sincr[oó]nic[oa]|mt|manual|est[aá]ndar)\b/i.test(userTextLower);

      const userTextsArr = userText ? userText.split(' · ').filter(Boolean) : [];
      const phone = String(draft.whatsapp || '').trim() || extractPhone(userText);
      const draftAmt = Number(draft.maxInitialUsd);
      const amt = Number.isFinite(draftAmt) && draftAmt > 0 ? draftAmt : extractBudgetUSD(userTextsArr);
      const name = String(draft.name || '').trim() || extractName(userTextsArr);
      const isContado = /\b(de contado|al contado|en efectivo|pago total|pago completo|sin financiamiento|sin cr[eé]dito)\b/i.test(userTextLower);

      const botPaused =
        lastFrom === 'brand' &&
        !/kiaelmarques\.com\/asesor\/|wa\.me\//i.test(lastBrandMsg) &&
        /sigo pendiente de confirmarte|d[eé]jame confirmarlo|dame un momento para confirmar|confirmar el precio con el equipo|pendiente de confirmarte/i.test(
          lastBrandMsg
        );

      const tags: string[] = [];
      if (amt !== null) {
        if (amt < 5000) tags.push('lt5k');
        else if (amt <= 8000) tags.push('b5_8');
        else tags.push('gt8k');
      }
      if (isContado) tags.push('contado');
      if (banks.includes('Banesco')) tags.push('banesco');
      if (banks.includes('Provincial')) tags.push('provincial');
      if (banks.includes('Mercantil')) tags.push('mercantil');
      if (banks.includes('Financiera USD')) tags.push('usd');
      if (/soluto/.test(allText) || draftModel.includes('soluto')) tags.push('soluto');
      if (/seltos|selto/.test(allText) || draftModel.includes('seltos')) tags.push('seltos');
      if (/picanto|sonet/.test(allText) || /picanto|sonet/.test(draftModel)) tags.push('picanto_sonet');
      if (/tasman|pickup|4x4/.test(allText) || draftModel.includes('tasman')) tags.push('tasman');
      if (mentionsAT) tags.push('at');

      records[row.id] = {
        id: row.id,
        username,
        name,
        phone,
        amt,
        tags,
        models,
        banks,
        objections,
        updated: row.last_at ? new Date(row.last_at).toISOString() : '',
        snippet: userText.slice(0, 180),
        lastMessage: String(row.last_text || '').trim().slice(0, 150),
        advisorAssigned,
        msgCount: Number(row.total_msgs || 0),
        multiTurn: Number(row.user_msgs || 0) >= 2,
        lastFrom,
        botPaused,
        isContado,
        mentionsMT,
        mentionsAT,
      };
    }
    return records;
  } catch (err) {
    console.error('[intelligence] Postgres DM load failed, falling back to Meta API:', err);
    return null;
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const authHeader = request.headers.get('authorization') || searchParams.get('adminKey');
  const expectedPassword = process.env.ADMIN_PASSWORD || 'kia2026';

  if (authHeader !== expectedPassword && authHeader !== `Bearer ${expectedPassword}`) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401, headers: NO_CACHE_HEADERS });
  }

  const forceRefresh = searchParams.get('refresh') === 'true';
  const backfillOnly = searchParams.get('backfill') === 'true';
  if (!forceRefresh && !backfillOnly) {
    const cached = await readCache();
    if (cached) {
      return NextResponse.json(
        { ...cached.data, cached: true, cacheAgeSec: Math.round((Date.now() - cached.timestamp) / 1000) },
        { headers: NO_CACHE_HEADERS }
      );
    }
  }

  const rawToken = process.env.META_ACCESS_TOKEN;
  const token = rawToken ? rawToken.trim().replace(/^["']|["']$/g, '') : '';
  const pageId = (process.env.META_PAGE_ID || '1479368498584058').trim().replace(/^["']|["']$/g, '');
  const igId = (process.env.META_INSTAGRAM_ID || '17841476726821910').trim().replace(/^["']|["']$/g, '');

  if (!token) {
    return NextResponse.json({ error: 'META_ACCESS_TOKEN no configurado.' }, { status: 400, headers: NO_CACHE_HEADERS });
  }

  const startedAt = Date.now();
  const TIME_BUDGET_MS = 7500;

  try {
    // 1 y 2 en paralelo: Page Access Token + Índice DM + Comentarios de publicaciones
    const commentIntents: Record<string, number> = {
      Precio: 0,
      Información: 0,
      Financiamiento: 0,
      'Especificaciones / Versión': 0,
      'Elogio / Otros': 0,
    };
    let totalUserComments = 0;
    let totalBrandReplies = 0;
    let totalUnansweredPublic = 0;
    const unansweredLeads: Array<{ id: string; date: string; username: string; text: string; post: string }> = [];

    const pageTokenPromise = (async () => {
      try {
        const pRes = await fetch(
          `https://graph.facebook.com/v21.0/${pageId}?fields=access_token&access_token=${encodeURIComponent(token)}`,
          { cache: 'no-store', signal: AbortSignal.timeout(2500) }
        );
        if (pRes.ok) {
          const pJson = await pRes.json();
          if (pJson.access_token) return String(pJson.access_token);
        }
      } catch {}
      return token;
    })();

    const indexPromise = readDmIndex();

    const commentsPromise = (async () => {
      try {
        const mediaRes = await fetch(
          `https://graph.facebook.com/v21.0/${igId}/media?fields=id,caption,timestamp,comments_count&limit=6&access_token=${encodeURIComponent(token)}`,
          { cache: 'no-store', signal: AbortSignal.timeout(2500) }
        );
        if (mediaRes.ok) {
          const mediaJson = await mediaRes.json();
          const posts: any[] = Array.isArray(mediaJson.data) ? mediaJson.data : [];
          const postsWithComments = posts.filter((p) => Number(p.comments_count || 0) > 0).slice(0, 4);

          await Promise.all(
            postsWithComments.map(async (p) => {
              try {
                const cRes = await fetch(
                  `https://graph.facebook.com/v21.0/${p.id}/comments?fields=id,text,username,timestamp,replies{id,username,text}&limit=20&access_token=${encodeURIComponent(token)}`,
                  { cache: 'no-store', signal: AbortSignal.timeout(2500) }
                );
            if (!cRes.ok) return;
            const cJson = await cRes.json();
            const list: any[] = Array.isArray(cJson.data) ? cJson.data : [];
            const capShort = String(p.caption || '').replace(/\n/g, ' ').slice(0, 50);

            for (const c of list) {
              const uname = String(c.username || '');
              const txt = String(c.text || '').trim();
              const tl = txt.toLowerCase();
              const reps: any[] = Array.isArray(c.replies?.data) ? c.replies.data : [];

              if (uname.toLowerCase() === 'kiaelmarques') {
                totalBrandReplies += 1;
              } else {
                totalUserComments += 1;
                if (/financ|cuota|inicial|cr[eé]dito|banesco|cashea|plan|requisito/.test(tl)) {
                  commentIntents['Financiamiento'] += 1;
                } else if (/precio|cu[aá]nto|valor|cuesta|cotiz/.test(tl)) {
                  commentIntents['Precio'] += 1;
                } else if (/info|detall|disponib/.test(tl)) {
                  commentIntents['Información'] += 1;
                } else if (/automat|sincron|motor|4x4|malet|litro|versi[oó]n|diesel|gasolina/.test(tl)) {
                  commentIntents['Especificaciones / Versión'] += 1;
                } else {
                  commentIntents['Elogio / Otros'] += 1;
                }

                const hasBrandReply = reps.some((r) => String(r.username || '').toLowerCase() === 'kiaelmarques');
                if (!hasBrandReply) {
                  totalUnansweredPublic += 1;
                  if (
                    !EXCLUDED_ACCOUNTS.has(uname.toLowerCase()) &&
                    !tl.includes('cashea') &&
                    /precio|info|financ|cuota|cotiz|disponib|\?/.test(tl)
                  ) {
                    unansweredLeads.push({
                      id: c.id,
                      date: String(c.timestamp || '').slice(0, 10),
                      username: uname,
                      text: txt,
                      post: capShort,
                    });
                  }
                }
              }

              for (const r of reps) {
                if (String(r.username || '').toLowerCase() === 'kiaelmarques') {
                  totalBrandReplies += 1;
                } else {
                  totalUserComments += 1;
                }
              }
            }
            } catch {}
          })
        );
        }
      } catch {}
    })();

    const pgDmsPromise = loadDmsFromPostgres();

    const [pgRecords, pageToken, indexState] = await Promise.all([
      pgDmsPromise,
      process.env.DATABASE_URL ? Promise.resolve(token) : pageTokenPromise,
      process.env.DATABASE_URL ? Promise.resolve({ records: {}, backfillCursor: null, backfillComplete: true }) : indexPromise,
      commentsPromise,
    ]);

    let records: Record<string, StoredConvSummary>;
    let backfillCursor = indexState.backfillCursor;
    let backfillComplete = indexState.backfillComplete;

    if (pgRecords && Object.keys(pgRecords).length > 0) {
      records = pgRecords;
      backfillComplete = true;
    } else {
      records = indexState.records;
      const baseConvUrl = `https://graph.facebook.com/v21.0/${pageId}/conversations?platform=instagram&fields=id,updated_time,participants{username,name},messages.limit(10){from,message,created_time}&limit=20&access_token=${encodeURIComponent(pageToken)}`;

      // Fase A: Escanear conversaciones más recientes hasta alcanzar conversaciones ya sin cambios
      let nextUrl: string | null = baseConvUrl;
      let recentPages = 0;
      let untouchedStreak = 0;
      const maxRecentPages = Object.keys(records).length > 50 ? 2 : 3;

      while (nextUrl && recentPages < maxRecentPages && (recentPages === 0 || Date.now() - startedAt < TIME_BUDGET_MS - 1000)) {
        try {
          const dRes: Response = await fetch(nextUrl, { cache: 'no-store', signal: AbortSignal.timeout(3000) });
          if (!dRes.ok) break;
          const dJson: any = await dRes.json();
          const convs: any[] = Array.isArray(dJson.data) ? dJson.data : [];
          if (convs.length === 0) {
            backfillComplete = true;
            nextUrl = null;
            break;
          }

          let pageHadChanges = false;
          for (const c of convs) {
            const existing = records[c.id];
            if (existing && existing.updated === String(c.updated_time || '')) {
              continue;
            }
            const summary = summarizeConversation(c);
            if (summary) {
              records[summary.id] = summary;
              pageHadChanges = true;
            }
          }

          recentPages += 1;
          nextUrl = dJson.paging?.next || null;

          if (!pageHadChanges && Object.keys(records).length > 100) {
            untouchedStreak += 1;
            if (untouchedStreak >= 2) break;
          } else {
            untouchedStreak = 0;
          }
        } catch {
          break;
        }
      }

      // Si aún no teníamos cursor de backfill, usar el nextUrl donde nos detuvimos
      if (!backfillCursor && nextUrl && !backfillComplete) {
        backfillCursor = nextUrl;
      }

      // Fase B: Si queda tiempo en el presupuesto, seguir haciendo backfill hacia atrás para completar el histórico
      let backfillPages = 0;
      while (!backfillComplete && backfillCursor && backfillPages < 1 && Date.now() - startedAt < TIME_BUDGET_MS) {
        try {
          const bRes: Response = await fetch(backfillCursor, { cache: 'no-store', signal: AbortSignal.timeout(2500) });
          if (!bRes.ok) break;
          const bJson: any = await bRes.json();
          const convs: any[] = Array.isArray(bJson.data) ? bJson.data : [];
          if (convs.length === 0) {
            backfillComplete = true;
            backfillCursor = null;
            break;
          }

          for (const c of convs) {
            if (records[c.id] && records[c.id].updated === String(c.updated_time || '')) continue;
            const summary = summarizeConversation(c);
            if (summary) records[summary.id] = summary;
          }

          backfillPages += 1;
          backfillCursor = bJson.paging?.next || null;
          if (!backfillCursor) {
            backfillComplete = true;
          }
        } catch {
          break;
        }
      }

      await writeDmIndex(records, backfillCursor, backfillComplete);
    }

    // 4. Agregar todas las métricas desde el índice completo acumulado
    const allConvs = Object.values(records).sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));

    let dmBrandLast = 0;
    let dmClientLast = 0;
    let dmMultiTurn = 0;
    let dmWithPhone = 0;
    let dmBotPausedCount = 0;
    let dmContadoCount = 0;
    let dmTransmissionMT = 0;
    let dmTransmissionAT = 0;

    const dmByMonth: Record<string, number> = {};
    const dmByDay: Record<string, number> = {};
    const dmByHourVET: number[] = Array(24).fill(0);
    const dmByDowVET: number[] = Array(7).fill(0);

    const dmByAdvisor: Record<string, number> = {
      'Carlos Arias': 0,
      'Ricardo Carrasco': 0,
      'Heber Ibáñez': 0,
      'Gabriel Petit': 0,
      'Eduardo Revollo': 0,
      'Homar Bonilla': 0,
    };
    const dmModels: Record<string, number> = {
      'Financiamiento / Crédito': 0,
      Seltos: 0,
      Soluto: 0,
      Tasman: 0,
      Picanto: 0,
      Sonet: 0,
      Sportage: 0,
      Carnival: 0,
    };
    const bankCounts: Record<string, number> = {
      Banesco: 0,
      Provincial: 0,
      'Financiera USD': 0,
      Mercantil: 0,
    };
    const objectionCounts: Record<string, number> = {
      'Inicial y cuotas': 0,
      'Precio / Cotización': 0,
      'Banco / Moneda (Bs vs USD)': 0,
      'Disponibilidad y entrega': 0,
      'Requisitos y recaudos': 0,
      'Transmisión (AT vs MT)': 0,
      'Carro usado / Parte de pago': 0,
    };

    const segLeads: SegmentedIgLead[] = [];
    const botAlerts: BotAlertItem[] = [];
    const declaredBudgets: number[] = [];
    const ppBuckets = { lt5k: 0, b5_8: 0, b8_12: 0, gt12: 0 };

    const nowMs = Date.now();
    const recent48hMs = 48 * 3600 * 1000;
    const recent7dMs = 7 * 24 * 3600 * 1000;

    for (const c of allConvs) {
      const utMs = c.updated ? new Date(c.updated).getTime() : 0;
      const monthKey = c.updated.slice(0, 7);
      if (monthKey) dmByMonth[monthKey] = (dmByMonth[monthKey] || 0) + 1;

      const vetParts = getCaracasDateParts(c.updated);
      if (vetParts) {
        dmByDay[vetParts.dayKey] = (dmByDay[vetParts.dayKey] || 0) + 1;
        dmByHourVET[vetParts.hour] += 1;
        dmByDowVET[vetParts.dow] += 1;
      }

      if (c.multiTurn) dmMultiTurn += 1;
      if (c.lastFrom === 'brand') dmBrandLast += 1;
      else dmClientLast += 1;
      if (c.botPaused) dmBotPausedCount += 1;
      if (c.phone) dmWithPhone += 1;
      if (c.isContado) dmContadoCount += 1;
      if (c.mentionsAT) dmTransmissionAT += 1;
      if (c.mentionsMT) dmTransmissionMT += 1;

      if (c.advisorAssigned && dmByAdvisor[c.advisorAssigned] !== undefined) {
        dmByAdvisor[c.advisorAssigned] += 1;
      }
      for (const m of c.models || []) {
        if (dmModels[m] !== undefined) dmModels[m] += 1;
      }
      for (const b of c.banks || []) {
        if (bankCounts[b] !== undefined) bankCounts[b] += 1;
      }
      for (const o of c.objections || []) {
        if (objectionCounts[o] !== undefined) objectionCounts[o] += 1;
      }

      if (c.amt !== null) {
        declaredBudgets.push(c.amt);
        if (c.amt < 5000) ppBuckets.lt5k += 1;
        else if (c.amt <= 8000) ppBuckets.b5_8 += 1;
        else if (c.amt <= 12000) ppBuckets.b8_12 += 1;
        else ppBuckets.gt12 += 1;
      }

      if (c.phone || c.amt !== null || c.isContado) {
        segLeads.push({
          id: c.id,
          username: c.username,
          name: c.name,
          phone: c.phone,
          amt: c.amt,
          tags: c.tags,
          updated: c.updated,
          snippet: c.snippet,
          advisorAssigned: c.advisorAssigned,
          msgCount: c.msgCount,
          lastFrom: c.lastFrom,
          botPaused: c.botPaused,
        });
      }

      const isRecent48h = utMs > 0 && nowMs - utMs <= recent48hMs;
      const isRecent7d = utMs > 0 && nowMs - utMs <= recent7dMs;

      if (isRecent48h && c.lastFrom === 'user' && (c.lastMessage || '').length >= 2) {
        botAlerts.push({
          id: `unans_${c.id}`,
          username: c.username,
          name: c.name,
          phone: c.phone,
          amt: c.amt,
          updated: c.updated,
          type: 'unanswered',
          reason: 'Cliente escribió de último sin respuesta aún',
          lastMessage: c.lastMessage,
          tags: c.tags,
        });
      } else if (isRecent7d && c.botPaused && !/(kiaelmarques\.com\/asesor\/|puedes escribirle|por este enlace)/i.test(c.lastMessage || '')) {
        botAlerts.push({
          id: `paused_${c.id}`,
          username: c.username,
          name: c.name,
          phone: c.phone,
          amt: c.amt,
          updated: c.updated,
          type: 'bot_paused',
          reason: 'Bot dejó consulta en espera de confirmación humana',
          lastMessage: c.lastMessage,
          tags: c.tags,
        });
      } else if (isRecent7d && ((c.amt !== null && c.amt >= 8000) || c.isContado)) {
        botAlerts.push({
          id: `vip_${c.id}`,
          username: c.username,
          name: c.name,
          phone: c.phone,
          amt: c.amt,
          updated: c.updated,
          type: 'vip_ready',
          reason: c.isContado
            ? 'Interés De Contado (cierre rápido)'
            : `Presupuesto VIP declarado ($${c.amt?.toLocaleString('en-US')})`,
          lastMessage: c.snippet.slice(0, 140),
          tags: c.tags,
        });
      } else if (isRecent7d && c.phone) {
        botAlerts.push({
          id: `phone_${c.id}`,
          username: c.username,
          name: c.name,
          phone: c.phone,
          amt: c.amt,
          updated: c.updated,
          type: 'hot_phone',
          reason: 'Lead reciente con WhatsApp capturado listo para asesor',
          lastMessage: c.snippet.slice(0, 140),
          tags: c.tags,
        });
      }
    }

    const dmTotalScanned = allConvs.length;

    const sortedBudgets = [...declaredBudgets].sort((a, b) => a - b);
    const budgetMedian =
      sortedBudgets.length > 0
        ? sortedBudgets.length % 2 === 1
          ? sortedBudgets[Math.floor(sortedBudgets.length / 2)]
          : Math.round(
              (sortedBudgets[sortedBudgets.length / 2 - 1] + sortedBudgets[sortedBudgets.length / 2]) / 2
            )
        : 0;
    const budgetAvg =
      sortedBudgets.length > 0
        ? Math.round(sortedBudgets.reduce((a, b) => a + b, 0) / sortedBudgets.length)
        : 0;

    const dailySeries = Object.entries(dmByDay)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-14)
      .map(([date, count]) => ({ date, count }));

    const alertPriority: Record<BotAlertItem['type'], number> = {
      unanswered: 0,
      bot_paused: 1,
      vip_ready: 2,
      hot_phone: 3,
    };
    botAlerts.sort((a, b) => {
      if (alertPriority[a.type] !== alertPriority[b.type]) {
        return alertPriority[a.type] - alertPriority[b.type];
      }
      return (b.updated || '').localeCompare(a.updated || '');
    });

    const totalAdvisorDerivations = Object.values(dmByAdvisor).reduce((a, b) => a + b, 0);
    const commercialComments =
      commentIntents['Precio'] + commentIntents['Información'] + commentIntents['Financiamiento'];
    const totalIntentCount = Object.values(commentIntents).reduce((a, b) => a + b, 0);
    const commercialIntentPct =
      totalIntentCount > 0 ? Number(((commercialComments / totalIntentCount) * 100).toFixed(1)) : 0;
    const responseRateGlobalPct =
      totalUserComments > 0
        ? Number((((totalUserComments - totalUnansweredPublic) / totalUserComments) * 100).toFixed(1))
        : 100;
    const leadResponseRatePct =
      commercialComments > 0
        ? Number((((commercialComments - unansweredLeads.length) / commercialComments) * 100).toFixed(1))
        : 100;

    const payload = {
      fetchedAt: new Date().toISOString(),
      elapsedMs: Date.now() - startedAt,
      comments: {
        totalUserComments,
        totalBrandReplies,
        totalCombined: totalUserComments + totalBrandReplies,
        totalUnansweredPublic,
        responseRateGlobalPct,
        leadResponseRatePct,
        commercialIntentPct,
        intents: commentIntents,
        unansweredLeads,
      },
      dms: {
        totalScanned: dmTotalScanned,
        complete: backfillComplete,
        byMonth: dmByMonth,
        dailySeries,
        byHourVET: dmByHourVET,
        byDowVET: dmByDowVET,
        brandLastCount: dmBrandLast,
        clientLastCount: dmClientLast,
        multiTurnCount: dmMultiTurn,
        multiTurnPct: dmTotalScanned > 0 ? Number(((dmMultiTurn / dmTotalScanned) * 100).toFixed(1)) : 0,
        withPhoneCount: dmWithPhone,
        phoneCapturePct: dmTotalScanned > 0 ? Number(((dmWithPhone / dmTotalScanned) * 100).toFixed(1)) : 0,
        botPausedCount: dmBotPausedCount,
        transmissionMix: {
          mt: dmTransmissionMT,
          at: dmTransmissionAT,
        },
        attentionRatePct:
          dmBrandLast + dmClientLast > 0
            ? Number(((dmBrandLast / (dmBrandLast + dmClientLast)) * 100).toFixed(1))
            : 100,
        totalAdvisorDerivations,
        byAdvisor: dmByAdvisor,
        modelsMentioned: dmModels,
        banksMentioned: bankCounts,
        objections: objectionCounts,
      },
      purchasingPower: {
        declaredCount: sortedBudgets.length,
        median: budgetMedian,
        avg: budgetAvg,
        contadoCount: dmContadoCount,
        buckets: ppBuckets,
      },
      segLeads,
      botAlerts: botAlerts.slice(0, 60),
    };

    await writeCache(payload);
    return NextResponse.json({ ...payload, cached: false }, { headers: NO_CACHE_HEADERS });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Error consultando Meta Intelligence' },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}
