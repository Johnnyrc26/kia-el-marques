'use client';

import React, { useState } from 'react';
import {
  BookOpen,
  Presentation,
  Rocket,
  CheckCircle2,
  Target,
  Film,
  Calendar,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { LeadSubmission } from '@/types';

interface PlaybookEstrategiaViewProps {
  leads: LeadSubmission[];
  metaData: any | null;
  metaIntel: any | null;
}

const fmtNum = (n: number) => Math.round(n || 0).toLocaleString('en-US');
const fmtUSD = (n: number, dec = 2) =>
  '$' + (Number.isFinite(n) ? n : 0).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });

export function PlaybookEstrategiaView({ leads, metaData, metaIntel }: PlaybookEstrategiaViewProps) {
  const [section, setSection] = useState<'playbook' | 'pitch' | 'roadmap'>('playbook');

  const campaigns: any[] = metaData?.adAccount?.campaigns || metaData?.campaigns || [];
  const totalSpend = Number(
    metaData?.adAccount?.amountSpent ||
      metaData?.ads?.totalSpend ||
      campaigns.reduce((s, c) => s + Number(c.amountSpent || 0), 0)
  );
  const dmsTotal = Number(metaIntel?.dms?.totalScanned || 0);
  const webLeads = leads.length;
  const totalContacts = dmsTotal + webLeads;
  const costPerContact = totalContacts > 0 ? totalSpend / totalContacts : 0;
  const igFollowers = Number(metaData?.instagram?.followersCount ?? metaData?.instagram?.followers_count ?? 0);
  const medianBudget = Number(metaIntel?.purchasingPower?.median || 0);
  const withPhone = Number(metaIntel?.dms?.withPhoneCount || 0);
  const attentionRate = Number(metaIntel?.dms?.attentionRatePct || 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Header + Sub-navegación */}
      <div
        style={{
          background: 'linear-gradient(135deg, #05141F 0%, #0F2940 100%)',
          color: '#fff',
          borderRadius: '14px',
          padding: '22px 26px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '14px',
        }}
      >
        <div>
          <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#93c5fd', marginBottom: '4px' }}>
            Manual Operativo & Estrategia Comercial · @kiaelmarques
          </div>
          <h2 style={{ margin: 0, fontSize: '21px', fontWeight: 800 }}>
            Playbook de Instagram, Pitch Gerencial & Hoja de Ruta
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: 'rgba(255,255,255,0.78)' }}>
            Estándares de contenido, regla 70/30 de pauta y guión de reunión actualizado con tus métricas en vivo.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {[
            { id: 'playbook', label: '📘 Playbook IG', icon: <BookOpen size={14} /> },
            { id: 'pitch', label: '🎯 Pitch Gerencial', icon: <Presentation size={14} /> },
            { id: 'roadmap', label: '🚀 Próximos Pasos', icon: <Rocket size={14} /> },
          ].map((tab) => {
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id as any)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 14px',
                  borderRadius: '9px',
                  border: active ? 'none' : '1px solid rgba(255,255,255,0.22)',
                  background: active ? '#ffffff' : 'rgba(255,255,255,0.08)',
                  color: active ? '#05141F' : '#ffffff',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ============================================================ */}
      {/* SECCIÓN 1: PLAYBOOK OPERATIVO DE INSTAGRAM                   */}
      {/* ============================================================ */}
      {section === 'playbook' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Tono de Voz & Reglas de Marca */}
          <div style={{ background: '#fff', borderRadius: '12px', padding: '20px', border: '1px solid #e2e8f0' }}>
            <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800, color: '#05141F', display: 'flex', alignItems: 'center', gap: '7px' }}>
              <ShieldCheck size={16} color="#2563EB" /> Tono de Voz & Reglas Innegociables de Marca
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
              {[
                {
                  title: 'Nomenclatura Oficial',
                  desc: 'Nunca anteponer "Kia" al nombre del modelo. Se dice "Soluto 2027", "Sonet 2027", "Seltos 2027", "Tasman 2027" o "Picanto 2027". Usar "Kia" solo para "Kia El Marqués" o la marca.',
                },
                {
                  title: 'Financiamiento Transparente',
                  desc: 'Siempre decir "hasta el 70% / 90%" sujeto a evaluación bancaria. Nunca prometer aprobación automática ni entregas inmediatas en crédito (entrega inmediata aplica solo De Contado).',
                },
                {
                  title: 'Cercano, Ejecutivo y Sin Relleno',
                  desc: 'Evitar muletillas ("¿me regalas...?", frases genéricas). Hablar como un asesor premium de Caracas: directo al beneficio, precio llave en mano y garantía de 5 años / 100.000 km.',
                },
              ].map((r) => (
                <div key={r.title} style={{ background: '#f8fafc', borderRadius: '10px', padding: '14px', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontWeight: 800, fontSize: '13px', color: '#05141F', marginBottom: '4px' }}>{r.title}</div>
                  <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.45 }}>{r.desc}</div>
                </div>
              ))}
            </div>
          </div>

          {/* 4 Pilares + 4 Formatos Ganadores */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '16px' }}>
            {/* 4 Formatos Ganadores */}
            <div style={{ background: '#fff', borderRadius: '12px', padding: '20px', border: '1px solid #e2e8f0' }}>
              <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800, color: '#05141F', display: 'flex', alignItems: 'center', gap: '7px' }}>
                <Film size={16} /> Los 4 Formatos Ganadores en Reels
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {[
                  { tag: 'Formato A · 20–30 s', title: 'Gancho + 3 Beneficios + CTA', desc: 'Ideal para pauta fría Click-to-DM. Abre con objeción real (ej. usado vs 0 km), 3 atributos clave y cierre "Escribe SOLUTO / SELTOS abajo".' },
                  { tag: 'Formato B · 20–30 s', title: 'Asesor Responde 1 Duda Real', desc: 'Cámara directa en showroom respondiendo preguntas top de DMs (inicial mínima, bancos aliados, garantía oficial, diferencia MT vs AT).' },
                  { tag: 'Formato C · 12–18 s', title: 'ASMR / Detalles Premium', desc: 'Sin voz en off: encendido, pantalla, cámara 360°, tapicería, llave inteligente. Alto alcance orgánico y guardados.' },
                  { tag: 'Formato D · 15–20 s', title: 'Entrega Feliz / Prueba Social', desc: 'Cliente recibiendo su 0 km en El Marqués. Dispara confianza inmediata en tráfico de retargeting.' },
                ].map((f) => (
                  <div key={f.title} style={{ padding: '11px 13px', borderRadius: '9px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                      <strong style={{ fontSize: '13px', color: '#05141F' }}>{f.title}</strong>
                      <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', background: '#dbeafe', color: '#1d4ed8' }}>{f.tag}</span>
                    </div>
                    <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.4 }}>{f.desc}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Parrilla Semanal + Rutina Stories + Regla 70/30 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ background: '#fff', borderRadius: '12px', padding: '20px', border: '1px solid #e2e8f0' }}>
                <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800, color: '#05141F', display: 'flex', alignItems: 'center', gap: '7px' }}>
                  <Calendar size={16} /> Parrilla Semanal Recomendada (4 Posts/Sem)
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12.5px' }}>
                  {[
                    { day: 'Lunes · 7:00 p. m.', item: 'Reel de Financiamiento / Objeción real (Formato B) → Click-to-DM' },
                    { day: 'Miércoles · 7:30 p. m.', item: 'Carrusel Producto / Interior (Soluto, Sonet, Seltos o Tasman)' },
                    { day: 'Viernes · 6:30 p. m.', item: 'Reel Gancho Comercial o Comparativa MT vs AT (Formato A)' },
                    { day: 'Domingo · 7:00 p. m.', item: 'Entrega Feliz / Truco de Llave / ASMR Showroom (Formato C o D)' },
                  ].map((p) => (
                    <div key={p.day} style={{ display: 'flex', gap: '10px', padding: '8px 10px', borderRadius: '8px', background: '#f8fafc' }}>
                      <strong style={{ color: '#05141F', minWidth: '135px' }}>{p.day}</strong>
                      <span style={{ color: '#475569' }}>{p.item}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ background: '#fff', borderRadius: '12px', padding: '20px', border: '1px solid #e2e8f0' }}>
                <h3 style={{ margin: '0 0 10px', fontSize: '15px', fontWeight: 800, color: '#05141F', display: 'flex', alignItems: 'center', gap: '7px' }}>
                  <Target size={16} color="#16a34a" /> Regla de Oro para Pauta en Instagram (70 / 30)
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '10px', padding: '12px' }}>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: '#1d4ed8' }}>70% Tráfico Frío</div>
                    <div style={{ fontSize: '11.5px', color: '#334155', marginTop: '4px', lineHeight: 1.4 }}>
                      Gran Caracas (+29 km) · 28–60 años · Advantage+ Off · Reels Click-to-DM enfocados en Soluto / Financiamiento / Seltos.
                    </div>
                  </div>
                  <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '10px', padding: '12px' }}>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: '#15803d' }}>30% Retargeting</div>
                    <div style={{ fontSize: '11.5px', color: '#334155', marginTop: '4px', lineHeight: 1.4 }}>
                      Visitantes web + interactuadores IG 30 días. Creativos de entregas, showroom El Marqués y llamado a visita con cita.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* SECCIÓN 2: PITCH GERENCIAL (ALIMENTADO EN VIVO)              */}
      {/* ============================================================ */}
      {section === 'pitch' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Apertura de 30 segundos en vivo */}
          <div style={{ background: '#fff', borderRadius: '12px', padding: '22px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '11px', fontWeight: 800, color: '#2563EB', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '6px' }}>
              Apertura de 30 Segundos (Auto-actualizada con tus datos en vivo)
            </div>
            <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.6, color: '#05141F', fontWeight: 500, background: '#f8fafc', padding: '16px 18px', borderRadius: '10px', borderLeft: '4px solid #05141F' }}>
              “Con una inversión acumulada de <strong>{fmtUSD(totalSpend)}</strong> en Meta Ads hemos generado{' '}
              <strong>{fmtNum(totalContacts)} contactos directos reales</strong> ({fmtNum(dmsTotal)} conversaciones en Instagram DM +{' '}
              {fmtNum(webLeads)} cotizaciones web), a un costo promedio de <strong>{fmtUSD(costPerContact)} por contacto</strong>. Ya capturamos{' '}
              <strong>{fmtNum(withPhone + webLeads)} números de WhatsApp calificados</strong>, la comunidad superó los{' '}
              <strong>{fmtNum(igFollowers)} seguidores</strong>, el bot mantiene un <strong>{attentionRate}% de atención</strong> y la mediana de inicial declarada es de{' '}
              <strong>{medianBudget > 0 ? fmtUSD(medianBudget, 0) : '$7,000'}</strong>. Con una sola unidad vendida se multiplica toda la inversión publicitaria.”
            </p>
          </div>

          {/* 3 Preguntas Difíciles de Gerencia */}
          <div style={{ background: '#fff', borderRadius: '12px', padding: '20px', border: '1px solid #e2e8f0' }}>
            <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800, color: '#05141F' }}>
              ❓ Respuestas Listas ante Preguntas de Dirección
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {[
                {
                  q: '“¿Por qué casi todos los clientes preguntan por financiamiento?”',
                  a: 'Porque el comprador de Caracas hoy decide por cuota e inicial disponible (mediana ~$6,500–$7,000). Usar financiamiento como gancho trae volumen masivo a $0.17–$0.26 por chat, y dentro de ese mismo flujo aparecen compradores De Contado y perfiles VIP (> $8k) listos para cierre rápido.',
                },
                {
                  q: '“¿Por qué antes se gastó presupuesto fuera de Caracas?”',
                  a: 'En las primeras pruebas Meta abrió distribución regional amplia. Ya se corrigió la segmentación a Gran Caracas (+29 km), edades 28–60 y Advantage+ Audience desactivado para concentrar cada dólar en compradores que sí pueden visitar el showroom de El Marqués.',
                },
                {
                  q: '“¿Cómo sabemos qué canal rinde más: Instagram DM o la Web?”',
                  a: 'No compiten, se complementan: Instagram DM con el Bot IA es el motor de volumen (califica inicial, banco y modelo 24/7), mientras kiaelmarques.com filtra compradores de altísima intención que llenan el quiz completo y llegan listos para asignación inmediata.',
                },
              ].map((item) => (
                <div key={item.q} style={{ padding: '14px 16px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontWeight: 800, fontSize: '13.5px', color: '#05141F', marginBottom: '4px' }}>{item.q}</div>
                  <div style={{ fontSize: '12.5px', color: '#475569', lineHeight: 1.5 }}>{item.a}</div>
                </div>
              ))}
            </div>
          </div>

          {/* 3 Pedidos Concretos */}
          <div style={{ background: '#fff', borderRadius: '12px', padding: '20px', border: '1px solid #e2e8f0' }}>
            <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800, color: '#05141F' }}>
              🚀 Los 3 Pedidos Concretos para Escalar el Mes
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
              {[
                { n: '1', title: 'Sostener Pauta 70/30 sin pausas', desc: 'Mantener activos los anuncios ganadores de Soluto y Financiamiento (< $0.30/chat) y sumar retargeting con entregas reales.' },
                { n: '2', title: 'SLA de Asesores < 15 min', desc: 'Cuando el CRM de Tópicos IG o Web entrega un WhatsApp nuevo, el contacto en los primeros 15 min duplica las visitas al showroom.' },
                { n: '3', title: '2 horas/semana de grabación en piso', desc: 'Grabar 3 Reels cortos semanales con asesores y unidades disponibles (Soluto MT/AT, Sonet, Seltos, Tasman) para mantener CPM bajo.' },
              ].map((p) => (
                <div key={p.n} style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '10px', padding: '14px' }}>
                  <div style={{ fontWeight: 800, fontSize: '13.5px', color: '#15803d', marginBottom: '4px' }}>
                    {p.n}. {p.title}
                  </div>
                  <div style={{ fontSize: '12px', color: '#334155', lineHeight: 1.45 }}>{p.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* SECCIÓN 3: HOJA DE RUTA & PRÓXIMOS PASOS                     */}
      {/* ============================================================ */}
      {section === 'roadmap' && (
        <div style={{ background: '#fff', borderRadius: '12px', padding: '22px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ margin: '0 0 14px', fontSize: '16px', fontWeight: 800, color: '#05141F', display: 'flex', alignItems: 'center', gap: '7px' }}>
            <Sparkles size={17} color="#2563EB" /> Prioridades Operativas Activas (@kiaelmarques)
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {[
              {
                step: 'Prioridad 1',
                title: 'Alinear pauta y creatividades al presupuesto real (≤ $8,000)',
                desc: 'Más del 65% de los leads declaran inicial ≤ $8,000. Mantener Soluto MT/AT + Provincial (hasta 90%) y Banesco (hasta 70%) como motor principal de volumen, y derivar > $8k / De Contado a Sonet, Seltos y Tasman.',
                badge: 'Alto impacto',
              },
              {
                step: 'Prioridad 2',
                title: 'Publicar en el pico real: noches (6:00 – 10:59 p. m. VET) y Vie–Lun',
                desc: 'El mapa de calor de DMs confirma que el mayor volumen ocurre en horario nocturno y fines de semana. Programar Reels y Carruseles entre 6:30 y 8:00 p. m.',
                badge: 'Inmediato',
              },
              {
                step: 'Prioridad 3',
                title: 'Grabar 3 Reels cortos (20–25 s) atacando las objeciones top del Radar',
                desc: '1) Usado vs Soluto 0 km · 2) Cómo funciona el financiamiento bancario en Bs vs Financiera USD · 3) Por qué Sonet / Seltos 2027 dominan el segmento SUV en Caracas.',
                badge: 'Contenido',
              },
              {
                step: 'Prioridad 4',
                title: 'Activar campañas de rescate desde CRM Tópicos IG',
                desc: 'Usar el filtro "< $5,000" (Provincial 90%) y "$5,000 – $8,000" (Soluto MT/AT) para descargar el CSV semanal y repartir lotes fríos/tibios a los asesores.',
                badge: 'Ventas',
              },
              {
                step: 'Prioridad 5',
                title: 'Subir conversión DM → WhatsApp / Cita Showroom al 20%+',
                desc: 'Revisar diariamente la pestaña Alertas en Vivo para resolver en minutos cualquier chat pausado por el bot y escalar los VIP con 1 clic.',
                badge: 'Conversión',
              },
            ].map((item) => (
              <div
                key={item.step}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '10px',
                  padding: '14px 16px',
                  borderRadius: '10px',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                }}
              >
                <div style={{ flex: 1, minWidth: '250px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <CheckCircle2 size={15} color="#16a34a" />
                    <span style={{ fontSize: '11px', fontWeight: 800, color: '#2563EB', textTransform: 'uppercase' }}>{item.step}</span>
                    <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: '#e2e8f0', color: '#334155' }}>
                      {item.badge}
                    </span>
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '14px', color: '#05141F', marginBottom: '3px' }}>{item.title}</div>
                  <div style={{ fontSize: '12.5px', color: '#475569', lineHeight: 1.45 }}>{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
