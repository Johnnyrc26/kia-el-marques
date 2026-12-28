'use client';

import React, { useMemo, useState } from 'react';
import {
  Search,
  Download,
  Copy,
  Check,
  RefreshCw,
  Send,
  Users,
  Filter,
} from 'lucide-react';
import { ADVISORS } from '@/data/advisors';

export interface SegmentedLeadRow {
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

interface SegmentacionLeadsViewProps {
  metaIntel: any | null;
  loading: boolean;
  onRefresh: () => void;
}

const TOPIC_DEFS = [
  { id: 'all', label: 'Todos' },
  { id: 'lt5k', label: 'Menos de $5,000' },
  { id: 'b5_8', label: '$5,000 – $8,000' },
  { id: 'gt8k', label: 'Más de $8,000 / VIP' },
  { id: 'contado', label: 'De Contado' },
  { id: 'banesco', label: 'Banesco' },
  { id: 'provincial', label: 'Provincial' },
  { id: 'mercantil', label: 'Mercantil' },
  { id: 'usd', label: 'Financiera USD' },
  { id: 'soluto', label: 'Soluto' },
  { id: 'seltos', label: 'Seltos' },
  { id: 'picanto_sonet', label: 'Picanto / Sonet' },
  { id: 'tasman', label: 'Tasman' },
  { id: 'at', label: 'Automático AT' },
];

const TAG_LABELS: Record<string, { label: string; bg: string; fg: string }> = {
  lt5k: { label: '< $5k', bg: '#fef3c7', fg: '#b45309' },
  b5_8: { label: '$5k–$8k', bg: '#dcfce7', fg: '#15803d' },
  gt8k: { label: '> $8k VIP', bg: '#f3e8ff', fg: '#7e22ce' },
  contado: { label: 'De Contado', bg: '#dbeafe', fg: '#1d4ed8' },
  banesco: { label: 'Banesco', bg: '#e0f2fe', fg: '#0369a1' },
  provincial: { label: 'Provincial', bg: '#e0e7ff', fg: '#4338ca' },
  mercantil: { label: 'Mercantil', bg: '#ffedd5', fg: '#c2410c' },
  usd: { label: 'Fin. USD', bg: '#ecfdf5', fg: '#047857' },
  soluto: { label: 'Soluto', bg: '#f1f5f9', fg: '#0f172a' },
  seltos: { label: 'Seltos', bg: '#eff6ff', fg: '#1e40af' },
  picanto_sonet: { label: 'Picanto/Sonet', bg: '#f0fdf4', fg: '#166534' },
  tasman: { label: 'Tasman', bg: '#fef9c3', fg: '#854d0e' },
  at: { label: 'AT', bg: '#fce7f3', fg: '#be185d' },
};

function cleanWaPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('0')) return '58' + digits.slice(1);
  if (digits.startsWith('58')) return digits;
  return digits;
}

export function SegmentacionLeadsView({ metaIntel, loading, onRefresh }: SegmentacionLeadsViewProps) {
  const [activeTopic, setActiveTopic] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [onlyWithPhone, setOnlyWithPhone] = useState<boolean>(false);
  const [selectedAdvisorPhone, setSelectedAdvisorPhone] = useState<string>('');
  const [copiedList, setCopiedList] = useState<boolean>(false);

  const leads: SegmentedLeadRow[] = useMemo(() => {
    const raw: SegmentedLeadRow[] = Array.isArray(metaIntel?.segLeads) ? metaIntel.segLeads : [];
    return [...raw].sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
  }, [metaIntel]);

  // Contadores por tópico
  const topicCounts = useMemo(() => {
    const counts: Record<string, number> = { all: leads.length };
    for (const t of TOPIC_DEFS) {
      if (t.id === 'all') continue;
      counts[t.id] = leads.filter((l) => l.tags.includes(t.id)).length;
    }
    return counts;
  }, [leads]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((l) => {
      if (activeTopic !== 'all' && !l.tags.includes(activeTopic)) return false;
      if (onlyWithPhone && !l.phone) return false;
      if (q) {
        const hay = `${l.name} ${l.username} ${l.phone} ${l.snippet} ${l.amt ?? ''} ${l.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [leads, activeTopic, onlyWithPhone, searchQuery]);

  const buildWaHandoffUrl = (lead: SegmentedLeadRow) => {
    const tagStr = lead.tags.map((t) => TAG_LABELS[t]?.label || t).join(', ');
    const lines = [
      '[LEAD IG] *LEAD SEGMENTADO - KIA EL MARQUES*',
      lead.name ? `- Nombre: ${lead.name}` : null,
      `- Usuario IG: @${lead.username}`,
      lead.phone ? `- WhatsApp: ${lead.phone}` : '- WhatsApp: (por pedir en DM)',
      lead.amt ? `- Presupuesto declarado: $${lead.amt.toLocaleString('en-US')}` : null,
      tagStr ? `- Topicos: ${tagStr}` : null,
      lead.snippet ? `- Resumen: ${lead.snippet.slice(0, 160)}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    const base = selectedAdvisorPhone ? `https://wa.me/${cleanWaPhone(selectedAdvisorPhone)}` : 'https://wa.me/';
    return `${base}?text=${encodeURIComponent(lines)}`;
  };

  const handleCopyList = () => {
    const text = filtered
      .map((l, idx) => {
        const namePart = l.name ? `${l.name} (@${l.username})` : `@${l.username}`;
        const phonePart = l.phone || 'Sin teléfono';
        const amtPart = l.amt ? `$${l.amt.toLocaleString('en-US')}` : '—';
        return `${idx + 1}. ${namePart} | ${phonePart} | ${amtPart}`;
      })
      .join('\n');
    navigator.clipboard.writeText(text);
    setCopiedList(true);
    setTimeout(() => setCopiedList(false), 2000);
  };

  const handleDownloadCSV = () => {
    if (filtered.length === 0) return;
    const headers = ['Nombre', 'Usuario IG', 'WhatsApp', 'Presupuesto USD', 'Tópicos', 'Asesor Detectado', 'Última Actividad', 'Extracto'];
    const rows = filtered.map((l) => [
      `"${(l.name || '').replace(/"/g, '""')}"`,
      `"@${l.username}"`,
      `"${l.phone || ''}"`,
      l.amt ?? '',
      `"${l.tags.map((t) => TAG_LABELS[t]?.label || t).join(', ')}"`,
      `"${l.advisorAssigned || ''}"`,
      `"${(l.updated || '').slice(0, 16).replace('T', ' ')}"`,
      `"${(l.snippet || '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`,
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `leads_ig_${activeTopic}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Header */}
      <div
        style={{
          background: '#fff',
          borderRadius: '12px',
          padding: '20px 22px',
          border: '1px solid #e2e8f0',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '14px',
        }}
      >
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 700, color: '#15803d', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e' }} />
            CRM Rápido de Tópicos · {leads.length} Leads IG con Datos en Vivo
          </div>
          <h2 style={{ margin: '4px 0 0', fontSize: '19px', fontWeight: 800, color: '#05141F' }}>
            Segmentación de Leads por Presupuesto, Banco y Modelo
          </h2>
          <p style={{ margin: '3px 0 0', fontSize: '12.5px', color: '#64748b' }}>
            Toca cualquier tópico (ej. Menos de $5,000, Banesco, Seltos, Automático) para filtrar, pasar a un asesor o descargar ese grupo en CSV.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 13px',
              borderRadius: '9px',
              border: '1px solid #cbd5e1',
              background: '#fff',
              color: '#0f172a',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Actualizar
          </button>
          <button
            type="button"
            onClick={handleCopyList}
            disabled={filtered.length === 0}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 13px',
              borderRadius: '9px',
              border: '1px solid #cbd5e1',
              background: copiedList ? '#dcfce7' : '#f8fafc',
              color: copiedList ? '#15803d' : '#0f172a',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {copiedList ? <Check size={14} /> : <Copy size={14} />}
            {copiedList ? 'Copiado' : 'Copiar lista'}
          </button>
          <button
            type="button"
            onClick={handleDownloadCSV}
            disabled={filtered.length === 0}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 14px',
              borderRadius: '9px',
              border: 'none',
              background: '#05141F',
              color: '#fff',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: filtered.length === 0 ? 'not-allowed' : 'pointer',
              opacity: filtered.length === 0 ? 0.5 : 1,
            }}
          >
            <Download size={14} />
            Descargar {filtered.length} leads (CSV)
          </button>
        </div>
      </div>

      {/* 4 Tarjetas Rápidas de Poder Adquisitivo */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}>
        {[
          { id: 'lt5k', label: 'Menos de $5,000', sub: 'Perfil Provincial 90% · Clic para filtrar', color: '#d97706', bg: '#fffbeb' },
          { id: 'b5_8', label: '$5,000 – $8,000', sub: 'Zona dulce Soluto · Clic para filtrar', color: '#15803d', bg: '#ecfdf5' },
          { id: 'gt8k', label: 'Más de $8,000 / VIP', sub: 'Alto ticket · Clic para filtrar', color: '#7c3aed', bg: '#f5f3ff' },
          { id: 'contado', label: 'Interés De Contado', sub: 'Cierre rápido · Clic para filtrar', color: '#1d4ed8', bg: '#eff6ff' },
        ].map((card) => {
          const isSelected = activeTopic === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setActiveTopic(isSelected ? 'all' : card.id)}
              style={{
                textAlign: 'left',
                background: isSelected ? card.bg : '#fff',
                border: isSelected ? `2px solid ${card.color}` : '1px solid #e2e8f0',
                borderRadius: '11px',
                padding: '14px 16px',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#475569' }}>{card.label}</div>
              <div style={{ fontSize: '26px', fontWeight: 800, color: card.color, fontFamily: 'ui-monospace, monospace', margin: '3px 0' }}>
                {topicCounts[card.id] || 0}
              </div>
              <div style={{ fontSize: '11px', color: '#64748b' }}>{card.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Pills de Tópicos + Controles */}
      <div style={{ background: '#fff', borderRadius: '12px', padding: '16px 18px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
          {TOPIC_DEFS.map((t) => {
            const count = topicCounts[t.id] || 0;
            const active = activeTopic === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTopic(t.id)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '999px',
                  border: active ? '1px solid #05141F' : '1px solid #cbd5e1',
                  background: active ? '#05141F' : '#f8fafc',
                  color: active ? '#fff' : '#334155',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {t.label} ({count})
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: '240px' }}>
            <div style={{ position: 'relative', flex: 1, maxWidth: '380px' }}>
              <Search size={15} style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por nombre, @usuario, WhatsApp o texto..."
                style={{
                  width: '100%',
                  padding: '8px 12px 8px 34px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '13px',
                }}
              />
            </div>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={onlyWithPhone}
                onChange={(e) => setOnlyWithPhone(e.target.checked)}
              />
              Solo con WhatsApp
            </label>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>Destino WhatsApp:</span>
            <select
              value={selectedAdvisorPhone}
              onChange={(e) => setSelectedAdvisorPhone(e.target.value)}
              style={{
                padding: '7px 10px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '12.5px',
                fontWeight: 600,
                background: '#fff',
              }}
            >
              <option value="">Elegir contacto al abrir WhatsApp</option>
              {ADVISORS.map((a) => (
                <option key={a.slug} value={a.phone}>
                  {a.name} ({a.phone})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>
          Mostrando <strong>{filtered.length}</strong> de <strong>{leads.length}</strong> leads IG capturados
        </div>
      </div>

      {/* Lista de Leads (Diseño compacto tipo CRM sin scroll horizontal) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {filtered.map((lead, idx) => (
          <div
            key={lead.id}
            style={{
              background: '#ffffff',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              padding: '14px 16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              boxShadow: '0 1px 2px rgba(5, 20, 31, 0.03)',
            }}
          >
            {/* Fila superior: identidad + teléfono + presupuesto + botón asesor */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', minWidth: 0 }}>
                <span
                  style={{
                    minWidth: '24px',
                    height: '24px',
                    borderRadius: '6px',
                    background: '#f1f5f9',
                    color: '#64748b',
                    fontSize: '11px',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0 6px',
                  }}
                >
                  {idx + 1}
                </span>

                <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap' }}>
                  {lead.name && (
                    <span style={{ fontWeight: 800, color: '#05141F', fontSize: '14px' }}>{lead.name}</span>
                  )}
                  <span style={{ color: '#2563EB', fontWeight: 700, fontSize: '12.5px' }}>@{lead.username}</span>
                </div>

                {lead.phone && (
                  <span
                    style={{
                      fontFamily: 'ui-monospace, monospace',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      color: '#0f172a',
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '7px',
                      padding: '2px 8px',
                    }}
                  >
                    {lead.phone}
                  </span>
                )}

                {lead.updated && (
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                    {new Date(lead.updated).toLocaleDateString('es-VE', { day: '2-digit', month: 'short' })}{' '}
                    · {new Date(lead.updated).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {lead.amt !== null && (
                  <span
                    style={{
                      fontSize: '12px',
                      fontWeight: 800,
                      padding: '4px 10px',
                      borderRadius: '7px',
                      background: '#05141F',
                      color: '#ffffff',
                      fontFamily: 'ui-monospace, monospace',
                    }}
                  >
                    ${lead.amt.toLocaleString('en-US')}
                  </span>
                )}

                <a
                  href={buildWaHandoffUrl(lead)}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '6px 12px',
                    borderRadius: '8px',
                    background: '#16a34a',
                    color: '#ffffff',
                    fontSize: '12px',
                    fontWeight: 700,
                    textDecoration: 'none',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Send size={12} /> Pasar a asesor ↗
                </a>
              </div>
            </div>

            {/* Fila media: tópicos + asesor detectado */}
            {(lead.tags.length > 0 || lead.advisorAssigned) && (
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '5px' }}>
                {lead.tags.map((t) => {
                  const style = TAG_LABELS[t] || { label: t, bg: '#f1f5f9', fg: '#334155' };
                  return (
                    <span
                      key={t}
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '6px',
                        background: style.bg,
                        color: style.fg,
                      }}
                    >
                      {style.label}
                    </span>
                  );
                })}
                {lead.advisorAssigned && (
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: '6px',
                      background: '#f1f5f9',
                      color: '#475569',
                      marginLeft: 'auto',
                    }}
                  >
                    Derivado a: {lead.advisorAssigned}
                  </span>
                )}
              </div>
            )}

            {/* Fila inferior: extracto compacto */}
            {lead.snippet && (
              <div
                style={{
                  fontSize: '12.5px',
                  color: '#475569',
                  lineHeight: 1.45,
                  background: '#f8fafc',
                  borderRadius: '8px',
                  padding: '8px 11px',
                  borderLeft: '3px solid #cbd5e1',
                }}
              >
                {lead.snippet}
              </div>
            )}
          </div>
        ))}

        {filtered.length === 0 && (
          <div
            style={{
              background: '#fff',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              padding: '32px',
              textAlign: 'center',
              color: '#94a3b8',
              fontSize: '13px',
            }}
          >
            {loading ? 'Escaneando conversaciones de Instagram en vivo...' : 'No hay leads que coincidan con este filtro.'}
          </div>
        )}
      </div>
    </div>
  );
}
