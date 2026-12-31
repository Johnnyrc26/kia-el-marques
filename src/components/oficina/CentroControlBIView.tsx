'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { RefreshCw } from 'lucide-react';
import { LeadSubmission } from '@/types';
import { PanelVisualBIView } from '@/components/admin/PanelVisualBIView';
import { SegmentacionLeadsView } from '@/components/admin/SegmentacionLeadsView';
import { AlertasEnVivoView } from '@/components/admin/AlertasEnVivoView';
import { PlaybookEstrategiaView } from '@/components/admin/PlaybookEstrategiaView';
import { MetaAdsView } from '@/components/admin/MetaAdsView';
import { ClarityAnalyticsView } from '@/components/admin/ClarityAnalyticsView';
import { SaludDigitalView } from '@/components/admin/SaludDigitalView';
import { BotManagerView } from '@/components/admin/BotManagerView';

type BiTab =
  | 'panel_visual'
  | 'segmentacion'
  | 'alertas'
  | 'meta'
  | 'clarity'
  | 'salud'
  | 'bot'
  | 'playbook';

interface CentroControlBIViewProps {
  adminKey: string;
}

export function CentroControlBIView({ adminKey }: CentroControlBIViewProps) {
  const [activeTab, setActiveTab] = useState<BiTab>('panel_visual');
  const [leads, setLeads] = useState<LeadSubmission[]>([]);
  const [metaData, setMetaData] = useState<any | null>(null);
  const [metaIntel, setMetaIntel] = useState<any | null>(null);
  const [clarityData, setClarityData] = useState<any | null>(null);
  const [clarityToken, setClarityToken] = useState<string>('');

  const [leadsLoading, setLeadsLoading] = useState(false);
  const [metaLoading, setMetaLoading] = useState(false);
  const [metaIntelLoading, setMetaIntelLoading] = useState(false);
  const [clarityLoading, setClarityLoading] = useState(false);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [clarityError, setClarityError] = useState<string | null>(null);

  const fetchLeads = useCallback(async () => {
    if (!adminKey) return;
    setLeadsLoading(true);
    try {
      const res = await fetch(`/api/leads?adminKey=${encodeURIComponent(adminKey)}&_t=${Date.now()}`, {
        headers: { Authorization: `Bearer ${adminKey}` },
        cache: 'no-store',
      });
      if (res.ok) {
        const json = await res.json();
        const arr = Array.isArray(json) ? json : Array.isArray(json?.leads) ? json.leads : [];
        setLeads(arr);
      }
    } catch {
      // ignore
    } finally {
      setLeadsLoading(false);
    }
  }, [adminKey]);

  const fetchMetaData = useCallback(
    async (force = false) => {
      if (!adminKey) return;
      setMetaLoading(true);
      setMetaError(null);
      try {
        const res = await fetch(
          `/api/meta?${force ? 'refresh=true&' : ''}adminKey=${encodeURIComponent(adminKey)}&_t=${Date.now()}`,
          {
            headers: { Authorization: `Bearer ${adminKey}` },
            cache: 'no-store',
          }
        );
        const json = await res.json();
        if (res.ok && json) {
          setMetaData(json);
        } else {
          setMetaError(json?.error || 'Error cargando Meta Ads');
        }
      } catch (e: any) {
        setMetaError(e?.message || 'Error consultando Meta Ads');
      } finally {
        setMetaLoading(false);
      }
    },
    [adminKey]
  );

  const fetchMetaIntel = useCallback(
    async (force = false, backfill = false) => {
      if (!adminKey) return;
      setMetaIntelLoading(true);
      try {
        const qs = backfill ? 'backfill=true&' : force ? 'refresh=true&' : '';
        const res = await fetch(
          `/api/meta/intelligence?${qs}adminKey=${encodeURIComponent(adminKey)}&_t=${Date.now()}`,
          {
            headers: { Authorization: `Bearer ${adminKey}` },
            cache: 'no-store',
          }
        );
        if (res.ok) {
          const json = await res.json();
          setMetaIntel(json);
          return json;
        }
      } catch {
        // ignore
      } finally {
        setMetaIntelLoading(false);
      }
      return null;
    },
    [adminKey]
  );

  const fetchClarity = useCallback(
    async (tokenOverride?: string, force = false) => {
      if (!adminKey) return;
      setClarityLoading(true);
      setClarityError(null);
      try {
        const headers: Record<string, string> = {};
        const tok = tokenOverride !== undefined ? tokenOverride : clarityToken;
        if (tok) headers['x-clarity-token'] = tok;
        const res = await fetch(
          `/api/clarity?adminKey=${encodeURIComponent(adminKey)}${force ? '&force=true' : ''}&_t=${Date.now()}`,
          { headers, cache: 'no-store' }
        );
        const json = await res.json();
        if (json?.data) {
          setClarityData(json.data);
        } else if (!res.ok) {
          setClarityError(json?.error || 'Error cargando Clarity');
        }
      } catch {
        // ignore
      } finally {
        setClarityLoading(false);
      }
    },
    [adminKey, clarityToken]
  );

  const handleSaveClarityToken = (tok: string) => {
    const clean = tok.trim();
    setClarityToken(clean);
    if (typeof window !== 'undefined') localStorage.setItem('kia_clarity_token', clean);
    if (clean) fetchClarity(clean, true);
  };

  useEffect(() => {
    if (!adminKey) return;
    if (typeof window !== 'undefined') {
      const savedTok = localStorage.getItem('kia_clarity_token') || '';
      if (savedTok) setClarityToken(savedTok);
      // Asegurar que BotManagerView tenga la clave en sessionStorage si la requiere
      sessionStorage.setItem('kia_admin_pass', adminKey);
    }
    fetchLeads();
    fetchMetaData(false);
    fetchClarity(undefined, false);

    let cancelled = false;
    (async () => {
      let data = await fetchMetaIntel(false, false);
      // Si el histórico aún no está 100% indexado, seguir acumulando silenciosamente hasta 5 lotes
      let rounds = 0;
      while (!cancelled && data && data?.dms?.complete === false && rounds < 5) {
        rounds += 1;
        data = await fetchMetaIntel(false, true);
      }
    })();

    const id = setInterval(() => {
      fetchLeads();
      fetchMetaData(false);
      fetchMetaIntel(false, false);
    }, 5 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [adminKey, fetchLeads, fetchMetaData, fetchMetaIntel, fetchClarity]);

  const handleRefreshAll = () => {
    fetchLeads();
    fetchMetaData(true);
    fetchMetaIntel(true);
    fetchClarity(undefined, true);
  };

  const urgentCount = Array.isArray(metaIntel?.botAlerts)
    ? metaIntel.botAlerts.filter((a: any) => a.type === 'unanswered' || a.type === 'bot_paused').length
    : 0;
  const segCount = Array.isArray(metaIntel?.segLeads) ? metaIntel.segLeads.length : 0;
  const isRefreshing = leadsLoading || metaLoading || metaIntelLoading || clarityLoading;

  const pillars: Array<{
    id: 'pauta' | 'salud' | 'bot';
    label: string;
    defaultTab: BiTab;
    tabs: Array<{ id: BiTab; label: string; badge?: string; badgeUrgent?: boolean }>;
  }> = [
    {
      id: 'pauta',
      label: '1. Embudo & Pauta',
      defaultTab: 'panel_visual',
      tabs: [
        { id: 'panel_visual', label: 'Panel Visual BI', badge: 'Live' },
        { id: 'meta', label: 'Meta Ads & IG' },
        { id: 'clarity', label: 'Web & Clarity' },
      ],
    },
    {
      id: 'salud',
      label: '2. Alertas & Salud',
      defaultTab: 'alertas',
      tabs: [
        { id: 'alertas', label: 'Alertas en Vivo', badge: urgentCount > 0 ? `${urgentCount} urg.` : 'OK', badgeUrgent: urgentCount > 0 },
        { id: 'salud', label: 'Salud Digital' },
        { id: 'playbook', label: 'Playbook & Estrategia', badge: '70/30' },
      ],
    },
    {
      id: 'bot',
      label: '3. Gestor del Bot & Tópicos',
      defaultTab: 'bot',
      tabs: [
        { id: 'bot', label: 'Gestor del Bot' },
        { id: 'segmentacion', label: 'CRM Tópicos IG', badge: segCount > 0 ? String(segCount) : '—' },
      ],
    },
  ];

  const activePillar = pillars.find((p) => p.tabs.some((t) => t.id === activeTab)) || pillars[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Barra limpia de 3 pilares ejecutivos */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          padding: '12px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
          <div className="of-subtabs" style={{ marginBottom: 0 }}>
            {pillars.map((p) => {
              const isAct = p.id === activePillar.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActiveTab(p.defaultTab)}
                  className={`of-subtab ${isAct ? 'of-subtab-active' : ''}`}
                >
                  {p.label}
                  {p.id === 'salud' && urgentCount > 0 && (
                    <span style={{ marginLeft: 6, background: '#dc2626', color: '#fff', borderRadius: 999, padding: '1px 6px', fontSize: 10 }}>
                      {urgentCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {activePillar.tabs.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 11px',
                    borderRadius: '8px',
                    border: active ? '1px solid #05141F' : '1px solid #e2e8f0',
                    background: active ? '#05141F' : '#f8fafc',
                    color: active ? '#ffffff' : '#334155',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span>{t.label}</span>
                  {t.badge && (
                    <span
                      style={{
                        fontSize: '10px',
                        padding: '1px 6px',
                        borderRadius: '999px',
                        background: t.badgeUrgent
                          ? '#fee2e2'
                        : active
                        ? 'rgba(255,255,255,0.2)'
                        : '#e2e8f0',
                      color: t.badgeUrgent ? '#b91c1c' : active ? '#ffffff' : '#475569',
                      fontWeight: 800,
                    }}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleRefreshAll}
          disabled={isRefreshing}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '8px 13px',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            background: '#fff',
            color: '#05141F',
            fontSize: '12px',
            fontWeight: 700,
            cursor: isRefreshing ? 'not-allowed' : 'pointer',
          }}
        >
          <RefreshCw size={13} className={isRefreshing ? 'animate-spin' : ''} />
          {isRefreshing ? 'Sincronizando...' : 'Actualizar todo'}
        </button>
        </div>
      </div>

      {/* Vistas del Centro de Control BI */}
      {activeTab === 'panel_visual' && (
        <PanelVisualBIView
          leads={leads}
          metaData={metaData}
          metaIntel={metaIntel}
          clarityData={clarityData}
          loading={isRefreshing}
          onRefresh={handleRefreshAll}
          onNavigateTab={(tab) => setActiveTab(tab as BiTab)}
        />
      )}

      {activeTab === 'segmentacion' && (
        <SegmentacionLeadsView
          metaIntel={metaIntel}
          loading={metaIntelLoading}
          onRefresh={() => fetchMetaIntel(true)}
        />
      )}

      {activeTab === 'alertas' && (
        <AlertasEnVivoView
          metaData={metaData}
          metaIntel={metaIntel}
          loading={metaLoading || metaIntelLoading}
          onRefresh={() => {
            fetchMetaData(true);
            fetchMetaIntel(true);
          }}
        />
      )}

      {activeTab === 'meta' && (
        <MetaAdsView
          data={metaData}
          loading={metaLoading}
          error={metaError}
          onRefresh={() => fetchMetaData(true)}
        />
      )}

      {activeTab === 'clarity' && (
        <ClarityAnalyticsView
          data={clarityData}
          loading={clarityLoading}
          error={clarityError}
          onRefresh={() => fetchClarity(undefined, true)}
          onSaveToken={handleSaveClarityToken}
          token={clarityToken}
          onUpdateCustomReport={(customReport) => setClarityData(customReport)}
        />
      )}

      {activeTab === 'salud' && (
        <SaludDigitalView
          leads={leads}
          metaData={metaData}
          metaIntel={metaIntel}
          metaIntelLoading={metaIntelLoading}
          clarityData={clarityData}
          onRefreshAll={() => {
            fetchMetaData(true);
            fetchMetaIntel(true);
          }}
          loading={isRefreshing}
        />
      )}

      {activeTab === 'bot' && <BotManagerView />}

      {activeTab === 'playbook' && (
        <PlaybookEstrategiaView leads={leads} metaData={metaData} metaIntel={metaIntel} />
      )}
    </div>
  );
}
