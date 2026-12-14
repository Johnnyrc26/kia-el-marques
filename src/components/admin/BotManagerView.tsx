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

type FilterKind = 'all' | 'issues' | 'sim' | 'whatsapp' | 'rif';

export function BotManagerView() {
  const [handoff, setHandoff] = useState<HandoffState | null>(null);
  const [handoffLoading, setHandoffLoading] = useState(false);
  const [conversations, setConversations] = useState<BotConversation[]>([]);
  const [inboxLoading, setInboxLoading] = useState(false);
  const [inboxError, setInboxError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterKind>('all');
  const [selectedAdvisor, setSelectedAdvisor] = useState<Record<string, string>>({});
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

  const fetchInbox = useCallback(async () => {
    setInboxLoading(true);
    setInboxError(null);
    try {
      const res = await fetch('/api/bot/inbox', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error cargando conversaciones');
      setConversations(data.conversations || []);
    } catch (err) {
      setInboxError(String(err));
    } finally {
      setInboxLoading(false);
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

  const handleAssignAdvisor = (conv: BotConversation) => {
    const slug = selectedAdvisor[conv.id] || ADVISOR_LIST[0].slug;
    const advisor = ADVISOR_LIST.find((a) => a.slug === slug) || ADVISOR_LIST[0];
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

  const filtered = conversations.filter((c) => {
    if (filter === 'issues') return c.status !== 'ok';
    if (filter === 'sim') return c.hasSim;
    if (filter === 'whatsapp') return c.phones.length > 0;
    if (filter === 'rif') return c.hasRif;
    return true;
  });

  const issuesCount = conversations.filter((c) => c.status !== 'ok').length;
  const simCount = conversations.filter((c) => c.hasSim).length;
  const waCount = conversations.filter((c) => c.phones.length > 0).length;
  const rifCount = conversations.filter((c) => c.hasRif).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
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
          padding: '22px',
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
              Control en vivo de Handoff, monitor de Instagram DM y derivación rápida a asesores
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

      {/* CONVERSATIONS LIST */}
      <div style={{ background: '#fff', borderRadius: '14px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
        <div
          style={{
            padding: '14px 18px',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <strong style={{ fontSize: '14px', color: '#0f172a' }}>
            Monitor de Conversaciones ({filtered.length})
          </strong>
          <span style={{ fontSize: '12px', color: '#64748b' }}>
            Últimos 35 DMs en vivo · @kiaelmarques
          </span>
        </div>

        {inboxError && (
          <div style={{ padding: '16px', color: '#b91c1c', background: '#fef2f2', fontSize: '13px' }}>
            Error cargando inbox: {inboxError}
          </div>
        )}

        {!inboxLoading && filtered.length === 0 && !inboxError && (
          <div style={{ padding: '28px', textAlign: 'center', color: '#64748b', fontSize: '13.5px' }}>
            No hay conversaciones en este filtro.
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {filtered.map((conv) => (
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

                <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                  {new Date(conv.updatedTime).toLocaleString('es-VE', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' })}
                </span>
              </div>

              <div style={{ fontSize: '13px', color: '#334155', background: '#f8fafc', padding: '10px 12px', borderRadius: '8px', lineHeight: 1.45 }}>
                <strong style={{ color: conv.lastFrom === 'kiaelmarques' ? '#0A192F' : '#b45309' }}>
                  {conv.lastFrom === 'kiaelmarques' ? 'Bot:' : `@${conv.username}:`}
                </strong>{' '}
                {conv.lastText.slice(0, 220)}
                {conv.lastText.length > 220 ? '…' : ''}
              </div>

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

                <select
                  value={selectedAdvisor[conv.id] || ADVISOR_LIST[0].slug}
                  onChange={(e) => setSelectedAdvisor((prev) => ({ ...prev, [conv.id]: e.target.value }))}
                  style={{
                    padding: '6px 10px',
                    borderRadius: '7px',
                    border: '1px solid #cbd5e1',
                    fontSize: '12px',
                    color: '#0f172a',
                    background: '#fff',
                  }}
                >
                  {ADVISOR_LIST.map((a) => (
                    <option key={a.slug} value={a.slug}>
                      {a.name}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  disabled={sendingId === conv.id}
                  onClick={() => handleAssignAdvisor(conv)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '7px',
                    border: 'none',
                    background: '#0A192F',
                    color: '#fff',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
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
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
