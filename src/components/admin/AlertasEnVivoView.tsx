'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  Send,
  Flame,
  Zap,
  ShieldAlert,
} from 'lucide-react';
import { ADVISORS } from '@/data/advisors';

interface BotAlertRow {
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

interface AlertasEnVivoViewProps {
  metaData: any | null;
  metaIntel: any | null;
  loading: boolean;
  onRefresh: () => void;
}

function cleanWaPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('0')) return '58' + digits.slice(1);
  if (digits.startsWith('58')) return digits;
  return digits;
}

export function AlertasEnVivoView({ metaData, metaIntel, loading, onRefresh }: AlertasEnVivoViewProps) {
  const [selectedAdvisorPhone, setSelectedAdvisorPhone] = useState<string>('');

  const alerts: BotAlertRow[] = useMemo(
    () => (Array.isArray(metaIntel?.botAlerts) ? metaIntel.botAlerts : []),
    [metaIntel]
  );

  const urgentAlerts = useMemo(
    () => alerts.filter((a) => a.type === 'unanswered' || a.type === 'bot_paused'),
    [alerts]
  );
  const vipAlerts = useMemo(
    () => alerts.filter((a) => a.type === 'vip_ready'),
    [alerts]
  );
  const hotPhoneAlerts = useMemo(
    () => alerts.filter((a) => a.type === 'hot_phone'),
    [alerts]
  );

  // Anuncios pausados con buen costo o alertas de facturación Meta
  const adAlerts = useMemo(() => {
    const list: Array<{ title: string; detail: string; level: 'red' | 'amber' }> = [];
    const campaigns: any[] = metaData?.adAccount?.campaigns || metaData?.campaigns || [];
    const accStatus = metaData?.adAccount?.accountStatus ?? metaData?.ads?.accountStatus;
    const balance = Number(metaData?.adAccount?.balance ?? metaData?.ads?.balanceUSD ?? 0);

    if (accStatus && accStatus !== 1) {
      list.push({
        title: 'Cuenta Publicitaria Meta requiere atención',
        detail: `Estado de cuenta: ${accStatus} · Saldo pendiente: $${balance.toFixed(2)} USD`,
        level: 'red',
      });
    }

    const pausedWinners = campaigns.filter(
      (c) => c.status !== 'Active' && Number(c.messagingChats || 0) >= 30 && Number(c.costPerChat || 99) <= 0.35
    );
    for (const ad of pausedWinners) {
      list.push({
        title: `Anuncio ganador pausado: ${ad.name}`,
        detail: `Generó ${ad.messagingChats} chats a $${Number(ad.costPerChat).toFixed(2)}/chat (gasto $${Number(ad.amountSpent).toFixed(2)}). Evaluar reactivación.`,
        level: 'amber',
      });
    }

    const unansweredComments: any[] = metaIntel?.comments?.unansweredLeads || [];
    if (unansweredComments.length > 0) {
      list.push({
        title: `${unansweredComments.length} comentario(s) comercial(es) sin respuesta pública`,
        detail: unansweredComments
          .slice(0, 3)
          .map((c) => `@${c.username}: "${String(c.text || '').slice(0, 50)}"`)
          .join(' · '),
        level: 'amber',
      });
    }

    return list;
  }, [metaData, metaIntel]);

  const buildWaUrl = (item: BotAlertRow) => {
    const prefix =
      item.type === 'vip_ready'
        ? '[VIP]'
        : item.type === 'unanswered' || item.type === 'bot_paused'
        ? '[ATENCION URGENTE]'
        : '[LEAD IG]';
    const lines = [
      `${prefix} *ALERTA KIA EL MARQUES*`,
      item.name ? `- Nombre: ${item.name}` : null,
      `- Usuario IG: @${item.username}`,
      item.phone ? `- WhatsApp: ${item.phone}` : null,
      item.amt ? `- Presupuesto: $${item.amt.toLocaleString('en-US')}` : null,
      `- Motivo: ${item.reason}`,
      `- Ultimo mensaje: ${item.lastMessage}`,
    ]
      .filter(Boolean)
      .join('\n');
    const base = selectedAdvisorPhone ? `https://wa.me/${cleanWaPhone(selectedAdvisorPhone)}` : 'https://wa.me/';
    return `${base}?text=${encodeURIComponent(lines)}`;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Semáforo superior */}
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
          <h2 style={{ margin: 0, fontSize: '19px', fontWeight: 800, color: '#05141F', display: 'flex', alignItems: 'center', gap: '8px' }}>
            🚨 Semáforo de Alertas en Vivo
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: '#64748b' }}>
            Monitoreo automático de DMs sin respuesta, chats pausados por el bot, anuncios Meta y leads VIP listos para asesor.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <select
            value={selectedAdvisorPhone}
            onChange={(e) => setSelectedAdvisorPhone(e.target.value)}
            style={{
              padding: '8px 10px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              fontSize: '12.5px',
              fontWeight: 600,
              background: '#fff',
            }}
          >
            <option value="">WhatsApp: elegir contacto al abrir</option>
            {ADVISORS.map((a) => (
              <option key={a.slug} value={a.phone}>
                Enviar directo a {a.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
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
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Escanear ahora
          </button>
        </div>
      </div>

      {/* Resumen 3 tarjetas semáforo */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
        <div style={{ background: urgentAlerts.length > 0 ? '#fef2f2' : '#f0fdf4', border: `1px solid ${urgentAlerts.length > 0 ? '#fecaca' : '#bbf7d0'}`, borderRadius: '12px', padding: '16px 18px' }}>
          <div style={{ fontSize: '11.5px', fontWeight: 800, color: urgentAlerts.length > 0 ? '#b91c1c' : '#15803d', textTransform: 'uppercase' }}>
            {urgentAlerts.length > 0 ? '🔴 Atención Humana Requerida' : '🟢 DMs Al Día'}
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#05141F', fontFamily: 'ui-monospace, monospace', margin: '4px 0' }}>
            {urgentAlerts.length}
          </div>
          <div style={{ fontSize: '12px', color: '#475569' }}>
            Chats sin respuesta (48h) o pausados por bot (7d)
          </div>
        </div>

        <div style={{ background: adAlerts.length > 0 ? '#fffbeb' : '#f0fdf4', border: `1px solid ${adAlerts.length > 0 ? '#fde68a' : '#bbf7d0'}`, borderRadius: '12px', padding: '16px 18px' }}>
          <div style={{ fontSize: '11.5px', fontWeight: 800, color: adAlerts.length > 0 ? '#b45309' : '#15803d', textTransform: 'uppercase' }}>
            {adAlerts.length > 0 ? '🟡 Alertas Meta Ads & Comentarios' : '🟢 Pauta & Comentarios OK'}
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#05141F', fontFamily: 'ui-monospace, monospace', margin: '4px 0' }}>
            {adAlerts.length}
          </div>
          <div style={{ fontSize: '12px', color: '#475569' }}>
            Facturación, anuncios ganadores pausados y comentarios
          </div>
        </div>

        <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '12px', padding: '16px 18px' }}>
          <div style={{ fontSize: '11.5px', fontWeight: 800, color: '#1d4ed8', textTransform: 'uppercase' }}>
            🔥 Leads VIP & Teléfonos Recientes (7 días)
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#05141F', fontFamily: 'ui-monospace, monospace', margin: '4px 0' }}>
            {vipAlerts.length + hotPhoneAlerts.length}
          </div>
          <div style={{ fontSize: '12px', color: '#475569' }}>
            {vipAlerts.length} VIP / Contado · {hotPhoneAlerts.length} con WhatsApp nuevo
          </div>
        </div>
      </div>

      {/* Sección 1: DMs Urgentes */}
      <div style={{ background: '#fff', borderRadius: '12px', padding: '18px 20px', border: '1px solid #e2e8f0' }}>
        <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800, color: '#05141F', display: 'flex', alignItems: 'center', gap: '7px' }}>
          <ShieldAlert size={16} color="#dc2626" /> Chats que Requieren Atención Humana ({urgentAlerts.length})
        </h3>
        {urgentAlerts.length === 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '14px', borderRadius: '9px', background: '#f0fdf4', color: '#15803d', fontSize: '13px', fontWeight: 600 }}>
            <CheckCircle2 size={16} /> Todos los DMs recientes están respondidos y sin pausas pendientes.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {urgentAlerts.map((a) => (
              <div
                key={a.id}
                style={{
                  border: '1px solid #fecaca',
                  background: '#fff5f5',
                  borderRadius: '10px',
                  padding: '12px 14px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <div style={{ flex: 1, minWidth: '240px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <strong style={{ color: '#05141F', fontSize: '13.5px' }}>
                      {a.name ? `${a.name} (@${a.username})` : `@${a.username}`}
                    </strong>
                    {a.phone && (
                      <span style={{ fontSize: '11.5px', fontFamily: 'ui-monospace, monospace', fontWeight: 700, color: '#1e293b' }}>
                        {a.phone}
                      </span>
                    )}
                    <span style={{ fontSize: '10.5px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', background: '#fee2e2', color: '#b91c1c' }}>
                      {a.type === 'unanswered' ? 'Sin respuesta' : 'Bot pausado'}
                    </span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#7f1d1d', marginTop: '3px', fontWeight: 600 }}>{a.reason}</div>
                  <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>"{a.lastMessage}"</div>
                </div>

                <a
                  href={buildWaUrl(a)}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 13px',
                    borderRadius: '8px',
                    background: '#dc2626',
                    color: '#fff',
                    fontSize: '12px',
                    fontWeight: 700,
                    textDecoration: 'none',
                  }}
                >
                  <Send size={13} /> Escalar a asesor ↗
                </a>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Sección 2: Alertas Meta Ads & Comentarios */}
      {adAlerts.length > 0 && (
        <div style={{ background: '#fff', borderRadius: '12px', padding: '18px 20px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800, color: '#05141F', display: 'flex', alignItems: 'center', gap: '7px' }}>
            <AlertTriangle size={16} color="#d97706" /> Alertas de Pauta Meta & Comentarios ({adAlerts.length})
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {adAlerts.map((item, idx) => (
              <div
                key={idx}
                style={{
                  padding: '11px 14px',
                  borderRadius: '9px',
                  background: item.level === 'red' ? '#fef2f2' : '#fffbeb',
                  border: `1px solid ${item.level === 'red' ? '#fecaca' : '#fde68a'}`,
                }}
              >
                <div style={{ fontWeight: 800, fontSize: '13px', color: '#05141F' }}>{item.title}</div>
                <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>{item.detail}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sección 3: Leads VIP & Teléfonos Recientes (7 días) */}
      <div style={{ background: '#fff', borderRadius: '12px', padding: '18px 20px', border: '1px solid #e2e8f0' }}>
        <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800, color: '#05141F', display: 'flex', alignItems: 'center', gap: '7px' }}>
          <Flame size={16} color="#2563EB" /> Leads VIP y WhatsApp Capturados (Últimos 7 días)
        </h3>
        {vipAlerts.length + hotPhoneAlerts.length === 0 ? (
          <div style={{ padding: '16px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
            No hay leads VIP o con teléfono nuevo en los últimos 7 días escaneados.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '10px' }}>
            {[...vipAlerts, ...hotPhoneAlerts].slice(0, 18).map((a) => {
              const isVip = a.type === 'vip_ready';
              return (
                <div
                  key={a.id}
                  style={{
                    border: isVip ? '1px solid #c4b5fd' : '1px solid #e2e8f0',
                    background: isVip ? '#faf5ff' : '#f8fafc',
                    borderRadius: '10px',
                    padding: '12px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '8px',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                      <strong style={{ fontSize: '13px', color: '#05141F' }}>
                        {a.name || `@${a.username}`}
                      </strong>
                      {a.amt && (
                        <span style={{ fontSize: '11px', fontWeight: 800, padding: '2px 7px', borderRadius: '6px', background: '#05141F', color: '#fff', fontFamily: 'ui-monospace, monospace' }}>
                          ${a.amt.toLocaleString('en-US')}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#2563EB', fontWeight: 700 }}>
                      @{a.username} {a.phone ? `· ${a.phone}` : ''}
                    </div>
                    <div style={{ fontSize: '11.5px', color: isVip ? '#6d28d9' : '#0f766e', fontWeight: 700, marginTop: '4px' }}>
                      {a.reason}
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '3px', lineHeight: 1.35 }}>
                      {a.lastMessage}
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '6px', borderTop: '1px solid rgba(0,0,0,0.06)' }}>
                    <span style={{ fontSize: '10.5px', color: '#94a3b8' }}>
                      {a.updated ? new Date(a.updated).toLocaleDateString('es-VE', { day: '2-digit', month: 'short' }) : ''}
                    </span>
                    <a
                      href={buildWaUrl(a)}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '5px 10px',
                        borderRadius: '7px',
                        background: '#16a34a',
                        color: '#fff',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        textDecoration: 'none',
                      }}
                    >
                      <Send size={11} /> Pasar a asesor ↗
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
