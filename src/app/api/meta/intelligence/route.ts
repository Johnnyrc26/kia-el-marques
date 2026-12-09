import { NextResponse } from 'next/server';
import { getStore } from '@netlify/blobs';

const NO_CACHE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
  Pragma: 'no-cache',
};

const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutos
const BLOB_KEY = 'meta_intelligence_v1';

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

const ADVISOR_KEYWORDS: Record<string, string[]> = {
  'Carlos Arias': ['carlos arias', '4243500312', '424-3500312'],
  'Ricardo Carrasco': ['ricardo carrasco', 'carrasco', '4222027578', '422-2027578'],
  'Heber Ibáñez': ['heber', 'ibañez', 'ibanez'],
  'Gabriel Petit': ['gabriel petit', 'willfreddy', 'petit', '4225422125', '422-5422125'],
  'Eduardo Revollo': ['eduardo revollo', 'revollo', '4225422121', '422-5422121'],
  'Homar Bonilla': ['homar', 'bonilla'],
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
  const TIME_BUDGET_MS = 18000; // Margen seguro para funciones serverless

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
                    uname.toLowerCase() !== 'manuelpimentel' &&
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

    // 3. Escanear DMs de Instagram (conteo, modelos y derivaciones por asesor)
    let dmTotalScanned = 0;
    let dmBrandLast = 0;
    let dmClientLast = 0;
    const dmByMonth: Record<string, number> = {};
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

    let nextUrl: string | null =
      `https://graph.facebook.com/v21.0/${pageId}/conversations?platform=instagram&fields=id,updated_time,messages.limit(8){from,message}&limit=25&access_token=${encodeURIComponent(pageToken)}`;

    let pageCount = 0;
    while (nextUrl && pageCount < 12 && Date.now() - startedAt < TIME_BUDGET_MS) {
      try {
        const dRes: Response = await fetch(nextUrl, { cache: 'no-store' });
        if (!dRes.ok) break;
        const dJson: any = await dRes.json();
        const convs: any[] = Array.isArray(dJson.data) ? dJson.data : [];
        if (convs.length === 0) break;

        for (const c of convs) {
          dmTotalScanned += 1;
          const ut = String(c.updated_time || '');
          const monthKey = ut.slice(0, 7);
          if (monthKey) dmByMonth[monthKey] = (dmByMonth[monthKey] || 0) + 1;

          const msgs: any[] = Array.isArray(c.messages?.data) ? c.messages.data : [];
          if (msgs.length > 0) {
            const lastSender = String(msgs[0]?.from?.username || '').toLowerCase();
            if (lastSender === 'kiaelmarques') dmBrandLast += 1;
            else dmClientLast += 1;
          }

          const allText = msgs.map((m) => String(m.message || '')).join(' ').toLowerCase();
          const brandText = msgs
            .filter((m) => String(m.from?.username || '').toLowerCase() === 'kiaelmarques')
            .map((m) => String(m.message || ''))
            .join(' ')
            .toLowerCase();

          for (const [advName, kws] of Object.entries(ADVISOR_KEYWORDS)) {
            if (kws.some((k) => brandText.includes(k))) {
              dmByAdvisor[advName] = (dmByAdvisor[advName] || 0) + 1;
            }
          }

          for (const [modelName, kws] of Object.entries(MODEL_KEYWORDS)) {
            if (kws.some((k) => allText.includes(k))) {
              dmModels[modelName] = (dmModels[modelName] || 0) + 1;
            }
          }
        }

        pageCount += 1;
        nextUrl = dJson.paging?.next || null;
      } catch {
        break;
      }
    }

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
        brandLastCount: dmBrandLast,
        clientLastCount: dmClientLast,
        attentionRatePct:
          dmBrandLast + dmClientLast > 0
            ? Number(((dmBrandLast / (dmBrandLast + dmClientLast)) * 100).toFixed(1))
            : 100,
        totalAdvisorDerivations,
        byAdvisor: dmByAdvisor,
        modelsMentioned: dmModels,
      },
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
