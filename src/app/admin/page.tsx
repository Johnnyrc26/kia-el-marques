'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { 
  Search, 
  Download, 
  RefreshCw, 
  LogOut, 
  MessageCircle, 
  Phone, 
  Mail, 
  Palette, 
  CheckCircle2, 
  Clock, 
  ShieldCheck, 
  X, 
  Copy, 
  Check, 
  Briefcase,
  Users,
  Eye,
  Trash2,
  Calendar,
  CreditCard,
  FileText,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  Send,
  AlertTriangle,
  BarChart3,
  PieChart,
  TrendingUp,
  Car,
  Filter,
  Sparkles,
  Award,
  Layers,
  ArrowRight,
  UserX,
  Globe,
  Megaphone,
  Calculator,
} from 'lucide-react';
import { LeadSubmission } from '@/types';
import { ADVISORS, Advisor } from '@/data/advisors';
import { Resumen360View } from '@/components/admin/Resumen360View';
import { ClarityAnalyticsView } from '@/components/admin/ClarityAnalyticsView';
import { MetaAdsView } from '@/components/admin/MetaAdsView';
import { FinancingCalculatorView } from '@/components/admin/FinancingCalculatorView';
import { SaludDigitalView } from '@/components/admin/SaludDigitalView';
import { BotManagerView } from '@/components/admin/BotManagerView';
import { PanelVisualBIView } from '@/components/admin/PanelVisualBIView';
import { SegmentacionLeadsView } from '@/components/admin/SegmentacionLeadsView';
import { AlertasEnVivoView } from '@/components/admin/AlertasEnVivoView';
import { PlaybookEstrategiaView } from '@/components/admin/PlaybookEstrategiaView';
import QuickModelFinancingModal from '@/components/QuickModelFinancingModal';

export default function AdminPage() {
  const [password, setPassword] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [leads, setLeads] = useState<LeadSubmission[]>([]);
  const [loading, setLoading] = useState(false);
  
  // Tabs: resumen | panel_visual | segmentacion | alertas | playbook | prospectos | asesores | metricas | clarity | meta | financiamiento | salud | bot
  const [activeTab, setActiveTab] = useState<'resumen' | 'panel_visual' | 'segmentacion' | 'alertas' | 'playbook' | 'prospectos' | 'asesores' | 'metricas' | 'clarity' | 'meta' | 'financiamiento' | 'salud' | 'bot'>('resumen');
  const [financingTargetLead, setFinancingTargetLead] = useState<{
    fullName?: string;
    phone?: string;
    model?: string;
    buyerType?: 'natural' | 'juridica';
  } | null>(null);

  // Modal de Cotización Rápida de Financiamiento por Modelo (Exclusivo Admin)
  const [quickFinancingModalData, setQuickFinancingModalData] = useState<{
    model: string;
    clientName?: string;
    clientPhone?: string;
  } | null>(null);

  // Filters
  const [filterModel, setFilterModel] = useState('todos');
  const [filterStatus, setFilterStatus] = useState('todos');
  const [filterAdvisor, setFilterAdvisor] = useState('todos');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals & State
  const [selectedLead, setSelectedLead] = useState<LeadSubmission | null>(null);
  const [assigningLead, setAssigningLead] = useState<LeadSubmission | null>(null);
  const [leadToDelete, setLeadToDelete] = useState<LeadSubmission | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [justRefreshed, setJustRefreshed] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Clarity API State
  const [clarityToken, setClarityToken] = useState<string>('');
  const [clarityData, setClarityData] = useState<any | null>(null);
  const [clarityLoading, setClarityLoading] = useState(false);
  const [clarityError, setClarityError] = useState<string | null>(null);

  // Meta Ads State
  const [metaData, setMetaData] = useState<any | null>(null);
  const [metaLoading, setMetaLoading] = useState(false);
  const [metaError, setMetaError] = useState<string | null>(null);

  // Meta Intelligence (DMs + Comentarios) State
  const [metaIntel, setMetaIntel] = useState<any | null>(null);
  const [metaIntelLoading, setMetaIntelLoading] = useState(false);

  // Desactivar el tracking/captura de Microsoft Clarity en el panel de administración
  // (mantiene activa la recepción de métricas vía API pero bloquea la grabación de sesiones del admin)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const c = (window as any).clarity;
      if (typeof c === 'function') {
        try {
          c('stop');
        } catch {}
      }
    }
  }, []);

  // Cargar métricas de Clarity y Meta automáticamente al autenticarse y refrescar Meta + Leads cada 5 min
  useEffect(() => {
    if (typeof window !== 'undefined' && isAuthenticated) {
      const savedToken = localStorage.getItem('kia_clarity_token') || '';
      if (savedToken) setClarityToken(savedToken);
      const activePass = sessionStorage.getItem('kia_admin_pass') || password || '';
      fetchClarityMetrics(savedToken || undefined);
      fetchMetaData(false, activePass);
      fetchMetaIntel(false, activePass);

      const intervalId = setInterval(() => {
        const currentPass = sessionStorage.getItem('kia_admin_pass') || password || '';
        if (currentPass) {
          fetchLeads(currentPass);
          fetchMetaData(false, currentPass);
          fetchMetaIntel(false, currentPass);
        }
      }, 5 * 60 * 1000);

      return () => clearInterval(intervalId);
    }
  }, [isAuthenticated]);

  const fetchClarityMetrics = async (tokenToUse?: string, force = false) => {
    setClarityLoading(true);
    setClarityError(null);
    try {
      // Proteger la cuota de 10 peticiones/día de Clarity mediante caché local en navegador
      if (!force && typeof window !== 'undefined') {
        try {
          localStorage.removeItem('kia_clarity_cache_data');
          localStorage.removeItem('kia_clarity_cache_data_v2');
          localStorage.removeItem('kia_clarity_cache_data_v3');
          localStorage.removeItem('kia_clarity_cache_data_v4');
          localStorage.removeItem('kia_clarity_cache_data_v5');
          localStorage.removeItem('kia_clarity_custom_report_v4');
          localStorage.removeItem('kia_clarity_custom_report_v5');
          localStorage.removeItem('kia_clarity_custom_report_v6');
        } catch {}

        // 1. Revisar si hay un reporte personalizado pegado por el usuario
        const savedCustomReport = localStorage.getItem('kia_clarity_custom_report_v7');
        if (savedCustomReport) {
          try {
            const parsedCustom = JSON.parse(savedCustomReport);
            if (parsedCustom?.summary && parsedCustom.summary.totalSessions >= 5136) {
              setClarityData(parsedCustom);
              setClarityLoading(false);
              return;
            } else {
              localStorage.removeItem('kia_clarity_custom_report_v7');
            }
          } catch {}
        }
      }

      const savedPass = sessionStorage.getItem('kia_admin_pass') || password || '';
      const url = `/api/clarity?adminKey=${encodeURIComponent(savedPass)}${force ? '&force=true' : ''}&_t=${Date.now()}`;
      const headers: Record<string, string> = {};
      const token = tokenToUse !== undefined ? tokenToUse : clarityToken;
      if (token) headers['x-clarity-token'] = token;
      const res = await fetch(url, { headers, cache: 'no-store' });
      const rawText = await res.text();
      let data: any = null;
      try {
        data = JSON.parse(rawText);
      } catch {
        setClarityError('Respuesta no válida de la API de Clarity');
        return;
      }
      if (data?.data) {
        setClarityData(data.data);
        setClarityError(null);
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('kia_clarity_cache_data_v4', JSON.stringify(data.data));
            localStorage.setItem('kia_clarity_cache_time_v4', Date.now().toString());
          } catch {}
        }
      } else if (res.ok && data?.success) {
        setClarityData(data.data);
        setClarityError(null);
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('kia_clarity_cache_data_v4', JSON.stringify(data.data));
            localStorage.setItem('kia_clarity_cache_time_v4', Date.now().toString());
          } catch {}
        }
      } else {
        setClarityError(data?.error || null);
      }
    } catch (e: any) {
      console.warn('Clarity fetch caught error:', e);
    } finally {
      setClarityLoading(false);
    }
  };

  const saveClarityToken = (tok: string) => {
    const clean = tok.trim();
    setClarityToken(clean);
    if (typeof window !== 'undefined') localStorage.setItem('kia_clarity_token', clean);
    if (clean) fetchClarityMetrics(clean, true);
  };

  const fetchMetaIntel = async (force = false, passOverride?: string) => {
    setMetaIntelLoading(true);
    try {
      const activePass = passOverride ?? (typeof window !== 'undefined' ? sessionStorage.getItem('kia_admin_pass') : null) ?? password;
      const res = await fetch(
        `/api/meta/intelligence?${force ? 'refresh=true&' : ''}adminKey=${encodeURIComponent(activePass || '')}&_t=${Date.now()}`,
        {
          headers: activePass ? { Authorization: `Bearer ${activePass}` } : undefined,
          cache: 'no-store',
        }
      );
      if (res.ok) {
        const data = await res.json();
        setMetaIntel(data);
      }
    } catch (e) {
      console.warn('Meta intelligence fetch warning:', e);
    } finally {
      setMetaIntelLoading(false);
    }
  };

  const fetchMetaData = async (force = false, passOverride?: string) => {
    setMetaLoading(true);
    setMetaError(null);
    try {
      const activePass = passOverride ?? (typeof window !== 'undefined' ? sessionStorage.getItem('kia_admin_pass') : null) ?? password;
      const res = await fetch(
        `/api/meta?${force ? 'refresh=true&' : ''}adminKey=${encodeURIComponent(activePass || '')}&_t=${Date.now()}`,
        {
          headers: activePass ? { Authorization: `Bearer ${activePass}` } : undefined,
          cache: 'no-store',
        }
      );
      const rawText = await res.text();
      let data: any = null;
      try {
        data = JSON.parse(rawText);
      } catch {
        setMetaError('Respuesta no válida del endpoint de Meta');
        return;
      }
      if (data?.adAccount) {
        setMetaData(data);
        setMetaError(null);
      } else if (res.ok && data) {
        setMetaData(data);
        setMetaError(null);
      } else {
        setMetaError(data?.error || null);
      }
    } catch (e: any) {
      console.warn('Meta fetch caught error:', e);
    } finally {
      setMetaLoading(false);
    }
  };

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [filterModel, filterStatus, filterAdvisor, searchQuery]);

  // Check existing session on mount (including shared Super Admin HttpOnly session from /oficina)
  useEffect(() => {
    const savedKey = sessionStorage.getItem('kia_admin_pass');
    if (savedKey) {
      setPassword(savedKey);
      fetchLeads(savedKey);
      return;
    }
    fetch('/api/oficina/auth', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((sess) => {
        if (sess?.authenticated && sess?.canAccessAdmin && sess?.adminKey) {
          sessionStorage.setItem('kia_admin_pass', sess.adminKey);
          setPassword(sess.adminKey);
          fetchLeads(sess.adminKey);
        }
      })
      .catch(() => {});
  }, []);

  // Guardar y sincronizar asignaciones locales de asesores para máxima resiliencia
  const saveLeadOverrideLocal = (id: string, updates: Partial<LeadSubmission>) => {
    if (typeof window === 'undefined') return;
    try {
      const stored = localStorage.getItem('kia_admin_lead_overrides_v2');
      const overrides: Record<string, Partial<LeadSubmission>> = stored ? JSON.parse(stored) : {};
      overrides[id] = { ...(overrides[id] || {}), ...updates };
      localStorage.setItem('kia_admin_lead_overrides_v2', JSON.stringify(overrides));
    } catch {}
  };

  const fetchLeads = async (pass: string) => {
    setLoading(true);
    setLoginError('');

    // 1. Cargar caché local inmediato para que la interfaz nunca parpadee ni pierda datos
    if (typeof window !== 'undefined') {
      try {
        const cachedLeads = localStorage.getItem('kia_admin_leads_cache_v2');
        if (cachedLeads) {
          const parsed = JSON.parse(cachedLeads);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setLeads(parsed);
          }
        }
      } catch {}
    }

    try {
      const res = await fetch(`/api/leads?adminKey=${encodeURIComponent(pass)}&_t=${Date.now()}`, {
        headers: { Authorization: `Bearer ${pass}` },
        cache: 'no-store',
      });
      if (res.status === 401) {
        setIsAuthenticated(false);
        setLoginError('Contraseña incorrecta. Inténtalo nuevamente.');
        sessionStorage.removeItem('kia_admin_pass');
      } else {
        const data = await res.json();
        if (data.success && Array.isArray(data.leads)) {
          setIsAuthenticated(true);
          sessionStorage.setItem('kia_admin_pass', pass);

          // 2. Combinar con las asignaciones locales guardadas en el navegador
          let finalLeads = data.leads;
          if (typeof window !== 'undefined') {
            try {
              const stored = localStorage.getItem('kia_admin_lead_overrides_v2');
              const overrides: Record<string, Partial<LeadSubmission>> = stored ? JSON.parse(stored) : {};
              if (Object.keys(overrides).length > 0) {
                finalLeads = data.leads.map((l: LeadSubmission) => {
                  const ov = l.id ? overrides[l.id] : null;
                  return ov ? { ...l, ...ov } : l;
                });
              }
              localStorage.setItem('kia_admin_leads_cache_v2', JSON.stringify(finalLeads));
            } catch {}
          }

          setLeads(finalLeads);
        }
      }
    } catch (err) {
      console.error(err);
      setLoginError('Error de conexión al servidor.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLeads(password);
    // Sincronizar sesión Super Admin compartida con /oficina en segundo plano
    fetch('/api/oficina/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'johnny.rojas@kiaelmarques.com', password }),
    }).catch(() => {});
  };

  const handleLogout = () => {
    sessionStorage.removeItem('kia_admin_pass');
    fetch('/api/oficina/auth', { method: 'DELETE' }).catch(() => {});
    setIsAuthenticated(false);
    setPassword('');
    setLeads([]);
    setSelectedLead(null);
  };

  const handleStatusChange = async (leadId: string, newStatus: LeadSubmission['status']) => {
    try {
      setLeads((prev) => {
        const next = prev.map((l) => (l.id === leadId ? { ...l, status: newStatus } : l));
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('kia_admin_leads_cache_v2', JSON.stringify(next));
          } catch {}
        }
        return next;
      });

      if (selectedLead && selectedLead.id === leadId) {
        setSelectedLead((prev) => (prev ? { ...prev, status: newStatus } : null));
      }

      saveLeadOverrideLocal(leadId, { status: newStatus });

      const savedKey = sessionStorage.getItem('kia_admin_pass') || password || '';
      await fetch(`/api/leads?adminKey=${encodeURIComponent(savedKey)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${savedKey}`,
        },
        keepalive: true,
        body: JSON.stringify({ id: leadId, status: newStatus }),
      });
    } catch (err) {
      console.error('Error updating status:', err);
    }
  };

  const formatWhatsAppPhone = (phone?: string): string => {
    if (!phone) return '';
    const digits = phone.replace(/[^0-9]/g, '');
    if (!digits) return '';
    if (digits.startsWith('58')) return digits;
    if (digits.startsWith('0')) return '58' + digits.slice(1);
    if (digits.length === 10 && digits.startsWith('4')) return '58' + digits;
    return digits.length > 7 ? '58' + digits : digits;
  };

  const resolveColorSwatch = (colorName?: string): { hex: string; isSpecial: boolean; isLight: boolean } => {
    if (!colorName) return { hex: '#94a3b8', isSpecial: true, isLight: false };
    const lower = colorName.toLowerCase().trim();

    if (
      lower.includes('cualquiera') ||
      lower.includes('piso') ||
      lower.includes('no definido') ||
      lower.includes('por coordinar') ||
      lower.includes('por definir')
    ) {
      return { hex: '#94a3b8', isSpecial: true, isLight: false };
    }

    // Whites
    if (lower.includes('white') || lower.includes('blanco')) {
      return { hex: '#ffffff', isSpecial: false, isLight: true };
    }
    // Titanium / Silvers
    if (lower.includes('titanium') || lower.includes('titanio')) {
      return { hex: '#a8adb2', isSpecial: false, isLight: false };
    }
    if (lower.includes('silver') || lower.includes('plata') || lower.includes('cerámica') || lower.includes('ceramic')) {
      return { hex: '#c0c2c4', isSpecial: false, isLight: true };
    }
    // Grays
    if (lower.includes('interstellar') || lower.includes('interestelar')) {
      return { hex: '#3f4448', isSpecial: false, isLight: false };
    }
    if (lower.includes('gravity') || lower.includes('grafito') || lower.includes('gravedad')) {
      return { hex: '#363c40', isSpecial: false, isLight: false };
    }
    if (lower.includes('steel gray') || lower.includes('gris acero')) {
      return { hex: '#71767c', isSpecial: false, isLight: false };
    }
    if (lower.includes('panthera') || lower.includes('metal')) {
      return { hex: '#3e4147', isSpecial: false, isLight: false };
    }
    if (lower.includes('platina') || lower.includes('platino') || lower.includes('astro')) {
      return { hex: '#4b5563', isSpecial: false, isLight: false };
    }
    if (lower.includes('gray') || lower.includes('gris')) {
      return { hex: '#64748b', isSpecial: false, isLight: false };
    }
    // Blacks
    if (lower.includes('black') || lower.includes('negro') || lower.includes('aurora')) {
      return { hex: '#111111', isSpecial: false, isLight: false };
    }
    // Blues
    if (lower.includes('blue stone') || lower.includes('azul pizarra')) {
      return { hex: '#34495e', isSpecial: false, isLight: false };
    }
    if (lower.includes('denim') || lower.includes('vesta') || lower.includes('astra')) {
      return { hex: '#1e3a5f', isSpecial: false, isLight: false };
    }
    if (lower.includes('ocean') || lower.includes('océano') || lower.includes('deep chroma') || lower.includes('profundo')) {
      return { hex: '#0f2744', isSpecial: false, isLight: false };
    }
    if (lower.includes('pluton') || lower.includes('plutón')) {
      return { hex: '#2563eb', isSpecial: false, isLight: false };
    }
    if (lower.includes('mineral') || lower.includes('smoke') || lower.includes('humo')) {
      return { hex: '#1e4e66', isSpecial: false, isLight: false };
    }
    if (lower.includes('imperial')) {
      return { hex: '#102a43', isSpecial: false, isLight: false };
    }
    if (lower.includes('blue') || lower.includes('azul')) {
      return { hex: '#2563eb', isSpecial: false, isLight: false };
    }
    // Reds & Oranges
    if (lower.includes('red') || lower.includes('rojo')) {
      return { hex: '#b22222', isSpecial: false, isLight: false };
    }
    if (lower.includes('orange') || lower.includes('naranja') || lower.includes('mars') || lower.includes('marte')) {
      return { hex: '#ea580c', isSpecial: false, isLight: false };
    }
    // Greens
    if (lower.includes('green') || lower.includes('verde') || lower.includes('olive') || lower.includes('oliva')) {
      return { hex: '#2e4c38', isSpecial: false, isLight: false };
    }
    // Beiges & Tan
    if (lower.includes('beige') || lower.includes('tan') || lower.includes('champagne')) {
      return { hex: '#d4b996', isSpecial: false, isLight: false };
    }

    return { hex: '#64748b', isSpecial: false, isLight: false };
  };

  // Asignar asesor directamente en el sistema (sin abrir WhatsApp)
  const handleAssignAdvisorOnly = async (lead: LeadSubmission, advisor: Advisor | null) => {
    const newAdvisorName = advisor ? advisor.name : undefined;
    const newAdvisorSlug = advisor ? advisor.slug : undefined;
    const newStatus = (!lead.status || lead.status === 'nuevo') && advisor ? 'en_seguimiento' : (lead.status || 'nuevo');

    const updatedLead: LeadSubmission = {
      ...lead,
      advisor_name: newAdvisorName,
      advisor_slug: newAdvisorSlug,
      status: newStatus,
    };

    setLeads((prev) => {
      const next = prev.map((l) => (l.id === lead.id ? updatedLead : l));
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('kia_admin_leads_cache_v2', JSON.stringify(next));
        } catch {}
      }
      return next;
    });

    if (selectedLead && selectedLead.id === lead.id) {
      setSelectedLead(updatedLead);
    }
    setAssigningLead(null);

    // Guardar en overrides locales permanentes
    if (lead.id) {
      saveLeadOverrideLocal(lead.id, {
        advisor_name: newAdvisorName,
        advisor_slug: newAdvisorSlug,
        status: newStatus,
      });
    }

    try {
      const savedKey = sessionStorage.getItem('kia_admin_pass') || password || '';
      await fetch(`/api/leads?adminKey=${encodeURIComponent(savedKey)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${savedKey}`,
        },
        keepalive: true,
        body: JSON.stringify({
          id: lead.id,
          advisor_name: newAdvisorName || '',
          advisor_slug: newAdvisorSlug || '',
          status: newStatus,
        }),
      });
    } catch (err) {
      console.error('Error al persistir asesor en prospecto:', err);
    }
  };

  // Reenviar ficha y asignar al WhatsApp de un asesor
  const handleForwardToAdvisor = async (lead: LeadSubmission, advisor: Advisor) => {
    const newStatus = (!lead.status || lead.status === 'nuevo') ? 'en_seguimiento' : lead.status;
    const updatedLead: LeadSubmission = {
      ...lead,
      advisor_name: advisor.name,
      advisor_slug: advisor.slug,
      status: newStatus,
    };

    // 1. Actualización optimista local en memoria y en localStorage antes de salir de la pestaña
    setLeads((prev) => {
      const next = prev.map((l) => (l.id === lead.id ? updatedLead : l));
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('kia_admin_leads_cache_v2', JSON.stringify(next));
        } catch {}
      }
      return next;
    });

    if (selectedLead && selectedLead.id === lead.id) {
      setSelectedLead(updatedLead);
    }
    setAssigningLead(null);

    if (lead.id) {
      saveLeadOverrideLocal(lead.id, {
        advisor_name: advisor.name,
        advisor_slug: advisor.slug,
        status: newStatus,
      });
    }

    // 2. Disparar persistencia HTTP a la API con keepalive garantizado ANTES de abrir WhatsApp
    const savedKey = sessionStorage.getItem('kia_admin_pass') || password || '';
    fetch(`/api/leads?adminKey=${encodeURIComponent(savedKey)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${savedKey}`,
      },
      keepalive: true,
      body: JSON.stringify({
        id: lead.id,
        advisor_name: advisor.name,
        advisor_slug: advisor.slug,
        status: newStatus,
      }),
    }).catch((err) => console.error('Error persistiendo asesor vía API:', err));

    // 3. Ficha comercial ejecutiva y apertura de WhatsApp
    const cleanClientPhone = formatWhatsAppPhone(lead.phone);
    const clientDirectWa = `https://wa.me/${cleanClientPhone}?text=${encodeURIComponent(
      `Hola ${lead.full_name}, te saluda ${advisor.name} de Kia El Marqués. Recibí tu solicitud sobre el ${lead.model_interest} y con gusto te atenderé.`
    )}`;

    const message =
`*KIA EL MARQUÉS · FICHA DE PROSPECTO*

Hola ${advisor.name}, se te ha asignado un nuevo prospecto comercial desde el Showroom Digital:

*• Cliente:* ${lead.full_name}
*• Teléfono:* ${lead.phone}
${lead.email ? `*• Email:* ${lead.email}\n` : ''}
*• Vehículo de Interés:* Kia ${lead.model_interest}
*• Color Preferido:* ${lead.favorite_color || 'Color a coordinar'}
*• Uso Principal:* ${lead.primary_use || 'No especificado'}
*• Perfil:* ${lead.buyer_type || 'No especificado'}
*• Modalidad de Pago:* ${lead.financing_interest || 'No especificado'}
*• Plazo Estimado:* ${lead.timeline || 'Por coordinar'}
${lead.notes ? `*• Comentarios del Cliente:* "${lead.notes}"\n` : ''}
*Contactar al cliente con 1 toque:*
${clientDirectWa}

_Por favor confirmar recepción._`;

    // 4. Abrir WhatsApp del asesor
    const cleanAdvisorPhone = formatWhatsAppPhone(advisor.phone);
    const advisorWaUrl = `https://wa.me/${cleanAdvisorPhone}?text=${encodeURIComponent(message)}`;
    window.open(advisorWaUrl, '_blank');
  };

  const handleConfirmDelete = async () => {
    if (!leadToDelete) return;
    const leadId = leadToDelete.id!;
    setIsDeleting(true);

    setLeads((prev) => prev.filter((l) => l.id !== leadId));
    if (selectedLead?.id === leadId) setSelectedLead(null);
    setLeadToDelete(null);
    setIsDeleting(false);

    try {
      const savedKey = sessionStorage.getItem('kia_admin_pass') || password || '';
      await fetch(`/api/leads?id=${encodeURIComponent(leadId)}&adminKey=${encodeURIComponent(savedKey)}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${savedKey}`,
        },
      });
    } catch (err) {
      console.error('Error al eliminar prospecto:', err);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleRefresh = () => {
    const key = password || (typeof window !== 'undefined' ? sessionStorage.getItem('kia_admin_pass') : '') || '';
    fetchLeads(key);
    fetchClarityMetrics(undefined, true);
    fetchMetaData(true);
    fetchMetaIntel(true, key);
    setJustRefreshed(true);
    setTimeout(() => setJustRefreshed(false), 1500);
  };

  const exportCSV = () => {
    if (leads.length === 0) {
      alert('Actualmente no hay solicitudes registradas para exportar.');
      return;
    }
    const headers = [
      'ID',
      'Fecha',
      'Nombre Completo',
      'Teléfono',
      'Email',
      'Modelo de Interés',
      'Uso Principal',
      'Tipo de Comprador',
      'Color Preferido',
      'Modalidad de Pago',
      'Plazo de Compra',
      'Estado',
      'Asesor Asignado',
      'Notas del Cliente',
    ];
    const rows = leads.map((l) => [
      l.id,
      l.created_at || '',
      `"${(l.full_name || '').replace(/"/g, '""')}"`,
      `"${(l.phone || '').replace(/"/g, '""')}"`,
      `"${(l.email || '').replace(/"/g, '""')}"`,
      `"${(l.model_interest || '').replace(/"/g, '""')}"`,
      `"${(l.primary_use || '').replace(/"/g, '""')}"`,
      `"${(l.buyer_type || '').replace(/"/g, '""')}"`,
      `"${(l.favorite_color || '').replace(/"/g, '""')}"`,
      `"${(l.financing_interest || '').replace(/"/g, '""')}"`,
      `"${(l.timeline || '').replace(/"/g, '""')}"`,
      l.status || 'nuevo',
      `"${(l.advisor_name || 'Sin Asignar').replace(/"/g, '""')}"`,
      `"${(l.notes || '').replace(/"/g, '""')}"`,
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(';'), ...rows.map((e) => e.join(';'))].join('\r\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `prospectos_kia_el_marques_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filtered Leads
  const filteredLeads = leads.filter((l) => {
    const matchesModel = filterModel === 'todos' || l.model_interest.toLowerCase().includes(filterModel.toLowerCase());
    const matchesStatus = filterStatus === 'todos' || (l.status || 'nuevo') === filterStatus;
    const matchesAdvisor =
      filterAdvisor === 'todos' ||
      (filterAdvisor === 'sin_asignar'
        ? (!l.advisor_name && !l.advisor_slug)
        : (l.advisor_slug === filterAdvisor || (l.advisor_name && l.advisor_name.toLowerCase().includes(filterAdvisor.toLowerCase()))));
    const matchesQuery =
      searchQuery === '' ||
      l.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      l.phone.includes(searchQuery) ||
      (l.email && l.email.toLowerCase().includes(searchQuery.toLowerCase())) ||
      l.model_interest.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (l.notes && l.notes.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (l.advisor_name && l.advisor_name.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchesModel && matchesStatus && matchesAdvisor && matchesQuery;
  });

  // Pagination calculations
  const totalPages = Math.ceil(filteredLeads.length / pageSize) || 1;
  const validCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const paginatedLeads = filteredLeads.slice(startIndex, startIndex + pageSize);

  // Overall Metrics
  const totalLeads = leads.length;
  const newLeads = leads.filter((l) => !l.status || l.status === 'nuevo').length;
  const inProgressLeads = leads.filter((l) => l.status === 'en_seguimiento' || l.status === 'contactado').length;
  const closedLeads = leads.filter((l) => l.status === 'cerrado').length;

  // Advisor Statistics
  const assignedLeadsCount = leads.filter((l) => Boolean(l.advisor_name || l.advisor_slug)).length;
  const unassignedLeadsCount = totalLeads - assignedLeadsCount;
  const assignedPercentage = totalLeads > 0 ? Math.round((assignedLeadsCount / totalLeads) * 100) : 0;

  // Stats per advisor
  const advisorStats = useMemo(() => {
    return ADVISORS.map((advisor) => {
      const assignedToAdv = leads.filter(
        (l) => l.advisor_slug === advisor.slug || (l.advisor_name && l.advisor_name.toLowerCase().includes(advisor.name.toLowerCase()))
      );
      const count = assignedToAdv.length;
      const pct = totalLeads > 0 ? Math.round((count / totalLeads) * 100) : 0;
      const nuevos = assignedToAdv.filter((l) => !l.status || l.status === 'nuevo').length;
      const seguimiento = assignedToAdv.filter((l) => l.status === 'en_seguimiento' || l.status === 'contactado').length;
      const cerrados = assignedToAdv.filter((l) => l.status === 'cerrado').length;

      // Model breakdown for this advisor
      const modelCounts: Record<string, number> = {};
      assignedToAdv.forEach((l) => {
        modelCounts[l.model_interest] = (modelCounts[l.model_interest] || 0) + 1;
      });
      const topModel = Object.entries(modelCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'N/A';

      return {
        advisor,
        count,
        pct,
        nuevos,
        seguimiento,
        cerrados,
        topModel,
      };
    }).sort((a, b) => b.count - a.count);
  }, [leads, totalLeads]);

  // Market Intelligence / Quiz Metrics
  const computeDistribution = (keyExtractor: (lead: LeadSubmission) => string | undefined) => {
    const counts: Record<string, number> = {};
    leads.forEach((lead) => {
      const val = keyExtractor(lead)?.trim() || 'No especificado';
      counts[val] = (counts[val] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([label, count]) => ({
        label,
        count,
        pct: leads.length > 0 ? Math.round((count / leads.length) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);
  };

  const modelsDistribution = useMemo(() => {
    const ALL_SHOWROOM_MODELS = ['Soluto', 'Tasman', 'Picanto', 'Sportage', 'Seltos', 'Sorento', 'Carnival', 'Sonet'];
    const counts: Record<string, number> = {};
    ALL_SHOWROOM_MODELS.forEach((m) => { counts[m] = 0; });
    leads.forEach((lead) => {
      const val = lead.model_interest?.trim();
      if (!val) return;
      const match = ALL_SHOWROOM_MODELS.find((m) => m.toLowerCase() === val.toLowerCase());
      const key = match || val;
      counts[key] = (counts[key] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([label, count]) => ({
        label,
        count,
        pct: leads.length > 0 ? Math.round((count / leads.length) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);
  }, [leads]);
  const financingDistribution = useMemo(() => computeDistribution((l) => l.financing_interest), [leads]);
  const timelineDistribution = useMemo(() => computeDistribution((l) => l.timeline), [leads]);
  const primaryUseDistribution = useMemo(() => computeDistribution((l) => l.primary_use), [leads]);
  const buyerTypeDistribution = useMemo(() => {
    let particularCount = 0;
    let corporateCount = 0;

    leads.forEach((lead) => {
      const bType = (lead.buyer_type || '').toLowerCase();
      const pUse = (lead.primary_use || '').toLowerCase();

      const isCorporate =
        bType.includes('empresa') ||
        bType.includes('corporat') ||
        bType.includes('flota') ||
        bType.includes('comercial') ||
        pUse.includes('flota') ||
        pUse.includes('corporativ') ||
        pUse.includes('trabajo pesado') ||
        pUse.includes('empresa') ||
        pUse.includes('empresarial') ||
        pUse.includes('turismo') ||
        pUse.includes('agro');

      if (isCorporate) {
        corporateCount++;
      } else {
        particularCount++;
      }
    });

    const total = leads.length;
    return [
      {
        label: 'Persona Natural (Particular)',
        count: particularCount,
        pct: total > 0 ? Math.round((particularCount / total) * 100) : 0,
      },
      {
        label: 'Empresa / Corporativo',
        count: corporateCount,
        pct: total > 0 ? Math.round((corporateCount / total) * 100) : 0,
      },
    ].sort((a, b) => b.count - a.count);
  }, [leads]);
  const colorsDistribution = useMemo(() => computeDistribution((l) => l.favorite_color), [leads]);

  const formatDate = (isoString?: string) => {
    if (!isoString) return 'Reciente';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('es-VE', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case 'nuevo':
        return { label: 'Nuevo', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' };
      case 'contactado':
        return { label: 'Contactado', bg: '#fefce8', color: '#854d0e', border: '#fde047' };
      case 'en_seguimiento':
        return { label: 'En Seguimiento', bg: '#faf5ff', color: '#6b21a8', border: '#d8b4fe' };
      case 'cerrado':
        return { label: 'Cerrado / Venta', bg: '#f0fdf4', color: '#15803d', border: '#86efac' };
      case 'descartado':
        return { label: 'Descartado', bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' };
      default:
        return { label: 'Nuevo', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' };
    }
  };

  // Jump to specific advisor's leads in Tab 1
  const filterByAdvisorAndSwitch = (advisorSlug: string) => {
    setFilterAdvisor(advisorSlug);
    setFilterModel('todos');
    setFilterStatus('todos');
    setSearchQuery('');
    setActiveTab('prospectos');
  };

  // Login Screen
  if (!isAuthenticated) {
    return (
      <main className="main-content" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '80vh', padding: '24px' }}>
        <div className="editorial-card" style={{ maxWidth: '440px', width: '100%', textAlign: 'center', padding: '40px 32px' }}>
          <div style={{ display: 'inline-flex', padding: '16px', background: '#0A192F', borderRadius: '50%', color: '#ffffff', marginBottom: '18px' }}>
            <ShieldCheck size={32} />
          </div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a', marginBottom: '8px' }}>
            Panel de Prospectos
          </h1>
          <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '24px', lineHeight: 1.5 }}>
            Kia El Marqués · Control de Solicitudes Comerciales
          </p>

          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <input
              type="password"
              placeholder="Ingresa la clave de acceso"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoFocus
              autoComplete="current-password"
              style={{
                padding: '12px 16px',
                borderRadius: '8px',
                border: '1.5px solid #cbd5e1',
                fontSize: '15px',
                textAlign: 'center',
                fontFamily: 'monospace',
                outline: 'none',
              }}
            />
            {loginError && (
              <p style={{ color: 'var(--kia-red)', fontSize: '12.5px', fontWeight: 600 }}>{loginError}</p>
            )}
            <button type="submit" disabled={loading} className="btn btn-primary" style={{ padding: '12px', justifyContent: 'center' }}>
              {loading ? 'Verificando...' : 'Acceder al Panel ↗'}
            </button>
          </form>

          <div style={{ marginTop: '24px', paddingTop: '18px', borderTop: '1px solid #e2e8f0' }}>
            <Link href="/elmarques" style={{ fontSize: '12.5px', color: '#64748b', textDecoration: 'none' }}>
              ← Volver al Showroom Público
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // Dashboard Main Screen
  return (
    <main className="main-content" style={{ paddingBlock: '32px 64px', backgroundColor: '#f8fafc', minHeight: '90vh' }}>
      <div className="shell" style={{ maxWidth: '1380px' }}>
        
        {/* Top Header */}
        <div className="admin-top-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
              <span className="badge badge-green" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '3px 10px' }}>
                <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#22c55e' }} />
                <span>Showroom Digital Conectado</span>
              </span>
              <span style={{ fontSize: '12px', color: '#64748b' }}>Kia El Marqués · Caracas</span>
            </div>
            <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em', margin: 0 }}>
              Centro de Gestión Comercial 0 km
            </h1>
          </div>

          <div className="admin-top-actions">
            <button
              type="button"
              onClick={() => setActiveTab('financiamiento')}
              className="admin-top-btn-primary"
              style={{
                fontSize: '12.5px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: '#0A192F',
                color: '#ffffff',
                border: 'none',
                padding: '8px 15px',
                borderRadius: '8px',
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 2px 6px rgba(5,20,31,0.2)',
                transition: 'all 0.15s ease',
              }}
              title="Abrir pestaña de Calculadora y Matriz de Financiamiento Oficial (7 Entidades)"
            >
              <Calculator size={14} color="#38bdf8" />
              <span>⚡ Calculadora Crédito (7 Entidades)</span>
            </button>

            <Link
              href="/oficina"
              className="btn btn-outline"
              style={{
                fontSize: '12.5px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                background: '#05141F',
                color: '#ffffff',
                borderColor: '#05141F',
                padding: '8px 14px',
                textDecoration: 'none',
                fontWeight: 700,
              }}
              title="Cambiar a la Oficina Virtual como Super Admin"
            >
              <span>🏢 Oficina Virtual</span>
            </Link>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              className="btn btn-outline"
              style={{
                fontSize: '12.5px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                background: '#fff',
                padding: '8px 14px',
                borderColor: justRefreshed ? '#16a34a' : '#cbd5e1',
                color: justRefreshed ? '#16a34a' : '#1e293b',
                transition: 'all 0.2s ease',
              }}
              title="Refrescar y sincronizar lista de prospectos"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>{justRefreshed ? '¡Actualizado!' : 'Refrescar'}</span>
            </button>
            <button
              type="button"
              onClick={exportCSV}
              className="btn btn-outline"
              style={{
                fontSize: '12.5px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                background: leads.length === 0 ? '#f8fafc' : '#fff',
                color: leads.length === 0 ? '#94a3b8' : '#1e293b',
                borderColor: '#cbd5e1',
                padding: '8px 14px',
                cursor: leads.length === 0 ? 'not-allowed' : 'pointer',
              }}
              title={leads.length === 0 ? 'Sin solicitudes para exportar' : 'Descargar reporte completo en Excel / CSV'}
            >
              <Download size={14} />
              <span>Exportar CSV {leads.length > 0 ? `(${leads.length})` : ''}</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="btn btn-outline"
              style={{ fontSize: '12.5px', color: '#dc2626', borderColor: '#fecaca', background: '#fff', padding: '8px 14px', justifyContent: 'center' }}
            >
              <LogOut size={14} />
              <span>Salir</span>
            </button>
          </div>
        </div>

        {/* Tab Navigation Switcher (2 filas limpias sin scroll horizontal infinito) */}
        <div
          className="admin-tabs-nav"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '6px',
            padding: '10px 12px',
            background: '#f8fafc',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            marginBottom: '20px',
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('resumen')}
            className="admin-tab-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 18px',
              borderRadius: '8px 8px 0 0',
              border: 'none',
              background: activeTab === 'resumen' ? '#0A192F' : 'transparent',
              color: activeTab === 'resumen' ? '#ffffff' : '#64748b',
              fontWeight: 700,
              fontSize: '13.5px',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              whiteSpace: 'nowrap',
              position: 'relative',
              top: '2px',
            }}
          >
            <Sparkles size={16} />
            <span>Resumen 360°</span>
            <span
              className="admin-tab-badge-verbose"
              style={{
                fontSize: '11px',
                padding: '2px 7px',
                borderRadius: '10px',
                background: activeTab === 'resumen' ? 'rgba(255,255,255,0.2)' : '#e2e8f0',
                color: activeTab === 'resumen' ? '#ffffff' : '#475569',
                fontWeight: 800,
              }}
            >
              Control Total
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('prospectos')}
            className="admin-tab-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 18px',
              borderRadius: '8px 8px 0 0',
              border: 'none',
              background: activeTab === 'prospectos' ? '#0A192F' : 'transparent',
              color: activeTab === 'prospectos' ? '#ffffff' : '#64748b',
              fontWeight: 700,
              fontSize: '13.5px',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              whiteSpace: 'nowrap',
              position: 'relative',
              top: '2px',
            }}
          >
            <Users size={16} />
            <span>Prospectos</span>
            <span
              style={{
                fontSize: '11px',
                padding: '2px 7px',
                borderRadius: '10px',
                background: activeTab === 'prospectos' ? 'rgba(255,255,255,0.2)' : '#e2e8f0',
                color: activeTab === 'prospectos' ? '#ffffff' : '#475569',
                fontWeight: 800,
              }}
            >
              {leads.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('asesores')}
            className="admin-tab-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 18px',
              borderRadius: '8px 8px 0 0',
              border: 'none',
              background: activeTab === 'asesores' ? '#0A192F' : 'transparent',
              color: activeTab === 'asesores' ? '#ffffff' : '#64748b',
              fontWeight: 700,
              fontSize: '13.5px',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              whiteSpace: 'nowrap',
              position: 'relative',
              top: '2px',
            }}
          >
            <UserCheck size={16} />
            <span>Asesores</span>
            <span
              style={{
                fontSize: '11px',
                padding: '2px 7px',
                borderRadius: '10px',
                background: activeTab === 'asesores' ? 'rgba(255,255,255,0.2)' : '#e2e8f0',
                color: activeTab === 'asesores' ? '#ffffff' : '#475569',
                fontWeight: 800,
              }}
            >
              {ADVISORS.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('metricas')}
            className="admin-tab-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 18px',
              borderRadius: '8px 8px 0 0',
              border: 'none',
              background: activeTab === 'metricas' ? '#0A192F' : 'transparent',
              color: activeTab === 'metricas' ? '#ffffff' : '#64748b',
              fontWeight: 700,
              fontSize: '13.5px',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              whiteSpace: 'nowrap',
              position: 'relative',
              top: '2px',
            }}
          >
            <BarChart3 size={16} />
            <span>Métricas</span>
            <span
              className="admin-tab-badge-verbose"
              style={{
                fontSize: '11px',
                padding: '2px 7px',
                borderRadius: '10px',
                background: activeTab === 'metricas' ? 'rgba(255,255,255,0.2)' : '#e2e8f0',
                color: activeTab === 'metricas' ? '#ffffff' : '#475569',
                fontWeight: 800,
              }}
            >
              Inteligencia Quiz
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('clarity');
              if (!clarityData && !clarityLoading) fetchClarityMetrics();
            }}
            className="admin-tab-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 18px',
              borderRadius: '8px 8px 0 0',
              border: 'none',
              background: activeTab === 'clarity' ? '#0A192F' : 'transparent',
              color: activeTab === 'clarity' ? '#ffffff' : '#64748b',
              fontWeight: 700,
              fontSize: '13.5px',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              whiteSpace: 'nowrap',
              position: 'relative',
              top: '2px',
            }}
          >
            <Globe size={16} />
            <span>Clarity</span>
            <span
              className="admin-tab-badge-verbose"
              style={{
                fontSize: '11px',
                padding: '2px 7px',
                borderRadius: '10px',
                background: activeTab === 'clarity' ? 'rgba(255,255,255,0.2)' : '#e2e8f0',
                color: activeTab === 'clarity' ? '#ffffff' : '#475569',
                fontWeight: 800,
              }}
            >
              Web Analytics
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('meta');
              if (!metaData && !metaLoading) fetchMetaData();
            }}
            className="admin-tab-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 18px',
              borderRadius: '8px 8px 0 0',
              border: 'none',
              background: activeTab === 'meta' ? '#0A192F' : 'transparent',
              color: activeTab === 'meta' ? '#ffffff' : '#64748b',
              fontWeight: 700,
              fontSize: '13.5px',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              whiteSpace: 'nowrap',
              position: 'relative',
              top: '2px',
            }}
          >
            <Megaphone size={16} />
            <span>Meta Ads</span>
            <span
              className="admin-tab-badge-verbose"
              style={{
                fontSize: '11px',
                padding: '2px 7px',
                borderRadius: '10px',
                background: activeTab === 'meta' ? 'rgba(255,255,255,0.2)' : '#e2e8f0',
                color: activeTab === 'meta' ? '#ffffff' : '#475569',
                fontWeight: 800,
              }}
            >
              @kiaelmarques
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('financiamiento')}
            className="admin-tab-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 18px',
              borderRadius: '8px 8px 0 0',
              border: 'none',
              background: activeTab === 'financiamiento' ? '#0A192F' : 'transparent',
              color: activeTab === 'financiamiento' ? '#ffffff' : '#64748b',
              fontWeight: 700,
              fontSize: '13.5px',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              whiteSpace: 'nowrap',
              position: 'relative',
              top: '2px',
            }}
          >
            <Calculator size={16} />
            <span>Financiamiento</span>
            <span
              className="admin-tab-badge-verbose"
              style={{
                fontSize: '11px',
                padding: '2px 7px',
                borderRadius: '10px',
                background: activeTab === 'financiamiento' ? 'rgba(255,255,255,0.2)' : '#e2e8f0',
                color: activeTab === 'financiamiento' ? '#ffffff' : '#475569',
                fontWeight: 800,
              }}
            >
              7 Entidades
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('salud');
              if (!metaIntel && !metaIntelLoading) fetchMetaIntel(false);
            }}
            className="admin-tab-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 18px',
              borderRadius: '8px 8px 0 0',
              border: 'none',
              background: activeTab === 'salud' ? '#0A192F' : 'transparent',
              color: activeTab === 'salud' ? '#ffffff' : '#64748b',
              fontWeight: 700,
              fontSize: '13.5px',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              whiteSpace: 'nowrap',
              position: 'relative',
              top: '2px',
            }}
          >
            <TrendingUp size={16} />
            <span>Salud &amp; Embudo</span>
            <span
              className="admin-tab-badge-verbose"
              style={{
                fontSize: '11px',
                padding: '2px 7px',
                borderRadius: '10px',
                background: activeTab === 'salud' ? 'rgba(52,211,153,0.25)' : '#dcfce7',
                color: activeTab === 'salud' ? '#6ee7b7' : '#15803d',
                fontWeight: 800,
              }}
            >
              En Vivo
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('bot')}
            className="admin-tab-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '10px 18px',
              borderRadius: '8px 8px 0 0',
              border: 'none',
              background: activeTab === 'bot' ? '#0A192F' : 'transparent',
              color: activeTab === 'bot' ? '#ffffff' : '#64748b',
              fontWeight: 700,
              fontSize: '13.5px',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              whiteSpace: 'nowrap',
            }}
          >
            🤖 Gestor del Bot
            <span
              style={{
                fontSize: '11px',
                padding: '2px 7px',
                borderRadius: '10px',
                background: activeTab === 'bot' ? 'rgba(96,165,250,0.25)' : '#dbeafe',
                color: activeTab === 'bot' ? '#93c5fd' : '#1d4ed8',
                fontWeight: 800,
              }}
            >
              IG
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('panel_visual')}
            className="admin-tab-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '10px 18px',
              borderRadius: '8px 8px 0 0',
              border: 'none',
              background: activeTab === 'panel_visual' ? '#0A192F' : 'transparent',
              color: activeTab === 'panel_visual' ? '#ffffff' : '#64748b',
              fontWeight: 700,
              fontSize: '13.5px',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              whiteSpace: 'nowrap',
            }}
          >
            📊 Panel Visual BI
            <span
              style={{
                fontSize: '11px',
                padding: '2px 7px',
                borderRadius: '10px',
                background: activeTab === 'panel_visual' ? 'rgba(52,211,153,0.25)' : '#dcfce7',
                color: activeTab === 'panel_visual' ? '#6ee7b7' : '#15803d',
                fontWeight: 800,
              }}
            >
              Live
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('segmentacion')}
            className="admin-tab-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '10px 18px',
              borderRadius: '8px 8px 0 0',
              border: 'none',
              background: activeTab === 'segmentacion' ? '#0A192F' : 'transparent',
              color: activeTab === 'segmentacion' ? '#ffffff' : '#64748b',
              fontWeight: 700,
              fontSize: '13.5px',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              whiteSpace: 'nowrap',
            }}
          >
            🎯 CRM Tópicos IG
            <span
              style={{
                fontSize: '11px',
                padding: '2px 7px',
                borderRadius: '10px',
                background: activeTab === 'segmentacion' ? 'rgba(255,255,255,0.2)' : '#e2e8f0',
                color: activeTab === 'segmentacion' ? '#ffffff' : '#475569',
                fontWeight: 800,
              }}
            >
              {Array.isArray(metaIntel?.segLeads) ? metaIntel.segLeads.length : '—'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('alertas')}
            className="admin-tab-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '10px 18px',
              borderRadius: '8px 8px 0 0',
              border: 'none',
              background: activeTab === 'alertas' ? '#0A192F' : 'transparent',
              color: activeTab === 'alertas' ? '#ffffff' : '#64748b',
              fontWeight: 700,
              fontSize: '13.5px',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              whiteSpace: 'nowrap',
            }}
          >
            🚨 Alertas en Vivo
            {(() => {
              const urgentCount = Array.isArray(metaIntel?.botAlerts)
                ? metaIntel.botAlerts.filter((a: any) => a.type === 'unanswered' || a.type === 'bot_paused').length
                : 0;
              return (
                <span
                  style={{
                    fontSize: '11px',
                    padding: '2px 7px',
                    borderRadius: '10px',
                    background: urgentCount > 0 ? '#fee2e2' : activeTab === 'alertas' ? 'rgba(52,211,153,0.25)' : '#dcfce7',
                    color: urgentCount > 0 ? '#b91c1c' : activeTab === 'alertas' ? '#6ee7b7' : '#15803d',
                    fontWeight: 800,
                  }}
                >
                  {urgentCount > 0 ? `${urgentCount} urg.` : 'OK'}
                </span>
              );
            })()}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('playbook')}
            className="admin-tab-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '10px 18px',
              borderRadius: '8px 8px 0 0',
              border: 'none',
              background: activeTab === 'playbook' ? '#0A192F' : 'transparent',
              color: activeTab === 'playbook' ? '#ffffff' : '#64748b',
              fontWeight: 700,
              fontSize: '13.5px',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              whiteSpace: 'nowrap',
            }}
          >
            📘 Playbook & Estrategia
            <span
              style={{
                fontSize: '11px',
                padding: '2px 7px',
                borderRadius: '10px',
                background: activeTab === 'playbook' ? 'rgba(255,255,255,0.2)' : '#e2e8f0',
                color: activeTab === 'playbook' ? '#ffffff' : '#475569',
                fontWeight: 800,
              }}
            >
              70/30
            </span>
          </button>
        </div>

        {/* ============================================================== */}
        {/* PESTAÑA 0: RESUMEN GENERAL 360°                                */}
        {/* ============================================================== */}
        {activeTab === 'resumen' && (
          <Resumen360View
            leads={leads}
            clarityData={clarityData}
            metaData={metaData}
            setActiveTab={setActiveTab}
            onRefresh={handleRefresh}
            loading={loading || clarityLoading || metaLoading}
            onExportCSV={exportCSV}
          />
        )}

        {/* ============================================================== */}
        {/* PESTAÑA 1: PROSPECTOS & BANDEJA PRINCIPAL                     */}
        {/* ============================================================== */}
        {activeTab === 'prospectos' && (
          <div>
            {/* KPI Summary Cards */}
            <div className="admin-kpis-grid">
              <div className="admin-kpi-card" style={{ background: '#fff', borderRadius: '10px', padding: '16px 20px', border: '1px solid #e2e8f0', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <span className="admin-kpi-label" style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748b', fontWeight: 700, letterSpacing: '0.04em' }}>Total Solicitudes</span>
                    <div className="admin-kpi-number" style={{ fontSize: '28px', fontWeight: 800, color: '#0f172a', marginTop: '2px', fontFamily: 'monospace' }}>{totalLeads}</div>
                  </div>
                  <div style={{ padding: '8px', background: '#f1f5f9', borderRadius: '8px', color: '#475569' }}>
                    <Users size={18} />
                  </div>
                </div>
                <div className="admin-kpi-subtext" style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px' }}>Registrados en la plataforma</div>
              </div>

              <div className="admin-kpi-card" style={{ background: '#fff', borderRadius: '10px', padding: '16px 20px', border: '1px solid #e2e8f0', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <span className="admin-kpi-label" style={{ fontSize: '11px', textTransform: 'uppercase', color: '#2563eb', fontWeight: 700, letterSpacing: '0.04em' }}>Nuevos sin Contactar</span>
                    <div className="admin-kpi-number" style={{ fontSize: '28px', fontWeight: 800, color: '#2563eb', marginTop: '2px', fontFamily: 'monospace' }}>{newLeads}</div>
                  </div>
                  <div style={{ padding: '8px', background: '#eff6ff', borderRadius: '8px', color: '#2563eb' }}>
                    <Clock size={18} />
                  </div>
                </div>
                <div className="admin-kpi-subtext" style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px' }}>Requieren primer contacto WhatsApp</div>
              </div>

              <div className="admin-kpi-card" style={{ background: '#fff', borderRadius: '10px', padding: '16px 20px', border: '1px solid #e2e8f0', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <span className="admin-kpi-label" style={{ fontSize: '11px', textTransform: 'uppercase', color: '#7c3aed', fontWeight: 700, letterSpacing: '0.04em' }}>En Seguimiento</span>
                    <div className="admin-kpi-number" style={{ fontSize: '28px', fontWeight: 800, color: '#7c3aed', marginTop: '2px', fontFamily: 'monospace' }}>{inProgressLeads}</div>
                  </div>
                  <div style={{ padding: '8px', background: '#faf5ff', borderRadius: '8px', color: '#7c3aed' }}>
                    <Briefcase size={18} />
                  </div>
                </div>
                <div className="admin-kpi-subtext" style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px' }}>Cotización enviada / Negociación</div>
              </div>

              <div className="admin-kpi-card" style={{ background: '#fff', borderRadius: '10px', padding: '16px 20px', border: '1px solid #e2e8f0', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <span className="admin-kpi-label" style={{ fontSize: '11px', textTransform: 'uppercase', color: '#16a34a', fontWeight: 700, letterSpacing: '0.04em' }}>Ventas Cerradas</span>
                    <div className="admin-kpi-number" style={{ fontSize: '28px', fontWeight: 800, color: '#16a34a', marginTop: '2px', fontFamily: 'monospace' }}>{closedLeads}</div>
                  </div>
                  <div style={{ padding: '8px', background: '#f0fdf4', borderRadius: '8px', color: '#16a34a' }}>
                    <CheckCircle2 size={18} />
                  </div>
                </div>
                <div className="admin-kpi-subtext" style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px' }}>Operaciones completadas</div>
              </div>
            </div>

            {/* Filter and Search Bar */}
            <div style={{ background: '#fff', borderRadius: '10px', padding: '14px 18px', marginBottom: '18px', border: '1px solid #e2e8f0', boxShadow: '0 1px 2px rgba(0,0,0,0.02)' }}>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', flex: 1 }}>
                  {/* Search input */}
                  <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
                    <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                    <input
                      type="text"
                      placeholder="Buscar por cliente, teléfono, asesor, modelo o notas..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px 12px 8px 34px',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        fontSize: '13px',
                        outline: 'none',
                        background: '#f8fafc',
                      }}
                    />
                  </div>

                  {/* Advisor filter */}
                  <div style={{ position: 'relative', display: 'inline-block' }}>
                    <select
                      value={filterAdvisor}
                      onChange={(e) => setFilterAdvisor(e.target.value)}
                      style={{
                        appearance: 'none',
                        WebkitAppearance: 'none',
                        MozAppearance: 'none',
                        padding: '8px 36px 8px 14px',
                        borderRadius: '7px',
                        border: filterAdvisor !== 'todos' ? '1.5px solid #0284c7' : '1px solid #cbd5e1',
                        fontSize: '13px',
                        background: filterAdvisor !== 'todos' ? '#f0f9ff' : '#fff',
                        fontWeight: 600,
                        color: filterAdvisor !== 'todos' ? '#0369a1' : '#1e293b',
                        cursor: 'pointer',
                        outline: 'none',
                        boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                      }}
                    >
                      <option value="todos">Todos los Asesores</option>
                      <option value="sin_asignar">⚠️ Sin Asignar ({unassignedLeadsCount})</option>
                      {ADVISORS.map((adv) => {
                        const count = leads.filter((l) => l.advisor_slug === adv.slug || (l.advisor_name && l.advisor_name.toLowerCase().includes(adv.name.toLowerCase()))).length;
                        return (
                          <option key={adv.slug} value={adv.slug}>
                            👤 {adv.name} ({count})
                          </option>
                        );
                      })}
                    </select>
                    <ChevronDown
                      size={15}
                      style={{
                        position: 'absolute',
                        right: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: '#64748b',
                        pointerEvents: 'none',
                      }}
                    />
                  </div>

                  {/* Model filter */}
                  <div style={{ position: 'relative', display: 'inline-block' }}>
                    <select
                      value={filterModel}
                      onChange={(e) => setFilterModel(e.target.value)}
                      style={{
                        appearance: 'none',
                        WebkitAppearance: 'none',
                        MozAppearance: 'none',
                        padding: '8px 36px 8px 14px',
                        borderRadius: '7px',
                        border: '1px solid #cbd5e1',
                        fontSize: '13px',
                        background: '#fff',
                        fontWeight: 600,
                        color: '#1e293b',
                        cursor: 'pointer',
                        outline: 'none',
                        boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                      }}
                    >
                      <option value="todos">Todos los Modelos</option>
                      <option value="Tasman">Tasman</option>
                      <option value="Sportage">Sportage</option>
                      <option value="Seltos">Seltos</option>
                      <option value="Sorento">Sorento</option>
                      <option value="Picanto">Picanto</option>
                      <option value="Soluto">Soluto</option>
                      <option value="Sonet">Sonet</option>
                      <option value="Carnival">Carnival</option>
                    </select>
                    <ChevronDown
                      size={15}
                      style={{
                        position: 'absolute',
                        right: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: '#64748b',
                        pointerEvents: 'none',
                      }}
                    />
                  </div>

                  {/* Status filter */}
                  <div style={{ position: 'relative', display: 'inline-block' }}>
                    <select
                      value={filterStatus}
                      onChange={(e) => setFilterStatus(e.target.value)}
                      style={{
                        appearance: 'none',
                        WebkitAppearance: 'none',
                        MozAppearance: 'none',
                        padding: '8px 36px 8px 14px',
                        borderRadius: '7px',
                        border: '1px solid #cbd5e1',
                        fontSize: '13px',
                        background: '#fff',
                        fontWeight: 600,
                        color: '#1e293b',
                        cursor: 'pointer',
                        outline: 'none',
                        boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                      }}
                    >
                      <option value="todos">Todos los Estados</option>
                      <option value="nuevo">Nuevos</option>
                      <option value="contactado">Contactados</option>
                      <option value="en_seguimiento">En Seguimiento</option>
                      <option value="cerrado">Cerrados / Venta</option>
                      <option value="descartado">Descartados</option>
                    </select>
                    <ChevronDown
                      size={15}
                      style={{
                        position: 'absolute',
                        right: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: '#64748b',
                        pointerEvents: 'none',
                      }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {filterAdvisor !== 'todos' && (
                    <button
                      type="button"
                      onClick={() => setFilterAdvisor('todos')}
                      style={{
                        fontSize: '11.5px',
                        color: '#0284c7',
                        background: '#e0f2fe',
                        border: '1px solid #bae6fd',
                        borderRadius: '6px',
                        padding: '4px 8px',
                        cursor: 'pointer',
                        fontWeight: 600,
                      }}
                    >
                      Limpiar filtro asesor ✕
                    </button>
                  )}
                  <span style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 600 }}>
                    {filteredLeads.length} de {totalLeads} solicitudes
                  </span>
                </div>
              </div>
            </div>

            {/* Enhanced Table */}
            <div style={{ background: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
              {filteredLeads.length === 0 ? (
                <div style={{ padding: '64px 24px', textAlign: 'center', color: '#64748b' }}>
                  <div style={{ display: 'inline-flex', padding: '16px', background: '#f1f5f9', borderRadius: '50%', color: '#94a3b8', marginBottom: '14px' }}>
                    <Users size={28} />
                  </div>
                  <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>
                    {leads.length === 0 ? 'Aún no hay prospectos registrados' : 'No se encontraron resultados con los filtros actuales'}
                  </h3>
                  <p style={{ fontSize: '13px', maxWidth: '440px', margin: '0 auto', lineHeight: 1.5 }}>
                    {leads.length === 0
                      ? 'Cada vez que un visitante complete el cuestionario en la web, aparecerá aquí automáticamente con todos sus datos comerciales.'
                      : 'Prueba cambiando el modelo, estado o asesor seleccionado, o borrando el término de búsqueda.'}
                  </p>
                </div>
              ) : (
                <>
                  <div className="admin-desktop-table-view">
                    <div className="admin-table-scroll">
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', fontWeight: 700, textTransform: 'uppercase', fontSize: '11px', letterSpacing: '0.04em' }}>
                        <th style={{ padding: '12px 18px', width: '26%' }}>Cliente & Contacto</th>
                        <th style={{ padding: '12px 18px', width: '20%' }}>Vehículo de Interés</th>
                        <th style={{ padding: '12px 18px', width: '24%' }}>Propósito & Pago</th>
                        <th style={{ padding: '12px 18px', width: '15%' }}>Fecha & Seguimiento</th>
                        <th style={{ padding: '12px 18px', width: '15%', minWidth: '130px', textAlign: 'right' }}>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedLeads.map((lead, index) => {
                        const badge = getStatusBadge(lead.status);
                        const initials = lead.full_name
                          .split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')
                          .toUpperCase();

                        return (
                          <tr
                            key={lead.id || index}
                            style={{
                              borderBottom: '1px solid #f1f5f9',
                              transition: 'background-color 0.12s ease',
                              cursor: 'pointer',
                            }}
                            onClick={() => setSelectedLead(lead)}
                            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f8fafc')}
                            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#ffffff')}
                          >
                            {/* Columna 1: Cliente & Contacto */}
                            <td style={{ padding: '14px 18px', verticalAlign: 'middle' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <div
                                  style={{
                                    width: '36px',
                                    height: '36px',
                                    borderRadius: '50%',
                                    background: '#0A192F',
                                    color: '#ffffff',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontWeight: 700,
                                    fontSize: '13px',
                                    flexShrink: 0,
                                  }}
                                >
                                  {initials}
                                </div>
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '13.5px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {lead.full_name}
                                  </div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }} onClick={(e) => e.stopPropagation()}>
                                    <a
                                      href={`tel:${lead.phone}`}
                                      style={{ color: '#0284c7', textDecoration: 'none', fontSize: '12px', fontFamily: 'monospace', fontWeight: 600 }}
                                    >
                                      {lead.phone}
                                    </a>
                                    <button
                                      type="button"
                                      onClick={() => copyToClipboard(lead.phone, `phone_${lead.id}`)}
                                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px', color: '#94a3b8' }}
                                      title="Copiar teléfono"
                                    >
                                      {copiedId === `phone_${lead.id}` ? <Check size={12} color="#16a34a" /> : <Copy size={12} />}
                                    </button>
                                  </div>
                                  {lead.email && (
                                    <div style={{ color: '#64748b', fontSize: '11px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                      {lead.email}
                                    </div>
                                  )}
                                  {lead.advisor_name ? (
                                    <div style={{ marginTop: '3px' }}>
                                      <span style={{ fontSize: '10px', color: '#0369a1', background: '#e0f2fe', border: '1px solid #bae6fd', padding: '1px 6px', borderRadius: '4px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                        👤 {lead.advisor_name}
                                      </span>
                                    </div>
                                  ) : (
                                    <div style={{ marginTop: '3px' }}>
                                      <span style={{ fontSize: '10px', color: '#b45309', background: '#fef3c7', border: '1px solid #fde68a', padding: '1px 6px', borderRadius: '4px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                        ⚠️ Sin Asignar
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>

                            {/* Columna 2: Vehículo de Interés */}
                            <td style={{ padding: '14px 18px', verticalAlign: 'middle' }}>
                              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                                <span
                                  style={{
                                    display: 'inline-block',
                                    padding: '3px 9px',
                                    borderRadius: '6px',
                                    backgroundColor: '#0f172a',
                                    color: '#ffffff',
                                    fontWeight: 800,
                                    fontSize: '12px',
                                    letterSpacing: '0.02em',
                                  }}
                                >
                                  {lead.model_interest}
                                </span>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setFinancingTargetLead({
                                      fullName: lead.full_name,
                                      phone: lead.phone,
                                      model: lead.model_interest,
                                      buyerType: 'natural',
                                    });
                                    setActiveTab('financiamiento');
                                  }}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                    padding: '2px 7px',
                                    borderRadius: '4px',
                                    background: '#f0f9ff',
                                    border: '1px solid #bae6fd',
                                    color: '#0369a1',
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                  }}
                                  title={`Abrir calculadora de financiamiento para ${lead.full_name} (${lead.model_interest})`}
                                >
                                  <Calculator size={11} />
                                  <span>Crédito 💳</span>
                                </button>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginTop: '4px', color: '#334155', fontSize: '12px' }}>
                                {(() => {
                                  const colorSwatch = resolveColorSwatch(lead.favorite_color);
                                  if (colorSwatch.isSpecial) {
                                    return (
                                      <span
                                        style={{
                                          width: '12px',
                                          height: '12px',
                                          borderRadius: '50%',
                                          background: 'conic-gradient(from 180deg at 50% 50%, #f43f5e 0deg, #fbbf24 72deg, #10b981 144deg, #06b6d4 216deg, #6366f1 288deg, #f43f5e 360deg)',
                                          border: '1px solid rgba(0,0,0,0.15)',
                                          display: 'inline-block',
                                          flexShrink: 0,
                                        }}
                                        title="Sin color específico / Disponible en piso"
                                      />
                                    );
                                  }
                                  return (
                                    <span
                                      style={{
                                        width: '12px',
                                        height: '12px',
                                        borderRadius: '50%',
                                        backgroundColor: colorSwatch.hex,
                                        border: colorSwatch.isLight ? '1.5px solid #94a3b8' : '1.5px solid rgba(15, 23, 42, 0.25)',
                                        boxShadow: '0 1px 2px rgba(0,0,0,0.1)',
                                        display: 'inline-block',
                                        flexShrink: 0,
                                      }}
                                      title={lead.favorite_color}
                                    />
                                  );
                                })()}
                                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 600 }}>
                                  {lead.favorite_color || 'Color a coordinar'}
                                </span>
                              </div>
                            </td>

                            {/* Columna 3: Propósito & Pago */}
                            <td style={{ padding: '14px 18px', verticalAlign: 'middle' }}>
                              <div style={{ fontWeight: 600, color: '#1e293b', fontSize: '13px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {lead.primary_use}
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px' }}>
                                <span
                                  style={{
                                    display: 'inline-block',
                                    padding: '2px 7px',
                                    borderRadius: '4px',
                                    fontSize: '11px',
                                    fontWeight: 600,
                                    background: '#f1f5f9',
                                    color: '#475569',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {lead.financing_interest}
                                </span>
                              </div>
                            </td>

                            {/* Columna 4: Fecha & Seguimiento */}
                            <td style={{ padding: '14px 18px', verticalAlign: 'middle' }} onClick={(e) => e.stopPropagation()}>
                              <div style={{ color: '#64748b', fontSize: '11.5px', marginBottom: '5px', whiteSpace: 'nowrap' }}>
                                {formatDate(lead.created_at)}
                              </div>
                              <div style={{ position: 'relative', display: 'inline-block' }}>
                                <select
                                  value={lead.status || 'nuevo'}
                                  onChange={(e) => handleStatusChange(lead.id!, e.target.value as any)}
                                  style={{
                                    appearance: 'none',
                                    WebkitAppearance: 'none',
                                    MozAppearance: 'none',
                                    padding: '5px 26px 5px 10px',
                                    borderRadius: '6px',
                                    border: `1px solid ${badge.border}`,
                                    backgroundColor: badge.bg,
                                    color: badge.color,
                                    fontSize: '11.5px',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    outline: 'none',
                                  }}
                                >
                                  <option value="nuevo">Nuevo</option>
                                  <option value="contactado">Contactado</option>
                                  <option value="en_seguimiento">En Seguimiento</option>
                                  <option value="cerrado">Cerrado / Venta</option>
                                  <option value="descartado">Descartado</option>
                                </select>
                                <ChevronDown
                                  size={12}
                                  style={{
                                    position: 'absolute',
                                    right: '8px',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    color: badge.color,
                                    pointerEvents: 'none',
                                  }}
                                />
                              </div>
                            </td>

                            {/* Columna 5: Acciones */}
                            <td style={{ padding: '14px 18px', verticalAlign: 'middle', textAlign: 'right', whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                              <div style={{ display: 'inline-flex', gap: '8px', alignItems: 'center', justifyContent: 'flex-end' }}>
                                <button
                                  type="button"
                                  onClick={() => setSelectedLead(lead)}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    padding: '7px 12px',
                                    borderRadius: '7px',
                                    background: '#0A192F',
                                    border: '1px solid #0A192F',
                                    color: '#ffffff',
                                    fontSize: '12px',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease',
                                  }}
                                  title="Ver ficha completa y opciones de contacto"
                                >
                                  <Eye size={14} />
                                  <span>Ver Ficha</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setLeadToDelete(lead)}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: '32px',
                                    height: '32px',
                                    borderRadius: '7px',
                                    background: '#fff1f2',
                                    border: '1.5px solid #fecdd3',
                                    color: '#e11d48',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease',
                                  }}
                                  title="Eliminar este prospecto"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Vista Tarjetas Nativas para Dispositivos Móviles */}
              <div className="admin-mobile-cards-view" style={{ padding: '12px' }}>
                {paginatedLeads.map((lead, index) => {
                  const badge = getStatusBadge(lead.status);
                  const initials = lead.full_name
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase();

                  return (
                    <div
                      key={`mobile-${lead.id || index}`}
                      style={{
                        background: '#ffffff',
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                        padding: '16px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px',
                      }}
                    >
                      {/* Top: Avatar, Nombre y Estado */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div
                            style={{
                              width: '38px',
                              height: '38px',
                              borderRadius: '50%',
                              background: '#0A192F',
                              color: '#ffffff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 700,
                              fontSize: '13px',
                              flexShrink: 0,
                            }}
                          >
                            {initials}
                          </div>
                          <div>
                            <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '14.5px' }}>
                              {lead.full_name}
                            </div>
                            <div style={{ fontSize: '12px', color: '#64748b' }}>
                              {formatDate(lead.created_at)}
                            </div>
                          </div>
                        </div>

                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 800,
                            padding: '3px 8px',
                            borderRadius: '16px',
                            backgroundColor: badge.bg,
                            color: badge.color,
                            border: `1px solid ${badge.border}`,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {badge.label}
                        </span>
                      </div>

                      {/* Modelo & Píldoras de Interés */}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                        <span
                          style={{
                            padding: '3px 9px',
                            borderRadius: '6px',
                            backgroundColor: '#0f172a',
                            color: '#ffffff',
                            fontWeight: 800,
                            fontSize: '12px',
                          }}
                        >
                          🚗 {lead.model_interest}
                        </span>

                        {lead.favorite_color && (
                          <span style={{ fontSize: '11.5px', color: '#475569', background: '#f1f5f9', padding: '3px 8px', borderRadius: '4px', fontWeight: 600 }}>
                            🎨 {lead.favorite_color}
                          </span>
                        )}

                        {lead.financing_interest && (
                          <span style={{ fontSize: '11.5px', color: '#0284c7', background: '#e0f2fe', padding: '3px 8px', borderRadius: '4px', fontWeight: 600 }}>
                            {lead.financing_interest.toLowerCase().includes('finan') || lead.financing_interest.toLowerCase().includes('créd') ? '💳 Crédito' : '💵 Contado'}
                          </span>
                        )}

                        {lead.advisor_name ? (
                          <span style={{ fontSize: '11px', color: '#0369a1', background: '#e0f2fe', border: '1px solid #bae6fd', padding: '2px 7px', borderRadius: '4px', fontWeight: 700 }}>
                            👤 {lead.advisor_name}
                          </span>
                        ) : (
                          <span style={{ fontSize: '11px', color: '#b45309', background: '#fef3c7', border: '1px solid #fde68a', padding: '2px 7px', borderRadius: '4px', fontWeight: 700 }}>
                            ⚠️ Sin Asignar
                          </span>
                        )}
                      </div>

                      {/* Selector Rápido de Estado en Móvil */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#f8fafc', padding: '8px 12px', borderRadius: '8px' }}>
                        <span style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 700 }}>Estado:</span>
                        <select
                          value={lead.status || 'nuevo'}
                          onChange={(e) => lead.id && handleStatusChange(lead.id, e.target.value as any)}
                          style={{
                            flex: 1,
                            padding: '4px 8px',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            fontSize: '12px',
                            fontWeight: 700,
                            background: '#fff',
                            color: '#0f172a',
                          }}
                        >
                          <option value="nuevo">Nuevo</option>
                          <option value="contactado">Contactado</option>
                          <option value="en_seguimiento">En Seguimiento</option>
                          <option value="cerrado">Venta Cerrada</option>
                          <option value="descartado">Descartado</option>
                        </select>
                      </div>

                      {/* Botones Táctiles Móviles */}
                      <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: '8px' }}>
                        <a
                          href={`https://wa.me/${formatWhatsAppPhone(lead.phone)}?text=${encodeURIComponent(
                            `Hola ${lead.full_name}, te saluda tu anfitrión comercial de Kia El Marqués. Recibimos tu solicitud sobre el ${lead.model_interest} (${lead.favorite_color || 'Color a coordinar'}). ¿En qué momento te resulta oportuno revisar la cotización oficial?`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            padding: '10px 14px',
                            borderRadius: '8px',
                            background: '#25D366',
                            color: '#ffffff',
                            textDecoration: 'none',
                            fontWeight: 700,
                            fontSize: '13px',
                            boxShadow: '0 2px 4px rgba(37,211,102,0.25)',
                          }}
                        >
                          <MessageCircle size={16} />
                          <span>WhatsApp</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => setSelectedLead(lead)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            padding: '10px 12px',
                            borderRadius: '8px',
                            background: '#0A192F',
                            color: '#ffffff',
                            border: 'none',
                            fontWeight: 700,
                            fontSize: '12.5px',
                            cursor: 'pointer',
                          }}
                        >
                          <Eye size={14} />
                          <span>Ficha ↗</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

              {/* Barra de Paginación */}
              {filteredLeads.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 18px',
                    borderTop: '1px solid #e2e8f0',
                    background: '#f8fafc',
                    flexWrap: 'wrap',
                    gap: '12px',
                    fontSize: '12.5px',
                    color: '#64748b',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                    <span>
                      Mostrando <strong>{startIndex + 1}</strong> a{' '}
                      <strong>{Math.min(startIndex + pageSize, filteredLeads.length)}</strong> de{' '}
                      <strong>{filteredLeads.length}</strong> solicitudes
                    </span>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontSize: '12px' }}>Por página:</span>
                      <select
                        value={pageSize}
                        onChange={(e) => {
                          setPageSize(Number(e.target.value));
                          setCurrentPage(1);
                        }}
                        style={{
                          padding: '4px 8px',
                          borderRadius: '6px',
                          border: '1px solid #cbd5e1',
                          fontSize: '12px',
                          background: '#ffffff',
                          fontWeight: 600,
                          color: '#1e293b',
                          cursor: 'pointer',
                          outline: 'none',
                        }}
                      >
                        <option value={5}>5</option>
                        <option value={10}>10</option>
                        <option value={20}>20</option>
                        <option value={50}>50</option>
                      </select>
                    </div>
                  </div>

                  {totalPages > 1 && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={validCurrentPage === 1}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '6px 10px',
                          borderRadius: '6px',
                          border: '1px solid #cbd5e1',
                          background: validCurrentPage === 1 ? '#f1f5f9' : '#ffffff',
                          color: validCurrentPage === 1 ? '#94a3b8' : '#1e293b',
                          cursor: validCurrentPage === 1 ? 'not-allowed' : 'pointer',
                          fontWeight: 600,
                          fontSize: '12px',
                        }}
                      >
                        <ChevronLeft size={14} />
                        <span>Anterior</span>
                      </button>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {Array.from({ length: totalPages }).map((_, i) => {
                          const pageNum = i + 1;
                          if (
                            totalPages <= 7 ||
                            pageNum === 1 ||
                            pageNum === totalPages ||
                            Math.abs(pageNum - validCurrentPage) <= 1
                          ) {
                            return (
                              <button
                                key={pageNum}
                                type="button"
                                onClick={() => setCurrentPage(pageNum)}
                                style={{
                                  width: '30px',
                                  height: '30px',
                                  borderRadius: '6px',
                                  border: pageNum === validCurrentPage ? '1px solid #0284c7' : '1px solid #e2e8f0',
                                  background: pageNum === validCurrentPage ? '#0284c7' : '#ffffff',
                                  color: pageNum === validCurrentPage ? '#ffffff' : '#334155',
                                  fontWeight: 700,
                                  fontSize: '12px',
                                  cursor: 'pointer',
                                }}
                              >
                                {pageNum}
                              </button>
                            );
                          }
                          if (
                            (pageNum === 2 && validCurrentPage > 3) ||
                            (pageNum === totalPages - 1 && validCurrentPage < totalPages - 2)
                          ) {
                            return (
                              <span key={pageNum} style={{ padding: '0 3px', color: '#94a3b8' }}>
                                ...
                              </span>
                            );
                          }
                          return null;
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        disabled={validCurrentPage === totalPages}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '6px 10px',
                          borderRadius: '6px',
                          border: '1px solid #cbd5e1',
                          background: validCurrentPage === totalPages ? '#f1f5f9' : '#ffffff',
                          color: validCurrentPage === totalPages ? '#94a3b8' : '#1e293b',
                          cursor: validCurrentPage === totalPages ? 'not-allowed' : 'pointer',
                          fontWeight: 600,
                          fontSize: '12px',
                        }}
                      >
                        <span>Siguiente</span>
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* PESTAÑA 2: ASIGNACIÓN & DISTRIBUCIÓN POR ASESOR                */}
        {/* ============================================================== */}
        {activeTab === 'asesores' && (
          <div>
            {/* Header / Summary KPI Cards */}
            <div className="admin-kpis-grid">
              <div style={{ background: '#fff', borderRadius: '12px', padding: '18px 20px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <span style={{ fontSize: '11px', textTransform: 'uppercase', color: '#0369a1', fontWeight: 800, letterSpacing: '0.04em' }}>Leads Asignados</span>
                    <div style={{ fontSize: '28px', fontWeight: 800, color: '#0f172a', marginTop: '2px', fontFamily: 'monospace' }}>
                      {assignedLeadsCount} <span style={{ fontSize: '15px', color: '#0284c7', fontWeight: 700 }}>({assignedPercentage}%)</span>
                    </div>
                  </div>
                  <div style={{ padding: '8px', background: '#e0f2fe', borderRadius: '8px', color: '#0284c7' }}>
                    <UserCheck size={20} />
                  </div>
                </div>
                {/* Progress bar */}
                <div style={{ width: '100%', height: '6px', background: '#e2e8f0', borderRadius: '3px', marginTop: '10px', overflow: 'hidden' }}>
                  <div style={{ width: `${assignedPercentage}%`, height: '100%', background: '#0284c7', borderRadius: '3px', transition: 'width 0.4s ease' }} />
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '6px' }}>Redirigidos al WhatsApp de un asesor oficial</div>
              </div>

              <div style={{ background: '#fff', borderRadius: '12px', padding: '18px 20px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <span style={{ fontSize: '11px', textTransform: 'uppercase', color: unassignedLeadsCount > 0 ? '#d97706' : '#16a34a', fontWeight: 800, letterSpacing: '0.04em' }}>
                      Sin Asignar / En Espera
                    </span>
                    <div style={{ fontSize: '28px', fontWeight: 800, color: unassignedLeadsCount > 0 ? '#b45309' : '#16a34a', marginTop: '2px', fontFamily: 'monospace' }}>
                      {unassignedLeadsCount} <span style={{ fontSize: '15px', fontWeight: 700, color: '#64748b' }}>({totalLeads > 0 ? Math.round((unassignedLeadsCount / totalLeads) * 100) : 0}%)</span>
                    </div>
                  </div>
                  <div style={{ padding: '8px', background: unassignedLeadsCount > 0 ? '#fef3c7' : '#f0fdf4', borderRadius: '8px', color: unassignedLeadsCount > 0 ? '#d97706' : '#16a34a' }}>
                    <AlertTriangle size={20} />
                  </div>
                </div>
                <div style={{ width: '100%', height: '6px', background: '#e2e8f0', borderRadius: '3px', marginTop: '10px', overflow: 'hidden' }}>
                  <div style={{ width: `${totalLeads > 0 ? (unassignedLeadsCount / totalLeads) * 100 : 0}%`, height: '100%', background: unassignedLeadsCount > 0 ? '#f59e0b' : '#22c55e', borderRadius: '3px' }} />
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '6px' }}>
                  {unassignedLeadsCount > 0 ? 'Requieren asignación comercial inmediata' : '¡Excelente! Todos los prospectos tienen asesor asignado'}
                </div>
              </div>

              <div style={{ background: '#fff', borderRadius: '12px', padding: '18px 20px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <span style={{ fontSize: '11px', textTransform: 'uppercase', color: '#7c3aed', fontWeight: 800, letterSpacing: '0.04em' }}>Asesores Activos</span>
                    <div style={{ fontSize: '28px', fontWeight: 800, color: '#0f172a', marginTop: '2px', fontFamily: 'monospace' }}>
                      {ADVISORS.length}
                    </div>
                  </div>
                  <div style={{ padding: '8px', background: '#faf5ff', borderRadius: '8px', color: '#7c3aed' }}>
                    <Users size={20} />
                  </div>
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '16px' }}>
                  Fuerza comercial certificada en showroom
                </div>
              </div>

              <div style={{ background: '#fff', borderRadius: '12px', padding: '18px 20px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <span style={{ fontSize: '11px', textTransform: 'uppercase', color: '#059669', fontWeight: 800, letterSpacing: '0.04em' }}>Mayor Carga Comercial</span>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', marginTop: '6px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {advisorStats[0]?.count > 0 ? advisorStats[0].advisor.name : 'En balance'}
                    </div>
                  </div>
                  <div style={{ padding: '8px', background: '#f0fdf4', borderRadius: '8px', color: '#059669' }}>
                    <Award size={20} />
                  </div>
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '12px' }}>
                  {advisorStats[0]?.count > 0 ? `${advisorStats[0].count} leads asignados (${advisorStats[0].pct}%)` : 'Asigna prospectos para ver el ranking'}
                </div>
              </div>
            </div>



            {/* Grid de Asesores */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: '18px' }}>
              {advisorStats.map(({ advisor, count, pct, nuevos, seguimiento, cerrados, topModel }) => {
                const advInitials = advisor.name
                  .split(' ')
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase();

                return (
                  <div
                    key={advisor.slug}
                    style={{
                      background: '#ffffff',
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      padding: '20px',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                    }}
                  >
                    <div>
                      {/* Top Row: Photo + Name + Contact */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '16px' }}>
                        <div
                          style={{
                            width: '56px',
                            height: '56px',
                            borderRadius: '50%',
                            overflow: 'hidden',
                            background: '#0A192F',
                            color: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 800,
                            fontSize: '16px',
                            flexShrink: 0,
                            border: '2px solid #0284c7',
                            position: 'relative',
                          }}
                        >
                          {advisor.photo ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={advisor.photo}
                              alt={advisor.name}
                              style={{
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover',
                                objectPosition: 'center 15%',
                              }}
                            />
                          ) : (
                            advInitials
                          )}
                        </div>

                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {advisor.name}
                            </h3>
                          </div>
                          <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                            {advisor.role}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                            <a
                              href={`https://wa.me/${formatWhatsAppPhone(advisor.phone)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                fontSize: '11.5px',
                                color: '#16a34a',
                                fontWeight: 700,
                                textDecoration: 'none',
                                fontFamily: 'monospace',
                              }}
                              title="Abrir WhatsApp directo del asesor"
                            >
                              <MessageCircle size={12} />
                              <span>{advisor.phoneFormatted || `+${advisor.phone}`}</span>
                            </a>
                          </div>
                        </div>
                      </div>

                      {/* Asignaciones KPI */}
                      <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '14px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                          <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                            Prospectos Asignados
                          </span>
                          <span style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', fontFamily: 'monospace' }}>
                            {count} <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>({pct}%)</span>
                          </span>
                        </div>
                        <div style={{ width: '100%', height: '5px', background: '#e2e8f0', borderRadius: '3px', marginTop: '8px', overflow: 'hidden' }}>
                          <div style={{ width: `${pct}%`, height: '100%', background: '#0284c7', borderRadius: '3px' }} />
                        </div>
                      </div>

                      {/* Breakdown por Estados */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '14px', textAlign: 'center' }}>
                        <div style={{ background: '#eff6ff', padding: '8px 6px', borderRadius: '8px', border: '1px solid #bfdbfe' }}>
                          <div style={{ fontSize: '10.5px', color: '#1e40af', fontWeight: 700, textTransform: 'uppercase' }}>Nuevos</div>
                          <div style={{ fontSize: '16px', fontWeight: 800, color: '#1d4ed8', marginTop: '2px', fontFamily: 'monospace' }}>{nuevos}</div>
                        </div>
                        <div style={{ background: '#faf5ff', padding: '8px 6px', borderRadius: '8px', border: '1px solid #d8b4fe' }}>
                          <div style={{ fontSize: '10.5px', color: '#6b21a8', fontWeight: 700, textTransform: 'uppercase' }}>Seguimiento</div>
                          <div style={{ fontSize: '16px', fontWeight: 800, color: '#7c3aed', marginTop: '2px', fontFamily: 'monospace' }}>{seguimiento}</div>
                        </div>
                        <div style={{ background: '#f0fdf4', padding: '8px 6px', borderRadius: '8px', border: '1px solid #86efac' }}>
                          <div style={{ fontSize: '10.5px', color: '#15803d', fontWeight: 700, textTransform: 'uppercase' }}>Cerrados</div>
                          <div style={{ fontSize: '16px', fontWeight: 800, color: '#16a34a', marginTop: '2px', fontFamily: 'monospace' }}>{cerrados}</div>
                        </div>
                      </div>

                      {/* Top Vehicle Info */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', color: '#64748b', marginBottom: '16px', padding: '0 2px' }}>
                        <span>Modelo más cotizado:</span>
                        <span style={{ fontWeight: 700, color: '#0f172a' }}>{topModel}</span>
                      </div>
                    </div>

                    {/* Action Button */}
                    <button
                      type="button"
                      onClick={() => filterByAdvisorAndSwitch(advisor.slug)}
                      style={{
                        width: '100%',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        background: '#0A192F',
                        border: 'none',
                        color: '#ffffff',
                        fontSize: '12.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        transition: 'background 0.15s ease',
                      }}
                    >
                      <span>Ver sus Prospectos ({count})</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* PESTAÑA 3: MÉTRICAS COMERCIALES (INTELIGENCIA QUIZ)           */}
        {/* ============================================================== */}
        {activeTab === 'metricas' && (
          <div>
            {/* Header intro */}
            <div style={{ background: '#fff', borderRadius: '12px', padding: '20px 24px', border: '1px solid #e2e8f0', marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                  <Sparkles size={16} color="#0284c7" />
                  <span style={{ fontSize: '12px', fontWeight: 800, textTransform: 'uppercase', color: '#0284c7', letterSpacing: '0.04em' }}>
                    Showroom Intelligence
                  </span>
                </div>
                <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  Inteligencia de Mercado & Preferencias de Prospectos
                </h2>
                <p style={{ fontSize: '13px', color: '#64748b', margin: '4px 0 0 0' }}>
                  Análisis consolidado de las decisiones comerciales tomadas por los visitantes en el cuestionario interactivo ({totalLeads} prospectos analizados).
                </p>
              </div>

              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>MUESTRA TOTAL</div>
                  <div style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a', fontFamily: 'monospace' }}>{totalLeads}</div>
                </div>
              </div>
            </div>

            {totalLeads === 0 ? (
              <div style={{ background: '#fff', borderRadius: '12px', padding: '64px 24px', textAlign: 'center', border: '1px solid #e2e8f0', color: '#64748b' }}>
                <BarChart3 size={36} style={{ color: '#94a3b8', margin: '0 auto 12px auto' }} />
                <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>
                  Aún no hay suficientes datos para generar métricas
                </h3>
                <p style={{ fontSize: '13px', maxWidth: '440px', margin: '0 auto' }}>
                  Cuando los clientes completen el quiz o las fichas en la web, verás aquí las tendencias de modelos, modalidades de pago, tiempos de compra y colores más pedidos.
                </p>
              </div>
            ) : (
              <div className="admin-modules-2x2-grid">
                
                {/* 1. Ranking de Modelos Más Solicitados */}
                <div style={{ background: '#fff', borderRadius: '12px', padding: '22px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px' }}>
                    <div style={{ padding: '6px', background: '#eff6ff', borderRadius: '6px', color: '#0284c7' }}>
                      <Car size={18} />
                    </div>
                    <div>
                      <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                        Modelos Kia más Solicitados
                      </h3>
                      <span style={{ fontSize: '11.5px', color: '#64748b' }}>Ranking de demanda sobre el inventario 0 km</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {modelsDistribution.map((item, idx) => (
                      <div key={item.label}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px', fontSize: '13px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ width: '20px', height: '20px', borderRadius: '50%', background: idx === 0 ? '#0A192F' : '#f1f5f9', color: idx === 0 ? '#fff' : '#64748b', fontSize: '11px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                              {idx + 1}
                            </span>
                            <strong style={{ color: '#0f172a' }}>{item.label}</strong>
                          </div>
                          <span style={{ fontWeight: 700, color: '#475569', fontFamily: 'monospace' }}>
                            {item.count} <span style={{ color: '#94a3b8', fontSize: '11.5px' }}>({item.pct}%)</span>
                          </span>
                        </div>
                        <div style={{ width: '100%', height: '8px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${item.pct}%`,
                              height: '100%',
                              background: idx === 0 ? '#0A192F' : '#0284c7',
                              borderRadius: '4px',
                              transition: 'width 0.4s ease',
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2. Modalidades de Pago & Financiamiento */}
                <div style={{ background: '#fff', borderRadius: '12px', padding: '22px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px' }}>
                    <div style={{ padding: '6px', background: '#f0fdf4', borderRadius: '6px', color: '#16a34a' }}>
                      <CreditCard size={18} />
                    </div>
                    <div>
                      <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                        Modalidad de Pago & Financiamiento
                      </h3>
                      <span style={{ fontSize: '11.5px', color: '#64748b' }}>Preferencia crediticia declarada por el prospecto</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {financingDistribution.map((item) => (
                      <div key={item.label}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px', fontSize: '13px' }}>
                          <span style={{ fontWeight: 700, color: '#0f172a' }}>{item.label}</span>
                          <span style={{ fontWeight: 700, color: '#16a34a', fontFamily: 'monospace' }}>
                            {item.count} <span style={{ color: '#64748b', fontSize: '11.5px' }}>({item.pct}%)</span>
                          </span>
                        </div>
                        <div style={{ width: '100%', height: '8px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${item.pct}%`,
                              height: '100%',
                              background: '#16a34a',
                              borderRadius: '4px',
                              transition: 'width 0.4s ease',
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. Plazo de Compra (Urgencia Comercial) */}
                <div style={{ background: '#fff', borderRadius: '12px', padding: '22px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px' }}>
                    <div style={{ padding: '6px', background: '#fef3c7', borderRadius: '6px', color: '#d97706' }}>
                      <Clock size={18} />
                    </div>
                    <div>
                      <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                        Plazo Estimado de Compra
                      </h3>
                      <span style={{ fontSize: '11.5px', color: '#64748b' }}>Temperatura comercial y horizonte de cierre</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {timelineDistribution.map((item) => {
                      const isImmediate = item.label.toLowerCase().includes('inmediato') || item.label.toLowerCase().includes('este mes');
                      return (
                        <div key={item.label}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px', fontSize: '13px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span style={{ fontWeight: 700, color: '#0f172a' }}>{item.label}</span>
                              {isImmediate && (
                                <span style={{ fontSize: '10px', background: '#fee2e2', color: '#dc2626', padding: '1px 6px', borderRadius: '4px', fontWeight: 800 }}>
                                  HOT 🔥
                                </span>
                              )}
                            </div>
                            <span style={{ fontWeight: 700, color: '#d97706', fontFamily: 'monospace' }}>
                              {item.count} <span style={{ color: '#64748b', fontSize: '11.5px' }}>({item.pct}%)</span>
                            </span>
                          </div>
                          <div style={{ width: '100%', height: '8px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                            <div
                              style={{
                                width: `${item.pct}%`,
                                height: '100%',
                                background: isImmediate ? '#dc2626' : '#f59e0b',
                                borderRadius: '4px',
                                transition: 'width 0.4s ease',
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Propósito y Uso Principal */}
                <div style={{ background: '#fff', borderRadius: '12px', padding: '22px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px' }}>
                    <div style={{ padding: '6px', background: '#faf5ff', borderRadius: '6px', color: '#7c3aed' }}>
                      <Briefcase size={18} />
                    </div>
                    <div>
                      <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                        Propósito y Uso del Vehículo
                      </h3>
                      <span style={{ fontSize: '11.5px', color: '#64748b' }}>Necesidad principal detectada en el cuestionario</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {primaryUseDistribution.map((item) => (
                      <div key={item.label}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px', fontSize: '13px' }}>
                          <span style={{ fontWeight: 700, color: '#0f172a' }}>{item.label}</span>
                          <span style={{ fontWeight: 700, color: '#7c3aed', fontFamily: 'monospace' }}>
                            {item.count} <span style={{ color: '#64748b', fontSize: '11.5px' }}>({item.pct}%)</span>
                          </span>
                        </div>
                        <div style={{ width: '100%', height: '8px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${item.pct}%`,
                              height: '100%',
                              background: '#7c3aed',
                              borderRadius: '4px',
                              transition: 'width 0.4s ease',
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 5. Tipo de Comprador */}
                <div style={{ background: '#fff', borderRadius: '12px', padding: '22px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px' }}>
                    <div style={{ padding: '6px', background: '#e0f2fe', borderRadius: '6px', color: '#0369a1' }}>
                      <Users size={18} />
                    </div>
                    <div>
                      <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                        Perfil del Comprador
                      </h3>
                      <span style={{ fontSize: '11.5px', color: '#64748b' }}>Persona Natural vs Empresa / Corporativo</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {buyerTypeDistribution.map((item) => (
                      <div key={item.label}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px', fontSize: '13px' }}>
                          <span style={{ fontWeight: 700, color: '#0f172a' }}>{item.label}</span>
                          <span style={{ fontWeight: 700, color: '#0369a1', fontFamily: 'monospace' }}>
                            {item.count} <span style={{ color: '#64748b', fontSize: '11.5px' }}>({item.pct}%)</span>
                          </span>
                        </div>
                        <div style={{ width: '100%', height: '8px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${item.pct}%`,
                              height: '100%',
                              background: '#0284c7',
                              borderRadius: '4px',
                              transition: 'width 0.4s ease',
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 6. Colores Preferidos */}
                <div style={{ background: '#fff', borderRadius: '12px', padding: '22px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px' }}>
                    <div style={{ padding: '6px', background: '#fdf2f8', borderRadius: '6px', color: '#db2777' }}>
                      <Palette size={18} />
                    </div>
                    <div>
                      <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                        Colores Preferidos en Carrocería
                      </h3>
                      <span style={{ fontSize: '11.5px', color: '#64748b' }}>Gama cromática solicitada por los clientes</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {colorsDistribution.map((item) => {
                      const swatch = resolveColorSwatch(item.label);
                      return (
                        <div key={item.label}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px', fontSize: '13px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              {swatch.isSpecial ? (
                                <span
                                  style={{
                                    width: '14px',
                                    height: '14px',
                                    borderRadius: '50%',
                                    background: 'conic-gradient(from 180deg at 50% 50%, #f43f5e 0deg, #fbbf24 72deg, #10b981 144deg, #06b6d4 216deg, #6366f1 288deg, #f43f5e 360deg)',
                                    border: '1px solid rgba(0,0,0,0.2)',
                                    display: 'inline-block',
                                    flexShrink: 0,
                                  }}
                                  title="Disponible en piso"
                                />
                              ) : (
                                <span
                                  style={{
                                    width: '14px',
                                    height: '14px',
                                    borderRadius: '50%',
                                    backgroundColor: swatch.hex,
                                    border: swatch.isLight ? '1.5px solid #94a3b8' : '1.5px solid rgba(15, 23, 42, 0.3)',
                                    boxShadow: '0 1px 2px rgba(0,0,0,0.12)',
                                    display: 'inline-block',
                                    flexShrink: 0,
                                  }}
                                  title={item.label}
                                />
                              )}
                              <span style={{ fontWeight: 700, color: '#0f172a' }}>{item.label}</span>
                            </div>
                            <span style={{ fontWeight: 700, color: '#475569', fontFamily: 'monospace' }}>
                              {item.count} <span style={{ color: '#94a3b8', fontSize: '11.5px' }}>({item.pct}%)</span>
                            </span>
                          </div>
                          <div style={{ width: '100%', height: '8px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                            <div
                              style={{
                                width: `${item.pct}%`,
                                height: '100%',
                                background: swatch.isSpecial ? '#0A192F' : swatch.hex,
                                borderRadius: '4px',
                                transition: 'width 0.4s ease',
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* PESTAÑA 4: TRÁFICO WEB & MICROSOFT CLARITY                    */}
        {/* ============================================================== */}
        {activeTab === 'clarity' && (
          <ClarityAnalyticsView
            data={clarityData}
            loading={clarityLoading}
            error={clarityError}
            onRefresh={() => fetchClarityMetrics(undefined, true)}
            onSaveToken={saveClarityToken}
            token={clarityToken}
            onUpdateCustomReport={(customReport) => setClarityData(customReport)}
          />
        )}

        {/* ============================================================== */}
        {/* PESTAÑA 5: META ADS & INSTAGRAM (@kiaelmarques)               */}
        {/* ============================================================== */}
        {activeTab === 'meta' && (
          <MetaAdsView
            data={metaData}
            loading={metaLoading}
            error={metaError}
            onRefresh={() => fetchMetaData(true)}
          />
        )}

        {/* ============================================================== */}
        {/* PESTAÑA 6: CALCULADORA Y COMPARADOR DE CRÉDITO                */}
        {/* ============================================================== */}
        {activeTab === 'financiamiento' && (
          <FinancingCalculatorView
            initialLead={financingTargetLead}
            onClearLead={() => setFinancingTargetLead(null)}
          />
        )}

        {/* ============================================================== */}
        {/* PESTAÑA 7: SALUD DIGITAL, EMBUDO UNIFICADO & REPARTO REAL     */}
        {/* ============================================================== */}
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
            loading={loading || metaLoading || clarityLoading}
          />
        )}

        {/* ============================================================== */}
        {/* PESTAÑA 8: GESTOR DEL BOT (CONTROL EN VIVO & MONITOR IG)       */}
        {/* ============================================================== */}
        {activeTab === 'bot' && <BotManagerView />}

        {/* ============================================================== */}
        {/* PESTAÑA 9: PANEL VISUAL & BI GERENCIAL (EN VIVO)               */}
        {/* ============================================================== */}
        {activeTab === 'panel_visual' && (
          <PanelVisualBIView
            leads={leads}
            metaData={metaData}
            metaIntel={metaIntel}
            clarityData={clarityData}
            loading={loading || metaLoading || metaIntelLoading || clarityLoading}
            onRefresh={handleRefresh}
            onNavigateTab={setActiveTab}
          />
        )}

        {/* ============================================================== */}
        {/* PESTAÑA 10: CRM RÁPIDO DE TÓPICOS (LEADS IG)                   */}
        {/* ============================================================== */}
        {activeTab === 'segmentacion' && (
          <SegmentacionLeadsView
            metaIntel={metaIntel}
            loading={metaIntelLoading}
            onRefresh={() => fetchMetaIntel(true)}
          />
        )}

        {/* ============================================================== */}
        {/* PESTAÑA 11: ALERTAS EN VIVO (SEMÁFORO OPERATIVO)               */}
        {/* ============================================================== */}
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

        {/* ============================================================== */}
        {/* PESTAÑA 12: PLAYBOOK IG, PITCH GERENCIAL & PRÓXIMOS PASOS      */}
        {/* ============================================================== */}
        {activeTab === 'playbook' && (
          <PlaybookEstrategiaView
            leads={leads}
            metaData={metaData}
            metaIntel={metaIntel}
          />
        )}

      </div>

      {/* Drawer / Modal de Detalle Completo del Lead */}
      {selectedLead && (
        <div
          className="admin-modal-overlay"
          onClick={() => setSelectedLead(null)}
        >
          <div
            className="admin-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #e2e8f0', paddingBottom: '16px', marginBottom: '20px' }}>
              <div>
                <span className="badge badge-blue" style={{ marginBottom: '6px' }}>
                  Ficha de Prospecto Kia 0 km
                </span>
                <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  {selectedLead.full_name}
                </h2>
                <span style={{ fontSize: '12px', color: '#64748b' }}>
                  Registrado el {formatDate(selectedLead.created_at)}
                </span>
                {selectedLead.advisor_name && (
                  <div style={{ marginTop: '4px' }}>
                    <span style={{ fontSize: '11.5px', color: '#0369a1', background: '#e0f2fe', border: '1px solid #bae6fd', padding: '2px 8px', borderRadius: '4px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      👤 Asesor Asignado: {selectedLead.advisor_name}
                    </span>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedLead(null)}
                style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Content Details */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              
              {/* Acciones Comerciales Directas */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
                <a
                  href={`https://wa.me/${formatWhatsAppPhone(selectedLead.phone)}?text=${encodeURIComponent(
                    `Hola ${selectedLead.full_name}, te saluda tu anfitrión de Kia El Marqués. Recibimos tu solicitud sobre el ${selectedLead.model_interest} (${selectedLead.favorite_color || 'Color a coordinar'}). ¿En qué momento te resulta oportuno revisar la cotización oficial?`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    padding: '11px 16px',
                    borderRadius: '9px',
                    background: '#25D366',
                    color: '#ffffff',
                    textDecoration: 'none',
                    fontWeight: 700,
                    fontSize: '13px',
                    boxShadow: '0 2px 4px rgba(37,211,102,0.25)',
                    transition: 'all 0.15s ease',
                  }}
                  title="Contactar al cliente con mensaje pre-redactado"
                >
                  <MessageCircle size={16} />
                  <span>WhatsApp Cliente</span>
                </a>

                <button
                  type="button"
                  onClick={() => setAssigningLead(selectedLead)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    padding: '11px 16px',
                    borderRadius: '9px',
                    background: '#0284c7',
                    border: 'none',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '13px',
                    cursor: 'pointer',
                    boxShadow: '0 2px 4px rgba(2,132,199,0.25)',
                    transition: 'all 0.15s ease',
                  }}
                  title="Reenviar ficha completa al WhatsApp de un asesor oficial"
                >
                  <UserCheck size={16} />
                  <span>{selectedLead.advisor_name ? 'Reasignar / Reenviar ↗' : 'Enviar a un Asesor ↗'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFinancingTargetLead({
                      fullName: selectedLead.full_name,
                      phone: selectedLead.phone,
                      model: selectedLead.model_interest,
                    });
                    setActiveTab('financiamiento');
                    setSelectedLead(null);
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    padding: '11px 16px',
                    borderRadius: '9px',
                    background: '#0A192F',
                    border: 'none',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '13px',
                    cursor: 'pointer',
                    gridColumn: '1 / -1',
                    boxShadow: '0 2px 6px rgba(5,20,31,0.2)',
                    transition: 'all 0.15s ease',
                  }}
                  title="Calcular crédito y cuotas en las 7 entidades para este prospecto"
                >
                  <Calculator size={16} />
                  <span>Calcular Financiamiento (7 Entidades) 💳</span>
                </button>
              </div>

              {/* Asignación Directa de Asesor en Modal */}
              <div style={{ background: '#eff6ff', padding: '14px 16px', borderRadius: '10px', border: '1px solid #bfdbfe' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#1e40af', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Asesor Comercial Asignado
                  </span>
                  {selectedLead.advisor_name && (
                    <button
                      type="button"
                      onClick={() => handleAssignAdvisorOnly(selectedLead, null)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#dc2626',
                        fontSize: '11.5px',
                        cursor: 'pointer',
                        fontWeight: 600,
                        padding: 0,
                      }}
                    >
                      Desasignar asesor ✕
                    </button>
                  )}
                </div>

                <div style={{ position: 'relative' }}>
                  <select
                    value={selectedLead.advisor_slug || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      const targetAdv = ADVISORS.find((a) => a.slug === val) || null;
                      handleAssignAdvisorOnly(selectedLead, targetAdv);
                    }}
                    style={{
                      width: '100%',
                      appearance: 'none',
                      WebkitAppearance: 'none',
                      MozAppearance: 'none',
                      padding: '8px 36px 8px 12px',
                      borderRadius: '8px',
                      border: '1.5px solid #93c5fd',
                      fontSize: '13px',
                      fontWeight: 700,
                      background: '#ffffff',
                      color: selectedLead.advisor_name ? '#0f172a' : '#64748b',
                      cursor: 'pointer',
                      outline: 'none',
                    }}
                  >
                    <option value="">⚠️ Sin Asignar / En Espera de Asignación</option>
                    {ADVISORS.map((adv) => (
                      <option key={adv.slug} value={adv.slug}>
                        👤 {adv.name} ({adv.role})
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={15}
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: '#0284c7',
                      pointerEvents: 'none',
                    }}
                  />
                </div>
              </div>

              {/* Contacto Directo */}
              <div style={{ background: '#f8fafc', padding: '14px 16px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Datos de Contacto
                </span>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Phone size={15} color="#0284c7" />
                    <a
                      href={`tel:${selectedLead.phone}`}
                      style={{ fontWeight: 700, fontSize: '14px', fontFamily: 'monospace', color: '#0284c7', textDecoration: 'none' }}
                    >
                      {selectedLead.phone}
                    </a>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(selectedLead.phone, `phone_modal_${selectedLead.id}`)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px', color: '#94a3b8' }}
                      title="Copiar teléfono"
                    >
                      {copiedId === `phone_modal_${selectedLead.id}` ? <Check size={13} color="#16a34a" /> : <Copy size={13} />}
                    </button>
                  </div>
                </div>
                {selectedLead.email && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px', color: '#475569', fontSize: '13px' }}>
                    <Mail size={15} color="#64748b" />
                    <a href={`mailto:${selectedLead.email}`} style={{ color: '#475569', textDecoration: 'none' }}>
                      {selectedLead.email}
                    </a>
                  </div>
                )}
              </div>

              {/* Preferencias del Carro */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Modelo Deseado</span>
                  <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', marginTop: '3px' }}>
                    {selectedLead.model_interest}
                  </div>
                </div>

                <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Color Preferido</span>
                  {(() => {
                    const modalColor = resolveColorSwatch(selectedLead.favorite_color);
                    return (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                        {modalColor.isSpecial ? (
                          <span
                            style={{
                              width: '14px',
                              height: '14px',
                              borderRadius: '50%',
                              background: 'conic-gradient(from 180deg at 50% 50%, #f43f5e 0deg, #fbbf24 72deg, #10b981 144deg, #06b6d4 216deg, #6366f1 288deg, #f43f5e 360deg)',
                              border: '1px solid rgba(0,0,0,0.2)',
                              display: 'inline-block',
                              flexShrink: 0,
                            }}
                            title="Color flexible / En piso"
                          />
                        ) : (
                          <span
                            style={{
                              width: '14px',
                              height: '14px',
                              borderRadius: '50%',
                              backgroundColor: modalColor.hex,
                              border: modalColor.isLight ? '1.5px solid #94a3b8' : '1.5px solid rgba(15, 23, 42, 0.3)',
                              boxShadow: '0 1px 2px rgba(0,0,0,0.12)',
                              display: 'inline-block',
                              flexShrink: 0,
                            }}
                            title={selectedLead.favorite_color}
                          />
                        )}
                        <span style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                          {selectedLead.favorite_color || 'Cualquiera disponible en piso'}
                        </span>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Perfil & Uso */}
              <div style={{ background: '#f8fafc', padding: '14px 16px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Uso y Perfil Comercial
                </span>
                <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ fontSize: '13px' }}>
                    <strong style={{ color: '#0f172a' }}>Uso Principal:</strong> <span style={{ color: '#334155' }}>{selectedLead.primary_use}</span>
                  </div>
                  <div style={{ fontSize: '13px' }}>
                    <strong style={{ color: '#0f172a' }}>Segmento:</strong> <span style={{ color: '#334155' }}>{selectedLead.buyer_type}</span>
                  </div>
                  <div style={{ fontSize: '13px' }}>
                    <strong style={{ color: '#0f172a' }}>Financiamiento:</strong> <span style={{ color: '#334155' }}>{selectedLead.financing_interest}</span>
                  </div>
                  <div style={{ fontSize: '13px' }}>
                    <strong style={{ color: '#0f172a' }}>Plazo de Compra:</strong> <span style={{ color: '#334155' }}>{selectedLead.timeline}</span>
                  </div>
                </div>
              </div>

              {/* Notas del Cliente */}
              {selectedLead.notes && (
                <div style={{ background: '#fffbeb', padding: '14px 16px', borderRadius: '10px', border: '1px solid #fef3c7' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#92400e', textTransform: 'uppercase' }}>
                    Comentarios del Cliente
                  </span>
                  <p style={{ fontSize: '13px', color: '#78350f', marginTop: '6px', lineHeight: 1.5 }}>
                    "{selectedLead.notes}"
                  </p>
                </div>
              )}

              {/* Cambio de Estado en Modal */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '12px', borderTop: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                  Actualizar Estado:
                </span>
                <div style={{ position: 'relative', display: 'inline-block' }}>
                  <select
                    value={selectedLead.status || 'nuevo'}
                    onChange={(e) => handleStatusChange(selectedLead.id!, e.target.value as any)}
                    style={{
                      appearance: 'none',
                      WebkitAppearance: 'none',
                      MozAppearance: 'none',
                      padding: '8px 36px 8px 14px',
                      borderRadius: '8px',
                      border: '1.5px solid #cbd5e1',
                      fontSize: '13px',
                      fontWeight: 700,
                      background: '#fff',
                      color: '#0f172a',
                      cursor: 'pointer',
                      outline: 'none',
                    }}
                  >
                    <option value="nuevo">Nuevo</option>
                    <option value="contactado">Contactado</option>
                    <option value="en_seguimiento">En Seguimiento</option>
                    <option value="cerrado">Cerrado / Venta</option>
                    <option value="descartado">Descartado</option>
                  </select>
                  <ChevronDown
                    size={15}
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: '#64748b',
                      pointerEvents: 'none',
                    }}
                  />
                </div>
              </div>

              {/* Botón de Eliminación en Modal */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '10px' }}>
                <button
                  type="button"
                  onClick={() => setLeadToDelete(selectedLead)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
                    borderRadius: '8px',
                    background: '#fff1f2',
                    border: '1.5px solid #fecdd3',
                    color: '#e11d48',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                  title="Eliminar este prospecto definitivamente"
                >
                  <Trash2 size={14} />
                  <span>Eliminar Prospecto</span>
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* Modal de Asignación / Reenvío al WhatsApp de un Asesor */}
      {assigningLead && (
        <div
          className="admin-modal-overlay"
          onClick={() => setAssigningLead(null)}
        >
          <div
            className="admin-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #e2e8f0', paddingBottom: '16px', marginBottom: '18px' }}>
              <div>
                <span className="badge badge-green" style={{ marginBottom: '6px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Send size={12} />
                  <span>Distribución & Reenvío Comercial</span>
                </span>
                <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  Asignar a Asesor Oficial
                </h2>
                <p style={{ fontSize: '12.5px', color: '#64748b', marginTop: '4px', marginBottom: 0, lineHeight: 1.4 }}>
                  Selecciona el asesor para la ficha de <strong>{assigningLead.full_name}</strong> ({assigningLead.model_interest}):
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssigningLead(null)}
                style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748b', flexShrink: 0 }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Ficha Resumen del Prospecto */}
            <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '18px', fontSize: '12.5px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong style={{ color: '#0f172a' }}>{assigningLead.full_name}</strong>
                  <span style={{ color: '#64748b', marginLeft: '6px' }}>({assigningLead.phone})</span>
                </div>
                <span style={{ fontWeight: 800, color: '#0f172a', background: '#e2e8f0', padding: '2px 8px', borderRadius: '4px', fontSize: '11.5px' }}>
                  {assigningLead.model_interest}
                </span>
              </div>
              {assigningLead.advisor_name ? (
                <div style={{ marginTop: '6px', fontSize: '11.5px', color: '#0369a1', fontWeight: 700, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Actualmente asignado a: {assigningLead.advisor_name}</span>
                  <button
                    type="button"
                    onClick={() => handleAssignAdvisorOnly(assigningLead, null)}
                    style={{ background: 'none', border: 'none', color: '#dc2626', fontSize: '11px', cursor: 'pointer', fontWeight: 600 }}
                  >
                    Desasignar ✕
                  </button>
                </div>
              ) : (
                <div style={{ marginTop: '6px', fontSize: '11.5px', color: '#b45309', fontWeight: 600 }}>
                  ⚠️ Sin asesor asignado actualmente
                </div>
              )}
            </div>

            {/* Lista de Asesores Oficiales */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {ADVISORS.map((adv) => {
                const advInitials = adv.name
                  .split(' ')
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase();
                const isCurrentAdvisor = assigningLead.advisor_name === adv.name;

                return (
                  <div
                    key={adv.slug}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px 14px',
                      borderRadius: '10px',
                      border: isCurrentAdvisor ? '1.5px solid #0284c7' : '1px solid #e2e8f0',
                      background: isCurrentAdvisor ? '#f0f9ff' : '#ffffff',
                      transition: 'all 0.15s ease',
                      gap: '12px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: '180px', flex: 1 }}>
                      <div
                        style={{
                          width: '38px',
                          height: '38px',
                          borderRadius: '50%',
                          overflow: 'hidden',
                          background: isCurrentAdvisor ? '#0284c7' : '#0A192F',
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: '12px',
                          flexShrink: 0,
                          border: isCurrentAdvisor ? '2px solid #0284c7' : '1px solid #cbd5e1',
                          position: 'relative',
                        }}
                      >
                        {adv.photo ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={adv.photo}
                            alt={adv.name}
                            style={{
                              width: '100%',
                              height: '100%',
                              objectFit: 'cover',
                              objectPosition: 'center 15%',
                            }}
                          />
                        ) : (
                          advInitials
                        )}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '13.5px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>{adv.name}</span>
                          {isCurrentAdvisor && (
                            <span style={{ fontSize: '10px', background: '#0284c7', color: '#fff', padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>
                              Asignado
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                          {adv.role}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {/* Botón 1: Solo Asignar en el Sistema */}
                      <button
                        type="button"
                        onClick={() => handleAssignAdvisorOnly(assigningLead, adv)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '7px 11px',
                          borderRadius: '7px',
                          background: isCurrentAdvisor ? '#e0f2fe' : '#f1f5f9',
                          border: isCurrentAdvisor ? '1px solid #bae6fd' : '1px solid #cbd5e1',
                          color: isCurrentAdvisor ? '#0369a1' : '#334155',
                          fontSize: '11.5px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                        title={`Asignar este lead a ${adv.name} en el panel sin abrir WhatsApp`}
                      >
                        <UserCheck size={13} />
                        <span>{isCurrentAdvisor ? 'Reconfirmar' : 'Solo Asignar'}</span>
                      </button>

                      {/* Botón 2: Asignar y Enviar WhatsApp */}
                      <button
                        type="button"
                        onClick={() => handleForwardToAdvisor(assigningLead, adv)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '7px 12px',
                          borderRadius: '7px',
                          background: '#25D366',
                          border: 'none',
                          color: '#ffffff',
                          fontSize: '11.5px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          boxShadow: '0 1px 3px rgba(37,211,102,0.3)',
                          transition: 'transform 0.1s ease',
                        }}
                        onMouseDown={(e) => (e.currentTarget.style.transform = 'scale(0.97)')}
                        onMouseUp={(e) => (e.currentTarget.style.transform = 'scale(1)')}
                        title={`Enviar ficha comercial al WhatsApp de ${adv.name} y registrar asignación`}
                      >
                        <MessageCircle size={13} />
                        <span>Enviar WhatsApp ↗</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ marginTop: '18px', paddingTop: '14px', borderTop: '1px solid #f1f5f9', textAlign: 'center' }}>
              <button
                type="button"
                onClick={() => setAssigningLead(null)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#64748b',
                  fontSize: '12.5px',
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmación de Eliminación */}
      {leadToDelete && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            zIndex: 10001,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
          onClick={() => !isDeleting && setLeadToDelete(null)}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              maxWidth: '440px',
              width: '100%',
              boxShadow: '0 25px 50px -12px rgba(0,0,0,0.3)',
              padding: '28px',
              position: 'relative',
              textAlign: 'center',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                background: '#fee2e2',
                color: '#dc2626',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px auto',
              }}
            >
              <AlertTriangle size={28} />
            </div>

            <h3 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', margin: '0 0 8px 0' }}>
              ¿Eliminar este prospecto?
            </h3>

            <p style={{ fontSize: '13.5px', color: '#64748b', lineHeight: 1.5, margin: '0 0 22px 0' }}>
              Estás a punto de eliminar la ficha comercial de <strong style={{ color: '#0f172a' }}>{leadToDelete.full_name}</strong> ({leadToDelete.model_interest}).
              <br />
              <span style={{ fontSize: '12.5px', color: '#ef4444', fontWeight: 600, display: 'inline-block', marginTop: '6px' }}>
                Esta acción es permanente y no se puede deshacer.
              </span>
            </p>

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={() => setLeadToDelete(null)}
                disabled={isDeleting}
                style={{
                  padding: '10px 18px',
                  borderRadius: '8px',
                  border: '1.5px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#475569',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: isDeleting ? 'not-allowed' : 'pointer',
                  transition: 'background 0.15s ease',
                }}
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '10px 20px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#dc2626',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: isDeleting ? 'not-allowed' : 'pointer',
                  boxShadow: '0 2px 4px rgba(220,38,38,0.25)',
                  transition: 'background 0.15s ease',
                }}
              >
                <Trash2 size={15} />
                <span>{isDeleting ? 'Eliminando...' : 'Sí, eliminar permanentemente'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Cotización Rápida de Financiamiento por Modelo (Exclusivo Admin) */}
      {quickFinancingModalData && (
        <QuickModelFinancingModal
          isOpen={!!quickFinancingModalData}
          onClose={() => setQuickFinancingModalData(null)}
          modelName={quickFinancingModalData.model}
          clientName={quickFinancingModalData.clientName}
          clientPhone={quickFinancingModalData.clientPhone}
        />
      )}
    </main>
  );
}
