'use client';

import React, { useMemo } from 'react';
import {
  Activity,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  TrendingUp,
  Users,
  MessageCircle,
  DollarSign,
  Globe,
  MapPin,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { LeadSubmission } from '@/types';
import { OFFICIAL_CLARITY_BENCHMARK } from '@/data/clarityBenchmark';

interface SaludDigitalViewProps {
  leads: LeadSubmission[];
  metaData: any;
  metaIntel: any;
  metaIntelLoading: boolean;
  clarityData: any;
  onRefreshAll: () => void;
  loading: boolean;
}

const ADVISOR_LIST = [
  'Carlos Arias',
  'Ricardo Carrasco',
  'Heber Ibáñez',
  'Gabriel Petit',
  'Eduardo Revollo',
  'Homar Bonilla',
];

function normalizeAdvisorName(name?: string | null): string {
  const s = (name || '').trim().toLowerCase();
  if (s.includes('carlos')) return 'Carlos Arias';
  if (s.includes('ricardo')) return 'Ricardo Carrasco';
  if (s.includes('heber')) return 'Heber Ibáñez';
  if (s.includes('gabriel') || s.includes('petit')) return 'Gabriel Petit';
  if (s.includes('eduardo') || s.includes('revollo')) return 'Eduardo Revollo';
  if (s.includes('homar') || s.includes('bonilla')) return 'Homar Bonilla';
  return name || 'Showroom General';
}

export function SaludDigitalView({
  leads,
  metaData,
  metaIntel,
  metaIntelLoading,
  clarityData,
  onRefreshAll,
  loading,
}: SaludDigitalViewProps) {
  const adAccount = metaData?.adAccount;
  const spendUSD: number = Number(adAccount?.amountSpent || 0);
  const linkClicks: number = Number(metaData?.crossChannelSummary?.linkClicksToWebsite || 0);
  const adReach: number = Number(metaData?.crossChannelSummary?.adReach || 0);
  const cpcUSD: number = linkClicks > 0 ? spendUSD / linkClicks : 0;
  const accountStatus: number = Number(adAccount?.accountStatus ?? 1);
  const balanceUSD: number = Number(adAccount?.balance || 0);
  const breakdowns = adAccount?.breakdowns || { region: [], ageGender: [], placement: [], device: [] };

  const claritySummary = clarityData?.summary || clarityData?.benchmark?.summary || OFFICIAL_CLARITY_BENCHMARK.summary;
  const claritySessions = Number(claritySummary?.totalSessions || 5136);
  const clarityLcp = clarityData?.coreWebVitals?.lcp || OFFICIAL_CLARITY_BENCHMARK.coreWebVitals.lcp;
  const clarityScore = clarityData?.coreWebVitals?.score || OFFICIAL_CLARITY_BENCHMARK.coreWebVitals.score;

  const dmTotal = Number(metaIntel?.dms?.totalScanned || 0);
  const dmAttentionPct = Number(metaIntel?.dms?.attentionRatePct || 0);
  const dmByAdvisor: Record<string, number> = metaIntel?.dms?.byAdvisor || {};
  const dmModels: Record<string, number> = metaIntel?.dms?.modelsMentioned || {};
  const commentLeadRate = Number(metaIntel?.comments?.leadResponseRatePct ?? 0);
  const commentGlobalRate = Number(metaIntel?.comments?.responseRateGlobalPct ?? 0);
  const commentIntentPct = Number(metaIntel?.comments?.commercialIntentPct ?? 0);
  const totalUserComments = Number(metaIntel?.comments?.totalUserComments ?? 0);
  const unansweredLeads: any[] = Array.isArray(metaIntel?.comments?.unansweredLeads)
    ? metaIntel.comments.unansweredLeads
    : [];

  // Leads CRM Web stats
  const totalLeadsWeb = leads.length;
  const leadsEnSeguimiento = leads.filter((l) => (l.status || 'nuevo') !== 'nuevo').length;
  const leadsFinanciamiento = leads.filter(
    (l) => l.financing_interest && !l.financing_interest.toLowerCase().includes('contado')
  ).length;
  const finWebPct = totalLeadsWeb > 0 ? (leadsFinanciamiento / totalLeadsWeb) * 100 : 0;
  const leadsInmediatos = leads.filter((l) => (l.timeline || '').toLowerCase().includes('inmediato')).length;

  const totalDirectContacts = totalLeadsWeb + dmTotal;
  const costPerContact = totalDirectContacts > 0 ? spendUSD / totalDirectContacts : 0;
  const costPerWebLead = totalLeadsWeb > 0 ? spendUSD / totalLeadsWeb : 0;

  // Gran Caracas % from live ad breakdowns
  const ccsSpend = (breakdowns.region || [])
    .filter((r: any) => /caracas|distrito capital|miranda/i.test(r.region))
    .reduce((acc: number, r: any) => acc + Number(r.spend || 0), 0);
  const ccsPct = spendUSD > 0 && ccsSpend > 0 ? (ccsSpend / spendUSD) * 100 : null;

  // Combined advisor table (Web + IG DM)
  const advisorRows = useMemo(() => {
    const webMap: Record<string, number> = {};
    for (const l of leads) {
      const n = normalizeAdvisorName(l.advisor_name);
      webMap[n] = (webMap[n] || 0) + 1;
    }
    const rows = ADVISOR_LIST.map((name) => {
      const web = webMap[name] || 0;
      const dm = Number(dmByAdvisor[name] || 0);
      return { name, web, dm, total: web + dm };
    });
    const grandTotal = rows.reduce((a, b) => a + b.total, 0) || 1;
    return rows
      .map((r) => ({ ...r, pct: (r.total / grandTotal) * 100 }))
      .sort((a, b) => b.total - a.total);
  }, [leads, dmByAdvisor]);

  const minDmAdvisor = advisorRows.reduce((min, r) => (r.dm < min.dm ? r : min), advisorRows[0] || { name: '-', dm: 0 });
  const maxDmAdvisor = advisorRows.reduce((max, r) => (r.dm > max.dm ? r : max), advisorRows[0] || { name: '-', dm: 0 });
  const dmImbalanced = dmTotal > 20 && maxDmAdvisor.dm - minDmAdvisor.dm >= 15;

  // Dynamic Traffic-Light Scorecard
  const indicators = useMemo(() => {
    const list: Array<{
      status: 'ok' | 'warn' | 'crit';
      name: string;
      value: string;
      target: string;
      tip: string;
    }> = [
      {
        status: cpcUSD > 0 && cpcUSD <= 0.1 ? 'ok' : cpcUSD > 0 ? 'warn' : 'warn',
        name: 'Costo por Clic en Meta (CPC)',
        value: cpcUSD > 0 ? `$${cpcUSD.toFixed(3)}` : 'N/D',
        target: '< $0.10',
        tip: 'Eficiencia creativa sobresaliente. Mantener Reels cortos (15–30s) como formato principal.',
      },
      {
        status: totalLeadsWeb > 0 && leadsEnSeguimiento === totalLeadsWeb ? 'ok' : 'warn',
        name: 'Seguimiento CRM Web',
        value: `${leadsEnSeguimiento} / ${totalLeadsWeb} (${totalLeadsWeb > 0 ? Math.round((leadsEnSeguimiento / totalLeadsWeb) * 100) : 0}%)`,
        target: '100%',
        tip:
          leadsEnSeguimiento === totalLeadsWeb
            ? 'Todos los prospectos web están asignados y en seguimiento.'
            : 'Hay prospectos en estado Nuevo pendientes por actualizar.',
      },
      {
        status: commentLeadRate >= 90 ? 'ok' : commentLeadRate >= 75 ? 'warn' : 'crit',
        name: 'Atención Leads en Comentarios',
        value: metaIntel ? `${commentLeadRate.toFixed(1)}% (${commentGlobalRate.toFixed(1)}% global)` : 'Cargando...',
        target: '> 90%',
        tip:
          unansweredLeads.length === 0
            ? 'Excelente cobertura en comentarios con intención comercial.'
            : `Hay ${unansweredLeads.length} lead(s) en comentarios esperando respuesta pública.`,
      },
      {
        status: dmAttentionPct >= 88 ? 'ok' : dmTotal === 0 ? 'warn' : 'warn',
        name: 'Atención en Instagram DM',
        value: metaIntel ? `${dmAttentionPct.toFixed(1)}% (${dmTotal} chats)` : 'Cargando...',
        target: '> 90%',
        tip: 'Mantener respuesta rápida (< 15 min) y auditar respuestas automáticas para evitar cruces de modelo.',
      },
      {
        status: dmImbalanced ? 'warn' : 'ok',
        name: 'Equilibrio de Rotación DM por Asesor',
        value: metaIntel ? `Rango: ${minDmAdvisor.dm} a ${maxDmAdvisor.dm} DMs` : 'Cargando...',
        target: 'Equitativo',
        tip: dmImbalanced
          ? `${minDmAdvisor.name} tiene solo ${minDmAdvisor.dm} DMs frente a ${maxDmAdvisor.dm} de ${maxDmAdvisor.name}. Revisar regla de reparto en Instagram.`
          : 'Distribución balanceada entre asesores en Instagram DM.',
      },
      {
        status: ccsPct !== null && ccsPct < 75 ? 'warn' : 'ok',
        name: 'Concentración Geográfica (Gran Caracas)',
        value: ccsPct !== null ? `${ccsPct.toFixed(1)}% Caracas` : 'N/D',
        target: '> 85%',
        tip:
          ccsPct !== null && ccsPct < 75
            ? `${(100 - ccsPct).toFixed(1)}% del presupuesto se gastó fuera de Caracas. Acotar pines a Gran Caracas.`
            : 'Buena concentración geográfica en el área del concesionario.',
      },
      {
        status: clarityScore >= 85 ? 'ok' : 'warn',
        name: 'Core Web Vitals (Clarity)',
        value: `${clarityScore}/100 · LCP ${clarityLcp}`,
        target: '> 85 · LCP < 1.8s',
        tip: 'Optimizaciones de AVIF/WebP y fuentes desplegadas; monitorear baja de LCP en próximos días.',
      },
      {
        status: accountStatus !== 1 || balanceUSD > 0 ? 'crit' : 'ok',
        name: 'Estado de Facturación Meta Ads',
        value: accountStatus !== 1 || balanceUSD > 0 ? `Saldo $${balanceUSD.toFixed(2)} (Gracia)` : 'Al día',
        target: 'Activa / Al día',
        tip:
          accountStatus !== 1 || balanceUSD > 0
            ? 'Regularizar método de pago/tarjeta en Meta Ads para reactivar pauta.'
            : 'Cuenta publicitaria saludable y lista para entregar anuncios.',
      },
      {
        status: finWebPct >= 70 ? 'crit' : 'ok',
        name: 'Demanda de Crédito vs. Pauta',
        value: `${finWebPct.toFixed(1)}% pide crédito`,
        target: 'Ads de Crédito',
        tip: 'Lanzar campañas dedicadas a Banesco CrediCarro (70%) y BBVA Provincial (90%) con objetivo Mensajes (Click-to-DM).',
      },
    ];
    return list;
  }, [
    cpcUSD,
    totalLeadsWeb,
    leadsEnSeguimiento,
    commentLeadRate,
    commentGlobalRate,
    metaIntel,
    unansweredLeads.length,
    dmAttentionPct,
    dmTotal,
    dmImbalanced,
    minDmAdvisor,
    maxDmAdvisor,
    ccsPct,
    clarityScore,
    clarityLcp,
    accountStatus,
    balanceUSD,
    finWebPct,
  ]);

  const okCount = indicators.filter((i) => i.status === 'ok').length;
  const warnCount = indicators.filter((i) => i.status === 'warn').length;
  const critCount = indicators.filter((i) => i.status === 'crit').length;
  const healthScore = Math.round(((okCount * 1 + warnCount * 0.55) / indicators.length) * 100);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header Banner */}
      <div
        style={{
          background: '#0A192F',
          color: '#ffffff',
          borderRadius: '14px',
          padding: '24px 28px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <Activity size={16} color="#34d399" />
            <span style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#6ee7b7' }}>
              Inteligencia En Vivo · Meta + Clarity + CRM Web
            </span>
          </div>
          <h2 style={{ fontSize: '22px', fontWeight: 800, margin: 0, letterSpacing: '-0.02em' }}>
            Salud Digital, Embudo Unificado &amp; Reparto Real por Asesor
          </h2>
          <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.75)', margin: '4px 0 0 0' }}>
            Cruce automático en vivo entre pauta de Meta Ads, DMs/Comentarios de @kiaelmarques, Microsoft Clarity y los {totalLeadsWeb} leads del sitio web.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefreshAll}
          disabled={loading || metaIntelLoading}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            background: '#ffffff',
            color: '#0A192F',
            border: 'none',
            borderRadius: '8px',
            padding: '10px 16px',
            fontWeight: 700,
            fontSize: '13px',
            cursor: 'pointer',
          }}
        >
          <RefreshCw size={15} className={loading || metaIntelLoading ? 'animate-spin' : ''} />
          {metaIntelLoading ? 'Escaneando DMs...' : 'Sincronizar Todo'}
        </button>
      </div>

      {/* Top KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '12px', padding: '18px' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#15803d', marginBottom: '6px' }}>
            Índice de Salud Digital
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#0A192F' }}>{healthScore} / 100</div>
          <div style={{ fontSize: '12px', color: '#166534', marginTop: '4px' }}>
            {okCount} óptimos · {warnCount} mejorables · {critCount} críticos
          </div>
        </div>

        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '6px' }}>
            Contactos Directos Totales
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#0A192F' }}>{totalDirectContacts}</div>
          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
            {totalLeadsWeb} leads web + {dmTotal} chats IG DM
          </div>
        </div>

        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '6px' }}>
            Costo Real por Contacto
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#0A192F' }}>
            {costPerContact > 0 ? `$${costPerContact.toFixed(2)}` : '—'}
          </div>
          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
            ${costPerWebLead.toFixed(2)} / lead web · ${spendUSD.toFixed(2)} pauta
          </div>
        </div>

        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '6px' }}>
            Intención de Compra Real
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#0A192F' }}>{finWebPct.toFixed(0)}% Crédito</div>
          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
            {leadsInmediatos} leads quieren comprar este mes
          </div>
        </div>
      </div>

      {/* Semáforo de Salud */}
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '22px 24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
            Semáforo de Indicadores Clave (Calculado En Vivo)
          </h3>
          <span style={{ fontSize: '12px', color: '#64748b' }}>
            Se actualiza automáticamente al sincronizar Meta, Clarity y CRM
          </span>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #e2e8f0', color: '#64748b', fontSize: '11px', textTransform: 'uppercase' }}>
                <th style={{ textAlign: 'left', padding: '10px 8px' }}>Estado</th>
                <th style={{ textAlign: 'left', padding: '10px 8px' }}>Indicador</th>
                <th style={{ textAlign: 'right', padding: '10px 8px' }}>Actual</th>
                <th style={{ textAlign: 'right', padding: '10px 8px' }}>Meta</th>
                <th style={{ textAlign: 'left', padding: '10px 8px' }}>Tip / Acción Recomendada</th>
              </tr>
            </thead>
            <tbody>
              {indicators.map((ind, idx) => {
                const pillStyle =
                  ind.status === 'ok'
                    ? { bg: '#ecfdf5', fg: '#047857', label: 'Óptimo' }
                    : ind.status === 'warn'
                    ? { bg: '#fffbeb', fg: '#b45309', label: 'Mejorable' }
                    : { bg: '#fef2f2', fg: '#b91c1c', label: 'Crítico' };
                return (
                  <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>
                      <span
                        style={{
                          background: pillStyle.bg,
                          color: pillStyle.fg,
                          padding: '3px 9px',
                          borderRadius: '999px',
                          fontSize: '11.5px',
                          fontWeight: 700,
                        }}
                      >
                        ● {pillStyle.label}
                      </span>
                    </td>
                    <td style={{ padding: '10px 8px', fontWeight: 700, color: '#0f172a' }}>{ind.name}</td>
                    <td style={{ padding: '10px 8px', textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>{ind.value}</td>
                    <td style={{ padding: '10px 8px', textAlign: 'right', color: '#64748b', whiteSpace: 'nowrap' }}>{ind.target}</td>
                    <td style={{ padding: '10px 8px', color: '#334155' }}>{ind.tip}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Asignación Real por Asesor (Web + IG DM) & Modelos en DM */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '18px' }}>
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '22px 24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Users size={16} /> Asignación Real por Asesor (Web + IG DM)
            </h3>
            <span style={{ fontSize: '12px', color: '#64748b' }}>
              {totalLeadsWeb} web + {metaIntel?.dms?.totalAdvisorDerivations || 0} DM
            </span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e2e8f0', color: '#64748b', fontSize: '11px', textTransform: 'uppercase' }}>
                  <th style={{ textAlign: 'left', padding: '8px' }}>Asesor</th>
                  <th style={{ textAlign: 'right', padding: '8px' }}>Web</th>
                  <th style={{ textAlign: 'right', padding: '8px' }}>IG DM</th>
                  <th style={{ textAlign: 'right', padding: '8px' }}>Total</th>
                  <th style={{ textAlign: 'right', padding: '8px' }}>%</th>
                </tr>
              </thead>
              <tbody>
                {advisorRows.map((r) => (
                  <tr key={r.name} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '9px 8px', fontWeight: 700, color: '#0f172a' }}>{r.name}</td>
                    <td style={{ padding: '9px 8px', textAlign: 'right' }}>{r.web}</td>
                    <td style={{ padding: '9px 8px', textAlign: 'right', fontWeight: 700 }}>{r.dm}</td>
                    <td style={{ padding: '9px 8px', textAlign: 'right', fontWeight: 800, color: '#0A192F' }}>{r.total}</td>
                    <td style={{ padding: '9px 8px', textAlign: 'right', color: '#64748b' }}>{r.pct.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Segmentación Real de Pauta (Región + Dispositivo) */}
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '22px 24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <MapPin size={16} /> Distribución de Pauta por Estado (En Vivo)
            </h3>
            {ccsPct !== null && (
              <span style={{ fontSize: '12px', fontWeight: 700, color: ccsPct < 75 ? '#b45309' : '#047857' }}>
                Caracas: {ccsPct.toFixed(1)}%
              </span>
            )}
          </div>
          {breakdowns.region?.length > 0 ? (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #e2e8f0', color: '#64748b', fontSize: '11px', textTransform: 'uppercase' }}>
                    <th style={{ textAlign: 'left', padding: '8px' }}>Estado</th>
                    <th style={{ textAlign: 'right', padding: '8px' }}>Gasto</th>
                    <th style={{ textAlign: 'right', padding: '8px' }}>Alcance</th>
                    <th style={{ textAlign: 'right', padding: '8px' }}>Clics</th>
                  </tr>
                </thead>
                <tbody>
                  {breakdowns.region.slice(0, 6).map((reg: any) => (
                    <tr key={reg.region} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '8px', fontWeight: 600 }}>{reg.region}</td>
                      <td style={{ padding: '8px', textAlign: 'right', fontWeight: 700 }}>${Number(reg.spend).toFixed(2)}</td>
                      <td style={{ padding: '8px', textAlign: 'right' }}>{Number(reg.reach).toLocaleString()}</td>
                      <td style={{ padding: '8px', textAlign: 'right' }}>{Number(reg.clicks).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p style={{ fontSize: '13px', color: '#64748b' }}>Sincroniza Meta para ver el desglose geográfico en vivo.</p>
          )}
        </div>
      </div>

      {/* Comentarios pendientes si existen */}
      {unansweredLeads.length > 0 && (
        <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '12px', padding: '18px 22px' }}>
          <h4 style={{ fontSize: '14px', fontWeight: 800, color: '#92400e', margin: '0 0 8px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={16} /> {unansweredLeads.length} Lead(s) en Comentarios de Instagram sin Respuesta Pública
          </h4>
          <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', color: '#78350f' }}>
            {unansweredLeads.slice(0, 6).map((u: any) => (
              <li key={u.id} style={{ marginBottom: '4px' }}>
                <strong>@{u.username}</strong> ({u.date}): &ldquo;{u.text}&rdquo;
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
