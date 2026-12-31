import { NextResponse } from 'next/server';
import {
  ADVISORS,
  resolveOfficeUserFromRequest,
} from '@/lib/oficina-auth';
import { getLiveInventorySemaphore } from '@/lib/oficina-inventory';
import { getOfficePool } from '@/lib/oficina-db';
import { getLeads } from '@/lib/leadsStorage';

interface LeadRow {
  clientId: string;
  source: 'instagram' | 'web';
  username: string;
  name: string;
  whatsapp: string;
  model: string;
  lender: string;
  initialUsd: number | null;
  preapproved: boolean;
  advisorSlug: string | null;
  status: string;
  lastAt: string;
  snippet: string;
  tags: string[];
}

function extractPhone(text: string): string {
  const m = (text || '').match(/(?:\+?58[\s-]?)?0?(412|414|416|424|426|422)[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}/);
  if (!m) return '';
  const d = m[0].replace(/\D/g, '');
  if (d.startsWith('58') && d.length === 12) return '+' + d;
  if (d.startsWith('0') && d.length === 11) return d;
  if (d.length === 10) return '0' + d;
  return m[0].trim();
}

function buildTags(initialUsd: number | null, lender: string, model: string, text: string): string[] {
  const tags = new Set<string>();
  const t = `${lender} ${model} ${text}`.toLowerCase();
  if (initialUsd && initialUsd > 0) {
    if (initialUsd < 5000) tags.add('lt5k');
    else if (initialUsd <= 8000) tags.add('b5_8');
    else tags.add('gt8k');
  }
  if (/\b(de contado|al contado|contado)\b/.test(t) && !/no.*contado/.test(t)) tags.add('contado');
  if (t.includes('banesco')) tags.add('banesco');
  if (t.includes('provincial')) tags.add('provincial');
  if (t.includes('mercantil')) tags.add('mercantil');
  if (/\b(usd|d[oó]lares|aliad|privad|igf|carvia)\b/.test(t)) tags.add('usd');
  if (t.includes('soluto')) tags.add('soluto');
  if (t.includes('seltos')) tags.add('seltos');
  if (t.includes('picanto') || t.includes('sonet')) tags.add('picanto_sonet');
  if (t.includes('sportage')) tags.add('sportage');
  if (t.includes('tasman')) tags.add('tasman');
  return Array.from(tags);
}

export async function GET(req: Request) {
  try {
  const user = resolveOfficeUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: 'Acceso restringido a cuentas @kiaelmarques.com' }, { status: 401 });
  }

  if (!process.env.DATABASE_URL) {
    return NextResponse.json(
      { error: 'Falta configurar DATABASE_URL en las variables de entorno de Netlify.' },
      { status: 500 },
    );
  }

  const pool = getOfficePool();

  // 1. Muro de Gerencia + Semáforo de Inventario en vivo (en paralelo)
  const [postsRes, liveInventory] = await Promise.all([
    pool.query(
      `SELECT id, author_email, author_name, category, title, body, pinned, created_at
       FROM office_posts
       ORDER BY pinned DESC, created_at DESC
       LIMIT 200`,
    ),
    getLiveInventorySemaphore(),
  ]);

  const basePayload = {
    user,
    posts: postsRes.rows,
    inventory: liveInventory,
    quickLinks: [
      { label: 'Inventario Kia', desc: 'Disponibilidad, precios y proformas', url: 'https://inventario.kiaelmarques.com', badge: 'App' },
      { label: 'Recepción de Unidades', desc: 'Control de gandolas, fotos y novedades', url: 'https://recepcion.kiaelmarques.com', badge: 'App' },
    ],
    advisors: ADVISORS.map((a) => ({ slug: a.slug, name: a.name, url: a.url })),
  };

  // Equipo general (no admin, no asesor) solo recibe el espacio Equipo
  if (user.role === 'team') {
    return NextResponse.json(basePayload);
  }

  // 2. Leads calificados (con teléfono, nombre, presupuesto o asignación)
  const leadsRes = await pool.query(`
    WITH latest_advisor AS (
      SELECT DISTINCT ON (t.client_id)
        t.client_id,
        (regexp_matches(t.text, 'kiaelmarques\\.com/asesor/([a-z0-9-]+)', 'i'))[1] AS bot_advisor
      FROM turns t
      WHERE t.author IN ('agent', 'human')
        AND t.text ~* 'kiaelmarques\\.com/asesor/'
      ORDER BY t.client_id, t.at DESC
    ),
    client_summary AS (
      SELECT
        t.client_id,
        MAX(t.at) AS last_at,
        STRING_AGG(CASE WHEN t.author = 'client' THEN t.text ELSE '' END, ' | ' ORDER BY t.at ASC) AS client_text
      FROM turns t
      GROUP BY t.client_id
    )
    SELECT
      cl.id AS client_id,
      cl.username,
      p.draft,
      cs.last_at,
      cs.client_text,
      COALESCE(oa.advisor_slug, la.bot_advisor) AS advisor_slug,
      COALESCE(oa.status, 'pendiente') AS lead_status
    FROM clients cl
    LEFT JOIN instagram_financing_preferences p ON p.client_id = cl.id
    LEFT JOIN client_summary cs ON cs.client_id = cl.id
    LEFT JOIN latest_advisor la ON la.client_id = cl.id
    LEFT JOIN office_lead_assignments oa ON oa.client_id = cl.id::text
    WHERE LOWER(COALESCE(cl.username, '')) NOT IN ('yorchcroquer', 'manuelpimentel', 'johnnyrc')
      AND (
        NULLIF(TRIM(COALESCE(p.draft->>'whatsapp', '')), '') IS NOT NULL
        OR NULLIF(TRIM(COALESCE(p.draft->>'name', '')), '') IS NOT NULL
        OR (p.draft->>'maxInitialUsd') IS NOT NULL
        OR oa.advisor_slug IS NOT NULL
        OR la.bot_advisor IS NOT NULL
      )
    ORDER BY cs.last_at DESC NULLS LAST
  `);

  const igLeads: LeadRow[] = leadsRes.rows.map((r) => {
    const d = r.draft || {};
    const wa = (d.whatsapp && String(d.whatsapp).trim()) || extractPhone(r.client_text || '');
    const name = (d.name && String(d.name).trim()) || '';
    const model = [d.offer?.model, d.offer?.variant].filter(Boolean).join(' ');
    const lender = (d.lender && String(d.lender).trim()) || '';
    const initialUsd = d.maxInitialUsd && Number(d.maxInitialUsd) > 0 ? Number(d.maxInitialUsd) : null;
    const snippet = (r.client_text || '').replace(/\s+/g, ' ').replace(/(\|\s*){2,}/g, '| ').trim().slice(0, 150);
    return {
      clientId: String(r.client_id),
      source: 'instagram',
      username: r.username || '',
      name,
      whatsapp: wa,
      model,
      lender,
      initialUsd,
      preapproved: d.preapproved === true,
      advisorSlug: r.advisor_slug || null,
      status: r.lead_status || 'pendiente',
      lastAt: r.last_at ? new Date(r.last_at).toISOString() : '',
      snippet,
      tags: ['instagram', ...buildTags(initialUsd, lender, model, snippet)],
    };
  });

  // 2b. Unificar Leads de la Web (/api/leads)
  let webLeads: LeadRow[] = [];
  try {
    const rawWeb = await getLeads();
    webLeads = (rawWeb || []).map((w: any) => {
      const model = w.model_interest || w.vehicle || w.recommended_model || '';
      const lender = w.payment_method || w.financing_bank || '';
      const rawStatus = String(w.status || 'nuevo').toLowerCase();
      const status =
        rawStatus === 'cerrado' || rawStatus === 'vendido' ? 'cerrado'
        : rawStatus === 'en_seguimiento' || rawStatus === 'en_gestion' ? 'en_gestion'
        : rawStatus === 'contactado' ? 'contactado'
        : 'pendiente';
      const snippet = [w.urgency, w.city, w.color_preference, w.notes].filter(Boolean).join(' · ').slice(0, 150) || 'Solicitud desde kiaelmarques.com';
      return {
        clientId: `web:${w.id}`,
        source: 'web' as const,
        username: '',
        name: w.full_name || '',
        whatsapp: w.phone || '',
        model,
        lender,
        initialUsd: null,
        preapproved: false,
        advisorSlug: w.advisor_slug || null,
        status,
        lastAt: w.created_at ? new Date(w.created_at).toISOString() : '',
        snippet,
        tags: ['web', ...buildTags(null, lender, model, snippet)],
      };
    });
  } catch {
    webLeads = [];
  }

  const allLeads: LeadRow[] = [...igLeads, ...webLeads].sort((a, b) => (b.lastAt || '').localeCompare(a.lastAt || ''));

  // Rol ASESOR: SOLO recibe SUS propios leads (cero datos globales, cero Meta Ads)
  if (user.role === 'advisor') {
    const myLeads = allLeads.filter((l) => l.advisorSlug === user.advisorSlug);
    const myAdvisorCard = ADVISORS.find((a) => a.slug === user.advisorSlug) || null;
    return NextResponse.json({
      ...basePayload,
      myAdvisorCard,
      myLeads,
    });
  }

  // Rol ADMIN: recibe todo el centro de mando (CRM + conteos por asesor + salud del bot + Meta Ads)
  const advisorSummary = ADVISORS.map((adv) => {
    const mine = allLeads.filter((l) => l.advisorSlug === adv.slug);
    return {
      slug: adv.slug,
      name: adv.name,
      total: mine.length,
      pendiente: mine.filter((l) => l.status === 'pendiente').length,
      contactado: mine.filter((l) => l.status === 'contactado').length,
      en_gestion: mine.filter((l) => l.status === 'en_gestion').length,
      cerrado: mine.filter((l) => l.status === 'cerrado').length,
    };
  });

  const botRes = await pool.query(`
    SELECT
      COUNT(*) FILTER (WHERE author = 'client') AS client_24h,
      COUNT(*) FILTER (WHERE author = 'agent') AS agent_24h,
      MAX(at) FILTER (WHERE author = 'agent') AS last_agent_at
    FROM turns
    WHERE at > NOW() - INTERVAL '24 hours'
  `);

  // Meta Ads summary (exclusivo Admin — nunca se consulta ni envía para otros roles)
  let metaSummary: {
    spendUsd: number;
    impressions: number;
    reach: number;
    clicks: number;
    leads: number;
    source: string;
  } | null = null;

  try {
    const adAccountId = process.env.META_AD_ACCOUNT_ID;
    const token = process.env.META_ACCESS_TOKEN;
    if (adAccountId && token) {
      const url = `https://graph.facebook.com/v21.0/${adAccountId}/insights?fields=spend,impressions,reach,clicks,actions&date_preset=this_month&access_token=${encodeURIComponent(token)}`;
      const mRes = await fetch(url, { next: { revalidate: 300 } });
      if (mRes.ok) {
        const mJson = await mRes.json();
        const row = mJson.data?.[0];
        if (row) {
          const actions: Array<{ action_type: string; value: string }> = row.actions || [];
          const msgLeads = actions.find((a) => a.action_type === 'onsite_conversion.messaging_conversation_started_7d')?.value
            || actions.find((a) => a.action_type === 'lead')?.value || '0';
          metaSummary = {
            spendUsd: Number(row.spend || 0),
            impressions: Number(row.impressions || 0),
            reach: Number(row.reach || 0),
            clicks: Number(row.clicks || 0),
            leads: Number(msgLeads),
            source: 'Meta Graph API (Mes en curso)',
          };
        }
      }
    }
  } catch {
    metaSummary = null;
  }

  // Métricas del embudo operativo (últimos 7 días desde office_v_funnel_daily)
  let funnelMetrics = {
    assigned7d: 0,
    waShared7d: 0,
    proforma7d: 0,
  };
  try {
    const fRes = await pool.query(`
      SELECT event_type, COALESCE(SUM(unique_leads), 0)::int AS total
      FROM office_v_funnel_daily
      WHERE day_vet >= ((NOW() AT TIME ZONE 'America/Caracas')::date - INTERVAL '7 days')
      GROUP BY event_type
    `);
    for (const r of fRes.rows) {
      if (r.event_type === 'asesor_asignado') funnelMetrics.assigned7d = Number(r.total || 0);
      if (r.event_type === 'whatsapp_compartido') funnelMetrics.waShared7d = Number(r.total || 0);
      if (r.event_type === 'proforma_solicitada') funnelMetrics.proforma7d = Number(r.total || 0);
    }
  } catch {}

  return NextResponse.json({
    ...basePayload,
    allLeads,
    advisorSummary,
    botHealth: {
      client24h: Number(botRes.rows[0]?.client_24h || 0),
      agent24h: Number(botRes.rows[0]?.agent_24h || 0),
      lastAgentAt: botRes.rows[0]?.last_agent_at || null,
    },
    metaSummary,
    funnelMetrics,
  });
  } catch (err: any) {
    console.error('API /api/oficina/overview error:', err);
    return NextResponse.json(
      { error: err?.message || 'Error consultando base de datos en /api/oficina/overview' },
      { status: 500 },
    );
  }
}
