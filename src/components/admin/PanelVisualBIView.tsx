'use client';

import React, { useMemo } from 'react';
import {
  RefreshCw,
  TrendingUp,
  Users,
  MessageCircle,
  DollarSign,
  Target,
  Activity,
  Clock,
  Award,
  Layers,
  Zap,
  BarChart3,
  ShieldCheck,
} from 'lucide-react';
import { LeadSubmission } from '@/types';

interface PanelVisualBIViewProps {
  leads: LeadSubmission[];
  metaData: any | null;
  metaIntel: any | null;
  clarityData: any | null;
  loading: boolean;
  onRefresh: () => void;
  onNavigateTab?: (tab: any) => void;
}

const fmtNum = (n: number) => Math.round(n || 0).toLocaleString('en-US');
const fmtUSD = (n: number, dec = 2) =>
  '$' + (Number.isFinite(n) ? n : 0).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });

export function PanelVisualBIView({
  leads,
  metaData,
  metaIntel,
  clarityData,
  loading,
  onRefresh,
  onNavigateTab,
}: PanelVisualBIViewProps) {
  // === 1. Métricas base en vivo ===
  const metrics = useMemo(() => {
    const campaigns: any[] = metaData?.adAccount?.campaigns || metaData?.campaigns || [];
    const totalSpend = Number(
      metaData?.adAccount?.amountSpent ||
        metaData?.ads?.totalSpend ||
        campaigns.reduce((s, c) => s + Number(c.amountSpent || 0), 0)
    );
    const totalImpressions = campaigns.reduce((s, c) => s + Number(c.views || 0), 0);
    const totalReach = campaigns.reduce((s, c) => s + Number(c.viewers || 0), 0);
    const totalLinkClicks = campaigns.reduce((s, c) => s + Number(c.resultCount || 0), 0);
    const totalAdChats = campaigns.reduce((s, c) => s + Number(c.messagingChats || 0), 0);

    const webLeadsCount = leads.length;
    const dmsScanned = Number(metaIntel?.dms?.totalScanned || 0);
    const dmWithPhone = Number(metaIntel?.dms?.withPhoneCount || 0);
    const dmMultiTurn = Number(metaIntel?.dms?.multiTurnCount || 0);
    const dmAttentionRate = Number(metaIntel?.dms?.attentionRatePct || 0);
    const igFollowers = Number(metaData?.instagram?.followersCount ?? metaData?.instagram?.followers_count ?? 0);
    const igPosts = Number(metaData?.instagram?.mediaCount ?? metaData?.instagram?.media_count ?? 0);

    const claritySessions = Number(clarityData?.summary?.totalSessions || 0);
    const totalContacts = webLeadsCount + dmsScanned;
    const costPerContact = totalContacts > 0 ? totalSpend / totalContacts : 0;
    const cpm = totalImpressions > 0 ? (totalSpend / totalImpressions) * 1000 : 0;
    const frequency = totalReach > 0 ? totalImpressions / totalReach : 0;
    const ctr = totalImpressions > 0 ? (totalLinkClicks / totalImpressions) * 100 : 0;

    // MQL & SQL estimados en vivo
    const mqlCount = webLeadsCount + dmMultiTurn;
    const sqlCount = webLeadsCount + dmWithPhone;
    const cpql = sqlCount > 0 ? totalSpend / sqlCount : 0;

    // ROAS / Breakeven (1 Soluto ~$23,500 · 1 Seltos ~$31,000 · promedio conservador $26,000)
    const avgTicket = 26000;
    const breakevenSales = totalSpend > 0 ? totalSpend / 2200 : 0; // margen concesionario conservador ~$2,200/unidad
    const projectedRoas1Sale = totalSpend > 0 ? avgTicket / totalSpend : 0;

    // Comentarios: Vanity vs Commercial Intent
    const commentIntentPct = Number(metaIntel?.comments?.commercialIntentPct || 0);
    const totalUserComments = Number(metaIntel?.comments?.totalUserComments || 0);

    return {
      campaigns,
      totalSpend,
      totalImpressions,
      totalReach,
      totalLinkClicks,
      totalAdChats,
      webLeadsCount,
      dmsScanned,
      dmWithPhone,
      dmMultiTurn,
      dmAttentionRate,
      igFollowers,
      igPosts,
      claritySessions,
      totalContacts,
      costPerContact,
      cpm,
      frequency,
      ctr,
      mqlCount,
      sqlCount,
      cpql,
      breakevenSales,
      projectedRoas1Sale,
      commentIntentPct,
      totalUserComments,
    };
  }, [leads, metaData, metaIntel, clarityData]);

  // === 2. Datos de modelos + MT/AT ===
  const modelShare = useMemo(() => {
    const raw = metaIntel?.dms?.modelsMentioned || {};
    const items = [
      { key: 'Soluto', label: 'Soluto', color: '#05141F', count: Number(raw.Soluto || 0) },
      { key: 'Seltos', label: 'Seltos', color: '#2563EB', count: Number(raw.Seltos || 0) },
      { key: 'Picanto', label: 'Picanto', color: '#0EA5E9', count: Number(raw.Picanto || 0) },
      { key: 'Sonet', label: 'Sonet', color: '#10B981', count: Number(raw.Sonet || 0) },
      { key: 'Tasman', label: 'Tasman', color: '#F59E0B', count: Number(raw.Tasman || 0) },
      { key: 'Sportage', label: 'Sportage / Otros', color: '#8B5CF6', count: Number(raw.Sportage || 0) + Number(raw.Carnival || 0) },
    ].filter((i) => i.count > 0);
    const total = items.reduce((s, i) => s + i.count, 0) || 1;
    return items
      .sort((a, b) => b.count - a.count)
      .map((i) => ({ ...i, pct: Number(((i.count / total) * 100).toFixed(1)) }));
  }, [metaIntel]);

  const txMix = useMemo(() => {
    const mt = Number(metaIntel?.dms?.transmissionMix?.mt || 0);
    const at = Number(metaIntel?.dms?.transmissionMix?.at || 0);
    const total = mt + at || 1;
    return {
      mt,
      at,
      mtPct: Math.round((mt / total) * 100),
      atPct: Math.round((at / total) * 100),
    };
  }, [metaIntel]);

  // === 3. Serie diaria DMs (para gráfica de área SVG) ===
  const dailySeries: Array<{ date: string; count: number }> = metaIntel?.dms?.dailySeries || [];
  const maxDaily = Math.max(...dailySeries.map((d) => d.count), 1);

  // === 4. Mapa de calor horario (Caracas VET) ===
  const hourBuckets: number[] = metaIntel?.dms?.byHourVET || Array(24).fill(0);
  const maxHour = Math.max(...hourBuckets, 1);
  const peakHourIdx = hourBuckets.indexOf(maxHour);

  const dowLabels = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const dowCounts: number[] = metaIntel?.dms?.byDowVET || Array(7).fill(0);
  const maxDow = Math.max(...dowCounts, 1);

  // === 5. Poder adquisitivo real ===
  const pp = metaIntel?.purchasingPower || {
    declaredCount: 0,
    median: 0,
    avg: 0,
    contadoCount: 0,
    buckets: { lt5k: 0, b5_8: 0, b8_12: 0, gt12: 0 },
  };
  const ppTotal = pp.declaredCount || 1;

  // === 6. Click-to-DM Ads Scorecard ===
  const dmAds = useMemo(() => {
    return (metrics.campaigns || [])
      .filter((c: any) => Number(c.messagingChats || 0) > 0 || Number(c.amountSpent || 0) >= 10)
      .sort((a: any, b: any) => Number(b.messagingChats || 0) - Number(a.messagingChats || 0) || Number(b.amountSpent || 0) - Number(a.amountSpent || 0))
      .slice(0, 8);
  }, [metrics.campaigns]);

  // === 7. Radar de Objeciones & Motivos de Consulta ===
  const objectionsList = useMemo(() => {
    const raw: Record<string, number> = metaIntel?.dms?.objections || {};
    const denom = Math.max(metrics.dmsScanned, 1);
    return Object.entries(raw)
      .map(([label, count]) => ({
        label,
        count: Number(count || 0),
        pct: Number(((Number(count || 0) / denom) * 100).toFixed(1)),
      }))
      .sort((a, b) => b.count - a.count);
  }, [metaIntel, metrics.dmsScanned]);

  // === 8. Ranking de Bancos / Financieras ===
  const banksList = useMemo(() => {
    const raw: Record<string, number> = metaIntel?.dms?.banksMentioned || {};
    const items = [
      { label: 'Banesco', count: Number(raw.Banesco || 0), color: '#0284c7', note: 'Hasta 70% · Bs indexado' },
      { label: 'Provincial', count: Number(raw.Provincial || 0), color: '#4338ca', note: 'Hasta 90% · Ideal inicial < $5k' },
      { label: 'Financiera USD', count: Number(raw['Financiera USD'] || 0), color: '#059669', note: 'Cuotas en USD · Aprobación ágil' },
      { label: 'Mercantil', count: Number(raw.Mercantil || 0), color: '#d97706', note: 'Banca nacional · Empresas/Naturales' },
    ];
    const total = items.reduce((s, i) => s + i.count, 0) || 1;
    return items
      .sort((a, b) => b.count - a.count)
      .map((i) => ({ ...i, pct: Math.round((i.count / total) * 100) }));
  }, [metaIntel]);

  // === 9. Matriz Cruzada por Modelo (DMs IG vs Leads Web) ===
  const crossModelMatrix = useMemo(() => {
    const dmRaw = metaIntel?.dms?.modelsMentioned || {};
    const models = ['Soluto', 'Seltos', 'Picanto', 'Sonet', 'Tasman', 'Sportage', 'Carnival'];
    const webCountByModel = (name: string) =>
      leads.filter((l) => String(l.model_interest || '').toLowerCase().includes(name.toLowerCase())).length;

    return models
      .map((m) => {
        const dmCount = Number(dmRaw[m] || 0);
        const webCount = webCountByModel(m);
        const combined = dmCount + webCount;
        let lectura = 'Equilibrado';
        if (dmCount >= 20 && webCount <= 5) lectura = 'Alta demanda oculta en DM (potenciar web)';
        else if (webCount >= 10 && dmCount < webCount * 2) lectura = 'Fuerte conversión web (evaluar pauta DM)';
        else if (dmCount >= 50) lectura = 'Motor principal de volumen';
        return { model: m, dmCount, webCount, combined, lectura };
      })
      .filter((r) => r.combined > 0)
      .sort((a, b) => b.combined - a.combined);
  }, [metaIntel, leads]);

  // === 10. Proyección Automática de Cierre de Mes ===
  const monthProjection = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const dayOfMonth = now.getDate();
    const remainingDays = Math.max(0, daysInMonth - dayOfMonth);

    const recent7 = dailySeries.slice(-7);
    const avgDailyDms =
      recent7.length > 0 ? recent7.reduce((s, d) => s + d.count, 0) / recent7.length : 0;

    const currentMonthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
    const dmsThisMonth = Number(metaIntel?.dms?.byMonth?.[currentMonthKey] || 0);
    const projectedDmsMonth = Math.round(dmsThisMonth + avgDailyDms * remainingDays);
    const phoneRate = Number(metaIntel?.dms?.phoneCapturePct || 15) / 100;
    const projectedPhonesMonth = Math.round(projectedDmsMonth * phoneRate);

    const monthName = now.toLocaleDateString('es-VE', { month: 'long' });
    return {
      monthName: monthName.charAt(0).toUpperCase() + monthName.slice(1),
      dayOfMonth,
      daysInMonth,
      remainingDays,
      avgDailyDms: Number(avgDailyDms.toFixed(1)),
      dmsThisMonth,
      projectedDmsMonth,
      projectedPhonesMonth,
    };
  }, [dailySeries, metaIntel]);

  // Helper SVG Donut
  const donutSegments = useMemo(() => {
    const r = 54;
    const c = 2 * Math.PI * r;
    let offset = 0;
    return modelShare.map((item) => {
      const len = (item.pct / 100) * c;
      const seg = { ...item, dashArray: `${len} ${c - len}`, dashOffset: -offset };
      offset += len;
      return seg;
    });
  }, [modelShare]);

  const fetchedLabel = metaIntel?.fetchedAt
    ? new Date(metaIntel.fetchedAt).toLocaleString('es-VE', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Sincronizando...';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* === BANNER EJECUTIVO EN VIVO === */}
      <div
        style={{
          background: 'linear-gradient(135deg, #05141F 0%, #0F2940 60%, #163A59 100%)',
          color: '#fff',
          borderRadius: '14px',
          padding: '24px 28px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '16px',
          boxShadow: '0 8px 24px rgba(5,20,31,0.16)',
        }}
      >
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#6ee7b7', marginBottom: '6px' }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#34d399', display: 'inline-block' }} />
            Panel Visual & BI Gerencial · Tiempo Real
          </div>
          <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 800, letterSpacing: '-0.02em' }}>
            Inteligencia Comercial 360° — Kia El Marqués
          </h2>
          <p style={{ margin: '6px 0 0', fontSize: '13px', color: 'rgba(255,255,255,0.78)' }}>
            Cruce automático: Meta Graph API + Instagram DMs + Clarity + CRM Web · Última sync: <strong>{fetchedLabel}</strong>
            {metaIntel?.cached ? ` (caché ${Math.round((metaIntel.cacheAgeSec || 0) / 60)} min)` : ' (en vivo)'}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.16)', borderRadius: '10px', padding: '8px 14px', textAlign: 'right' }}>
            <div style={{ fontSize: '10px', textTransform: 'uppercase', color: 'rgba(255,255,255,0.7)', fontWeight: 700 }}>@kiaelmarques</div>
            <div style={{ fontSize: '16px', fontWeight: 800 }}>{fmtNum(metrics.igFollowers)} seg. · {metrics.igPosts} posts</div>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              background: '#ffffff',
              color: '#05141F',
              border: 'none',
              borderRadius: '10px',
              padding: '10px 16px',
              fontWeight: 700,
              fontSize: '13px',
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.7 : 1,
            }}
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            {loading ? 'Actualizando...' : 'Actualizar en Vivo'}
          </button>
        </div>
      </div>

      {/* === 4 KPI CARDS PRINCIPALES === */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
        {[
          {
            label: 'Contactos Directos Totales',
            value: fmtNum(metrics.totalContacts),
            sub: `${fmtNum(metrics.webLeadsCount)} Web CRM + ${fmtNum(metrics.dmsScanned)} DMs IG`,
            badge: `${fmtUSD(metrics.costPerContact)} / contacto`,
            badgeBg: '#dcfce7',
            badgeColor: '#15803d',
            icon: <Users size={18} color="#05141F" />,
          },
          {
            label: 'Inversión Meta Ads Acumulada',
            value: fmtUSD(metrics.totalSpend),
            sub: `${fmtNum(metrics.totalReach)} alcance · ${fmtNum(metrics.totalLinkClicks)} clics`,
            badge: `CPM ${fmtUSD(metrics.cpm)} · Frec. ${metrics.frequency.toFixed(2)}x`,
            badgeBg: '#dbeafe',
            badgeColor: '#1d4ed8',
            icon: <DollarSign size={18} color="#2563EB" />,
          },
          {
            label: 'Leads Calificados (SQL)',
            value: fmtNum(metrics.sqlCount),
            sub: `${fmtNum(metrics.dmWithPhone)} WhatsApp IG + ${fmtNum(metrics.webLeadsCount)} Web`,
            badge: `CPQL ${fmtUSD(metrics.cpql)}`,
            badgeBg: '#fef3c7',
            badgeColor: '#b45309',
            icon: <Target size={18} color="#D97706" />,
          },
          {
            label: 'Mediana Inicial Declarada',
            value: pp.median > 0 ? fmtUSD(pp.median, 0) : '—',
            sub: `${pp.declaredCount} montos en DM · ${pp.contadoCount} De Contado`,
            badge: `Atención DM ${metrics.dmAttentionRate}%`,
            badgeBg: '#f3e8ff',
            badgeColor: '#7e22ce',
            icon: <Award size={18} color="#7C3AED" />,
          },
        ].map((card, i) => (
          <div
            key={i}
            style={{
              background: '#fff',
              borderRadius: '12px',
              padding: '18px 20px',
              border: '1px solid #e2e8f0',
              boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#64748b' }}>
                {card.label}
              </span>
              <div style={{ padding: '7px', background: '#f8fafc', borderRadius: '8px' }}>{card.icon}</div>
            </div>
            <div style={{ fontSize: '28px', fontWeight: 800, color: '#05141F', fontFamily: 'ui-monospace, monospace', lineHeight: 1.1 }}>
              {card.value}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '12px', color: '#475569' }}>{card.sub}</span>
              <span
                style={{
                  alignSelf: 'flex-start',
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '3px 9px',
                  borderRadius: '999px',
                  background: card.badgeBg,
                  color: card.badgeColor,
                }}
              >
                {card.badge}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* === FILA 2: EMBUDO 6 ETAPAS + RITMO DIARIO DE DMs === */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '16px' }}>
        {/* Embudo de 6 Etapas */}
        <div style={{ background: '#fff', borderRadius: '12px', padding: '20px', border: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#05141F', display: 'flex', alignItems: 'center', gap: '7px' }}>
                <Layers size={16} /> Embudo End-to-End en Vivo
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#64748b' }}>Meta Ads → Web Clarity → DMs IG → WhatsApp & CRM</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {[
              { label: '1. Alcance Meta Ads', value: metrics.totalReach, pct: 100, color: '#05141F', note: `${fmtNum(metrics.totalImpressions)} impresiones` },
              { label: '2. Clics al Enlace', value: metrics.totalLinkClicks, pct: metrics.totalReach > 0 ? Math.max(8, Math.min(85, (metrics.totalLinkClicks / metrics.totalReach) * 100 * 10)) : 60, color: '#1E3A8A', note: `CTR ${metrics.ctr.toFixed(2)}%` },
              { label: '3. Sesiones Web (Clarity)', value: metrics.claritySessions, pct: 55, color: '#2563EB', note: 'Tráfico real verificado' },
              { label: '4. Chats Directos IG (DMs)', value: metrics.dmsScanned, pct: 42, color: '#0EA5E9', note: `${metaIntel?.dms?.multiTurnPct || 0}% multi-turno (2+ msgs)` },
              { label: '5. Leads WhatsApp IG', value: metrics.dmWithPhone, pct: 28, color: '#10B981', note: `${metaIntel?.dms?.phoneCapturePct || 0}% captura en DM` },
              { label: '6. Cotizaciones Web CRM', value: metrics.webLeadsCount, pct: 20, color: '#059669', note: 'Asignables con 1 clic' },
            ].map((step, idx) => (
              <div key={idx}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '4px' }}>
                  <span style={{ fontWeight: 700, color: '#1e293b' }}>{step.label}</span>
                  <span>
                    <strong style={{ color: '#05141F', fontFamily: 'ui-monospace, monospace' }}>{fmtNum(step.value)}</strong>{' '}
                    <span style={{ color: '#64748b', fontSize: '11px' }}>· {step.note}</span>
                  </span>
                </div>
                <div style={{ height: '8px', background: '#f1f5f9', borderRadius: '999px', overflow: 'hidden' }}>
                  <div style={{ width: `${step.pct}%`, height: '100%', background: step.color, borderRadius: '999px' }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Ritmo Diario de DMs */}
        <div style={{ background: '#fff', borderRadius: '12px', padding: '20px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#05141F', display: 'flex', alignItems: 'center', gap: '7px' }}>
              <TrendingUp size={16} /> Ritmo Diario de Conversaciones IG (Últimos 14 días)
            </h3>
            <p style={{ margin: '2px 0 14px', fontSize: '12px', color: '#64748b' }}>
              Volumen real por día (hora Caracas VET · cuentas de prueba excluidas)
            </p>
          </div>

          {dailySeries.length === 0 ? (
            <div style={{ padding: '40px 0', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
              Cargando historial diario de DMs...
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '6px', height: '170px', paddingTop: '16px' }}>
              {dailySeries.map((d) => {
                const h = Math.max(8, Math.round((d.count / maxDaily) * 135));
                const shortLabel = d.date.slice(5); // MM-DD
                return (
                  <div key={d.date} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                    <span style={{ fontSize: '10px', fontWeight: 700, color: '#05141F' }}>{d.count}</span>
                    <div
                      title={`${d.date}: ${d.count} chats`}
                      style={{
                        width: '100%',
                        maxWidth: '28px',
                        height: `${h}px`,
                        borderRadius: '6px 6px 2px 2px',
                        background: d.count === maxDaily ? 'linear-gradient(180deg,#2563EB,#05141F)' : '#94a3b8',
                        transition: 'height 0.25s ease',
                      }}
                    />
                    <span style={{ fontSize: '9.5px', color: '#64748b', whiteSpace: 'nowrap' }}>{shortLabel}</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Días de la semana */}
          <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', gap: '4px' }}>
            {dowLabels.map((lbl, idx) => {
              const val = dowCounts[idx] || 0;
              const isHot = val >= maxDow * 0.75 && val > 0;
              return (
                <div
                  key={lbl}
                  style={{
                    flex: 1,
                    textAlign: 'center',
                    padding: '5px 2px',
                    borderRadius: '6px',
                    background: isHot ? '#dbeafe' : '#f8fafc',
                    color: isHot ? '#1d4ed8' : '#475569',
                    fontSize: '11px',
                    fontWeight: 700,
                  }}
                >
                  <div>{lbl}</div>
                  <div style={{ fontSize: '12px', fontWeight: 800 }}>{val}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* === FILA 3: PODER ADQUISITIVO REAL + MODELOS & MIX MT/AT === */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '16px' }}>
        {/* Poder Adquisitivo Real */}
        <div style={{ background: '#fff', borderRadius: '12px', padding: '20px', border: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#05141F' }}>
                💵 Poder Adquisitivo Real Declarado en DMs
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#64748b' }}>
                {pp.declaredCount} montos exactos (Mediana {fmtUSD(pp.median, 0)} · Prom {fmtUSD(pp.avg, 0)}) + {pp.contadoCount} De Contado
              </p>
            </div>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('segmentacion')}
                style={{
                  fontSize: '11.5px',
                  fontWeight: 700,
                  color: '#2563EB',
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  borderRadius: '8px',
                  padding: '5px 10px',
                  cursor: 'pointer',
                }}
              >
                Ver leads →
              </button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            {[
              { label: 'Menos de $5,000', count: pp.buckets.lt5k, color: '#f59e0b', bg: '#fffbeb', note: 'Perfil Provincial 90% / Soluto MT' },
              { label: '$5,000 – $8,000', count: pp.buckets.b5_8, color: '#10b981', bg: '#ecfdf5', note: 'Zona dulce Soluto MT/AT + Banesco' },
              { label: '$8,001 – $12,000', count: pp.buckets.b8_12, color: '#2563eb', bg: '#eff6ff', note: 'Soluto AT, Picanto, Sonet y Seltos' },
              { label: 'Más de $12,000 (VIP)', count: pp.buckets.gt12, color: '#7c3aed', bg: '#f5f3ff', note: `+ ${pp.contadoCount} consultas De Contado` },
            ].map((b) => {
              const pct = Math.round((b.count / ppTotal) * 100);
              return (
                <div key={b.label} style={{ background: b.bg, borderRadius: '10px', padding: '12px 14px', border: `1px solid ${b.color}30` }}>
                  <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>{b.label}</div>
                  <div style={{ fontSize: '22px', fontWeight: 800, color: '#05141F', margin: '4px 0', fontFamily: 'ui-monospace, monospace' }}>
                    {b.count} <span style={{ fontSize: '12px', fontWeight: 700, color: b.color }}>({pct}%)</span>
                  </div>
                  <div style={{ fontSize: '11px', color: '#475569' }}>{b.note}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Donut de Modelos + Barra MT vs AT */}
        <div style={{ background: '#fff', borderRadius: '12px', padding: '20px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ margin: '0 0 14px', fontSize: '15px', fontWeight: 800, color: '#05141F' }}>
            🚗 Demanda Real por Modelo & Transmisión (DMs)
          </h3>

          <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
            <svg width="136" height="136" viewBox="0 0 136 136">
              <circle cx="68" cy="68" r="54" fill="none" stroke="#f1f5f9" strokeWidth="18" />
              {donutSegments.map((s) => (
                <circle
                  key={s.key}
                  cx="68"
                  cy="68"
                  r="54"
                  fill="none"
                  stroke={s.color}
                  strokeWidth="18"
                  strokeDasharray={s.dashArray}
                  strokeDashoffset={s.dashOffset}
                  transform="rotate(-90 68 68)"
                />
              ))}
              <text x="68" y="65" textAnchor="middle" fontSize="16" fontWeight="800" fill="#05141F">
                {modelShare[0]?.label || '—'}
              </text>
              <text x="68" y="82" textAnchor="middle" fontSize="11" fontWeight="700" fill="#64748b">
                {modelShare[0] ? `${modelShare[0].pct}%` : 'Sin datos'}
              </text>
            </svg>

            <div style={{ flex: 1, minWidth: '170px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
              {modelShare.map((m) => (
                <div key={m.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontWeight: 600, color: '#1e293b' }}>
                    <span style={{ width: 10, height: 10, borderRadius: '3px', background: m.color }} />
                    {m.label}
                  </span>
                  <span style={{ fontWeight: 700, color: '#05141F', fontFamily: 'ui-monospace, monospace' }}>
                    {m.count} ({m.pct}%)
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Barra MT vs AT */}
          <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid #f1f5f9' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 700, marginBottom: '6px' }}>
              <span style={{ color: '#05141F' }}>Automático (AT): {txMix.at} ({txMix.atPct}%)</span>
              <span style={{ color: '#475569' }}>Sincrónico (MT): {txMix.mt} ({txMix.mtPct}%)</span>
            </div>
            <div style={{ display: 'flex', height: '10px', borderRadius: '999px', overflow: 'hidden', background: '#e2e8f0' }}>
              <div style={{ width: `${txMix.atPct}%`, background: '#2563EB' }} />
              <div style={{ width: `${txMix.mtPct}%`, background: '#05141F' }} />
            </div>
          </div>
        </div>
      </div>

      {/* === FILA 4: SCORECARD DE ADS CLICK-TO-DM + MAPA HORARIO CARACAS === */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '16px' }}>
        {/* Scorecard de Ads */}
        <div style={{ background: '#fff', borderRadius: '12px', padding: '20px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ margin: '0 0 4px', fontSize: '15px', fontWeight: 800, color: '#05141F', display: 'flex', alignItems: 'center', gap: '7px' }}>
            <Zap size={16} /> Scorecard de Anuncios Meta (Click-to-DM & Tráfico)
          </h3>
          <p style={{ margin: '0 0 12px', fontSize: '12px', color: '#64748b' }}>
            Rendimiento real en vivo directo de Graph API
          </p>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e2e8f0', color: '#64748b', textAlign: 'left' }}>
                  <th style={{ padding: '7px 6px' }}>Anuncio</th>
                  <th style={{ padding: '7px 6px' }}>Estado</th>
                  <th style={{ padding: '7px 6px', textAlign: 'right' }}>Gasto</th>
                  <th style={{ padding: '7px 6px', textAlign: 'right' }}>Chats / Clics</th>
                  <th style={{ padding: '7px 6px', textAlign: 'right' }}>Costo/Res</th>
                </tr>
              </thead>
              <tbody>
                {dmAds.map((ad: any) => {
                  const hasChats = Number(ad.messagingChats || 0) > 0;
                  const isActive = ad.status === 'Active';
                  return (
                    <tr key={ad.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '8px 6px', fontWeight: 600, color: '#0f172a', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={ad.name}>
                        {ad.name}
                      </td>
                      <td style={{ padding: '8px 6px' }}>
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: '999px',
                            background: isActive ? '#dcfce7' : '#f1f5f9',
                            color: isActive ? '#15803d' : '#64748b',
                          }}
                        >
                          {ad.statusLabel || ad.status}
                        </span>
                      </td>
                      <td style={{ padding: '8px 6px', textAlign: 'right', fontFamily: 'ui-monospace, monospace' }}>
                        {fmtUSD(ad.amountSpent)}
                      </td>
                      <td style={{ padding: '8px 6px', textAlign: 'right', fontWeight: 700, fontFamily: 'ui-monospace, monospace' }}>
                        {hasChats ? `${fmtNum(ad.messagingChats)} chats` : `${fmtNum(ad.resultCount)} clics`}
                      </td>
                      <td style={{ padding: '8px 6px', textAlign: 'right', fontWeight: 800, color: hasChats && ad.costPerChat <= 0.35 ? '#15803d' : '#05141F', fontFamily: 'ui-monospace, monospace' }}>
                        {fmtUSD(hasChats ? ad.costPerChat : ad.costPerResult, hasChats ? 2 : 3)}
                      </td>
                    </tr>
                  );
                })}
                {dmAds.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ padding: '20px', textAlign: 'center', color: '#94a3b8' }}>
                      Sin campañas cargadas todavía.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Mapa de Calor Horario (Caracas VET) */}
        <div style={{ background: '#fff', borderRadius: '12px', padding: '20px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ margin: '0 0 4px', fontSize: '15px', fontWeight: 800, color: '#05141F', display: 'flex', alignItems: 'center', gap: '7px' }}>
            <Clock size={16} /> Mapa de Calor Horario de DMs (Hora Caracas VET)
          </h3>
          <p style={{ margin: '0 0 14px', fontSize: '12px', color: '#64748b' }}>
            Hora pico detectada: <strong>{peakHourIdx}:00 – {peakHourIdx}:59</strong> ({maxHour} chats)
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '6px' }}>
            {hourBuckets.map((val, hr) => {
              const intensity = maxHour > 0 ? val / maxHour : 0;
              const bg =
                intensity >= 0.75
                  ? '#05141F'
                  : intensity >= 0.5
                  ? '#2563EB'
                  : intensity >= 0.25
                  ? '#93C5FD'
                  : '#F1F5F9';
              const fg = intensity >= 0.5 ? '#ffffff' : '#334155';
              return (
                <div
                  key={hr}
                  style={{
                    background: bg,
                    color: fg,
                    borderRadius: '8px',
                    padding: '8px 4px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '10px', opacity: 0.8 }}>{String(hr).padStart(2, '0')}h</div>
                  <div style={{ fontSize: '13px', fontWeight: 800, fontFamily: 'ui-monospace, monospace' }}>{val}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* === FILA 5: BI GERENCIAL (CPM, MQL/SQL, VANITY VS INTENT, ROAS/BREAKEVEN) === */}
      <div style={{ background: '#fff', borderRadius: '12px', padding: '20px', border: '1px solid #e2e8f0' }}>
        <h3 style={{ margin: '0 0 14px', fontSize: '15px', fontWeight: 800, color: '#05141F', display: 'flex', alignItems: 'center', gap: '7px' }}>
          <BarChart3 size={16} /> Tablero BI Gerencial & Eficiencia de Inversión
        </h3>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
          <div style={{ background: '#f8fafc', borderRadius: '10px', padding: '14px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>MQL vs SQL Reales</div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#05141F', marginTop: '4px' }}>
              {fmtNum(metrics.mqlCount)} MQL · {fmtNum(metrics.sqlCount)} SQL
            </div>
            <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '4px' }}>
              Tasa MQL → SQL: <strong>{metrics.mqlCount > 0 ? Math.round((metrics.sqlCount / metrics.mqlCount) * 100) : 0}%</strong>
            </div>
          </div>

          <div style={{ background: '#f8fafc', borderRadius: '10px', padding: '14px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Intención Comercial (Comentarios)</div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#15803d', marginTop: '4px' }}>
              {metrics.commentIntentPct}% Intención
            </div>
            <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '4px' }}>
              vs {(100 - metrics.commentIntentPct).toFixed(1)}% elogio/vanidad ({fmtNum(metrics.totalUserComments)} comentarios)
            </div>
          </div>

          <div style={{ background: '#f8fafc', borderRadius: '10px', padding: '14px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Punto de Equilibrio (ROAS)</div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#2563EB', marginTop: '4px' }}>
              {metrics.projectedRoas1Sale > 0 ? `${metrics.projectedRoas1Sale.toFixed(1)}x` : '—'} <span style={{ fontSize: '12px', color: '#64748b' }}>con 1 venta</span>
            </div>
            <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '4px' }}>
              Con <strong>1 sola unidad</strong> vendida se cubre {metrics.breakevenSales > 0 ? `${(1 / metrics.breakevenSales).toFixed(1)}x` : '100%'} la inversión acumulada
            </div>
          </div>

          <div style={{ background: '#f8fafc', borderRadius: '10px', padding: '14px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Salud Operativa Bot IG</div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: metrics.dmAttentionRate >= 90 ? '#15803d' : '#d97706', marginTop: '4px' }}>
              {metrics.dmAttentionRate}% Atendidos
            </div>
            <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '4px' }}>
              {Number(metaIntel?.dms?.botPausedCount || 0)} en espera de confirmación humana
            </div>
          </div>
        </div>
      </div>

      {/* === FILA 6: RADAR DE OBJECIONES + BANCOS PREFERIDOS === */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '16px' }}>
        {/* Radar de Objeciones */}
        <div style={{ background: '#fff', borderRadius: '12px', padding: '20px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ margin: '0 0 4px', fontSize: '15px', fontWeight: 800, color: '#05141F' }}>
            🎯 Radar de Objeciones & Motivos de Consulta (DMs)
          </h3>
          <p style={{ margin: '0 0 14px', fontSize: '12px', color: '#64748b' }}>
            Qué preguntan y qué frena a tus compradores reales en Instagram
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {objectionsList.map((obj) => (
              <div key={obj.label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '4px' }}>
                  <span style={{ fontWeight: 700, color: '#1e293b' }}>{obj.label}</span>
                  <span style={{ fontFamily: 'ui-monospace, monospace', fontWeight: 700, color: '#05141F' }}>
                    {fmtNum(obj.count)} <span style={{ color: '#64748b', fontWeight: 600 }}>({obj.pct}%)</span>
                  </span>
                </div>
                <div style={{ height: '7px', background: '#f1f5f9', borderRadius: '999px', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${Math.min(100, Math.max(4, obj.pct * 1.4))}%`,
                      height: '100%',
                      background: 'linear-gradient(90deg, #05141F, #2563EB)',
                      borderRadius: '999px',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Entidades Bancarias Preferidas */}
        <div style={{ background: '#fff', borderRadius: '12px', padding: '20px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ margin: '0 0 4px', fontSize: '15px', fontWeight: 800, color: '#05141F' }}>
              🏦 Entidades Bancarias & Financieras Preferidas
            </h3>
            <p style={{ margin: '0 0 14px', fontSize: '12px', color: '#64748b' }}>
              Menciones reales en conversaciones de financiamiento
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>
              {banksList.map((b) => (
                <div key={b.label}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '4px' }}>
                    <span>
                      <strong style={{ color: '#05141F' }}>{b.label}</strong>{' '}
                      <span style={{ fontSize: '11px', color: '#64748b' }}>· {b.note}</span>
                    </span>
                    <span style={{ fontFamily: 'ui-monospace, monospace', fontWeight: 800, color: b.color }}>
                      {b.count} ({b.pct}%)
                    </span>
                  </div>
                  <div style={{ height: '8px', background: '#f1f5f9', borderRadius: '999px', overflow: 'hidden' }}>
                    <div style={{ width: `${Math.max(4, b.pct)}%`, height: '100%', background: b.color, borderRadius: '999px' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Proyección de Cierre de Mes */}
          <div style={{ marginTop: '16px', padding: '14px', borderRadius: '10px', background: 'linear-gradient(135deg,#05141F,#0F2940)', color: '#fff' }}>
            <div style={{ fontSize: '10.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#93c5fd' }}>
              Proyección Automática · Cierre de {monthProjection.monthName}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginTop: '8px' }}>
              <div>
                <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.7)' }}>Ritmo actual</div>
                <div style={{ fontSize: '18px', fontWeight: 800 }}>{monthProjection.avgDailyDms}/día</div>
              </div>
              <div>
                <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.7)' }}>DMs proyectados</div>
                <div style={{ fontSize: '18px', fontWeight: 800, color: '#6ee7b7' }}>{fmtNum(monthProjection.projectedDmsMonth)}</div>
              </div>
              <div>
                <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.7)' }}>WhatsApps est.</div>
                <div style={{ fontSize: '18px', fontWeight: 800, color: '#fde68a' }}>{fmtNum(monthProjection.projectedPhonesMonth)}</div>
              </div>
            </div>
            <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.7)', marginTop: '6px' }}>
              Día {monthProjection.dayOfMonth} de {monthProjection.daysInMonth} ({monthProjection.remainingDays} días restantes) · Histórico DM: {metaIntel?.dms?.complete ? '100% indexado' : `${fmtNum(metrics.dmsScanned)} chats indexados (acumulando)`}
            </div>
          </div>
        </div>
      </div>

      {/* === FILA 7: COMPARATIVA DM VS WEB + MATRIZ CRUZADA POR MODELO === */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '16px' }}>
        {/* Comparativa de Canales: IG DM vs Web */}
        <div style={{ background: '#fff', borderRadius: '12px', padding: '20px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ margin: '0 0 4px', fontSize: '15px', fontWeight: 800, color: '#05141F' }}>
            ⚖️ Comparativa de Canales: Instagram DM vs Web
          </h3>
          <p style={{ margin: '0 0 12px', fontSize: '12px', color: '#64748b' }}>
            Rendimiento real lado a lado para asignar presupuesto con precisión
          </p>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#64748b' }}>
                <th style={{ padding: '8px 6px' }}>Indicador</th>
                <th style={{ padding: '8px 6px', textAlign: 'right' }}>Instagram DM</th>
                <th style={{ padding: '8px 6px', textAlign: 'right' }}>Web CRM</th>
              </tr>
            </thead>
            <tbody>
              {[
                { k: 'Contactos Totales', dm: fmtNum(metrics.dmsScanned), web: fmtNum(metrics.webLeadsCount) },
                { k: 'Leads con Teléfono (SQL)', dm: fmtNum(metrics.dmWithPhone), web: fmtNum(metrics.webLeadsCount) },
                { k: 'Tasa Conversión a Tel.', dm: `${metaIntel?.dms?.phoneCapturePct || 0}%`, web: '100% (Quiz)' },
                { k: 'Chats Multi-turno / Activos', dm: `${metaIntel?.dms?.multiTurnPct || 0}%`, web: 'Formulario completo' },
                { k: 'Rol Estratégico', dm: 'Volumen masivo + Bot 24/7', web: 'Alta intención + Cierre' },
              ].map((row) => (
                <tr key={row.k} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '9px 6px', fontWeight: 700, color: '#334155' }}>{row.k}</td>
                  <td style={{ padding: '9px 6px', textAlign: 'right', fontWeight: 700, color: '#2563EB' }}>{row.dm}</td>
                  <td style={{ padding: '9px 6px', textAlign: 'right', fontWeight: 700, color: '#059669' }}>{row.web}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Matriz Cruzada por Modelo */}
        <div style={{ background: '#fff', borderRadius: '12px', padding: '20px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ margin: '0 0 4px', fontSize: '15px', fontWeight: 800, color: '#05141F' }}>
            🔀 Matriz Cruzada por Modelo (DMs IG vs Leads Web)
          </h3>
          <p style={{ margin: '0 0 12px', fontSize: '12px', color: '#64748b' }}>
            Cruza demanda conversacional vs cotizaciones formales en kiaelmarques.com
          </p>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#64748b' }}>
                  <th style={{ padding: '7px 6px' }}>Modelo</th>
                  <th style={{ padding: '7px 6px', textAlign: 'right' }}>DMs IG</th>
                  <th style={{ padding: '7px 6px', textAlign: 'right' }}>Leads Web</th>
                  <th style={{ padding: '7px 6px' }}>Lectura Comercial</th>
                </tr>
              </thead>
              <tbody>
                {crossModelMatrix.map((r) => (
                  <tr key={r.model} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '8px 6px', fontWeight: 800, color: '#05141F' }}>{r.model}</td>
                    <td style={{ padding: '8px 6px', textAlign: 'right', fontFamily: 'ui-monospace, monospace', fontWeight: 700, color: '#2563EB' }}>
                      {fmtNum(r.dmCount)}
                    </td>
                    <td style={{ padding: '8px 6px', textAlign: 'right', fontFamily: 'ui-monospace, monospace', fontWeight: 700, color: '#059669' }}>
                      {fmtNum(r.webCount)}
                    </td>
                    <td style={{ padding: '8px 6px', color: '#475569' }}>{r.lectura}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
