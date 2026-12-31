'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CentroControlBIView } from '@/components/oficina/CentroControlBIView';
import './oficina.css';

interface OfficePost {
  id: number;
  author_email: string;
  author_name: string;
  category: string;
  title: string;
  body: string;
  pinned: boolean;
  created_at: string;
}

interface InventoryItem {
  model: string;
  status: 'green' | 'yellow';
  label: string;
  units: number;
  price: string;
  note: string;
}

interface LeadItem {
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

interface AdvisorSummary {
  slug: string;
  name: string;
  total: number;
  pendiente: number;
  contactado: number;
  en_gestion: number;
  cerrado: number;
}

interface OverviewData {
  user: { email: string; name: string; role: 'superadmin' | 'admin' | 'advisor' | 'administrativo' | 'areas' | 'team'; advisorSlug: string | null };
  posts: OfficePost[];
  inventory: InventoryItem[];
  advisors: Array<{ slug: string; name: string; url: string }>;
  myAdvisorCard?: { slug: string; name: string; url: string } | null;
  myLeads?: LeadItem[];
  allLeads?: LeadItem[];
  advisorSummary?: AdvisorSummary[];
  botHealth?: { client24h: number; agent24h: number; lastAgentAt: string | null };
  metaSummary?: { spendUsd: number; impressions: number; reach: number; clicks: number; leads: number; source: string } | null;
  funnelMetrics?: { assigned7d: number; waShared7d: number; proforma7d: number };
}

interface OfficeEvent {
  id: number;
  creator_email: string;
  creator_name: string;
  title: string;
  event_type: 'cita' | 'entrega' | 'guardia' | 'vacaciones';
  event_date: string;
  start_time: string;
  end_time: string;
  notes: string;
}

const EVENT_TYPES = [
  { key: 'cita' as const, label: 'Cita en showroom', cls: 'of-ev-cita' },
  { key: 'entrega' as const, label: 'Entrega', cls: 'of-ev-entrega' },
  { key: 'guardia' as const, label: 'Guardia / Turno', cls: 'of-ev-guardia' },
  { key: 'vacaciones' as const, label: 'Vacaciones / Permiso', cls: 'of-ev-vacaciones' },
];

const PREVIEW_ACCOUNTS = [
  { email: 'johnny.rojas@kiaelmarques.com', name: 'Johnny Rojas', role: 'Super Admin', initials: 'JR' },
  { email: 'manuel.pimentel@kiaelmarques.com', name: 'Manuel Pimentel', role: 'Super Admin', initials: 'MP' },
  { email: 'jorge.croquer@kiaelmarques.com', name: 'Jorge Croquer', role: 'Super Admin', initials: 'JC' },
  { email: 'gabriel.petit@kiaelmarques.com', name: 'Gabriel Petit', role: 'Asesor', initials: 'GP' },
  { email: 'homar.bonilla@kiaelmarques.com', name: 'Homar Bonilla', role: 'Asesor', initials: 'HB' },
  { email: 'heber.ibanez@kiaelmarques.com', name: 'Heber Ibáñez', role: 'Asesor', initials: 'HI' },
  { email: 'isabel@kiaelmarques.com', name: 'Isabel', role: 'Administrativo', initials: 'IS' },
  { email: 'carla@kiaelmarques.com', name: 'Carla', role: 'Administrativo', initials: 'CA' },
  { email: 'leonardo@kiaelmarques.com', name: 'Leonardo', role: 'Áreas (Servicio/Taller)', initials: 'LE' },
  { email: 'mauricio@kiaelmarques.com', name: 'Mauricio', role: 'Áreas (Servicio/Taller)', initials: 'MA' },
  { email: 'equipo@kiaelmarques.com', name: 'Equipo General', role: 'Equipo', initials: 'EQ' },
];

const TOPIC_PILLS = [
  { key: 'all', label: 'Todos' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'web', label: 'Web' },
  { key: 'lt5k', label: 'Menos de $5,000' },
  { key: 'b5_8', label: '$5,000 – $8,000' },
  { key: 'gt8k', label: 'Más de $8,000 / VIP' },
  { key: 'contado', label: 'De Contado' },
  { key: 'banesco', label: 'Banesco' },
  { key: 'provincial', label: 'Provincial' },
  { key: 'usd', label: 'Financiera USD' },
  { key: 'soluto', label: 'Soluto' },
  { key: 'seltos', label: 'Seltos' },
  { key: 'picanto_sonet', label: 'Picanto / Sonet' },
];

function formatWaLink(phone: string, name: string): string {
  const digits = phone.replace(/\D/g, '');
  const intl = digits.startsWith('58') ? digits : digits.startsWith('0') ? '58' + digits.slice(1) : '58' + digits;
  const text = encodeURIComponent(`Hola${name ? ' ' + name : ''}, te escribo de Kia El Marqués para ayudarte con tu consulta.`);
  return `https://wa.me/${intl}?text=${text}`;
}

export default function OficinaVirtualPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [sessionUser, setSessionUser] = useState<OverviewData['user'] | null>(null);
  const [adminKey, setAdminKey] = useState<string>('');
  const [workspaceMode, setWorkspaceMode] = useState<'oficina' | 'bi'>('oficina');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [previewEmail, setPreviewEmail] = useState<string | null>(null);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'pulso' | 'muro' | 'inventario' | 'calendario' | 'leads' | 'admin_crm' | 'admin_team' | 'admin_users' | 'analitica'>('muro');
  const [crmSubTab, setCrmSubTab] = useState<'bandeja' | 'asesores'>('bandeja');
  const [officeUsers, setOfficeUsers] = useState<Array<{ email: string; name: string; role: string; advisor_slug: string | null }>>([]);
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserRole, setNewUserRole] = useState('administrativo');
  const [newUserSlug, setNewUserSlug] = useState('');
  const [savingUser, setSavingUser] = useState(false);
  const [userMsg, setUserMsg] = useState<string | null>(null);
  const [hydratedNav, setHydratedNav] = useState(false);

  useEffect(() => {
    try {
      const savedTab = sessionStorage.getItem('oficina_active_tab') as typeof activeTab | null;
      if (savedTab && ['pulso', 'muro', 'inventario', 'calendario', 'leads', 'admin_crm', 'admin_team', 'admin_users', 'analitica'].includes(savedTab)) {
        setActiveTab(savedTab);
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydratedNav(true);
    }
  }, []);

  useEffect(() => {
    if (!hydratedNav || !data) return;
    if (data.user.role === 'superadmin' && !sessionStorage.getItem('oficina_active_tab')) {
      setActiveTab('pulso');
    } else if (data.user.role !== 'superadmin' && (activeTab === 'pulso' || activeTab === 'analitica' || activeTab === 'admin_users')) {
      setActiveTab('muro');
    }
  }, [data?.user.role, hydratedNav]);

  useEffect(() => {
    if (!hydratedNav) return;
    try {
      sessionStorage.setItem('oficina_active_tab', activeTab);
    } catch {
      // ignore
    }
  }, [activeTab, hydratedNav]);
  const [quickCitaType, setQuickCitaType] = useState<'cita' | 'entrega'>('cita');
  const [quickCitaDate, setQuickCitaDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [quickCitaTime, setQuickCitaTime] = useState('10:00');
  const [quickCitaSaved, setQuickCitaSaved] = useState(false);

  const isSuper = sessionUser?.role === 'superadmin';
  const effectiveRole = data?.user.role || sessionUser?.role;
  const isAdmin = effectiveRole === 'superadmin' || effectiveRole === 'admin';
  const activeEmail = previewEmail || sessionUser?.email || '';

  // Wall search, filter & pagination
  const [wallSearch, setWallSearch] = useState('');
  const [wallCat, setWallCat] = useState('all');
  const [wallPage, setWallPage] = useState(1);
  const WALL_PAGE_SIZE = 6;

  // Advisor leads search & pagination
  const [mySearch, setMySearch] = useState('');
  const [myStatusFilter, setMyStatusFilter] = useState('all');
  const [myPage, setMyPage] = useState(1);
  const MY_PAGE_SIZE = 15;

  // Calendar state
  const [events, setEvents] = useState<OfficeEvent[]>([]);
  const todayIso = new Date().toISOString().slice(0, 10);
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [evTitle, setEvTitle] = useState('');
  const [evType, setEvType] = useState<'cita' | 'entrega' | 'guardia' | 'vacaciones'>('cita');
  const [evStart, setEvStart] = useState('09:00');
  const [evEnd, setEvEnd] = useState('10:00');
  const [evNotes, setEvNotes] = useState('');
  const [savingEv, setSavingEv] = useState(false);

  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postCategory, setPostCategory] = useState('Importante');
  const [postPinned, setPostPinned] = useState(false);
  const [posting, setPosting] = useState(false);

  const [topic, setTopic] = useState('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'web' | 'instagram'>('all');
  const [onlyUnassigned, setOnlyUnassigned] = useState(false);
  const [onlyPending, setOnlyPending] = useState(false);
  const [dateRange, setDateRange] = useState<'today' | '7d' | '30d' | 'all'>('7d');
  const [crmPage, setCrmPage] = useState(1);
  const CRM_PAGE_SIZE = 15;
  const [copiedExecReport, setCopiedExecReport] = useState(false);
  const [lastAssigned, setLastAssigned] = useState<{ lead: LeadItem; advisorSlug: string; advisorName: string } | null>(null);
  const [search, setSearch] = useState('');

  const [openLead, setOpenLead] = useState<LeadItem | null>(null);
  const [turns, setTurns] = useState<Array<{ author: string; text: string; at: string }>>([]);
  const [loadingChat, setLoadingChat] = useState(false);

  // Verificar sesión HttpOnly al montar
  useEffect(() => {
    fetch('/api/oficina/auth', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.authenticated && json?.user) {
          setSessionUser(json.user);
          if (json?.canAccessAdmin && json?.adminKey) {
            setAdminKey(json.adminKey);
          }
        }
      })
      .catch(() => {})
      .finally(() => setAuthChecked(true));
  }, []);

  const handleOfficeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginErr('');
    try {
      const res = await fetch('/api/oficina/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail.trim(), password: loginPass }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLoginErr(json.error || 'No se pudo iniciar sesión.');
        return;
      }
      setSessionUser(json.user);
      if (json?.canAccessAdmin && json?.adminKey) {
        setAdminKey(json.adminKey);
      } else {
        setAdminKey('');
        setWorkspaceMode('oficina');
      }
      setPreviewEmail(null);
      setLoginPass('');
    } catch {
      setLoginErr('Error de conexión con el servidor.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleOfficeLogout = async () => {
    await fetch('/api/oficina/auth', { method: 'DELETE' }).catch(() => {});
    if (typeof window !== 'undefined') sessionStorage.removeItem('kia_admin_pass');
    setSessionUser(null);
    setAdminKey('');
    setWorkspaceMode('oficina');
    setPreviewEmail(null);
    setData(null);
    setEvents([]);
  };

  const buildHeaders = useCallback(
    (isWrite = false): Record<string, string> => {
      const h: Record<string, string> = {};
      if (!isWrite && isSuper && previewEmail) {
        h['x-oficina-preview'] = previewEmail;
      }
      return h;
    },
    [isSuper, previewEmail]
  );

  const loadData = useCallback(async () => {
    if (!sessionUser) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/oficina/overview', {
        headers: buildHeaders(false),
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error cargando la oficina virtual');
      setData(json);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [sessionUser, buildHeaders]);

  const loadEvents = useCallback(async () => {
    if (!sessionUser) return;
    try {
      const res = await fetch('/api/oficina/events', { headers: buildHeaders(false), cache: 'no-store' });
      const json = await res.json();
      if (res.ok) setEvents(json.events || []);
    } catch {
      // ignore
    }
  }, [sessionUser, buildHeaders]);

  useEffect(() => {
    if (!sessionUser) return;
    loadData();
    loadEvents();
    setMyPage(1);
  }, [sessionUser, previewEmail, loadData, loadEvents]);

  useEffect(() => {
    if (!data) return;
    if (data.user.role === 'team' && activeTab !== 'muro' && activeTab !== 'inventario' && activeTab !== 'calendario') setActiveTab('muro');
    if (data.user.role === 'advisor' && (activeTab === 'admin_crm' || activeTab === 'admin_team')) setActiveTab('leads');
  }, [data, activeTab]);

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim() || !selectedDate) return;
    setSavingEv(true);
    try {
      const res = await fetch('/api/oficina/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: evTitle,
          event_type: evType,
          event_date: selectedDate,
          start_time: evStart,
          end_time: evEnd,
          notes: evNotes,
        }),
      });
      if (res.ok) {
        setEvTitle('');
        setEvNotes('');
        await loadEvents();
      }
    } finally {
      setSavingEv(false);
    }
  };

  const handleDeleteEvent = async (id: number) => {
    await fetch(`/api/oficina/events?id=${id}`, {
      method: 'DELETE',
    });
    await loadEvents();
  };

  const loadUsers = useCallback(async () => {
    try {
      const res = await fetch('/api/oficina/users', { cache: 'no-store' });
      const json = await res.json();
      if (res.ok) setOfficeUsers(json.users || []);
    } catch {
      // ignore
    }
  }, []);

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUser(true);
    setUserMsg(null);
    try {
      const res = await fetch('/api/oficina/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: newUserEmail,
          name: newUserName,
          role: newUserRole,
          advisor_slug: newUserRole === 'advisor' ? newUserSlug || null : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setUserMsg(json.error || 'Error guardando usuario');
      } else {
        setNewUserEmail('');
        setNewUserName('');
        setUserMsg('✓ Usuario guardado');
        await loadUsers();
      }
    } finally {
      setSavingUser(false);
    }
  };

  const handleQuickRoleChange = async (u: { email: string; name: string; advisor_slug: string | null }, role: string) => {
    await fetch('/api/oficina/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: u.email, name: u.name, role, advisor_slug: role === 'advisor' ? u.advisor_slug : null }),
    });
    await loadUsers();
  };

  const handleDeleteUser = async (email: string) => {
    await fetch(`/api/oficina/users?email=${encodeURIComponent(email)}`, { method: 'DELETE' });
    await loadUsers();
  };

  useEffect(() => {
    if (isSuper) loadUsers();
  }, [isSuper, loadUsers]);

  const filteredPosts = useMemo(() => {
    const list = data?.posts || [];
    const q = wallSearch.trim().toLowerCase();
    return list.filter((p) => {
      if (wallCat !== 'all' && (p.category || 'General').toLowerCase() !== wallCat) return false;
      if (!q) return true;
      return `${p.title} ${p.body} ${p.author_name} ${p.category}`.toLowerCase().includes(q);
    });
  }, [data?.posts, wallSearch, wallCat]);

  const totalWallPages = Math.max(1, Math.ceil(filteredPosts.length / WALL_PAGE_SIZE));
  const pagedPosts = useMemo(() => {
    const start = (Math.min(wallPage, totalWallPages) - 1) * WALL_PAGE_SIZE;
    return filteredPosts.slice(start, start + WALL_PAGE_SIZE);
  }, [filteredPosts, wallPage, totalWallPages]);

  const filteredMyLeads = useMemo(() => {
    const list = data?.myLeads || [];
    const q = mySearch.trim().toLowerCase();
    return list.filter((l) => {
      if (myStatusFilter !== 'all' && l.status !== myStatusFilter) return false;
      if (!q) return true;
      return `${l.name} ${l.username} ${l.whatsapp} ${l.model} ${l.lender} ${l.snippet}`.toLowerCase().includes(q);
    });
  }, [data?.myLeads, mySearch, myStatusFilter]);

  const totalMyPages = Math.max(1, Math.ceil(filteredMyLeads.length / MY_PAGE_SIZE));
  const pagedMyLeads = useMemo(() => {
    const start = (Math.min(myPage, totalMyPages) - 1) * MY_PAGE_SIZE;
    return filteredMyLeads.slice(start, start + MY_PAGE_SIZE);
  }, [filteredMyLeads, myPage, totalMyPages]);

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postTitle.trim() || !postBody.trim()) return;
    setPosting(true);
    try {
      const res = await fetch('/api/oficina/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: postTitle, body: postBody, category: postCategory, pinned: postPinned }),
      });
      if (res.ok) {
        setPostTitle('');
        setPostBody('');
        setPostPinned(false);
        await loadData();
      }
    } finally {
      setPosting(false);
    }
  };

  const handleDeletePost = async (id: number) => {
    await fetch(`/api/oficina/posts?id=${id}`, {
      method: 'DELETE',
    });
    await loadData();
  };

  const ADVISOR_PHONES: Record<string, string> = {
    'gabriel-petit': '584225422125',
    'homar-bonilla': '584225422127',
    'heber-ibanez': '584225422130',
    'eduardo-revollo': '584225422121',
    'ricardo-carrasco': '584222027578',
    'carlos-arias': '584243500312',
  };

  const buildLeadShareWaUrl = (lead: LeadItem, advisorSlug?: string | null) => {
    const phone = advisorSlug ? ADVISOR_PHONES[advisorSlug] || '' : '';
    const msg = [
      `*LEAD ${lead.source === 'web' ? 'WEB' : 'INSTAGRAM'} · KIA EL MARQUÉS*`,
      `• Nombre: ${lead.name || 'No indicado'}`,
      lead.whatsapp ? `• WhatsApp: ${lead.whatsapp}` : null,
      lead.username ? `• Instagram: @${lead.username}` : null,
      lead.model ? `• Modelo de interés: ${lead.model}` : null,
      lead.initialUsd ? `• Inicial estimada: USD ${lead.initialUsd.toLocaleString()}` : null,
      lead.lender ? `• Banco / Financiamiento: ${lead.lender}` : null,
      lead.snippet ? `• Contexto: ${lead.snippet}` : null,
    ]
      .filter(Boolean)
      .join('\n');
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  };

  const handleUpdateLead = async (clientId: string, patch: { status?: string; advisorSlug?: string }) => {
    if (patch.advisorSlug) {
      const leadObj = (data?.allLeads || []).find((l) => l.clientId === clientId);
      const advObj = (data?.advisors || []).find((a) => a.slug === patch.advisorSlug);
      if (leadObj && advObj) {
        setLastAssigned({ lead: leadObj, advisorSlug: advObj.slug, advisorName: advObj.name });
      }
    }
    await fetch('/api/oficina/leads', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId, ...patch }),
    });
    await loadData();
  };

  const handleOpenChat = async (lead: LeadItem) => {
    setOpenLead(lead);
    setTurns([]);
    if (lead.source === 'web') {
      setLoadingChat(false);
      return;
    }
    setLoadingChat(true);
    try {
      const res = await fetch(`/api/oficina/conversation?clientId=${encodeURIComponent(lead.clientId)}`, {
        headers: buildHeaders(false),
      });
      const json = await res.json();
      if (res.ok) setTurns(json.turns || []);
    } finally {
      setLoadingChat(false);
    }
  };

  const trackWaShared = (lead: LeadItem, advisorSlug?: string | null) => {
    fetch('/api/oficina/lead-events', {
      method: 'POST',
      headers: buildHeaders(true),
      body: JSON.stringify({
        clientId: lead.clientId,
        eventType: 'whatsapp_compartido',
        source: lead.source,
        advisorSlug: advisorSlug || lead.advisorSlug || null,
      }),
    }).catch(() => {});
  };

  const isWithinDateRange = (iso: string, range: 'today' | '7d' | '30d' | 'all') => {
    if (range === 'all') return true;
    if (!iso) return false;
    const t = new Date(iso).getTime();
    if (Number.isNaN(t)) return false;
    const nowVet = new Date(Date.now() - 4 * 3600 * 1000);
    const itemVet = new Date(t - 4 * 3600 * 1000);
    if (range === 'today') {
      return (
        itemVet.getUTCFullYear() === nowVet.getUTCFullYear() &&
        itemVet.getUTCMonth() === nowVet.getUTCMonth() &&
        itemVet.getUTCDate() === nowVet.getUTCDate()
      );
    }
    const days = range === '7d' ? 7 : 30;
    return Date.now() - t <= days * 86400 * 1000;
  };

  const adminLeadsInRange = useMemo(() => {
    const list = data?.allLeads || [];
    return list.filter((l) => isWithinDateRange(l.lastAt, dateRange));
  }, [data?.allLeads, dateRange]);

  const adminKpis = useMemo(() => {
    const all = data?.allLeads || [];
    const todayLeads = all.filter((l) => isWithinDateRange(l.lastAt, 'today'));
    const unassignedWeb = all.filter((l) => l.source === 'web' && !l.advisorSlug).length;
    const unassignedIg = all.filter((l) => l.source === 'instagram' && !l.advisorSlug && isWithinDateRange(l.lastAt, '7d') && !!l.whatsapp).length;
    const rangeList = adminLeadsInRange;
    const banesco = rangeList.filter((l) => l.tags.includes('banesco')).length;
    const provincial = rangeList.filter((l) => l.tags.includes('provincial')).length;
    const contado = rangeList.filter((l) => l.tags.includes('contado')).length;
    const creditBase = banesco + provincial + rangeList.filter((l) => l.tags.includes('usd') || l.tags.includes('mercantil')).length;
    const creditPct = creditBase + contado > 0 ? Math.round((creditBase / (creditBase + contado)) * 100) : 0;
    const modelCounts: Record<string, number> = {};
    for (const l of rangeList) {
      const m = (l.model || '').trim();
      if (m) modelCounts[m] = (modelCounts[m] || 0) + 1;
    }
    const topModels = Object.entries(modelCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
    return {
      todayTotal: todayLeads.length,
      todayWeb: todayLeads.filter((l) => l.source === 'web').length,
      todayIg: todayLeads.filter((l) => l.source === 'instagram').length,
      unassignedTotal: unassignedWeb + unassignedIg,
      unassignedWeb,
      unassignedIg,
      banesco,
      provincial,
      contado,
      creditPct,
      topModels,
    };
  }, [data?.allLeads, adminLeadsInRange]);

  const copyExecutiveReport = () => {
    const rangeLabel = dateRange === 'today' ? 'Hoy' : dateRange === '7d' ? 'Últimos 7 días' : dateRange === '30d' ? 'Últimos 30 días' : 'Histórico completo';
    const list = adminLeadsInRange;
    const webCnt = list.filter((l) => l.source === 'web').length;
    const igCnt = list.filter((l) => l.source === 'instagram').length;
    const withWa = list.filter((l) => !!l.whatsapp).length;
    const waPct = list.length > 0 ? Math.round((withWa / list.length) * 100) : 0;
    const modelsLine = adminKpis.topModels.length > 0
      ? adminKpis.topModels.map(([m, c], i) => `${i + 1}) ${m} (${c})`).join(' · ')
      : 'Sin modelos especificados';
    const advLines = (data?.advisorSummary || [])
      .map((a) => `• ${a.name}: ${a.total} asignados (${a.en_gestion + a.contactado + a.cerrado} gestionados)`)
      .join('\n');
    const bottlenecks: string[] = [];
    if (adminKpis.unassignedWeb > 0) bottlenecks.push(`${adminKpis.unassignedWeb} leads Web sin asesor asignado`);
    if (adminKpis.unassignedIg > 0) bottlenecks.push(`${adminKpis.unassignedIg} leads IG sin asesor asignado`);
    if (bottlenecks.length === 0) bottlenecks.push('Sin cuellos de botella críticos en asignación');

    const nowStr = new Date().toLocaleString('es-VE', { timeZone: 'America/Caracas', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const report = [
      `*REPORTE EJECUTIVO COMERCIAL · KIA EL MARQUÉS*`,
      `Periodo: ${rangeLabel} · Corte: ${nowStr} VET`,
      ``,
      `*1. VOLUMEN Y CANALES*`,
      `• Leads totales: ${list.length} (Web: ${webCnt} · Instagram DM: ${igCnt})`,
      `• Con WhatsApp: ${withWa} (${waPct}%) · Sin asesor: ${adminKpis.unassignedTotal}`,
      ``,
      `*2. DEMANDA VS. PAUTA*`,
      `• Top modelos: ${modelsLine}`,
      `• Financiamiento: ${adminKpis.creditPct}% crédito (Banesco: ${adminKpis.banesco} · Provincial: ${adminKpis.provincial} · Contado: ${adminKpis.contado})`,
      data?.metaSummary
        ? `• Meta Ads (Mes): $${data.metaSummary.spendUsd.toFixed(0)} invertidos · ${data.metaSummary.clicks.toLocaleString()} clics · ${data.metaSummary.leads} conv.`
        : `• Meta Ads: Consultar en Centro de Control BI`,
      ``,
      `*3. RENDIMIENTO POR ASESOR*`,
      advLines || '• Sin datos de asesores',
      ``,
      `*4. CUELLOS DE BOTELLA*`,
      ...bottlenecks.map((b) => `• ${b}`),
      ``,
      `*5. ACCIÓN RECOMENDADA HOY*`,
      adminKpis.unassignedWeb > 0
        ? `• Asignar los ${adminKpis.unassignedWeb} leads Web pendientes y compartir ficha por WhatsApp a los asesores.`
        : `• Hacer seguimiento a los leads en estado Pendiente y mantener rotación equilibrada.`,
    ].join('\n');

    navigator.clipboard.writeText(report).then(() => {
      setCopiedExecReport(true);
      setTimeout(() => setCopiedExecReport(false), 2500);
    }).catch(() => {});
  };

  const filteredAdminLeads = useMemo(() => {
    const list = adminLeadsInRange;
    const q = search.trim().toLowerCase();
    return list.filter((l) => {
      if (sourceFilter === 'web' && l.source !== 'web') return false;
      if (sourceFilter === 'instagram' && l.source !== 'instagram') return false;
      if (onlyUnassigned && (l.advisorSlug || (l.source === 'instagram' && !l.whatsapp))) return false;
      if (onlyPending && l.status !== 'pendiente') return false;
      if (topic !== 'all' && !l.tags.includes(topic)) return false;
      if (!q) return true;
      return `${l.name} ${l.username} ${l.whatsapp} ${l.model} ${l.lender} ${l.snippet}`.toLowerCase().includes(q);
    });
  }, [adminLeadsInRange, sourceFilter, onlyUnassigned, onlyPending, topic, search]);

  useEffect(() => {
    setCrmPage(1);
  }, [dateRange, sourceFilter, onlyUnassigned, onlyPending, topic, search]);

  const crmTotalPages = Math.max(1, Math.ceil(filteredAdminLeads.length / CRM_PAGE_SIZE));
  const paginatedAdminLeads = useMemo(() => {
    const start = (crmPage - 1) * CRM_PAGE_SIZE;
    return filteredAdminLeads.slice(start, start + CRM_PAGE_SIZE);
  }, [filteredAdminLeads, crmPage]);

  const exportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      'Nombre,Instagram,WhatsApp,Modelo,Banco,Inicial_USD,Asesor,Estado,Extracto',
      ...filteredAdminLeads.map((l) =>
        [l.name, l.username ? '@' + l.username : '', l.whatsapp, l.model, l.lender, l.initialUsd ?? '', l.advisorSlug ?? '', l.status, l.snippet]
          .map(esc)
          .join(','),
      ),
    ];
    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `kia_oficina_leads_${topic}.csv`;
    a.click();
  };

  if (!authChecked) {
    return (
      <div className="of-root" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div className="of-card" style={{ padding: '28px 36px', textAlign: 'center' }}>
          Verificando sesión de Kia El Marqués...
        </div>
      </div>
    );
  }

  if (!sessionUser) {
    return (
      <div className="of-root" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', padding: '24px' }}>
        <div className="of-card" style={{ maxWidth: '420px', width: '100%', padding: '36px 30px' }}>
          <div style={{ textAlign: 'center', marginBottom: '22px' }}>
            <div style={{ fontSize: '12px', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#0284C7', marginBottom: '6px' }}>
              Kia El Marqués
            </div>
            <h1 style={{ margin: 0, fontSize: '22px', fontWeight: 800, color: '#05141F' }}>
              Oficina Virtual
            </h1>
            <p style={{ margin: '6px 0 0', fontSize: '13px', color: '#64748b' }}>
              Inicia sesión con tu correo corporativo <strong>@kiaelmarques.com</strong>
            </p>
          </div>
          <form onSubmit={handleOfficeLogin} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                Correo corporativo
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="nombre.apellido@kiaelmarques.com"
                style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                Contraseña
              </label>
              <input
                type="password"
                required
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                placeholder="••••••••"
                style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' }}
              />
            </div>
            {loginErr && (
              <div style={{ fontSize: '12.5px', color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '8px 10px' }}>
                {loginErr}
              </div>
            )}
            <button
              type="submit"
              disabled={loggingIn}
              style={{
                marginTop: '6px',
                padding: '11px 16px',
                borderRadius: '9px',
                border: 'none',
                background: '#05141F',
                color: '#fff',
                fontWeight: 700,
                fontSize: '14px',
                cursor: loggingIn ? 'not-allowed' : 'pointer',
              }}
            >
              {loggingIn ? 'Ingresando...' : 'Entrar a la Oficina'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const displayName = data?.user.name || sessionUser.name;
  const displayInitials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');
  const displayRoleLabel =
    effectiveRole === 'superadmin'
      ? 'Super Admin'
      : effectiveRole === 'admin'
      ? 'Admin'
      : effectiveRole === 'administrativo'
      ? 'Administrativo'
      : effectiveRole === 'areas'
      ? 'Áreas (Servicio/Taller)'
      : effectiveRole === 'advisor'
      ? 'Asesor'
      : 'Equipo';

  const currentSectionTitle =
    activeTab === 'pulso'
      ? 'Pulso de Hoy'
      : activeTab === 'admin_crm'
      ? 'Clientes & Asesores'
      : activeTab === 'analitica'
      ? 'Analítica & Bot'
      : activeTab === 'leads'
      ? 'Mis Leads Asignados'
      : activeTab === 'inventario'
      ? 'Inventario & Bancos'
      : activeTab === 'calendario'
      ? 'Calendario del Equipo'
      : activeTab === 'admin_users'
      ? 'Gestor de Usuarios'
      : 'Muro & Noticias';

  const navItems: Array<{ key: typeof activeTab; label: string; badge?: number; alert?: boolean; show: boolean }> = [
    { key: 'pulso', label: 'Pulso de Hoy', show: effectiveRole === 'superadmin' },
    {
      key: 'admin_crm',
      label: 'Clientes & Asesores',
      badge: adminKpis.unassignedTotal > 0 ? adminKpis.unassignedTotal : (data?.allLeads?.length ?? 0),
      alert: adminKpis.unassignedTotal > 0,
      show: isAdmin,
    },
    { key: 'analitica', label: 'Analítica & Bot', show: effectiveRole === 'superadmin' },
    { key: 'leads', label: 'Mis Leads', badge: data?.myLeads?.length ?? 0, show: data?.user.role === 'advisor' },
    { key: 'muro', label: 'Muro & Noticias', show: true },
    { key: 'inventario', label: 'Inventario & Bancos', show: true },
    { key: 'calendario', label: 'Calendario', badge: events.length, show: true },
    { key: 'admin_users', label: 'Usuarios', badge: officeUsers.length, show: effectiveRole === 'superadmin' },
  ];

  return (
    <div className="of-shell">
      {/* SIDEBAR UNIFICADO (DESKTOP) */}
      <aside className="of-sidebar">
        <div className="of-sb-brand">
          <svg viewBox="0 9.15 24 5.65" className="of-sb-logo" aria-label="Kia">
            <path d="M13.923 14.175c0 .046.015.072.041.072a.123.123 0 0 0 .058-.024l7.48-4.854a.72.72 0 0 1 .432-.13h1.644c.252 0 .422.168.422.42v3.139c0 .38-.084.6-.42.801l-1.994 1.2a.137.137 0 0 1-.067.024c-.024 0-.048-.019-.048-.088v-3.663c0-.043-.012-.071-.041-.071a.113.113 0 0 0-.058.024l-5.466 3.551a.733.733 0 0 1-.42.127h-3.624c-.254 0-.422-.168-.422-.422V9.757c0-.033-.015-.064-.044-.064a.118.118 0 0 0-.057.024L7.732 11.88c-.036.024-.046.041-.046.058 0 .014.008.029.032.055l2.577 2.575c.034.034.058.06.058.089 0 .024-.039.043-.084.043H7.94c-.183 0-.324-.026-.423-.125l-1.562-1.56a.067.067 0 0 0-.048-.024.103.103 0 0 0-.048.015l-2.61 1.57a.72.72 0 0 1-.423.122H.425C.168 14.7 0 14.53 0 14.279v-3.08c0-.38.084-.6.422-.8L2.43 9.192a.103.103 0 0 1 .052-.016c.032 0 .048.03.048.1V13.4c0 .043.01.063.041.063a.144.144 0 0 0 .06-.024L9.407 9.36a.733.733 0 0 1 .446-.124h3.648c.252 0 .422.168.422.42l-.002 4.518z" />
          </svg>
          <div>
            <div className="of-sb-title">Oficina Virtual</div>
            <div className="of-sb-sub">Kia El Marqués</div>
          </div>
        </div>

        <nav className="of-sb-section">
          <div className="of-sb-label">Navegación</div>
          {navItems.filter((n) => n.show).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={`of-sb-item ${activeTab === item.key ? 'of-sb-item-active' : ''}`}
            >
              <span>{item.label}</span>
              {typeof item.badge === 'number' && (
                <span className={`of-sb-badge ${item.alert && activeTab !== item.key ? 'of-sb-badge-alert' : ''}`}>
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="of-sb-section">
          <div className="of-sb-label">Herramientas</div>
          <a href="https://inventario.kiaelmarques.com" target="_blank" rel="noopener noreferrer" className="of-sb-item">
            <span>Inventario Kia</span>
            <span style={{ opacity: 0.6 }}>↗</span>
          </a>
          <a href="https://recepcion.kiaelmarques.com" target="_blank" rel="noopener noreferrer" className="of-sb-item">
            <span>Recepción</span>
            <span style={{ opacity: 0.6 }}>↗</span>
          </a>
          {data?.myAdvisorCard && (
            <a href={data.myAdvisorCard.url} target="_blank" rel="noopener noreferrer" className="of-sb-item">
              <span>Mi Enlace Asesor</span>
              <span style={{ opacity: 0.6 }}>↗</span>
            </a>
          )}
        </div>

        <div className="of-sb-footer">
          <div style={{ fontSize: 11, color: '#94A3B8', padding: '0 6px' }}>
            {displayName} · <strong style={{ color: '#E2E8F0' }}>{displayRoleLabel}</strong>
          </div>
        </div>
      </aside>

      {/* CONTENIDO PRINCIPAL */}
      <div className="of-content-wrap">
        <header className="of-topbar-slim">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="of-mobile-only-logo">
              <svg viewBox="0 9.15 24 5.65" style={{ height: 18, width: 74, fill: '#05141F', display: 'block', flexShrink: 0 }} aria-label="Kia">
                <path d="M13.923 14.175c0 .046.015.072.041.072a.123.123 0 0 0 .058-.024l7.48-4.854a.72.72 0 0 1 .432-.13h1.644c.252 0 .422.168.422.42v3.139c0 .38-.084.6-.42.801l-1.994 1.2a.137.137 0 0 1-.067.024c-.024 0-.048-.019-.048-.088v-3.663c0-.043-.012-.071-.041-.071a.113.113 0 0 0-.058.024l-5.466 3.551a.733.733 0 0 1-.42.127h-3.624c-.254 0-.422-.168-.422-.422V9.757c0-.033-.015-.064-.044-.064a.118.118 0 0 0-.057.024L7.732 11.88c-.036.024-.046.041-.046.058 0 .014.008.029.032.055l2.577 2.575c.034.034.058.06.058.089 0 .024-.039.043-.084.043H7.94c-.183 0-.324-.026-.423-.125l-1.562-1.56a.067.067 0 0 0-.048-.024.103.103 0 0 0-.048.015l-2.61 1.57a.72.72 0 0 1-.423.122H.425C.168 14.7 0 14.53 0 14.279v-3.08c0-.38.084-.6.422-.8L2.43 9.192a.103.103 0 0 1 .052-.016c.032 0 .048.03.048.1V13.4c0 .043.01.063.041.063a.144.144 0 0 0 .06-.024L9.407 9.36a.733.733 0 0 1 .446-.124h3.648c.252 0 .422.168.422.42l-.002 4.518z" />
              </svg>
              <span style={{ width: 1, height: 18, background: '#CBD5E1' }} />
            </span>
            <h1 className="of-topbar-title">{currentSectionTitle}</h1>
            {previewEmail && (
              <span className="of-pill of-pill-sky">Vista previa: {displayRoleLabel}</span>
            )}
          </div>

          <div className="of-role-wrap">
            <button
              type="button"
              className="of-role-trigger"
              style={{ background: '#05141F', color: '#FFFFFF', borderColor: '#05141F' }}
              onClick={() => setRoleMenuOpen((v) => !v)}
            >
              <span className="of-avatar">{displayInitials}</span>
              <span className="of-role-meta">
                <span className="of-role-name" style={{ display: 'block', color: '#FFFFFF' }}>
                  {displayName}
                </span>
                <span className="of-role-sub" style={{ display: 'block', color: '#94A3B8' }}>{displayRoleLabel}</span>
              </span>
              <span style={{ fontSize: 10, opacity: 0.8, marginLeft: 4 }}>▾</span>
            </button>

            {roleMenuOpen && (
              <div className="of-role-menu" onMouseLeave={() => setRoleMenuOpen(false)}>
                {isSuper && (
                  <>
                    <div className="of-role-group">Previsualizar como (solo Super Admin)</div>
                    {PREVIEW_ACCOUNTS.map((acc) => {
                      const selected = activeEmail === acc.email;
                      return (
                        <button
                          key={acc.email}
                          type="button"
                          className={`of-role-item ${selected ? 'of-role-item-active' : ''}`}
                          onClick={() => {
                            setPreviewEmail(acc.email === sessionUser.email ? null : acc.email);
                            setRoleMenuOpen(false);
                          }}
                        >
                          <span>{acc.name} · <small style={{ opacity: 0.65 }}>{acc.role}</small></span>
                          {selected && <span style={{ color: '#0284C7', fontWeight: 800 }}>✓</span>}
                        </button>
                      );
                    })}
                    <div style={{ borderTop: '1px solid #e2e8f0', margin: '6px 0' }} />
                  </>
                )}
                <button
                  type="button"
                  className="of-role-item"
                  style={{ color: '#dc2626', fontWeight: 700 }}
                  onClick={() => {
                    setRoleMenuOpen(false);
                    handleOfficeLogout();
                  }}
                >
                  <span>Cerrar sesión</span>
                </button>
              </div>
            )}
          </div>
        </header>

        {/* BARRA MÓVIL COMPACTA */}
        <nav className="of-mobile-nav-strip">
          {navItems.filter((n) => n.show).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={`of-mobile-nav-pill ${activeTab === item.key ? 'of-mobile-nav-pill-active' : ''}`}
            >
              {item.label}{typeof item.badge === 'number' ? ` (${item.badge})` : ''}
            </button>
          ))}
        </nav>

        <main className="of-workspace-inner">
          {error && <div className="of-card" style={{ borderColor: '#FCA5A5', color: '#991B1B', marginBottom: 16 }}>{error}</div>}
          {loading && !data && <div className="of-card" style={{ textAlign: 'center' }}>Cargando datos en vivo de Kia El Marqués...</div>}

          {/* TAB PULSO DE HOY (HOME EJECUTIVO SUPER ADMIN) */}
          {data && effectiveRole === 'superadmin' && activeTab === 'pulso' && (
            <div className="of-col-stack">
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div className="of-muted">Resumen ejecutivo en tiempo real · Kia El Marqués</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" onClick={copyExecutiveReport} className="of-btn-primary">
                    {copiedExecReport ? '✓ Reporte Ejecutivo copiado' : '📋 Copiar Reporte Ejecutivo'}
                  </button>
                  <button type="button" onClick={() => setActiveTab('analitica')} className="of-btn-outline">
                    Ver Analítica &amp; Bot →
                  </button>
                </div>
              </div>

              <section className="of-quick-grid" style={{ marginBottom: 4 }}>
                <a href="https://inventario.kiaelmarques.com" target="_blank" rel="noopener noreferrer" className="of-quick-card of-quick-light">
                  <div>
                    <div className="of-quick-kicker">Acceso directo</div>
                    <div className="of-quick-title">Inventario Kia</div>
                    <div className="of-quick-desc">Disponibilidad, precios y proformas</div>
                  </div>
                  <span className="of-quick-arrow">↗</span>
                </a>
                <a href="https://recepcion.kiaelmarques.com" target="_blank" rel="noopener noreferrer" className="of-quick-card of-quick-light">
                  <div>
                    <div className="of-quick-kicker">Acceso directo</div>
                    <div className="of-quick-title">Recepción de Unidades</div>
                    <div className="of-quick-desc">Gandolas, fotos e inspecciones</div>
                  </div>
                  <span className="of-quick-arrow">↗</span>
                </a>
                <div className="of-session-card">
                  <div className="of-session-top">
                    <span className="of-quick-kicker">Sesión activa</span>
                    <span className="of-badge-role">{displayRoleLabel}</span>
                  </div>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 700, marginTop: 8 }}>{data.user.name}</div>
                    <div className="of-muted">{data.user.email}</div>
                  </div>
                </div>
              </section>

              <section className="of-kpi-grid">
                <div className="of-card" style={{ cursor: 'pointer' }} onClick={() => { setDateRange('today'); setActiveTab('admin_crm'); }}>
                  <div className="of-quick-kicker">Nuevos Hoy (Web + IG)</div>
                  <div className="of-kpi-val">{adminKpis.todayTotal}</div>
                  <div className="of-muted">Web: {adminKpis.todayWeb} · Instagram: {adminKpis.todayIg}</div>
                </div>
                <div className="of-card" style={{ cursor: 'pointer', borderColor: adminKpis.unassignedTotal > 0 ? '#FCA5A5' : undefined }} onClick={() => { setOnlyUnassigned(true); setDateRange('all'); setActiveTab('admin_crm'); }}>
                  <div className="of-quick-kicker">Sin Asesor (Urgente)</div>
                  <div className="of-kpi-val" style={{ color: adminKpis.unassignedTotal > 0 ? '#DC2626' : '#05141F' }}>
                    {adminKpis.unassignedTotal}
                  </div>
                  <div className="of-muted">Web: {adminKpis.unassignedWeb} · IG: {adminKpis.unassignedIg} · Clic para asignar</div>
                </div>
                <div className="of-card" style={{ cursor: 'pointer' }} onClick={() => setActiveTab('analitica')}>
                  <div className="of-quick-kicker">Bot IG 24h</div>
                  <div className="of-kpi-val">{data.botHealth?.agent24h ?? 0} resp.</div>
                  <div className="of-muted">{data.botHealth?.client24h ?? 0} msgs recibidos · Ver alertas →</div>
                </div>
                <div className="of-card" style={{ cursor: 'pointer' }} onClick={() => setActiveTab('analitica')}>
                  <div className="of-quick-kicker">Inversión Meta Acumulada</div>
                  <div className="of-kpi-val">{data.metaSummary ? `$${data.metaSummary.spendUsd.toFixed(0)}` : '—'}</div>
                  <div className="of-muted">{data.metaSummary ? `${data.metaSummary.clicks.toLocaleString()} clics · ${data.metaSummary.leads} conv.` : 'Conectado en Analítica'}</div>
                </div>
              </section>

              <div className="of-pulse-grid">
                <section className="of-card">
                  <div className="of-section-head">
                    <div>
                      <h2 className="of-h2">Pendientes urgentes por asignar</h2>
                      <div className="of-muted">Toca cualquier cliente para ver su resumen completo, asignar asesor y enviar por WhatsApp.</div>
                    </div>
                    <button type="button" onClick={() => { setOnlyUnassigned(true); setActiveTab('admin_crm'); }} className="of-btn-outline">
                      Ver todos →
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
                    {(data.allLeads || []).filter((l) => !l.advisorSlug).slice(0, 6).map((lead) => (
                      <div key={lead.clientId} className="of-urgent-row" onClick={() => handleOpenChat(lead)}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 13.5, color: '#05141F' }}>
                            {lead.name || (lead.username ? `@${lead.username}` : 'Cliente')}
                            <span className="of-pill of-pill-gray" style={{ marginLeft: 8, fontSize: 10 }}>
                              {lead.source === 'web' ? 'Web' : 'IG'}
                            </span>
                          </div>
                          <div className="of-muted" style={{ fontSize: 12 }}>
                            {[lead.whatsapp, lead.model, lead.lender, lead.initialUsd ? `$${lead.initialUsd.toLocaleString()}` : null].filter(Boolean).join(' · ') || 'Sin detalles aún'}
                          </div>
                        </div>
                        <span className="of-btn-outline" style={{ padding: '4px 10px', fontSize: 11 }}>Abrir ficha →</span>
                      </div>
                    ))}
                    {(data.allLeads || []).filter((l) => !l.advisorSlug).length === 0 && (
                      <div className="of-muted" style={{ padding: 14, textAlign: 'center' }}>
                        ✓ Todos los leads calificados tienen asesor asignado.
                      </div>
                    )}
                  </div>
                </section>

                <section className="of-card">
                  <div className="of-section-head">
                    <h2 className="of-h2">Últimos avisos del Muro</h2>
                    <button type="button" onClick={() => setActiveTab('muro')} className="of-btn-outline">Ir al Muro →</button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}>
                    {(data.posts || []).slice(0, 3).map((post) => (
                      <div key={post.id} style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #E2E8F0', background: '#F8FAFC' }}>
                        <div style={{ fontWeight: 700, fontSize: 13, color: '#05141F' }}>{post.title}</div>
                        <div className="of-muted" style={{ fontSize: 12, marginTop: 3 }}>
                          {post.body.slice(0, 110)}{post.body.length > 110 ? '...' : ''}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* TAB ANALÍTICA & BOT (SUPER ADMIN) */}
          {data && effectiveRole === 'superadmin' && activeTab === 'analitica' && (
            <CentroControlBIView adminKey={adminKey} />
          )}

        {/* TAB MURO (LIMPIO, MOBILE-FIRST) */}
        {data && activeTab === 'muro' && (
          <div className="of-col-stack">
            <section className="of-quick-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
              <a href="https://inventario.kiaelmarques.com" target="_blank" rel="noopener noreferrer" className="of-quick-card of-quick-light">
                <div>
                  <div className="of-quick-kicker">Acceso directo</div>
                  <div className="of-quick-title">Inventario Kia</div>
                  <div className="of-quick-desc">Disponibilidad, precios y proformas</div>
                </div>
                <span className="of-quick-arrow">↗</span>
              </a>
              <a href="https://recepcion.kiaelmarques.com" target="_blank" rel="noopener noreferrer" className="of-quick-card of-quick-light">
                <div>
                  <div className="of-quick-kicker">Acceso directo</div>
                  <div className="of-quick-title">Recepción de Unidades</div>
                  <div className="of-quick-desc">Gandolas, fotos e inspecciones</div>
                </div>
                <span className="of-quick-arrow">↗</span>
              </a>
              {data.myAdvisorCard && (
                <a href={data.myAdvisorCard.url} target="_blank" rel="noopener noreferrer" className="of-quick-card of-quick-light">
                  <div>
                    <div className="of-quick-kicker">Mi Perfil de Asesor</div>
                    <div className="of-quick-title">{data.user.name}</div>
                    <div className="of-quick-desc">{data.user.email}</div>
                  </div>
                  <span className="of-quick-arrow">↗</span>
                </a>
              )}
            </section>
          <div className="of-pulse-grid">
          <div className="of-col-stack">
            <div className="of-col-stack">
              <div className="of-section-head">
                <h2 className="of-h2">Muro de la Empresa</h2>
                <span className="of-muted">{filteredPosts.length} comunicados</span>
              </div>

              {isAdmin && (
                <form onSubmit={handlePublishPost} className="of-card of-form">
                  <div className="of-quick-kicker">Publicar comunicado en el muro</div>
                  <input className="of-input" type="text" placeholder="Título del aviso..." value={postTitle} onChange={(e) => setPostTitle(e.target.value)} required />
                  <div className="of-pills-wrap" style={{ margin: 0 }}>
                    {['Importante', 'Inventario', 'Bancos', 'General'].map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setPostCategory(cat)}
                        className={`of-topic-btn ${postCategory === cat ? 'of-topic-btn-active' : ''}`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                  <textarea className="of-textarea" rows={3} placeholder="Escribe la información que verá todo el equipo..." value={postBody} onChange={(e) => setPostBody(e.target.value)} required />
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                      <input type="checkbox" checked={postPinned} onChange={(e) => setPostPinned(e.target.checked)} />
                      Fijar arriba en el muro
                    </label>
                    <button type="submit" disabled={posting} className="of-btn-primary">
                      {posting ? 'Publicando...' : 'Publicar en el muro'}
                    </button>
                  </div>
                </form>
              )}

              <div className="of-wall-toolbar">
                <input
                  className="of-input of-wall-search"
                  type="text"
                  value={wallSearch}
                  onChange={(e) => { setWallSearch(e.target.value); setWallPage(1); }}
                  placeholder="Buscar en el muro..."
                />
                <div className="of-pills-wrap" style={{ margin: 0 }}>
                  {[
                    { key: 'all', label: 'Todos' },
                    { key: 'importante', label: 'Importante' },
                    { key: 'inventario', label: 'Inventario' },
                    { key: 'bancos', label: 'Bancos' },
                    { key: 'general', label: 'General' },
                  ].map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => { setWallCat(c.key); setWallPage(1); }}
                      className={`of-topic-btn ${wallCat === c.key ? 'of-topic-btn-active' : ''}`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              {!pagedPosts.length ? (
                <div className="of-card" style={{ textAlign: 'center' }}>
                  <span className="of-muted">No hay comunicados que coincidan con tu búsqueda.</span>
                </div>
              ) : (
                <>
              {pagedPosts.map((post) => {
                const catKey = (post.category || 'general').toLowerCase();
                const cardCls =
                  catKey === 'importante' ? 'of-post-importante'
                  : catKey === 'inventario' ? 'of-post-inventario'
                  : catKey === 'bancos' ? 'of-post-bancos'
                  : 'of-post-general';
                const pillCls =
                  catKey === 'importante' ? 'of-pill-red'
                  : catKey === 'inventario' ? 'of-pill-purple'
                  : catKey === 'bancos' ? 'of-pill-sky'
                  : 'of-pill-gray';
                return (
                <article key={post.id} className={`of-card ${cardCls}`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <div className="of-post-meta">
                      {post.pinned && <span className="of-pill of-pill-dark">Fijado</span>}
                      <span className={`of-pill ${pillCls}`}>{post.category}</span>
                      <span>
                        {post.author_name} · {new Date(post.created_at).toLocaleDateString('es-VE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    {isAdmin && (
                      <button onClick={() => handleDeletePost(post.id)} className="of-btn-outline" style={{ padding: '4px 8px', fontSize: 11 }}>
                        Eliminar
                      </button>
                    )}
                  </div>
                  <h3 className="of-post-title">{post.title}</h3>
                  <p className="of-post-body">{post.body}</p>
                </article>
                );
              })}
              {totalWallPages > 1 && (
                <div className="of-pagination">
                  <span className="of-muted">
                    Mostrando {(Math.min(wallPage, totalWallPages) - 1) * WALL_PAGE_SIZE + 1}–{Math.min(Math.min(wallPage, totalWallPages) * WALL_PAGE_SIZE, filteredPosts.length)} de {filteredPosts.length}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button type="button" className="of-btn-outline" disabled={wallPage <= 1} onClick={() => setWallPage((p) => Math.max(1, p - 1))}>
                      ← Anterior
                    </button>
                    <span style={{ fontSize: 12, fontWeight: 700 }}>
                      Página {Math.min(wallPage, totalWallPages)} de {totalWallPages}
                    </span>
                    <button type="button" className="of-btn-outline" disabled={wallPage >= totalWallPages} onClick={() => setWallPage((p) => Math.min(totalWallPages, p + 1))}>
                      Siguiente →
                    </button>
                  </div>
                </div>
              )}
                </>
              )}
            </div>
          </div>

          <aside className="of-col-stack">
            <section className="of-card">
              <div className="of-section-head">
                <h3 className="of-h2" style={{ fontSize: 15 }}>Próximos Eventos</h3>
                <button type="button" onClick={() => setActiveTab('calendario')} className="of-btn-outline" style={{ padding: '4px 9px', fontSize: 11 }}>
                  Ver calendario →
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
                {events.slice(0, 4).map((ev) => (
                  <div key={ev.id} style={{ padding: '9px 11px', borderRadius: 10, border: '1px solid #E2E8F0', background: '#F8FAFC' }}>
                    <div style={{ fontWeight: 700, fontSize: 13, color: '#05141F' }}>{ev.title}</div>
                    <div className="of-muted" style={{ fontSize: 11.5, marginTop: 2 }}>
                      {ev.event_date} · {ev.start_time} · {ev.creator_name}
                    </div>
                  </div>
                ))}
                {events.length === 0 && (
                  <div className="of-muted" style={{ fontSize: 12.5, padding: '8px 0' }}>
                    Sin eventos agendados aún. Puedes crear citas o entregas en Calendario.
                  </div>
                )}
              </div>
            </section>

            <section className="of-card">
              <div className="of-section-head">
                <h3 className="of-h2" style={{ fontSize: 15 }}>Disponible Hoy en Caracas</h3>
                <button type="button" onClick={() => setActiveTab('inventario')} className="of-btn-outline" style={{ padding: '4px 9px', fontSize: 11 }}>
                  Ver todo →
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
                {(data.inventory || []).filter((i) => i.status === 'green').map((item) => (
                  <div key={item.model} style={{ padding: '9px 11px', borderRadius: 10, border: '1px solid #BBF7D0', background: '#F0FDF4' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 13.5, color: '#05141F' }}>{item.model}</strong>
                      <span className="of-pill of-pill-green">{item.label}</span>
                    </div>
                    <div className="of-muted" style={{ fontSize: 12, marginTop: 3 }}>{item.price}</div>
                    <div className="of-muted" style={{ fontSize: 11, marginTop: 2 }}>{item.note}</div>
                  </div>
                ))}
                {(data.inventory || []).filter((i) => i.status === 'green').length === 0 && (
                  <div className="of-muted" style={{ fontSize: 12.5 }}>
                    Consulta unidades en Valencia y en tránsito en Inventario &amp; Bancos.
                  </div>
                )}
              </div>
            </section>
          </aside>
          </div>
          </div>
        )}

        {/* TAB INVENTARIO & BANCOS (MOBILE-FIRST) */}
        {data && activeTab === 'inventario' && (
          <div className="of-two-col">
            <div className="of-card">
                <h2 className="of-h2" style={{ marginBottom: 12 }}>Semáforo de Inventario</h2>
                <div className="of-inv-grid">
                  {data.inventory.map((item) => (
                    <div key={item.model} className="of-inv-item">
                      <div className="of-inv-top">
                        <strong style={{ fontSize: 14 }}>{item.model}</strong>
                        <span className={`of-pill ${item.status === 'green' ? 'of-pill-green' : 'of-pill-amber'}`}>
                          <span className={`of-dot ${item.status === 'green' ? 'of-dot-green' : 'of-dot-yellow'}`} />
                          {item.units}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 700, marginTop: 6 }}>{item.label}</div>
                      <div className="of-muted" style={{ marginTop: 2 }}>{item.price}</div>
                    </div>
                  ))}
                </div>
              </div>

            <div className="of-col-stack">
              <div className="of-card">
                <h2 className="of-h2" style={{ marginBottom: 10 }}>Matriz Bancaria Vigente</h2>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: '#334155', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <li><strong>Provincial (Bs.):</strong> Hasta 90% personas naturales · Plazo 12–48 meses.</li>
                  <li><strong>Banesco (Bs.):</strong> CrediCarro hasta 70% · Evaluación directa con ejecutivo.</li>
                  <li><strong>Mercantil (Bs.):</strong> Financiamiento en UVC · Planilla con ejecutivo bancario.</li>
                  <li><strong>Financieras Aliadas (USD):</strong> IGF / Carvia hasta 75% · Gestión directa con asesor.</li>
                </ul>
                {data.myAdvisorCard && (
                  <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <div style={{ fontSize: 12 }}>
                      <strong>Tu enlace personal</strong>
                      <div className="of-muted">{data.myAdvisorCard.url}</div>
                    </div>
                    <button onClick={() => navigator.clipboard?.writeText(data.myAdvisorCard!.url)} className="of-btn-primary" style={{ padding: '7px 12px', fontSize: 12 }}>
                      Copiar
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB CALENDARIO (TODOS) */}
        {data && activeTab === 'calendario' && (() => {
          const firstDay = new Date(calMonth.year, calMonth.month, 1);
          const daysInMonth = new Date(calMonth.year, calMonth.month + 1, 0).getDate();
          const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
          const monthLabel = firstDay.toLocaleDateString('es-VE', { month: 'long', year: 'numeric' });
          const pad2 = (n: number) => String(n).padStart(2, '0');
          const dayEvents = events.filter((ev) => ev.event_date === selectedDate);

          return (
            <div className="of-two-col">
              <div className="of-card">
                <div className="of-section-head">
                  <h2 className="of-h2" style={{ textTransform: 'capitalize' }}>{monthLabel}</h2>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="of-btn-outline"
                      onClick={() => setCalMonth((m) => (m.month === 0 ? { year: m.year - 1, month: 11 } : { year: m.year, month: m.month - 1 }))}
                    >
                      ← Anterior
                    </button>
                    <button
                      type="button"
                      className="of-btn-outline"
                      onClick={() => setCalMonth((m) => (m.month === 11 ? { year: m.year + 1, month: 0 } : { year: m.year, month: m.month + 1 }))}
                    >
                      Siguiente →
                    </button>
                  </div>
                </div>

                <div className="of-cal-grid">
                  {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => (
                    <div key={d} className="of-cal-dow">{d}</div>
                  ))}
                  {Array.from({ length: startOffset }).map((_, i) => (
                    <div key={`empty-${i}`} className="of-cal-day of-cal-day-empty" />
                  ))}
                  {Array.from({ length: daysInMonth }).map((_, idx) => {
                    const dayNum = idx + 1;
                    const iso = `${calMonth.year}-${pad2(calMonth.month + 1)}-${pad2(dayNum)}`;
                    const evs = events.filter((e) => e.event_date === iso);
                    return (
                      <button
                        key={iso}
                        type="button"
                        onClick={() => setSelectedDate(iso)}
                        className={`of-cal-day ${selectedDate === iso ? 'of-cal-day-selected' : ''}`}
                      >
                        <span className="of-cal-num">{dayNum}</span>
                        {evs.slice(0, 2).map((ev) => (
                          <span key={ev.id} className={`of-cal-chip of-ev-${ev.event_type}`}>
                            {ev.start_time} {ev.title}
                          </span>
                        ))}
                        {evs.length > 2 && <span className="of-muted" style={{ fontSize: 10 }}>+{evs.length - 2} más</span>}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="of-col-stack">
                <form onSubmit={handleCreateEvent} className="of-card of-form">
                  <div className="of-quick-kicker">Agendar evento · {selectedDate}</div>
                  <input
                    className="of-input"
                    type="text"
                    placeholder="Ej. Entrega Soluto MT · Cita cliente..."
                    value={evTitle}
                    onChange={(e) => setEvTitle(e.target.value)}
                    required
                  />
                  <div className="of-pills-wrap" style={{ margin: 0 }}>
                    {EVENT_TYPES.map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setEvType(t.key)}
                        className={`of-topic-btn ${evType === t.key ? 'of-topic-btn-active' : ''}`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                  <div className="of-form-row">
                    <input className="of-input" type="time" value={evStart} onChange={(e) => setEvStart(e.target.value)} />
                    <input className="of-input" type="time" value={evEnd} onChange={(e) => setEvEnd(e.target.value)} />
                  </div>
                  <input
                    className="of-input"
                    type="text"
                    placeholder="Notas opcionales (modelo, cliente, sede...)"
                    value={evNotes}
                    onChange={(e) => setEvNotes(e.target.value)}
                  />
                  <button type="submit" disabled={savingEv} className="of-btn-primary">
                    {savingEv ? 'Guardando...' : 'Guardar en el calendario'}
                  </button>
                </form>

                <div className="of-card of-col-stack">
                  <div className="of-section-head" style={{ marginBottom: 0 }}>
                    <h3 className="of-h2" style={{ fontSize: 15 }}>Eventos del {selectedDate}</h3>
                    <span className="of-muted">{dayEvents.length}</span>
                  </div>
                  {!dayEvents.length ? (
                    <p className="of-muted" style={{ margin: 0 }}>No hay eventos agendados para este día.</p>
                  ) : (
                    dayEvents.map((ev) => {
                      const canDelete = isAdmin || ev.creator_email.toLowerCase() === data.user.email.toLowerCase();
                      const meta = EVENT_TYPES.find((t) => t.key === ev.event_type) || EVENT_TYPES[0];
                      return (
                        <div key={ev.id} style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: 12, display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <span className={`of-pill ${meta.cls}`}>{meta.label}</span>
                              <span className="of-muted">{ev.start_time} – {ev.end_time}</span>
                            </div>
                            <div style={{ fontWeight: 700, fontSize: 14, marginTop: 4 }}>{ev.title}</div>
                            <div className="of-muted">Por {ev.creator_name}{ev.notes ? ` · ${ev.notes}` : ''}</div>
                          </div>
                          {canDelete && (
                            <button type="button" onClick={() => handleDeleteEvent(ev.id)} className="of-btn-outline" style={{ alignSelf: 'flex-start', padding: '4px 8px', fontSize: 11 }}>
                              Eliminar
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* TAB MIS LEADS (ASESOR) */}
        {data && data.user.role === 'advisor' && activeTab === 'leads' && (
          <section className="of-card of-col-stack">
            <div className="of-section-head" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="of-h2">Mis Leads Asignados</h2>
                <div className="of-muted">Solo ves los clientes asignados a ti por el bot o por gerencia.</div>
              </div>
              <span className="of-pill of-pill-dark">{filteredMyLeads.length} leads</span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
              <input
                className="of-input"
                style={{ maxWidth: 380 }}
                type="text"
                value={mySearch}
                onChange={(e) => { setMySearch(e.target.value); setMyPage(1); }}
                placeholder="Buscar por nombre, @usuario, WhatsApp, modelo o banco..."
              />
              <div className="of-pills-wrap" style={{ margin: 0 }}>
                {[
                  { key: 'all', label: 'Todos' },
                  { key: 'pendiente', label: 'Pendiente' },
                  { key: 'contactado', label: 'Contactado' },
                  { key: 'en_gestion', label: 'En gestión' },
                  { key: 'cerrado', label: 'Cerrado' },
                ].map((st) => (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => { setMyStatusFilter(st.key); setMyPage(1); }}
                    className={`of-topic-btn ${myStatusFilter === st.key ? 'of-topic-btn-active' : ''}`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {!pagedMyLeads.length ? (
              <p className="of-muted" style={{ textAlign: 'center', padding: 24 }}>No hay leads que coincidan con tu búsqueda.</p>
            ) : (
              <>
              {pagedMyLeads.map((lead) => {
                const cleanSnippet = (lead.snippet || '')
                  .replace(/\[(?:ig_post|template)\]\s*\|?\s*/gi, '')
                  .replace(/^\s*\|\s*|\s*\|\s*$/g, '')
                  .trim();
                return (
                <div key={lead.clientId} className="of-lead-row">
                  <div className="of-lead-info">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className={`of-pill ${lead.source === 'web' ? 'of-pill-dark' : 'of-pill-gray'}`}>
                        {lead.source === 'web' ? 'Web' : 'IG'}
                      </span>
                      <strong style={{ fontSize: 14 }}>{lead.name || (lead.username ? `@${lead.username}` : 'Cliente')}</strong>
                      {lead.name && lead.username && <span className="of-muted">@{lead.username}</span>}
                    </div>
                    {(lead.initialUsd || lead.model || lead.lender) && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 5 }}>
                        {lead.initialUsd && <span className="of-pill of-pill-green">USD {lead.initialUsd.toLocaleString()}</span>}
                        {lead.model && <span className="of-pill of-pill-gray">{lead.model}</span>}
                        {lead.lender && <span className="of-pill of-pill-sky">{lead.lender}</span>}
                      </div>
                    )}
                    <div className="of-lead-snippet">{cleanSnippet || 'Sin extracto de conversación'}</div>
                  </div>
                  <div className="of-lead-actions">
                    <select className="of-select" style={{ padding: '7px 8px', fontSize: 12 }} value={lead.status} onChange={(e) => handleUpdateLead(lead.clientId, { status: e.target.value })}>
                      <option value="pendiente">Pendiente</option>
                      <option value="contactado">Contactado</option>
                      <option value="en_gestion">En gestión</option>
                      <option value="cerrado">Cerrado</option>
                    </select>
                    {lead.source === 'instagram' ? (
                      <button onClick={() => handleOpenChat(lead)} className="of-btn-outline" style={{ textAlign: 'center' }}>Ver chat</button>
                    ) : (
                      <span className="of-btn-disabled">Form Web</span>
                    )}
                    {lead.whatsapp ? (
                      <a href={formatWaLink(lead.whatsapp, lead.name)} target="_blank" rel="noopener noreferrer" className="of-btn-green" style={{ justifyContent: 'center' }}>
                        WhatsApp ↗
                      </a>
                    ) : (
                      <span className="of-btn-disabled">Sin tel.</span>
                    )}
                  </div>
                </div>
                );
              })}
              {totalMyPages > 1 && (
                <div className="of-pagination">
                  <span className="of-muted">
                    Mostrando {(Math.min(myPage, totalMyPages) - 1) * MY_PAGE_SIZE + 1}–{Math.min(Math.min(myPage, totalMyPages) * MY_PAGE_SIZE, filteredMyLeads.length)} de {filteredMyLeads.length} leads
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                      type="button"
                      className="of-btn-outline"
                      disabled={myPage <= 1}
                      onClick={() => setMyPage((p) => Math.max(1, p - 1))}
                    >
                      ← Anterior
                    </button>
                    <span style={{ fontSize: 12, fontWeight: 700 }}>
                      Página {Math.min(myPage, totalMyPages)} de {totalMyPages}
                    </span>
                    <button
                      type="button"
                      className="of-btn-outline"
                      disabled={myPage >= totalMyPages}
                      onClick={() => setMyPage((p) => Math.min(totalMyPages, p + 1))}
                    >
                      Siguiente →
                    </button>
                  </div>
                </div>
              )}
              </>
            )}
          </section>
        )}

        {/* TAB CRM & META ADS (ADMIN) */}
        {data && isAdmin && activeTab === 'admin_crm' && (
          <div className="of-col-stack">
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div className="of-subtabs" style={{ marginBottom: 0 }}>
                <button
                  type="button"
                  onClick={() => setCrmSubTab('bandeja')}
                  className={`of-subtab ${crmSubTab === 'bandeja' ? 'of-subtab-active' : ''}`}
                >
                  Bandeja de Clientes ({filteredAdminLeads.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCrmSubTab('asesores')}
                  className={`of-subtab ${crmSubTab === 'asesores' ? 'of-subtab-active' : ''}`}
                >
                  Rendimiento por Asesor ({data.advisorSummary?.length ?? 0})
                </button>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" onClick={copyExecutiveReport} className="of-btn-outline">
                  {copiedExecReport ? '✓ Reporte copiado' : '📋 Reporte Ejecutivo'}
                </button>
                <button onClick={exportCsv} className="of-btn-green">⬇ Exportar CSV ({filteredAdminLeads.length})</button>
              </div>
            </div>

            {crmSubTab === 'asesores' ? (
              <section className="of-advisor-grid">
                {(data.advisorSummary || []).map((a) => (
                  <div key={a.slug} className="of-card">
                    <div className="of-section-head">
                      <h3 className="of-h2">{a.name}</h3>
                      <span className="of-pill of-pill-dark">{a.total} leads</span>
                    </div>
                    <div className="of-stat-grid">
                      <div className="of-stat-box of-stat-amber">{a.pendiente} Pendientes</div>
                      <div className="of-stat-box of-stat-sky">{a.contactado} Contactados</div>
                      <div className="of-stat-box of-stat-gray">{a.en_gestion} En gestión</div>
                      <div className="of-stat-box of-stat-green">{a.cerrado} Cerrados</div>
                    </div>
                  </div>
                ))}
              </section>
            ) : (
            <>
            <section className="of-kpi-grid">
              <div className="of-card">
                <div className="of-quick-kicker">Bot 24h (Respuestas)</div>
                <div className="of-kpi-val">{data.botHealth?.agent24h ?? 0}</div>
                <div className="of-muted">{data.botHealth?.client24h ?? 0} mensajes recibidos</div>
              </div>
              <div className="of-card">
                <div className="of-quick-kicker">Leads Calificados</div>
                <div className="of-kpi-val">{data.allLeads?.length ?? 0}</div>
                <div className="of-muted">Tel / Nombre / Presupuesto</div>
              </div>
              <div className="of-card">
                <div className="of-quick-kicker">Inversión Meta Acumulada</div>
                <div className="of-kpi-val">{data.metaSummary ? `$${data.metaSummary.spendUsd.toFixed(0)}` : 'Solo Admin'}</div>
                <div className="of-muted">{data.metaSummary ? `Alcance: ${data.metaSummary.reach.toLocaleString()}` : 'Privado Dirección'}</div>
              </div>
              <div className="of-card">
                <div className="of-quick-kicker">Clicks / Conv. Meta</div>
                <div className="of-kpi-val">{data.metaSummary ? data.metaSummary.clicks.toLocaleString() : '—'}</div>
                <div className="of-muted">{data.metaSummary ? `${data.metaSummary.leads} conversaciones` : 'Privado Dirección'}</div>
              </div>
            </section>

            <section className="of-kpi-grid">
              <div className="of-card">
                <div className="of-quick-kicker">Nuevos Hoy &amp; Sin Asesor</div>
                <div className="of-kpi-val">{adminKpis.todayTotal} hoy</div>
                <div className="of-muted">
                  Sin asesor: <strong>{adminKpis.unassignedTotal}</strong> (Web: {adminKpis.unassignedWeb} · IG: {adminKpis.unassignedIg})
                </div>
              </div>
              <div className="of-card">
                <div className="of-quick-kicker">Demanda Crédito vs. Contado</div>
                <div className="of-kpi-val">{adminKpis.creditPct}% crédito</div>
                <div className="of-muted">Banesco: {adminKpis.banesco} · Prov: {adminKpis.provincial} · Contado: {adminKpis.contado}</div>
              </div>
              <div className="of-card">
                <div className="of-quick-kicker">Top Modelos (Rango)</div>
                <div className="of-kpi-val" style={{ fontSize: 18 }}>
                  {adminKpis.topModels[0] ? `${adminKpis.topModels[0][0]} (${adminKpis.topModels[0][1]})` : '—'}
                </div>
                <div className="of-muted">
                  {adminKpis.topModels.slice(1).map(([m, c]) => `${m}: ${c}`).join(' · ') || 'Sin datos adicionales'}
                </div>
              </div>
              <div className="of-card">
                <div className="of-quick-kicker">Traspaso a Asesores (7d)</div>
                <div className="of-kpi-val">{data.funnelMetrics?.waShared7d ?? 0} WA</div>
                <div className="of-muted">
                  {data.funnelMetrics?.assigned7d ?? 0} asignados · {data.funnelMetrics?.proforma7d ?? 0} en gestión
                </div>
              </div>
            </section>

            <section className="of-card">
              <div className="of-section-head">
                <div>
                  <h2 className="of-h2">CRM Rápido de Tópicos (En Vivo)</h2>
                  <div className="of-muted">Filtra por fecha, canal, presupuesto, banco o modelo, asigna asesores o copia el reporte ejecutivo.</div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button type="button" onClick={copyExecutiveReport} className="of-btn-outline">
                    {copiedExecReport ? '✓ Reporte copiado' : '📋 Reporte Ejecutivo'}
                  </button>
                  <button onClick={exportCsv} className="of-btn-green">⬇ Exportar CSV ({filteredAdminLeads.length})</button>
                </div>
              </div>

              <div className="of-pills-wrap" style={{ marginBottom: 8 }}>
                {([
                  { k: 'today', l: 'Hoy' },
                  { k: '7d', l: 'Últimos 7d' },
                  { k: '30d', l: 'Últimos 30d' },
                  { k: 'all', l: 'Todo' },
                ] as const).map((r) => (
                  <button
                    key={r.k}
                    onClick={() => setDateRange(r.k)}
                    className={`of-topic-btn ${dateRange === r.k ? 'of-topic-btn-active' : ''}`}
                  >
                    {r.l}
                  </button>
                ))}
                <span style={{ width: 1, height: 22, background: '#E2E8F0', margin: '0 4px', alignSelf: 'center' }} />
                <button onClick={() => setSourceFilter('all')} className={`of-topic-btn ${sourceFilter === 'all' ? 'of-topic-btn-active' : ''}`}>
                  Todos ({adminLeadsInRange.length})
                </button>
                <button onClick={() => setSourceFilter('web')} className={`of-topic-btn ${sourceFilter === 'web' ? 'of-topic-btn-active' : ''}`}>
                  🌐 Web ({adminLeadsInRange.filter((l) => l.source === 'web').length})
                </button>
                <button onClick={() => setSourceFilter('instagram')} className={`of-topic-btn ${sourceFilter === 'instagram' ? 'of-topic-btn-active' : ''}`}>
                  📸 Instagram ({adminLeadsInRange.filter((l) => l.source === 'instagram').length})
                </button>
                <span style={{ width: 1, height: 22, background: '#E2E8F0', margin: '0 4px', alignSelf: 'center' }} />
                <button onClick={() => setOnlyUnassigned((v) => !v)} className={`of-topic-btn ${onlyUnassigned ? 'of-topic-btn-active' : ''}`}>
                  👤 Sin asesor ({adminLeadsInRange.filter((l) => !l.advisorSlug && (l.source === 'web' || !!l.whatsapp) && (sourceFilter === 'all' || l.source === sourceFilter)).length})
                </button>
                <button onClick={() => setOnlyPending((v) => !v)} className={`of-topic-btn ${onlyPending ? 'of-topic-btn-active' : ''}`}>
                  ⏳ Pendientes ({adminLeadsInRange.filter((l) => l.status === 'pendiente' && (sourceFilter === 'all' || l.source === sourceFilter)).length})
                </button>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 12 }}>
                <input
                  className="of-input"
                  style={{ flex: '1 1 260px', maxWidth: 420 }}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar por nombre, @usuario, WhatsApp, banco o modelo..."
                />
                <select
                  className="of-select"
                  style={{ width: 'auto', minWidth: 220 }}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                >
                  <option value="all">Todos los tópicos (presupuesto / banco / modelo)</option>
                  {TOPIC_PILLS.filter((p) => !['all', 'instagram', 'web'].includes(p.key)).map((p) => {
                    const cnt = (data.allLeads || []).filter(
                      (l) => l.tags.includes(p.key) && (sourceFilter === 'all' || l.source === sourceFilter)
                    ).length;
                    return (
                      <option key={p.key} value={p.key}>
                        {p.label} ({cnt})
                      </option>
                    );
                  })}
                </select>
                {(sourceFilter !== 'all' || onlyUnassigned || onlyPending || topic !== 'all' || search) && (
                  <button
                    type="button"
                    className="of-btn-outline"
                    onClick={() => {
                      setSourceFilter('all');
                      setOnlyUnassigned(false);
                      setOnlyPending(false);
                      setTopic('all');
                      setSearch('');
                    }}
                  >
                    Limpiar filtros
                  </button>
                )}
              </div>

              {lastAssigned && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '10px 14px',
                    marginBottom: 12,
                    borderRadius: 10,
                    background: '#ECFDF5',
                    border: '1px solid #A7F3D0',
                  }}
                >
                  <div style={{ fontSize: 13, color: '#065F46' }}>
                    ✅ <strong>{lastAssigned.lead.name || lastAssigned.lead.username || 'Cliente'}</strong> asignado a{' '}
                    <strong>{lastAssigned.advisorName}</strong>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <a
                      href={buildLeadShareWaUrl(lastAssigned.lead, lastAssigned.advisorSlug)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackWaShared(lastAssigned.lead, lastAssigned.advisorSlug)}
                      className="of-btn-green"
                      style={{ padding: '6px 12px', fontSize: 12 }}
                    >
                      Enviar ficha por WhatsApp a {lastAssigned.advisorName} ↗
                    </a>
                    <button
                      type="button"
                      className="of-btn-outline"
                      style={{ padding: '5px 9px', fontSize: 11 }}
                      onClick={() => setLastAssigned(null)}
                    >
                      Cerrar
                    </button>
                  </div>
                </div>
              )}

              <div className="of-table-wrap">
                <table className="of-table">
                  <thead>
                    <tr>
                      <th>Cliente</th>
                      <th>WhatsApp</th>
                      <th>Modelo / Banco / Inicial</th>
                      <th>Asesor</th>
                      <th>Estado</th>
                      <th>Chat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedAdminLeads.map((lead) => (
                      <tr key={lead.clientId}>
                        <td style={{ cursor: 'pointer' }} onClick={() => handleOpenChat(lead)} title="Ver resumen completo del cliente">
                          <strong style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>{lead.name || '—'}</strong>
                          <div className="of-muted">{lead.username ? `@${lead.username}` : lead.clientId}</div>
                        </td>
                        <td style={{ fontFamily: 'monospace' }}>{lead.whatsapp || '—'}</td>
                        <td>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                            {lead.initialUsd && <span className="of-pill of-pill-green">${lead.initialUsd.toLocaleString()}</span>}
                            {lead.model && <span className="of-pill of-pill-gray">{lead.model}</span>}
                            {lead.lender && <span className="of-pill of-pill-sky">{lead.lender}</span>}
                          </div>
                        </td>
                        <td>
                          <select className="of-select" style={{ width: 'auto', padding: '6px 32px 6px 10px', fontSize: 12 }} value={lead.advisorSlug || ''} onChange={(e) => handleUpdateLead(lead.clientId, { advisorSlug: e.target.value })}>
                            <option value="">Sin asignar</option>
                            {data.advisors.map((a) => (
                              <option key={a.slug} value={a.slug}>{a.name}</option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <select className="of-select" style={{ width: 'auto', padding: '6px 32px 6px 10px', fontSize: 12 }} value={lead.status} onChange={(e) => handleUpdateLead(lead.clientId, { status: e.target.value })}>
                            <option value="pendiente">Pendiente</option>
                            <option value="contactado">Contactado</option>
                            <option value="en_gestion">En gestión</option>
                            <option value="cerrado">Cerrado</option>
                          </select>
                        </td>
                        <td>
                          {lead.source === 'instagram' ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <button onClick={() => handleOpenChat(lead)} className="of-btn-outline" style={{ padding: '4px 9px', fontSize: 11 }}>Ver</button>
                              {lead.advisorSlug ? (
                                <a
                                  href={buildLeadShareWaUrl(lead, lead.advisorSlug)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() => trackWaShared(lead, lead.advisorSlug)}
                                  className="of-btn-green"
                                  style={{ padding: '4px 8px', fontSize: 11, whiteSpace: 'nowrap' }}
                                  title="Enviar ficha del cliente directo al WhatsApp del asesor asignado"
                                >
                                  Pasar WA ↗
                                </a>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => alert('Primero selecciona un asesor en la columna Asesor para enviarle la ficha por WhatsApp.')}
                                  className="of-btn-outline"
                                  style={{ padding: '4px 8px', fontSize: 11, whiteSpace: 'nowrap' }}
                                >
                                  Pasar WA
                                </button>
                              )}
                            </div>
                          ) : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span className="of-pill of-pill-dark">Web</span>
                              {lead.whatsapp &&
                                (lead.advisorSlug ? (
                                  <a
                                    href={buildLeadShareWaUrl(lead, lead.advisorSlug)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => trackWaShared(lead, lead.advisorSlug)}
                                    className="of-btn-green"
                                    style={{ padding: '4px 8px', fontSize: 11, whiteSpace: 'nowrap' }}
                                    title="Enviar ficha del cliente directo al WhatsApp del asesor asignado"
                                  >
                                    Pasar WA ↗
                                  </a>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => alert('Primero selecciona un asesor en la columna Asesor para enviarle la ficha por WhatsApp.')}
                                    className="of-btn-outline"
                                    style={{ padding: '4px 8px', fontSize: 11, whiteSpace: 'nowrap' }}
                                    title="Selecciona un asesor primero"
                                  >
                                    Asigna asesor
                                  </button>
                                ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {filteredAdminLeads.length > CRM_PAGE_SIZE && (
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 14, paddingTop: 12, borderTop: '1px solid #E2E8F0' }}>
                  <div className="of-muted" style={{ fontSize: 12.5 }}>
                    Mostrando {(crmPage - 1) * CRM_PAGE_SIZE + 1}–{Math.min(crmPage * CRM_PAGE_SIZE, filteredAdminLeads.length)} de <strong>{filteredAdminLeads.length}</strong> clientes
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                      type="button"
                      className="of-btn-outline"
                      disabled={crmPage <= 1}
                      onClick={() => setCrmPage((p) => Math.max(1, p - 1))}
                    >
                      ← Anterior
                    </button>
                    <span style={{ fontSize: 12.5, fontWeight: 700, color: '#05141F' }}>
                      Página {crmPage} de {crmTotalPages}
                    </span>
                    <button
                      type="button"
                      className="of-btn-outline"
                      disabled={crmPage >= crmTotalPages}
                      onClick={() => setCrmPage((p) => Math.min(crmTotalPages, p + 1))}
                    >
                      Siguiente →
                    </button>
                  </div>
                </div>
              )}
            </section>
            </>
            )}
          </div>
        )}

        {/* TAB ASIGNACIONES POR ASESOR (ADMIN) */}
        {data && isAdmin && activeTab === 'admin_team' && (
          <section className="of-card">
            <h2 className="of-h2">Asignaciones y Gestión por Asesor</h2>
            <p className="of-muted" style={{ marginTop: 4, marginBottom: 16 }}>Vista exclusiva de Dirección: cuántos leads tiene asignados cada asesor y su estado actual.</p>
            <div className="of-advisor-grid">
              {(data.advisorSummary || []).map((adv) => (
                <div key={adv.slug} className="of-card" style={{ padding: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: 15 }}>{adv.name}</strong>
                    <span className="of-pill of-pill-dark">{adv.total} leads</span>
                  </div>
                  <div className="of-stat-grid">
                    <div className="of-stat-box of-pill-amber">{adv.pendiente} Pendientes</div>
                    <div className="of-stat-box of-pill-sky">{adv.contactado} Contactados</div>
                    <div className="of-stat-box of-pill-gray">{adv.en_gestion} En gestión</div>
                    <div className="of-stat-box of-pill-green">{adv.cerrado} Cerrados</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
        {/* TAB GESTOR DE USUARIOS (EXCLUSIVO SUPER ADMIN) */}
        {data && effectiveRole === 'superadmin' && activeTab === 'admin_users' && (
          <section className="of-card of-col-stack">
            <div className="of-section-head" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="of-h2">Gestor de Usuarios y Roles</h2>
                <div className="of-muted">Solo cuentas corporativas @kiaelmarques.com (Google Workspace). Cambia roles sin tocar código.</div>
              </div>
              <span className="of-pill of-pill-dark">{officeUsers.length} usuarios</span>
            </div>

            <form onSubmit={handleSaveUser} className="of-card of-form" style={{ background: '#F8FAFC' }}>
              <div className="of-quick-kicker">Agregar o actualizar usuario @kiaelmarques.com</div>
              <div className="of-form-row">
                <input className="of-input" type="text" placeholder="Nombre completo (ej. Isabel...)" value={newUserName} onChange={(e) => setNewUserName(e.target.value)} required />
                <input className="of-input" type="email" placeholder="correo@kiaelmarques.com" value={newUserEmail} onChange={(e) => setNewUserEmail(e.target.value)} required />
              </div>
              <div className="of-form-row">
                <select className="of-select" value={newUserRole} onChange={(e) => setNewUserRole(e.target.value)}>
                  <option value="superadmin">Super Admin (Dirección)</option>
                  <option value="administrativo">Administrativo</option>
                  <option value="areas">Áreas · Servicio, Taller y Mantenimiento</option>
                  <option value="advisor">Asesor Comercial</option>
                  <option value="team">Equipo General</option>
                </select>
                {newUserRole === 'advisor' ? (
                  <select className="of-select" value={newUserSlug} onChange={(e) => setNewUserSlug(e.target.value)}>
                    <option value="">Vincular perfil asesor...</option>
                    {data.advisors.map((a) => (
                      <option key={a.slug} value={a.slug}>{a.name}</option>
                    ))}
                  </select>
                ) : (
                  <button type="submit" disabled={savingUser} className="of-btn-primary">
                    {savingUser ? 'Guardando...' : 'Guardar usuario'}
                  </button>
                )}
              </div>
              {newUserRole === 'advisor' && (
                <button type="submit" disabled={savingUser} className="of-btn-primary" style={{ alignSelf: 'flex-end' }}>
                  {savingUser ? 'Guardando...' : 'Guardar asesor'}
                </button>
              )}
              {userMsg && <div className="of-muted" style={{ fontWeight: 700, color: '#05141F' }}>{userMsg}</div>}
            </form>

            <div className="of-table-wrap">
              <table className="of-table">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Correo Workspace</th>
                    <th>Rol</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {officeUsers.map((u) => (
                    <tr key={u.email}>
                      <td><strong>{u.name}</strong></td>
                      <td style={{ fontFamily: 'monospace' }}>{u.email}</td>
                      <td>
                        <select
                          className="of-select"
                          style={{ width: 'auto', padding: '6px 34px 6px 10px', fontSize: 12 }}
                          value={u.role}
                          onChange={(e) => handleQuickRoleChange(u, e.target.value)}
                        >
                          <option value="superadmin">Super Admin</option>
                          <option value="administrativo">Administrativo</option>
                          <option value="areas">Áreas (Servicio/Taller)</option>
                          <option value="advisor">Asesor Comercial</option>
                          <option value="team">Equipo General</option>
                        </select>
                      </td>
                      <td>
                        {u.email !== sessionUser?.email && (
                          <button type="button" onClick={() => handleDeleteUser(u.email)} className="of-btn-outline" style={{ padding: '4px 8px', fontSize: 11 }}>
                            Eliminar
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        </main>
      </div>

      {/* DRAWER / MODAL CONVERSACIÓN + RESUMEN COMPLETO DEL CLIENTE & REDIRECCIÓN */}
      {openLead && (() => {
        const allClientText = turns.filter((t) => t.author === 'client').map((t) => t.text).join(' ').toLowerCase();
        const wantsShowroom = /\b(showroom|cita|visitar|pasar|ir al|concesionario|verlo|verla|mañana)\b/.test(allClientText);
        const handleQuickCita = async (e: React.FormEvent) => {
          e.preventDefault();
          const res = await fetch('/api/oficina/events', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title: `${quickCitaType === 'entrega' ? 'Entrega' : 'Cita'}: ${openLead.name || '@' + openLead.username}${openLead.model ? ' · ' + openLead.model : ''}`,
              event_type: quickCitaType,
              event_date: quickCitaDate,
              start_time: quickCitaTime,
              end_time: quickCitaTime,
              notes: [openLead.whatsapp, openLead.lender, openLead.initialUsd ? `Inicial $${openLead.initialUsd}` : ''].filter(Boolean).join(' · '),
            }),
          });
          if (res.ok) {
            setQuickCitaSaved(true);
            await loadEvents();
            setTimeout(() => setQuickCitaSaved(false), 3000);
          }
        };
        return (
        <div className="of-modal-backdrop" onClick={() => setOpenLead(null)}>
          <div className="of-modal" onClick={(e) => e.stopPropagation()}>
            <div className="of-modal-head">
              <div>
                <strong style={{ fontSize: 15 }}>{openLead.name || (openLead.username ? `@${openLead.username}` : 'Cliente')}</strong>
                <div style={{ fontSize: 12, opacity: 0.75 }}>
                  {openLead.username ? `@${openLead.username} · ` : ''}{openLead.whatsapp || 'Sin WhatsApp'}
                </div>
              </div>
              <button onClick={() => setOpenLead(null)} className="of-btn-outline" style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', borderColor: 'transparent' }}>
                Cerrar
              </button>
            </div>

            <div className="of-modal-split">
              <div className="of-modal-body">
                {openLead.source === 'web' ? (
                  <div className="of-card" style={{ background: '#F8FAFC' }}>
                    <div className="of-quick-kicker">Solicitud desde Formulario Web</div>
                    <div style={{ fontSize: 13.5, color: '#05141F', marginTop: 8, lineHeight: 1.55 }}>
                      {openLead.snippet || 'El cliente completó el formulario web de cotización.'}
                    </div>
                  </div>
                ) : loadingChat ? (
                  <div className="of-muted" style={{ textAlign: 'center', padding: 24 }}>Cargando conversación...</div>
                ) : (
                  turns.map((t, idx) => (
                    <div key={idx} className={`of-bubble ${t.author === 'client' ? 'of-bubble-client' : 'of-bubble-agent'}`}>
                      <div>{t.text}</div>
                      <div style={{ fontSize: 10, opacity: 0.65, marginTop: 4 }}>
                        {t.author} · {new Date(t.at).toLocaleString('es-VE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <aside className="of-modal-sidebar">
                <div className="of-quick-kicker">Resumen del cliente</div>
                {isAdmin && data && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 10, borderBottom: '1px solid #E2E8F0' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                      <select
                        className="of-select"
                        style={{ padding: '6px 30px 6px 8px', fontSize: 12 }}
                        value={openLead.advisorSlug || ''}
                        onChange={(e) => {
                          const slug = e.target.value;
                          setOpenLead({ ...openLead, advisorSlug: slug || null });
                          handleUpdateLead(openLead.clientId, { advisorSlug: slug });
                        }}
                      >
                        <option value="">Sin asesor</option>
                        {data.advisors.map((a) => (
                          <option key={a.slug} value={a.slug}>{a.name}</option>
                        ))}
                      </select>
                      <select
                        className="of-select"
                        style={{ padding: '6px 30px 6px 8px', fontSize: 12 }}
                        value={openLead.status}
                        onChange={(e) => {
                          const st = e.target.value;
                          setOpenLead({ ...openLead, status: st });
                          handleUpdateLead(openLead.clientId, { status: st });
                        }}
                      >
                        <option value="pendiente">Pendiente</option>
                        <option value="contactado">Contactado</option>
                        <option value="en_gestion">En gestión</option>
                        <option value="cerrado">Cerrado</option>
                      </select>
                    </div>
                    {openLead.advisorSlug && (
                      <a
                        href={buildLeadShareWaUrl(openLead, openLead.advisorSlug)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => trackWaShared(openLead, openLead.advisorSlug)}
                        className="of-btn-green"
                        style={{ width: '100%', textAlign: 'center', fontSize: 12 }}
                      >
                        Enviar ficha por WhatsApp al asesor ↗
                      </a>
                    )}
                  </div>
                )}
                <div className="of-summary-row">
                  <span className="of-summary-label">Nombre</span>
                  <span className="of-summary-val">{openLead.name || 'Sin indicar'}</span>
                </div>
                <div className="of-summary-row">
                  <span className="of-summary-label">WhatsApp</span>
                  <span className="of-summary-val">{openLead.whatsapp || 'No dejó número'}</span>
                </div>
                <div className="of-summary-row">
                  <span className="of-summary-label">Inicial / Dinero</span>
                  <span className="of-summary-val">
                    {openLead.initialUsd ? `USD ${openLead.initialUsd.toLocaleString()}` : openLead.tags.includes('contado') ? 'De contado' : 'Por definir'}
                  </span>
                </div>
                <div className="of-summary-row">
                  <span className="of-summary-label">Modelo</span>
                  <span className="of-summary-val">{openLead.model || 'Por definir'}</span>
                </div>
                <div className="of-summary-row">
                  <span className="of-summary-label">Banco / Modalidad</span>
                  <span className="of-summary-val">{openLead.lender || 'Por definir'}</span>
                </div>
                <div className="of-summary-row">
                  <span className="of-summary-label">Visita showroom</span>
                  <span className="of-summary-val">{wantsShowroom ? 'Sí mencionó visita' : 'No mencionada'}</span>
                </div>

                {openLead.whatsapp && (
                  <a href={formatWaLink(openLead.whatsapp, openLead.name)} target="_blank" rel="noopener noreferrer" className="of-btn-green" style={{ width: '100%' }}>
                    Escribir por WhatsApp ↗
                  </a>
                )}

                <form onSubmit={handleQuickCita} style={{ borderTop: '1px solid #E2E8F0', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className="of-quick-kicker">Agendar en Calendario</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <button
                      type="button"
                      onClick={() => setQuickCitaType('cita')}
                      className={`of-topic-btn ${quickCitaType === 'cita' ? 'of-topic-btn-active' : ''}`}
                      style={{ padding: '5px 8px', fontSize: 11 }}
                    >
                      Cita showroom
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickCitaType('entrega')}
                      className={`of-topic-btn ${quickCitaType === 'entrega' ? 'of-topic-btn-active' : ''}`}
                      style={{ padding: '5px 8px', fontSize: 11 }}
                    >
                      Fecha entrega
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <input className="of-input" style={{ padding: '6px 8px', fontSize: 12 }} type="date" value={quickCitaDate} onChange={(e) => setQuickCitaDate(e.target.value)} required />
                    <input className="of-input" style={{ padding: '6px 8px', fontSize: 12 }} type="time" value={quickCitaTime} onChange={(e) => setQuickCitaTime(e.target.value)} required />
                  </div>
                  <button type="submit" className="of-btn-primary" style={{ padding: '8px 12px', fontSize: 12 }}>
                    {quickCitaSaved
                      ? `✓ ${quickCitaType === 'entrega' ? 'Entrega' : 'Cita'} guardada en Calendario`
                      : quickCitaType === 'entrega'
                        ? 'Agendar entrega'
                        : 'Agendar cita'}
                  </button>
                </form>
              </aside>
            </div>
          </div>
        </div>
        );
      })()}
    </div>
  );
}
