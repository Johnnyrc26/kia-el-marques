import { NextResponse } from 'next/server';
import { getStore } from '@netlify/blobs';

const NO_CACHE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
  Pragma: 'no-cache',
};

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutos
const BLOB_KEY = 'meta_intelligence_v2';

let memoryCache: { timestamp: number; data: any } | null = null;

function getBlobStore() {
  try {
    return getStore('kia_meta_cache');
  } catch {
    return null;
  }
}

async function readCache(): Promise<{ timestamp: number; data: any } | null> {
  if (memoryCache && Date.now() - memoryCache.timestamp < CACHE_TTL_MS) {
    return memoryCache;
  }
  const store = getBlobStore();
  if (!store) return null;
  try {
    const raw = await store.get(BLOB_KEY, { type: 'json' });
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
    await store.setJSON(BLOB_KEY, entry);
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
  // Fallback for US/international phones
  const intl = userText.match(/\+\d{10,14}/);
  if (intl) return intl[0];
  return '';
}

function extractBudgetUSD(userMessages: string[]): number | null {
  const joined = userMessages.join(' | ');
  // Ignore phone numbers and cedulas before parsing amounts
  const cleaned = joined
    .replace(/(?:\+?58[\s.-]?|0)?(?:412|414|416|422|424|426|212)[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}/g, ' ')
    .replace(/\b(?:c\.?i\.?|cedula|cédula|rif|v-?)\s*[:.-]?\s*\d[\d.]{5,9}\b/gi, ' ')
    .replace(/\b202[4-8]\b/g, ' ');

  const candidates: number[] = [];

  // Pattern 1: "$5,000", "$5.000", "5.000$", "5000 usd", "5000 dolares", "5,000$"
  const p1 = /(?:\$\s*|usd\s*)(\d{1,2}[.,]\d{3}|\d{4,5})\b|\b(\d{1,2}[.,]\d{3}|\d{4,5})\s*(?:\$|usd|d[oó]lares?|dolares?)/gi;
  let m: RegExpExecArray | null;
  while ((m = p1.exec(cleaned)) !== null) {
    const raw = (m[1] || m[2] || '').replace(/[.,]/g, '');
    const n = Number(raw);
    if (n >= 500 && n <= 80000) candidates.push(n);
  }

  // Pattern 2: "5k", "5.5k", "5 mil", "6 mil dólares"
  const p2 = /\b(\d{1,2}(?:[.,]\d)?)\s*(?:k\b|mil\b)/gi;
  while ((m = p2.exec(cleaned)) !== null) {
    const raw = (m[1] || '').replace(',', '.');
    const n = Math.round(Number(raw) * 1000);
    if (n >= 500 && n <= 80000) candidates.push(n);
  }

  // Pattern 3: Standalone 4-5 digit number in a short message like "3000" or "Tengo 6000" or "inicial 7000"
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
  // Prefer the most recent / highest realistic down-payment mention
  return candidates[candidates.length - 1];
}

function extractName(userMessages: string[], fromName?: string): string {
  // 1. Explicit "Me llamo X", "Mi nombre es X", "Soy X"
  const nonNameWords = /^(de|en|un|una|el|la|los|las|con|para|por|del|al|que|si|sí|no|hola|buenas|buenos|dias|días|tardes|noches|quiero|busco|tengo|cliente|interesado|interesada|empresa|persona|natural|juridica|jurídica|soluto|seltos|sonet|picanto|tasman|banesco|provincial|mercantil|financiamiento|contado|automatico|automático|sincronico|sincrónico)$/i;

  for (const msg of userMessages) {
    const explicit = msg.match(/(?:me llamo|mi nombre es|nombre\s*[:\-])\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+){0,2})/i);
    if (explicit && explicit[1]) {
      const cand = explicit[1].trim();
      const firstWord = cand.split(/\s+/)[0];
      if (!nonNameWords.test(firstWord) && cand.length >= 3) return toTitleCase(cand);
    }
    // Name paired directly with a phone number in same message (e.g. "Pedro Suárez 04242260702")
    const withPhone = msg.match(/([A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2,}(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2,}){1,2})\s*[,.\-\n]*\s*(?:\+?58|0)?(?:412|414|416|422|424|426)/);
    if (withPhone && withPhone[1]) {
      const cand = withPhone[1].trim();
      const words = cand.split(/\s+/);
      if (words.every((w) => !nonNameWords.test(w))) return toTitleCase(cand);
    }
  }

  // 2. Fallback to Instagram Graph API profile name if available
  if (fromName && fromName.trim().length >= 2 && fromName.trim().toLowerCase() !== 'instagram user') {
    return fromName.trim();
  }
  return '';
}

function toTitleCase(str: string): string {
  return str
    .split(/\s+/)
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ''))
    .join(' ');
}

function getCaracasDateParts(iso: string): { dayKey: string; hour: number; dow: number } | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  // Caracas is UTC-4 (no DST)
  const vetMs = d.getTime() - 4 * 3600 * 1000;
  const vet = new Date(vetMs);
  const yyyy = vet.getUTCFullYear();
  const mm = String(vet.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(vet.getUTCDate()).padStart(2, '0');
  return {
    dayKey: `${yyyy}-${mm}-${dd}`,
    hour: vet.getUTCHours(),
    dow: vet.getUTCDay(), // 0=Dom .. 6=Sab
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const authHeader = request.headers.get('authorization') || searchParams.get('adminKey');
  const expectedPassword = process.env.ADMIN_PASSWORD || 'kia2026';

  if (authHeader !== expectedPassword && authHeader !== `Bearer ${expectedPassword}`) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401, headers: NO_CACHE_HEADERS });
  }

  const forceRefresh = searchParams.get('refresh') === 'true';
  if (!forceRefresh) {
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
  const TIME_BUDGET_MS = 19000; // Margen seguro para funciones serverless Netlify

  try {
    // 1. Obtener Page Access Token para leer DMs de Instagram
    let pageToken = token;
    try {
      const pRes = await fetch(
        `https://graph.facebook.com/v21.0/${pageId}?fields=access_token&access_token=${encodeURIComponent(token)}`,
        { cache: 'no-store' }
      );
      if (pRes.ok) {
        const pJson = await pRes.json();
        if (pJson.access_token) pageToken = pJson.access_token;
      }
    } catch {}

    // 2. Comentarios de las publicaciones (en paralelo por lotes)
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

    const mediaRes = await fetch(
      `https://graph.facebook.com/v21.0/${igId}/media?fields=id,caption,timestamp,comments_count&limit=30&access_token=${encodeURIComponent(token)}`,
      { cache: 'no-store' }
    );
    if (mediaRes.ok) {
      const mediaJson = await mediaRes.json();
      const posts: any[] = Array.isArray(mediaJson.data) ? mediaJson.data : [];
      const postsWithComments = posts.filter((p) => Number(p.comments_count || 0) > 0);

      await Promise.all(
        postsWithComments.map(async (p) => {
          try {
            const cRes = await fetch(
              `https://graph.facebook.com/v21.0/${p.id}/comments?fields=id,text,username,timestamp,replies{id,username,text}&limit=100&access_token=${encodeURIComponent(token)}`,
              { cache: 'no-store' }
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

    // 3. Escanear DMs de Instagram (conteo, modelos, asesores, CRM por tópicos, poder adquisitivo, alertas en vivo, mapa horario)
    let dmTotalScanned = 0;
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
    const dmByDowVET: number[] = Array(7).fill(0); // 0=Dom .. 6=Sab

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

    const segLeads: SegmentedIgLead[] = [];
    const botAlerts: BotAlertItem[] = [];
    const declaredBudgets: number[] = [];
    const ppBuckets = {
      lt5k: 0,
      b5_8: 0,
      b8_12: 0,
      gt12: 0,
    };

    let nextUrl: string | null =
      `https://graph.facebook.com/v21.0/${pageId}/conversations?platform=instagram&fields=id,updated_time,participants{username,name},messages.limit(12){from,message,created_time}&limit=25&access_token=${encodeURIComponent(pageToken)}`;

    let pageCount = 0;
    const nowMs = Date.now();
    const recent48hMs = 48 * 3600 * 1000;
    const recent7dMs = 7 * 24 * 3600 * 1000;

    while (nextUrl && pageCount < 16 && Date.now() - startedAt < TIME_BUDGET_MS) {
      try {
        const dRes: Response = await fetch(nextUrl, { cache: 'no-store' });
        if (!dRes.ok) break;
        const dJson: any = await dRes.json();
        const convs: any[] = Array.isArray(dJson.data) ? dJson.data : [];
        if (convs.length === 0) break;

        for (const c of convs) {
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

          // Excluir cuentas de prueba y propia cuenta
          if (!username || EXCLUDED_ACCOUNTS.has(unameLower)) {
            continue;
          }

          dmTotalScanned += 1;
          const ut = String(c.updated_time || '');
          const utMs = ut ? new Date(ut).getTime() : 0;
          const monthKey = ut.slice(0, 7);
          if (monthKey) dmByMonth[monthKey] = (dmByMonth[monthKey] || 0) + 1;

          const vetParts = getCaracasDateParts(ut);
          if (vetParts) {
            dmByDay[vetParts.dayKey] = (dmByDay[vetParts.dayKey] || 0) + 1;
            dmByHourVET[vetParts.hour] += 1;
            dmByDowVET[vetParts.dow] += 1;
          }

          if (msgs.length >= 2 && userMsgsObj.length >= 2) {
            dmMultiTurn += 1;
          }

          let lastFrom: 'brand' | 'user' = 'brand';
          if (msgs.length > 0) {
            const lastSender = String(msgs[0]?.from?.username || '').toLowerCase();
            if (lastSender === 'kiaelmarques') {
              dmBrandLast += 1;
              lastFrom = 'brand';
            } else {
              dmClientLast += 1;
              lastFrom = 'user';
            }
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
          const lastMsgText = String(msgs[0]?.message || '').trim();

          // Detectar asesor derivado
          let advisorAssigned: string | null = null;
          for (const [advName, kws] of Object.entries(ADVISOR_KEYWORDS)) {
            if (kws.some((k) => brandText.includes(k))) {
              dmByAdvisor[advName] = (dmByAdvisor[advName] || 0) + 1;
              advisorAssigned = advName;
            }
          }

          // Detectar modelos
          for (const [modelName, kws] of Object.entries(MODEL_KEYWORDS)) {
            if (kws.some((k) => allText.includes(k))) {
              dmModels[modelName] = (dmModels[modelName] || 0) + 1;
            }
          }

          // Mix MT vs AT
          const mentionsAT = /\b(autom[aá]tic[oa]|at|caja autom[aá]tica)\b/i.test(userTextLower);
          const mentionsMT = /\b(sincr[oó]nic[oa]|mt|manual|est[aá]ndar)\b/i.test(userTextLower);
          if (mentionsAT) dmTransmissionAT += 1;
          if (mentionsMT) dmTransmissionMT += 1;

          // Teléfono, presupuesto, nombre y contado
          const phone = extractPhone(userTextsChrono.join(' '));
          const amt = extractBudgetUSD(userTextsChrono);
          const name = extractName(userTextsChrono, otherParticipant?.name || userMsgsObj[0]?.from?.name);
          const isContado = /\b(de contado|al contado|en efectivo|pago total|pago completo|sin financiamiento|sin cr[eé]dito)\b/i.test(userTextLower);

          if (phone) dmWithPhone += 1;
          if (isContado) dmContadoCount += 1;
          if (amt !== null) {
            declaredBudgets.push(amt);
            if (amt < 5000) ppBuckets.lt5k += 1;
            else if (amt <= 8000) ppBuckets.b5_8 += 1;
            else if (amt <= 12000) ppBuckets.b8_12 += 1;
            else ppBuckets.gt12 += 1;
          }

          // Detectar si el bot quedó pausado / esperando confirmación
          const isBotPaused =
            lastFrom === 'brand' &&
            /sigo pendiente de confirmarte|d[eé]jame confirmarlo|dame un momento para confirmar|confirmar el precio con el equipo|pendiente de confirmarte/i.test(
              lastBrandMsg
            );
          if (isBotPaused) dmBotPausedCount += 1;

          // Construir tags de tópico para el CRM IG
          const tags: string[] = [];
          if (amt !== null) {
            if (amt < 5000) tags.push('lt5k');
            else if (amt <= 8000) tags.push('b5_8');
            else tags.push('gt8k');
          }
          if (isContado) tags.push('contado');
          if (/banesco|credicarro/.test(allText)) tags.push('banesco');
          if (/provincial|bbva/.test(allText)) tags.push('provincial');
          if (/mercantil/.test(allText)) tags.push('mercantil');
          if (/financiera|aliad[ao]|d[oó]lares|usd|privada/.test(userTextLower)) tags.push('usd');
          if (/soluto/.test(allText)) tags.push('soluto');
          if (/seltos|selto/.test(allText)) tags.push('seltos');
          if (/picanto|sonet/.test(allText)) tags.push('picanto_sonet');
          if (/tasman|pickup|4x4/.test(allText)) tags.push('tasman');
          if (mentionsAT) tags.push('at');

          const snippet = userTextsChrono.join(' · ').slice(0, 180);

          // Incluir en segLeads si dejó teléfono, monto, contado, o nombre+interés claro
          if (phone || amt !== null || isContado) {
            segLeads.push({
              id: c.id,
              username,
              name,
              phone,
              amt,
              tags,
              updated: ut,
              snippet,
              advisorAssigned,
              msgCount: msgs.length,
              lastFrom,
              botPaused: isBotPaused,
            });
          }

          // Generar alertas operativas en vivo (solo conversaciones recientes)
          const isRecent48h = utMs > 0 && nowMs - utMs <= recent48hMs;
          const isRecent7d = utMs > 0 && nowMs - utMs <= recent7dMs;

          if (isRecent48h && lastFrom === 'user' && lastMsgText.length >= 2) {
            botAlerts.push({
              id: `unans_${c.id}`,
              username,
              name,
              phone,
              amt,
              updated: ut,
              type: 'unanswered',
              reason: 'Cliente escribió de último sin respuesta aún',
              lastMessage: lastMsgText.slice(0, 140),
              tags,
            });
          } else if (isRecent7d && isBotPaused) {
            botAlerts.push({
              id: `paused_${c.id}`,
              username,
              name,
              phone,
              amt,
              updated: ut,
              type: 'bot_paused',
              reason: 'Bot dejó consulta en espera de confirmación humana',
              lastMessage: lastMsgText.slice(0, 140),
              tags,
            });
          } else if (isRecent7d && ((amt !== null && amt >= 8000) || isContado)) {
            botAlerts.push({
              id: `vip_${c.id}`,
              username,
              name,
              phone,
              amt,
              updated: ut,
              type: 'vip_ready',
              reason: isContado
                ? 'Interés De Contado (cierre rápido)'
                : `Presupuesto VIP declarado ($${amt?.toLocaleString('en-US')})`,
              lastMessage: snippet.slice(0, 140),
              tags,
            });
          } else if (isRecent7d && phone) {
            botAlerts.push({
              id: `phone_${c.id}`,
              username,
              name,
              phone,
              amt,
              updated: ut,
              type: 'hot_phone',
              reason: 'Lead reciente con WhatsApp capturado listo para asesor',
              lastMessage: snippet.slice(0, 140),
              tags,
            });
          }
        }

        pageCount += 1;
        nextUrl = dJson.paging?.next || null;
      } catch {
        break;
      }
    }

    // Calcular mediana y promedio de poder adquisitivo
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

    // Serie diaria ordenada (últimos 14 días escaneados)
    const dailySeries = Object.entries(dmByDay)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-14)
      .map(([date, count]) => ({ date, count }));

    // Ordenar alertas: primero unanswered, luego bot_paused, luego vip_ready, luego hot_phone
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
        complete: !nextUrl,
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
