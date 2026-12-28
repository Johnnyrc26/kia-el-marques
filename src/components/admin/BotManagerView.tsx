'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Bot,
  RefreshCw,
  Power,
  Send,
  FileText,
  Phone,
  AlertTriangle,
  CheckCircle2,
  UserCheck,
  Copy,
  Check,
  ExternalLink,
  Search,
  ChevronDown,
  ChevronUp,
  Link2,
  ShieldCheck,
  MessageSquare,
} from 'lucide-react';

interface BotConversation {
  id: string;
  recipientId: string;
  username: string;
  updatedTime: string;
  lastFrom: string;
  lastText: string;
  status: 'ok' | 'unanswered' | 'stuck';
  hasSim: boolean;
  hasRif: boolean;
  phones: string[];
  recentMessages: { at?: string; from: string; text: string }[];
}

interface HandoffState {
  enabled: boolean;
  handoffClients?: number;
  resumedClients?: number;
  configured?: boolean;
  error?: string;
}

const ADVISOR_LIST = [
  { name: 'Carlos Arias', slug: 'carlos-arias' },
  { name: 'Eduardo Revollo', slug: 'eduardo-revollo' },
  { name: 'Gabriel Petit', slug: 'gabriel-petit' },
  { name: 'Heber Ibáñez', slug: 'heber-ibanez' },
  { name: 'Homar Bonilla', slug: 'homar-bonilla' },
  { name: 'Ricardo Carrasco', slug: 'ricardo-carrasco' },
];

const ACTIVE_RULES = [
  { title: 'Horario fijo', detail: 'Lun–Vie 8:00 a. m. – 5:00 p. m. · Sáb 9:00 a. m. – 5:00 p. m.' },
  { title: 'Ubicación & Referencias', detail: 'Av. Rómulo Gallegos, El Marqués — frente al Central Madeirense y El Brasero' },
  { title: 'Precios llave en mano', detail: 'Incluyen base imponible, IVA 16 %, placas, gastos adm. y garantía 5 años / 100.000 km' },
  { title: 'Financiamiento Bs. y USD', detail: 'Banesco (70 %), Provincial (90 %), Mercantil · Privadas USD (hasta 75 %)' },
  { title: 'Políticas fijas', detail: 'USDT / Binance (con asesor) · Sin financiamiento propio · Aún sin permutas' },
  { title: 'Automatizaciones', detail: 'Detección de fotos de RIF · Galería /modelos/<slug> · Redirección WhatsApp a asesores' },
];

type FilterKind = 'all' | 'issues' | 'sim' | 'whatsapp' | 'rif';

export function BotManagerView() {
  const [handoff, setHandoff] = useState<HandoffState | null>(null);
  const [handoffLoading, setHandoffLoading] = useState(false);
  const [conversations, setConversations] = useState<BotConversation[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [inboxLoading, setInboxLoading] = useState(false);
  const [inboxError, setInboxError] = useState<string | null>(null);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterKind>('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selectedAdvisor, setSelectedAdvisor] = useState<Record<string, string>>({});
  const [customReply, setCustomReply] = useState<Record<string, string>>({});
  const [proformaLink, setProformaLink] = useState<Record<string, string>>({});
  const [showProformaBox, setShowProformaBox] = useState<Record<string, boolean>>({});
  const [showRules, setShowRules] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const fetchHandoff = useCallback(async () => {
    setHandoffLoading(true);
    try {
      const res = await fetch('/api/bot/handoff', { cache: 'no-store' });
      const data = await res.json();
      setHandoff(data);
    } catch (err) {
      setHandoff({ enabled: false, error: String(err) });
    } finally {
      setHandoffLoading(false);
    }
  }, []);

  const fetchInbox = useCallback(async (cursor?: string | null) => {
    if (cursor) setLoadingMore(true);
    else setInboxLoading(true);
    setInboxError(null);
    try {
      const qs = cursor ? `?after=${encodeURIComponent(cursor)}` : '';
      const res = await fetch(`/api/bot/inbox${qs}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error cargando conversaciones');
      const incoming = (data.conversations || []) as BotConversation[];
      if (cursor) {
        setConversations((prev) => {
          const seen = new Set(prev.map((c) => c.id));
          return [...prev, ...incoming.filter((c) => !seen.has(c.id))];
        });
      } else {
        setConversations(incoming);
      }
      setNextCursor(data.nextCursor || null);
      setHasMore(Boolean(data.hasMore && data.nextCursor));
      setFetchedAt(data.fetchedAt || new Date().toISOString());
    } catch (err) {
      setInboxError(String(err));
    } finally {
      setInboxLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    fetchHandoff();
    fetchInbox();
  }, [fetchHandoff, fetchInbox]);

  const toggleHandoff = async (nextEnabled: boolean, resumeExisting = false) => {
    setHandoffLoading(true);
    try {
      const res = await fetch('/api/bot/handoff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: nextEnabled, resumeExisting }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo actualizar Handoff');
      setHandoff(data);
      showToast(
        nextEnabled
          ? 'Handoff activado: el bot se pausará si un humano responde.'
          : `Handoff desactivado${data.resumedClients ? ` (${data.resumedClients} chats reactivados)` : ''}.`,
      );
    } catch (err) {
      showToast(`Error: ${String(err)}`);
    } finally {
      setHandoffLoading(false);
    }
  };

  const sendQuickDm = async (conv: BotConversation, text: string, label: string) => {
    if (!text.trim()) return;
    setSendingId(conv.id);
    try {
      const res = await fetch('/api/bot/inbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientId: conv.recipientId, text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo enviar');
      showToast(`${label} enviado a @${conv.username}`);
      setCustomReply((prev) => ({ ...prev, [conv.id]: '' }));
      setProformaLink((prev) => ({ ...prev, [conv.id]: '' }));
      setShowProformaBox((prev) => ({ ...prev, [conv.id]: false }));
      fetchInbox();
    } catch (err) {
      showToast(`Error enviando a @${conv.username}: ${String(err)}`);
    } finally {
      setSendingId(null);
    }
  };

  const handleAskRif = (conv: BotConversation) => {
    const text =
      'Para emitir tu proforma formal, ¿podrías enviarnos por aquí una foto o copia de tu RIF vigente (para tomar tus datos y dirección fiscal)? 📄';
    sendQuickDm(conv, text, 'Solicitud de RIF');
  };

  const handleSendProforma = (conv: BotConversation) => {
    const url = (proformaLink[conv.id] || '').trim();
    if (!url) {
      showToast('Pega primero el enlace de Google Drive de la proforma.');
      return;
    }
    const text =
      `¡Gracias por tu RIF! 📄 Aquí tienes tu proforma formal:\n\n${url}\n\n` +
      `Con este documento y tus recaudos ya puedes presentar tu solicitud. Cualquier duda o si deseas visitarnos en nuestro showroom de El Marqués, estamos a la orden. 🚘`;
    sendQuickDm(conv, text, 'Proforma PDF');
  };

  const handleAssignAdvisor = (conv: BotConversation) => {
    const slug = selectedAdvisor[conv.id];
    if (!slug) {
      setToast('Selecciona un asesor primero.');
      return;
    }
    const advisor = ADVISOR_LIST.find((a) => a.slug === slug);
    if (!advisor) return;
    const text =
      `Para acompañarte directo por WhatsApp con tu cotización y proforma formal, puedes escribirle ahora mismo a nuestro asesor ${advisor.name} aquí:\n\n` +
      `https://kiaelmarques.com/asesor/${advisor.slug}\n\n` +
      `Él ya queda al tanto de tu caso para atenderte de inmediato. 🚘✨`;
    sendQuickDm(conv, text, `Link de ${advisor.name}`);
  };

  const copyAdvisorSummary = (conv: BotConversation) => {
    const phoneLine = conv.phones.length ? conv.phones.join(', ') : 'Por confirmar en IG';
    const summary =
      `🚘 *Nuevo lead asignado — Instagram (@${conv.username})*\n\n` +
      `*WhatsApp:* ${phoneLine}\n` +
      `*Último mensaje:* ${conv.lastText.slice(0, 140)}\n` +
      `*Estado:* ${conv.hasSim ? 'Ya recibió simulación PDF' : 'En consulta'} · ${conv.hasRif ? 'Envió RIF' : 'Sin RIF aún'}\n\n` +
      `_Lead derivado desde Gestor del Bot — Kia El Marqués._`;
    navigator.clipboard.writeText(summary);
    setCopiedId(conv.id);
    showToast(`Resumen de @${conv.username} copiado para WhatsApp`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const q = search.trim().toLowerCase();
  const filtered = conversations.filter((c) => {
    if (filter === 'issues' && c.status === 'ok') return false;
    if (filter === 'sim' && !c.hasSim) return false;
    if (filter === 'whatsapp' && c.phones.length === 0) return false;
    if (filter === 'rif' && !c.hasRif) return false;
    if (!q) return true;
    const hay = `${c.username} ${c.phones.join(' ')} ${c.lastText} ${c.recentMessages.map((m) => m.text).join(' ')}`.toLowerCase();
    return hay.includes(q);
  });

  const issuesCount = conversations.filter((c) => c.status !== 'ok').length;
  const simCount = conversations.filter((c) => c.hasSim).length;
  const waCount = conversations.filter((c) => c.phones.length > 0).length;
  const rifCount = conversations.filter((c) => c.hasRif).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            zIndex: 9999,
            background: '#0A192F',
            color: '#fff',
            padding: '12px 18px',
            borderRadius: '10px',
            boxShadow: '0 10px 30px rgba(0,0,0,0.25)',
            fontSize: '13.5px',
            fontWeight: 600,
          }}
        >
          {toast}
        </div>
      )}

      {/* HEADER & HANDOFF CONTROL */}
      <div
        style={{
          background: '#fff',
          borderRadius: '14px',
          padding: '20px 22px',
          border: '1px solid #e2e8f0',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              minWidth: '44px',
              flexShrink: 0,
              borderRadius: '12px',
              background: '#0A192F',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Bot size={22} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
              Gestor del Bot — Kia El Marqués
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '13px', color: '#64748b' }}>
              Control en vivo de Handoff, monitor de Instagram DM, envío de proformas y derivación a asesores
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div
            style={{
              padding: '8px 14px',
              borderRadius: '10px',
              background: handoff?.enabled ? '#fef3c7' : '#dcfce7',
              color: handoff?.enabled ? '#92400e' : '#166534',
              fontSize: '12.5px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Power size={14} />
            {handoff?.error
              ? 'Handoff sin clave'
              : handoff?.enabled
                ? `Handoff ACTIVO (${handoff.handoffClients ?? 0} pausados)`
                : 'Bot 100 % Autónomo (Handoff OFF)'}
          </div>

          {!handoff?.error && (
            <button
              type="button"
              disabled={handoffLoading}
              onClick={() => toggleHandoff(!handoff?.enabled, Boolean(handoff?.enabled))}
              style={{
                padding: '8px 14px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#fff',
                color: '#0f172a',
                fontWeight: 700,
                fontSize: '12.5px',
                cursor: 'pointer',
              }}
            >
              {handoffLoading
                ? 'Actualizando...'
                : handoff?.enabled
                  ? 'Desactivar Handoff y Reactivar'
                  : 'Activar Handoff'}
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowRules((v) => !v)}
            style={{
              padding: '8px 13px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              background: showRules ? '#f1f5f9' : '#fff',
              color: '#0f172a',
              fontWeight: 700,
              fontSize: '12.5px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <ShieldCheck size={14} />
            Reglas Activas
          </button>

          <button
            type="button"
            disabled={inboxLoading}
            onClick={() => {
              fetchHandoff();
              fetchInbox();
            }}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: 'none',
              background: '#0A192F',
              color: '#fff',
              fontWeight: 700,
              fontSize: '12.5px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <RefreshCw size={14} />
            {inboxLoading ? 'Actualizando...' : 'Actualizar'}
          </button>
        </div>
      </div>

      {/* ACTIVE BOT RULES PANEL (COLLAPSIBLE) */}
      {showRules && (
        <div
          style={{
            background: '#fff',
            borderRadius: '14px',
            padding: '18px 20px',
            border: '1px solid #e2e8f0',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '12px',
          }}
        >
          {ACTIVE_RULES.map((r) => (
            <div key={r.title} style={{ background: '#f8fafc', borderRadius: '10px', padding: '12px 14px', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#0A192F', marginBottom: '4px' }}>{r.title}</div>
              <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.4 }}>{r.detail}</div>
            </div>
          ))}
        </div>
      )}

      {/* KPI STRIP */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
        {[
          { label: 'Chats Recientes', value: conversations.length, color: '#0f172a', key: 'all' as FilterKind },
          { label: 'Trabados / Sin Respuesta', value: issuesCount, color: issuesCount ? '#dc2626' : '#16a34a', key: 'issues' as FilterKind },
          { label: 'Simulaciones PDF', value: simCount, color: '#2563eb', key: 'sim' as FilterKind },
          { label: 'Con WhatsApp', value: waCount, color: '#059669', key: 'whatsapp' as FilterKind },
          { label: 'Enviaron RIF', value: rifCount, color: '#7c3aed', key: 'rif' as FilterKind },
        ].map((kpi) => (
          <button
            key={kpi.key}
            type="button"
            onClick={() => setFilter(kpi.key)}
            style={{
              textAlign: 'left',
              background: filter === kpi.key ? '#f8fafc' : '#fff',
              border: filter === kpi.key ? '2px solid #0A192F' : '1px solid #e2e8f0',
              borderRadius: '12px',
              padding: '14px 16px',
              cursor: 'pointer',
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#64748b' }}>{kpi.label}</div>
            <div style={{ fontSize: '26px', fontWeight: 800, color: kpi.color, marginTop: '4px' }}>{kpi.value}</div>
          </button>
        ))}
      </div>

      {/* SEARCH BAR */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1 1 280px' }}>
          <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por @usuario, teléfono, modelo (Soluto, Seltos, Picanto)..."
            style={{
              width: '100%',
              padding: '9px 12px 9px 36px',
              borderRadius: '10px',
              border: '1px solid #cbd5e1',
              fontSize: '13px',
              background: '#fff',
              color: '#0f172a',
            }}
          />
        </div>
        {['Soluto', 'Seltos', 'Picanto', 'Sonet', 'Sportage', 'Tasman'].map((model) => (
          <button
            key={model}
            type="button"
            onClick={() => setSearch((prev) => (prev.toLowerCase() === model.toLowerCase() ? '' : model))}
            style={{
              padding: '7px 12px',
              borderRadius: '999px',
              border: '1px solid #cbd5e1',
              background: search.toLowerCase() === model.toLowerCase() ? '#0A192F' : '#fff',
              color: search.toLowerCase() === model.toLowerCase() ? '#fff' : '#334155',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {model}
          </button>
        ))}
      </div>

      {/* CONVERSATIONS LIST */}
      <div style={{ background: '#fff', borderRadius: '14px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
        <div
          style={{
            padding: '14px 18px',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <strong style={{ fontSize: '14px', color: '#0f172a' }}>
            Monitor de Conversaciones ({filtered.length})
          </strong>
          <span style={{ fontSize: '12px', color: '#64748b' }}>
            {conversations.length} chats cargados en vivo · @kiaelmarques
            {fetchedAt ? ` · Actualizado ${new Date(fetchedAt).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })}` : ''}
          </span>
        </div>

        {inboxError && (
          <div style={{ padding: '16px', color: '#b91c1c', background: '#fef2f2', fontSize: '13px' }}>
            Error cargando inbox: {inboxError}
          </div>
        )}

        {!inboxLoading && filtered.length === 0 && !inboxError && (
          <div style={{ padding: '28px', textAlign: 'center', color: '#64748b', fontSize: '13.5px' }}>
            No hay conversaciones que coincidan con este filtro.
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {filtered.map((conv) => {
            const isExpanded = expandedId === conv.id;
            return (
              <div
                key={conv.id}
                style={{
                  padding: '16px 18px',
                  borderBottom: '1px solid #f1f5f9',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <a
                      href={`https://instagram.com/${conv.username}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{ fontWeight: 800, fontSize: '14px', color: '#0f172a', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    >
                      @{conv.username} <ExternalLink size={12} />
                    </a>

                    {conv.status === 'ok' ? (
                      <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: '#dcfce7', color: '#166534', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <CheckCircle2 size={11} /> Atendido
                      </span>
                    ) : (
                      <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: '#fee2e2', color: '#991b1b', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <AlertTriangle size={11} /> {conv.status === 'unanswered' ? 'Sin respuesta' : 'Trabado / Escalado'}
                      </span>
                    )}

                    {conv.hasSim && (
                      <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: '#dbeafe', color: '#1e40af' }}>
                        Simulación PDF
                      </span>
                    )}
                    {conv.hasRif && (
                      <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: '#f3e8ff', color: '#6b21a8' }}>
                        RIF Recibido
                      </span>
                    )}
                    {conv.phones.map((p) => (
                      <span key={p} style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: '#ecfdf5', color: '#065f46', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Phone size={11} /> {p}
                      </span>
                    ))}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                      {new Date(conv.updatedTime).toLocaleString('es-VE', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' })}
                    </span>
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : conv.id)}
                      style={{
                        padding: '4px 9px',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        background: '#fff',
                        color: '#334155',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      <MessageSquare size={12} />
                      {isExpanded ? 'Ocultar chat' : 'Ver chat'}
                      {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                    </button>
                  </div>
                </div>

                {/* LAST MESSAGE PREVIEW OR FULL THREAD */}
                {!isExpanded ? (
                  <div style={{ fontSize: '13px', color: '#334155', background: '#f8fafc', padding: '10px 12px', borderRadius: '8px', lineHeight: 1.45 }}>
                    <strong style={{ color: conv.lastFrom === 'kiaelmarques' ? '#0A192F' : '#b45309' }}>
                      {conv.lastFrom === 'kiaelmarques' ? 'Bot:' : `@${conv.username}:`}
                    </strong>{' '}
                    {conv.lastText.slice(0, 220)}
                    {conv.lastText.length > 220 ? '…' : ''}
                  </div>
                ) : (
                  <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '8px', border: '1px solid #e2e8f0' }}>
                    {conv.recentMessages.map((m, idx) => {
                      const isBot = m.from.toLowerCase() === 'kiaelmarques';
                      return (
                        <div
                          key={idx}
                          style={{
                            alignSelf: isBot ? 'flex-end' : 'flex-start',
                            maxWidth: '85%',
                            background: isBot ? '#0A192F' : '#fff',
                            color: isBot ? '#fff' : '#0f172a',
                            border: isBot ? 'none' : '1px solid #e2e8f0',
                            padding: '8px 12px',
                            borderRadius: '10px',
                            fontSize: '12.5px',
                            lineHeight: 1.45,
                            whiteSpace: 'pre-wrap',
                          }}
                        >
                          <div style={{ fontSize: '10.5px', opacity: 0.7, marginBottom: '2px', fontWeight: 700 }}>
                            {isBot ? 'Kia El Marqués' : `@${m.from}`}
                          </div>
                          {m.text}
                        </div>
                      );
                    })}

                    {/* MANUAL DM REPLY BOX */}
                    <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
                      <input
                        type="text"
                        value={customReply[conv.id] || ''}
                        onChange={(e) => setCustomReply((prev) => ({ ...prev, [conv.id]: e.target.value }))}
                        placeholder={`Escribir mensaje manual a @${conv.username}...`}
                        style={{
                          flex: 1,
                          padding: '8px 12px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          fontSize: '12.5px',
                          background: '#fff',
                        }}
                      />
                      <button
                        type="button"
                        disabled={sendingId === conv.id || !(customReply[conv.id] || '').trim()}
                        onClick={() => sendQuickDm(conv, customReply[conv.id] || '', 'Mensaje manual')}
                        style={{
                          padding: '8px 14px',
                          borderRadius: '8px',
                          border: 'none',
                          background: '#2563eb',
                          color: '#fff',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                        }}
                      >
                        <Send size={13} /> Enviar DM
                      </button>
                    </div>
                  </div>
                )}

                {/* QUICK ACTIONS BAR */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    disabled={sendingId === conv.id}
                    onClick={() => handleAskRif(conv)}
                    style={{
                      padding: '6px 11px',
                      borderRadius: '7px',
                      border: '1px solid #cbd5e1',
                      background: '#fff',
                      color: '#0f172a',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <FileText size={13} /> Pedir RIF
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowProformaBox((prev) => ({ ...prev, [conv.id]: !prev[conv.id] }))}
                    style={{
                      padding: '6px 11px',
                      borderRadius: '7px',
                      border: '1px solid #cbd5e1',
                      background: showProformaBox[conv.id] ? '#eff6ff' : '#fff',
                      color: '#1d4ed8',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <Link2 size={13} /> Enviar Proforma PDF
                  </button>

                  <select
                    value={selectedAdvisor[conv.id] || ''}
                    onChange={(e) => setSelectedAdvisor((prev) => ({ ...prev, [conv.id]: e.target.value }))}
                    style={{
                      padding: '6px 10px',
                      borderRadius: '7px',
                      border: '1px solid #cbd5e1',
                      fontSize: '12px',
                      color: selectedAdvisor[conv.id] ? '#0f172a' : '#64748b',
                      background: '#fff',
                    }}
                  >
                    <option value="">Asignar asesor...</option>
                    {ADVISOR_LIST.map((a) => (
                      <option key={a.slug} value={a.slug}>
                        {a.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    disabled={sendingId === conv.id || !selectedAdvisor[conv.id]}
                    onClick={() => handleAssignAdvisor(conv)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '7px',
                      border: 'none',
                      background: '#0A192F',
                      color: '#fff',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: sendingId === conv.id || !selectedAdvisor[conv.id] ? 'not-allowed' : 'pointer',
                      opacity: !selectedAdvisor[conv.id] ? 0.5 : 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <UserCheck size={13} /> {sendingId === conv.id ? 'Enviando...' : 'Derivar a Asesor'}
                  </button>

                  <button
                    type="button"
                    onClick={() => copyAdvisorSummary(conv)}
                    style={{
                      padding: '6px 11px',
                      borderRadius: '7px',
                      border: '1px solid #cbd5e1',
                      background: '#fff',
                      color: '#334155',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    {copiedId === conv.id ? <Check size={13} /> : <Copy size={13} />}
                    {copiedId === conv.id ? 'Copiado' : 'Copiar resumen WA'}
                  </button>
                </div>

                {/* PROFORMA LINK INPUT BOX */}
                {showProformaBox[conv.id] && (
                  <div style={{ display: 'flex', gap: '8px', background: '#eff6ff', padding: '10px', borderRadius: '8px', border: '1px solid #bfdbfe' }}>
                    <input
                      type="url"
                      value={proformaLink[conv.id] || ''}
                      onChange={(e) => setProformaLink((prev) => ({ ...prev, [conv.id]: e.target.value }))}
                      placeholder="Pega aquí el enlace de Google Drive de la proforma PDF..."
                      style={{
                        flex: 1,
                        padding: '7px 10px',
                        borderRadius: '6px',
                        border: '1px solid #93c5fd',
                        fontSize: '12.5px',
                        background: '#fff',
                      }}
                    />
                    <button
                      type="button"
                      disabled={sendingId === conv.id}
                      onClick={() => handleSendProforma(conv)}
                      style={{
                        padding: '7px 13px',
                        borderRadius: '6px',
                        border: 'none',
                        background: '#1d4ed8',
                        color: '#fff',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Enviar Proforma
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {hasMore && (
          <div style={{ padding: '16px', textAlign: 'center', borderTop: '1px solid #f1f5f9', background: '#f8fafc' }}>
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => fetchInbox(nextCursor)}
              style={{
                padding: '9px 18px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#fff',
                color: '#0A192F',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {loadingMore ? 'Cargando más conversaciones...' : 'Cargar 35 conversaciones más'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
