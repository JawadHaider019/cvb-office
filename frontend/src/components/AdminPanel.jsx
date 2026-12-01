'use client';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useApp, parseRequestContact, PREVIEW_STORAGE_KEY } from '../context/AppContext';
import {
  LayoutDashboard,
  Inbox,
  FileEdit,
  User,
  LogOut,
  Search,
  Trash2,
  CheckCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  Save,
  RotateCcw,
  ChevronRight,
  KeyRound,
  Check,
  Car,
  ShieldCheck,
  ArrowRight,
  Clock,
  X,
  TrendingUp,
  RefreshCw,
  Layers,
  Sparkles,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Sliders,
  Settings,
  Image as ImageIcon,
  Plus,
  Scale,
  Boxes,
  Workflow,
  Users,
  BadgePercent,
  CalendarCheck,
  HelpCircle,
  Building2,
  Compass,
  MessageSquareQuote,
  Download,
  Phone,
  Mail,
  Copy,
  Undo2,
  Lock,
} from 'lucide-react';

// Live Homepage Section Components
import ImageUploadField from './ImageUploadField';
import { AdminAccountTools } from './AdminAccountTools';
import { PRICE_PLACEHOLDER_HELP } from '../lib/priceText';
import { ConfirmDialogHost, showAlertPopup, showConfirmPopup } from './ConfirmDialog';
import { Header } from './Header';
import { Hero } from './Hero';
import { ProblemSolution } from './ProblemSolution';
import { Features } from './Features';
import { BuildingBlocks } from './BuildingBlocks';
import { HowItWorks } from './HowItWorks';
import { Benefits } from './Benefits';
import { Audience } from './Audience';
import { PriceTrialBox } from './PriceTrialBox';
import { SignUpForm } from './SignUpForm';
import { FaqAccordion, FAQ_CATEGORIES, inferFaqCategory } from './FaqAccordion';
import { AboutCvb } from './AboutCvb';
import { Footer } from './Footer';
import { defaultSiteContent } from '../data/defaultContent';
import { scrollBehavior } from '../lib/motion';

/** Dates are stored as ISO strings; older records use "YYYY-MM-DD HH:MM" (Safari needs the "T"). */
const parseRequestDate = (value) => {
  if (!value) return null;
  const d = new Date(String(value).replace(/^(\d{4}-\d{2}-\d{2}) /, '$1T'));
  return Number.isNaN(d.getTime()) ? null : d;
};

/** German date and time, e.g. "12.11.2026, 10:41 Uhr". */
const formatGermanDateTime = (value) => {
  const d = parseRequestDate(value);
  return d ? `${d.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })} Uhr` : '–';
};

/** Move a list item up (-1) or down (+1); order numbers are renumbered so the page shows the new order. */
const moveItem = (list, index, dir) => {
  const j = index + dir;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[index], next[j]] = [next[j], next[index]];
  return next.map((item, i) => ({ ...item, sort_order: i + 1, ...(item.number !== undefined ? { number: i + 1 } : {}) }));
};

/**
 * Controls for one list item: move up/down, show/hide, delete (with "Wirklich löschen?").
 * Leave out onToggle or onDelete to hide that button.
 */
const ListItemControls = ({ index, count, onMove, visible, onToggle, onDelete, itemLabel = 'Eintrag', minItems = 1 }) => {
  const btn = 'p-1 text-stone-400 hover:text-[#384808] cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed';
  return (
    <div className="flex items-center gap-0.5 shrink-0">
      <button type="button" className={btn} disabled={index === 0} onClick={() => onMove(-1)} title="Nach oben" aria-label={`${itemLabel} ${index + 1} nach oben verschieben`}>
        <ChevronUp size={16} />
      </button>
      <button type="button" className={btn} disabled={index === count - 1} onClick={() => onMove(1)} title="Nach unten" aria-label={`${itemLabel} ${index + 1} nach unten verschieben`}>
        <ChevronDown size={16} />
      </button>
      {onToggle && (
        <button type="button" className={btn} onClick={onToggle} title={visible ? 'Ausblenden' : 'Einblenden'} aria-label={`${itemLabel} ${index + 1} ${visible ? 'ausblenden' : 'einblenden'}`}>
          {visible ? <Eye size={16} /> : <EyeOff size={16} />}
        </button>
      )}
      {onDelete && (
        <button
          type="button"
          className="p-1 text-stone-400 hover:text-red-600 cursor-pointer"
          title={`${itemLabel} löschen`}
          aria-label={`${itemLabel} ${index + 1} löschen`}
          onClick={async () => {
            if (count <= minItems) {
              await showAlertPopup({
                title: 'Löschen nicht möglich',
                message: `Mindestens ${minItems === 1 ? 'ein Eintrag muss' : `${minItems} Einträge müssen`} erhalten bleiben.`,
              });
              return;
            }
            const confirmed = await showConfirmPopup({
              title: `${itemLabel} löschen?`,
              message: `${itemLabel} ${index + 1} wird entfernt, sobald Du speicherst.`,
              confirmText: 'Löschen',
              danger: true,
            });
            if (confirmed) onDelete();
          }}
        >
          <Trash2 size={15} />
        </button>
      )}
    </div>
  );
};

/** Editor for simple tile lists (benefits, audience): edit, reorder, show/hide, delete, add. */
const TileListEditor = ({ items, onChange, itemLabel, newItem, max = 8, numbered = false }) => (
  <>
    {items.map((item, idx) => {
      const update = (patch) => {
        const next = [...items];
        next[idx] = { ...next[idx], ...patch };
        onChange(next);
      };
      return (
        <div key={idx} className={`p-3 bg-[#F9F8F3] rounded-xl border border-stone-200 space-y-1.5${item.visible === false ? ' opacity-60' : ''}`}>
          <div className="flex items-center gap-2">
            {numbered && <span className="font-mono text-xs font-bold text-[#889028] w-6 shrink-0">{String(idx + 1).padStart(2, '0')}.</span>}
            <input
              type="text"
              value={item.title || ''}
              onChange={(e) => update({ title: e.target.value })}
              aria-label={`${itemLabel} ${idx + 1} Titel`}
              className="w-full px-2.5 py-1 rounded border border-stone-300 text-xs font-bold text-[#242E05] bg-white"
            />
            <ListItemControls
              index={idx}
              count={items.length}
              itemLabel={itemLabel}
              onMove={(dir) => onChange(moveItem(items, idx, dir))}
              visible={item.visible !== false}
              onToggle={() => update({ visible: item.visible === false })}
              onDelete={() => onChange(items.filter((_, i) => i !== idx))}
            />
          </div>
          <input
            type="text"
            value={item.text || ''}
            onChange={(e) => update({ text: e.target.value })}
            aria-label={`${itemLabel} ${idx + 1} Text`}
            className="w-full px-2.5 py-1 rounded border border-stone-300 text-xs text-[#585828] bg-white"
          />
        </div>
      );
    })}
    {items.length < max && (
      <button
        type="button"
        onClick={() => onChange([...items, { ...newItem, visible: true }])}
        className="w-full py-2.5 rounded-xl border-2 border-dashed border-[#A09048]/40 text-xs font-bold text-[#384808] hover:bg-[#F4F2E6] transition-colors cursor-pointer"
      >
        + {itemLabel} hinzufügen
      </button>
    )}
  </>
);

/** One settings field with label and help text (brief 8.1: short help under every field). */
const SettingInput = ({ label, help, value, onChange, type = 'text', multiline = false }) => {
  const id = React.useId();
  const cls = 'w-full px-4 py-3 rounded-2xl border border-[#A09048]/35 text-sm font-medium bg-white';
  return (
    <div>
      <label htmlFor={id} className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1.5">
        {label}
      </label>
      {multiline ? (
        <textarea id={id} rows={3} value={value || ''} onChange={(e) => onChange(e.target.value)} className={`${cls} leading-relaxed`} />
      ) : (
        <input id={id} type={type} value={value || ''} onChange={(e) => onChange(e.target.value)} className={`${cls}${type === 'url' ? ' font-mono text-xs' : ''}`} />
      )}
      {help && <span className="text-[11px] text-[#585828] mt-1 block">{help}</span>}
    </div>
  );
};

// Testimonials: three editable slots. Only real, approved quotes belong here; empty slots are
// not shown on the public page.
const testimonialSlots = (list) => (Array.isArray(list) && list.length > 0
  ? list
  : [1, 2, 3].map((i) => ({ num: '0' + i, title: '', region: '', quote: '' })));

export const AdminPanel = () => {
  const {
    isAdminLoggedIn,
    authChecked,
    loginAdmin,
    verifyLoginCode,
    verifyAdminPassword,
    changeAdminPassword,
    requestPasswordReset,
    resetAdminPassword,
    logoutAdmin,
    setCurrentView,
    requests,
    updateRequestStatus,
    updateRequestNote,
    deleteRequest,
    exportRequestsCsv,
    content,
    updateContent,
    priceSettings,
    updatePriceSettings,
    generalSettings,
    updateGeneralSettings,
    features,
    setAllFeatures,
    steps,
    setAllSteps,
    faqs,
    setAllFaqs,
    resetAllToDefaults,
  } = useApp();

  // Active topbar navigation tab: 'dashboard' | 'requests' | 'content' | 'profile'
  const [activeTab, setActiveTab] = useState('dashboard');

  // Currently opened section for editing in the Content Management drawer (null if none)
  const [editingSection, setEditingSection] = useState(null);

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState(null);
  const [showForgotNotice, setShowForgotNotice] = useState(false);
  const [forgotNoticeText, setForgotNoticeText] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  // Two-step login: password was right, code still needed
  const [twoStepToken, setTwoStepToken] = useState(null);
  const [twoStepCode, setTwoStepCode] = useState('');
  // Password reset link from the email: /admin?reset=<token>
  const [resetToken, setResetToken] = useState(null);
  const [resetPassword, setResetPasswordValue] = useState('');
  const [resetPasswordConfirm, setResetPasswordConfirm] = useState('');

  useEffect(() => {
    try {
      const token = new URLSearchParams(window.location.search).get('reset');
      if (token) setResetToken(token);
    } catch {}
  }, []);

  // Request CRM state
  const [searchEmail, setSearchEmail] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOrder, setSortOrder] = useState('desc');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [tempNote, setTempNote] = useState('');

  // Admin password change state
  const [oldAdminPassword, setOldAdminPassword] = useState('');
  const [oldPasswordVerified, setOldPasswordVerified] = useState(false);
  const [verifyingOldPassword, setVerifyingOldPassword] = useState(false);
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [confirmAdminPassword, setConfirmAdminPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [pwFeedback, setPwFeedback] = useState(null);

  // Save feedback state & backup state
  const [saveSuccessMsg, setSaveSuccessMsg] = useState(null);
  const [hasBackup, setHasBackup] = useState(false);
  const [quickJumpSection, setQuickJumpSection] = useState('section-header');

  // Local form drafts for consistent Cancel / Save across every drawer
  const [contentDraft, setContentDraft] = useState(content);
  const [priceDraft, setPriceDraft] = useState(priceSettings);
  const [settingsDraft, setSettingsDraft] = useState(generalSettings);
  const [featuresDraft, setFeaturesDraft] = useState(features);
  const [stepsDraft, setStepsDraft] = useState(steps);
  const [faqsDraft, setFaqsDraft] = useState(faqs);

  // Check backup availability on mount
  useEffect(() => {
    try {
      setHasBackup(Boolean(localStorage.getItem('cvb_office_content_backup_v1')));
    } catch {}
  }, []);

  // Keep settingsDraft synced with hydrated generalSettings even when opening Tab 4 directly
  useEffect(() => {
    setSettingsDraft(generalSettings);
  }, [generalSettings]);

  // While no editing drawer is open, all drafts follow the saved data. Otherwise a screen opened
  // before the server data arrived could save outdated values over the client's content.
  useEffect(() => {
    if (editingSection) return;
    setContentDraft(content);
    setPriceDraft(priceSettings);
    setFeaturesDraft(features);
    setStepsDraft(steps);
    setFaqsDraft(faqs);
  }, [editingSection, content, priceSettings, features, steps, faqs]);

  // Sync all drawer drafts whenever drawer opens
  useEffect(() => {
    if (editingSection) {
      setContentDraft(content);
      setPriceDraft(priceSettings);
      setSettingsDraft(generalSettings);
      setFeaturesDraft(features);
      setStepsDraft(steps);
      setFaqsDraft(faqs);
    }
  }, [editingSection, content, priceSettings, generalSettings, features, steps, faqs]);

  // Mobile navigation drawer toggle
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Brief 8.1: after saving, show "Gespeichert"
  const showSaveNotice = useCallback((msg = 'Änderungen übernommen.') => {
    setSaveSuccessMsg(/^Gespeichert/.test(msg) ? msg : `Gespeichert – ${msg}`);
  }, []);

  useEffect(() => {
    if (!saveSuccessMsg) return;
    const timer = setTimeout(() => setSaveSuccessMsg(null), 4500);
    return () => clearTimeout(timer);
  }, [saveSuccessMsg]);

  // Aggregated lead calculations (searches email, notes, ID, contact_name, phone)
  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      const q = searchEmail.toLowerCase().trim();
      const { contactName, phone } = parseRequestContact(r);
      const matchesSearch =
        !q ||
        r.email.toLowerCase().includes(q) ||
        contactName.toLowerCase().includes(q) ||
        phone.toLowerCase().includes(q) ||
        (r.notes && r.notes.toLowerCase().includes(q)) ||
        (r.id && r.id.toLowerCase().includes(q));
      const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
      const created = parseRequestDate(r.created_at);
      const matchesFrom = !dateFrom || (created && created >= new Date(`${dateFrom}T00:00:00`));
      const matchesTo = !dateTo || (created && created <= new Date(`${dateTo}T23:59:59.999`));
      return matchesSearch && matchesStatus && matchesFrom && matchesTo;
    }).sort((a, b) => {
      const diff = (parseRequestDate(a.created_at)?.getTime() || 0) - (parseRequestDate(b.created_at)?.getTime() || 0);
      return sortOrder === 'asc' ? diff : -diff;
    });
  }, [requests, searchEmail, statusFilter, dateFrom, dateTo, sortOrder]);

  const newRequestsCount = useMemo(() => requests.filter((r) => r.status === 'neu').length, [requests]);
  const inProgressCount = useMemo(() => requests.filter((r) => r.status === 'in_bearbeitung').length, [requests]);
  const doneCount = useMemo(() => requests.filter((r) => r.status === 'erledigt').length, [requests]);

  const totalVehiclesCount = useMemo(() => {
    return requests.reduce((sum, r) => sum + (Number(r.vehicle_count) || 1), 0);
  }, [requests]);

  const openRequestDetails = (req, switchToRequestsTab = false) => {
    setSelectedRequest(req);
    setTempNote(parseRequestContact(req).cleanNotes);
    if (switchToRequestsTab) {
      setActiveTab('requests');
    }
  };

  // Helper to preserve legacy embedded contact fields when updating notes
  const saveLeadNote = (req, noteText) => {
    const trimmedNote = (noteText || '').trim();
    const { contactName, phone } = parseRequestContact(req);
    let finalNote = trimmedNote;
    if (!req.contact_name && !req.phone && (contactName || phone)) {
      const legacyPrefix = [
        contactName ? `Ansprechpartner: ${contactName}` : '',
        phone ? `Telefon: ${phone}` : '',
      ]
        .filter(Boolean)
        .join(' | ');
      finalNote = [legacyPrefix, trimmedNote].filter(Boolean).join(' | ');
    }
    updateRequestNote(req.id, finalNote);
    return finalNote;
  };

  // Detect unsaved drawer modifications
  const hasUnsavedChanges = useCallback(() => {
    if (!editingSection) return false;
    return (
      JSON.stringify(contentDraft) !== JSON.stringify(content) ||
      JSON.stringify(priceDraft) !== JSON.stringify(priceSettings) ||
      JSON.stringify(settingsDraft) !== JSON.stringify(generalSettings) ||
      JSON.stringify(featuresDraft) !== JSON.stringify(features) ||
      JSON.stringify(stepsDraft) !== JSON.stringify(steps) ||
      JSON.stringify(faqsDraft) !== JSON.stringify(faqs)
    );
  }, [
    editingSection,
    contentDraft,
    content,
    priceDraft,
    priceSettings,
    settingsDraft,
    generalSettings,
    featuresDraft,
    features,
    stepsDraft,
    steps,
    faqsDraft,
    faqs,
  ]);

  const handleCloseDrawer = useCallback(async () => {
    if (hasUnsavedChanges()) {
      const confirmed = await showConfirmPopup({
        title: 'Ungespeicherte Änderungen',
        message: 'Du hast ungespeicherte Änderungen. Möchtest Du das Fenster wirklich schließen?',
        confirmText: 'Verwerfen & schließen',
        cancelText: 'Weiter bearbeiten',
        danger: true,
      });
      if (!confirmed) return;
    }
    setEditingSection(null);
  }, [hasUnsavedChanges]);

  // Close drawer with Escape key (with unsaved changes prompt)
  useEffect(() => {
    if (!editingSection) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleCloseDrawer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingSection, handleCloseDrawer]);

  // Handler to update a section atomically and store an Undo snapshot
  const handleUpdateAndApply = (sectionName) => {
    try {
      const snapshot = { content, priceSettings, generalSettings, features, steps, faqs };
      localStorage.setItem('cvb_office_content_backup_v1', JSON.stringify(snapshot));
      setHasBackup(true);
    } catch {}
    // Only parts that really changed are saved, so the version history stays meaningful
    const changed = (a, b) => JSON.stringify(a) !== JSON.stringify(b);
    const saves = [];
    if (changed(contentDraft, content)) saves.push(updateContent(contentDraft));
    if (changed(priceDraft, priceSettings)) saves.push(updatePriceSettings(priceDraft));
    if (changed(settingsDraft, generalSettings)) saves.push(updateGeneralSettings(settingsDraft));
    if (changed(featuresDraft, features)) saves.push(setAllFeatures(featuresDraft));
    if (changed(stepsDraft, steps)) saves.push(setAllSteps(stepsDraft));
    if (changed(faqsDraft, faqs)) saves.push(setAllFaqs(faqsDraft));
    setEditingSection(null);
    if (saves.length === 0) {
      setSaveSuccessMsg('Keine Änderungen – nichts zu speichern.');
      return;
    }
    Promise.all(saves).then((results) => {
      if (results.every((r) => r?.success)) showSaveNotice(`${sectionName} ist jetzt live.`);
    });
  };

  // Restore snapshot from previous update
  const handleUndoLastChange = () => {
    try {
      const raw = localStorage.getItem('cvb_office_content_backup_v1');
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.content) {
        updateContent(parsed.content);
        if (parsed.priceSettings) updatePriceSettings(parsed.priceSettings);
        if (parsed.generalSettings) updateGeneralSettings(parsed.generalSettings);
        if (Array.isArray(parsed.features)) setAllFeatures(parsed.features);
        if (Array.isArray(parsed.steps)) setAllSteps(parsed.steps);
        if (Array.isArray(parsed.faqs)) setAllFaqs(parsed.faqs);
      } else if (parsed && typeof parsed === 'object') {
        updateContent(parsed);
      }
      showSaveNotice('Letzte Änderung wurde erfolgreich rückgängig gemacht.');
    } catch {
      showSaveNotice('Wiederherstellung fehlgeschlagen.');
    }
  };

  // Smooth scroll to section in Content Management mode
  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      const yOffset = -140;
      const y = el.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: scrollBehavior() });
    }
  };

  // Homepage sections registry
  const homepageSections = [
    { id: 'section-header', anchorId: 'sec-header', num: '00', label: 'Navbar & Ticker', title: 'Teil 00: Navbar & Top Sliding Bar', icon: Sliders, component: <Header /> },
    { id: 'section-hero', anchorId: 'sec-hero', num: '01', label: 'Hero-Bereich', title: 'Teil 01: Hero-Bereich (Kopfzeile)', icon: Sparkles, component: <Hero /> },
    { id: 'section-problem', anchorId: 'sec-problem', num: '02', label: 'Problem & Lösung', title: 'Teil 02: Problem & Lösung', icon: Scale, component: <ProblemSolution /> },
    { id: 'section-features', anchorId: 'sec-features', num: '03', label: 'Funktions-Module', title: 'Teil 03: Die 6 Funktions-Module', icon: Layers, component: <Features /> },
    { id: 'section-blocks', anchorId: 'sec-blocks', num: '04', label: 'Die 2 Bausteine', title: 'Teil 04: Mieter-Einweisung & Cockpit', icon: Boxes, component: <BuildingBlocks /> },
    { id: 'section-steps', anchorId: 'sec-steps', num: '05', label: '4-Schritte-Ablauf', title: 'Teil 05: Der Ablauf in 4 Schritten', icon: Workflow, component: <HowItWorks /> },
    { id: 'section-benefits', anchorId: 'sec-benefits', num: '06', label: 'Vorteile', title: 'Teil 06: Vorteile für Vermieter', icon: TrendingUp, component: <Benefits /> },
    { id: 'section-audience', anchorId: 'sec-audience', num: '07', label: 'Zielgruppen & Stimmen', title: 'Teil 07: Zielgruppen & Praxis-Stimmen', icon: Users, component: <Audience /> },
    { id: 'section-prices', anchorId: 'sec-prices', num: '08', label: 'Preise & Tarife', title: 'Teil 08: Preis- & Testphasen-Box', icon: BadgePercent, component: <PriceTrialBox /> },
    { id: 'section-form', anchorId: 'sec-form', num: '09', label: 'Buchungsformular', title: 'Teil 09: Mietanfrage-Formular', icon: CalendarCheck, component: <SignUpForm onOpenPrivacyModal={() => {}} /> },
    { id: 'section-faq', anchorId: 'sec-faq', num: '10', label: 'FAQ Wissensbasis', title: 'Teil 10: Häufig gestellte Fragen (FAQ)', icon: HelpCircle, component: <FaqAccordion /> },
    { id: 'section-about', anchorId: 'sec-about', num: '11', label: 'Über den CVB', title: 'Teil 11: Über den Caravan-Vermieter-Bund', icon: Building2, component: <AboutCvb /> },
    { id: 'section-footer', anchorId: 'sec-footer', num: '12', label: 'Footer & Kontakt', title: 'Teil 12: Footer & Abschluss', icon: Compass, component: <Footer onOpenImpressum={() => {}} onOpenPrivacy={() => {}} /> },
  ];

  // While the session is being checked, show only the background (no login-screen flash)
  if (!isAdminLoggedIn && !authChecked) {
    return <div className="min-h-screen w-full bg-[#1A2304]" aria-busy="true" />;
  }

  // If not logged in, show Executive Login Screen
  if (!isAdminLoggedIn) {
    return (
      <div className="min-h-screen w-full bg-[#1A2304] flex items-center justify-center p-4 sm:p-6 relative overflow-hidden font-body">
        <div className="absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full bg-[#A09048]/15 blur-[160px] pointer-events-none" />
        <div className="absolute -bottom-40 -right-40 w-[600px] h-[600px] rounded-full bg-[#889028]/20 blur-[180px] pointer-events-none" />

        <div className="max-w-md w-full bg-[#F4F2E6] rounded-[32px] p-8 sm:p-11 border-2 border-[#A09048]/40 shadow-[0_25px_70px_rgba(26,35,4,0.6)] relative z-10 text-[#384808]">
          <div className="text-center mb-8">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#384808] border-2 border-[#A09048] text-white flex items-center justify-center font-spartan font-black text-2xl mb-4 shadow-xl">
              <span className="text-[#A09048]">CVB</span>
            </div>

            <h1 className="font-spartan font-black text-2xl sm:text-3xl uppercase tracking-tight text-[#242E05]">
              ADMIN-OFFICE<span className="text-[#889028]">.</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#585828] font-normal leading-relaxed mt-2">
              Management-Portal für Detlef Scheer &amp; die CVB-Geschäftsstelle
            </p>
          </div>

          {loginError && (
            <div className="mb-5 p-4 bg-red-50 border border-red-200 text-red-800 text-xs font-semibold rounded-2xl flex items-center gap-3">
              <AlertTriangle size={18} className="shrink-0 text-red-600" />
              <span>{loginError}</span>
            </div>
          )}

          {showForgotNotice && (
            <div className="mb-5 p-4 bg-[#F9F8F3] border border-[#A09048]/40 text-[#384808] text-xs font-medium rounded-2xl leading-relaxed">
              {forgotNoticeText}
            </div>
          )}

          {resetToken ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setLoginError(null);
              if (resetPassword.length < 12) {
                setLoginError('Das neue Passwort muss mindestens 12 Zeichen lang sein.');
                return;
              }
              if (resetPassword !== resetPasswordConfirm) {
                setLoginError('Die beiden Passwörter stimmen nicht überein.');
                return;
              }
              setIsLoggingIn(true);
              const res = await resetAdminPassword(resetToken, resetPassword);
              setIsLoggingIn(false);
              if (res.success) {
                setResetToken(null);
                window.history.replaceState({}, '', '/admin');
              } else {
                setLoginError(res.error);
              }
            }}
            className="space-y-4"
          >
            <div>
              <label htmlFor="reset-password" className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#384808] mb-1.5">
                Neues Passwort
              </label>
              <input
                id="reset-password"
                type="password"
                autoComplete="new-password"
                value={resetPassword}
                onChange={(e) => setResetPasswordValue(e.target.value)}
                placeholder="Mind. 12 Zeichen..."
                className="w-full px-4 py-3 rounded-2xl border border-[#A09048]/35 text-sm font-medium text-[#242E05] bg-white focus:outline-none focus:border-[#384808] focus:ring-2 focus:ring-[#384808]/15"
                required
              />
            </div>
            <div>
              <label htmlFor="reset-password-confirm" className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#384808] mb-1.5">
                Passwort bestätigen
              </label>
              <input
                id="reset-password-confirm"
                type="password"
                autoComplete="new-password"
                value={resetPasswordConfirm}
                onChange={(e) => setResetPasswordConfirm(e.target.value)}
                placeholder="Passwort wiederholen..."
                className="w-full px-4 py-3 rounded-2xl border border-[#A09048]/35 text-sm font-medium text-[#242E05] bg-white focus:outline-none focus:border-[#384808] focus:ring-2 focus:ring-[#384808]/15"
                required
              />
            </div>
            <button type="submit" disabled={isLoggingIn} className="tech-cta-primary w-full justify-between h-13 text-sm mt-2">
              <span>NEUES PASSWORT SPEICHERN</span>
              <span className="tech-ci">
                <ArrowRight size={17} />
              </span>
            </button>
          </form>
          ) : twoStepToken ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (isLoggingIn) return;
              setLoginError(null);
              setIsLoggingIn(true);
              const res = await verifyLoginCode(twoStepToken, twoStepCode.replace(/\s/g, ''), loginEmail);
              setIsLoggingIn(false);
              if (res.success) {
                setTwoStepToken(null);
                setTwoStepCode('');
              } else {
                if (res.expired) setTwoStepToken(null);
                setLoginError(res.error);
              }
            }}
            className="space-y-4"
          >
            <div>
              <label htmlFor="login-code" className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#384808] mb-1.5">
                Code aus der Authenticator-App
              </label>
              <input
                id="login-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={7}
                autoFocus
                value={twoStepCode}
                onChange={(e) => setTwoStepCode(e.target.value)}
                placeholder="123 456"
                className="w-full px-4 py-3 rounded-2xl border border-[#A09048]/35 text-lg font-mono tracking-[0.3em] text-[#242E05] bg-white focus:outline-none focus:border-[#384808] focus:ring-2 focus:ring-[#384808]/15"
                required
              />
              <span className="text-[11px] text-[#585828] mt-1 block">Öffne die App auf Deinem Handy und gib den 6-stelligen Code für CVB-Office ein.</span>
            </div>
            <button type="submit" disabled={isLoggingIn} className="tech-cta-primary w-full justify-between h-13 text-sm mt-2">
              <span>CODE BESTÄTIGEN</span>
              <span className="tech-ci">
                <ArrowRight size={17} />
              </span>
            </button>
            <button
              type="button"
              onClick={() => { setTwoStepToken(null); setTwoStepCode(''); setLoginError(null); }}
              className="w-full py-2.5 text-xs font-bold text-[#585828] hover:text-[#384808] text-center block cursor-pointer"
            >
              ← Zurück zur Anmeldung
            </button>
          </form>
          ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (isLoggingIn) return;
              setLoginError(null);
              setIsLoggingIn(true);
              const res = await loginAdmin(loginEmail, loginPassword);
              setIsLoggingIn(false);
              if (res.twoStepRequired) {
                setTwoStepToken(res.pendingToken);
                setLoginPassword('');
              } else if (!res.success) {
                setLoginError(res.error || 'E-Mail oder Passwort ist falsch.');
              } else {
                setLoginPassword('');
              }
            }}
            className="space-y-4"
          >
            <div>
              <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#384808] mb-1.5">
                Administrator E-Mail
              </label>
              <input
                type="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl border border-[#A09048]/35 text-sm font-medium text-[#242E05] bg-white focus:outline-none focus:border-[#384808] focus:ring-2 focus:ring-[#384808]/15"
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#384808]">
                  Zugangspasswort
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    setLoginError(null);
                    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(loginEmail.trim())) {
                      setShowForgotNotice(false);
                      setLoginError('Bitte gib zuerst Deine Administrator-E-Mail-Adresse ein.');
                      return;
                    }
                    const res = await requestPasswordReset(loginEmail.trim());
                    if (res.success) {
                      setForgotNoticeText(res.message || 'Wenn die E-Mail-Adresse bei uns hinterlegt ist, haben wir Dir einen Link zum Zurücksetzen geschickt.');
                      setShowForgotNotice(true);
                    } else {
                      setShowForgotNotice(false);
                      setLoginError(res.error);
                    }
                  }}
                  className="text-[11px] text-[#A09048] hover:text-[#384808] font-bold underline cursor-pointer"
                >
                  Passwort vergessen?
                </button>
              </div>
              <div className="relative">
                <KeyRound className="absolute left-4 top-3.5 text-[#A09048]" size={18} />
                <input
                  type={showLoginPassword ? 'text' : 'password'}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Passwort eingeben..."
                  className="w-full pl-11 pr-11 py-3 rounded-2xl border border-[#A09048]/35 text-sm font-medium text-[#242E05] bg-white focus:outline-none focus:border-[#384808] focus:ring-2 focus:ring-[#384808]/15"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((prev) => !prev)}
                  className="absolute right-3.5 top-3 text-stone-400 hover:text-[#384808] p-0.5 rounded cursor-pointer"
                  aria-label={showLoginPassword ? 'Passwort verbergen' : 'Passwort anzeigen'}
                  title={showLoginPassword ? 'Passwort verbergen' : 'Passwort anzeigen'}
                >
                  {showLoginPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="tech-cta-primary w-full justify-between h-13 text-sm mt-2"
            >
              <span>SICHER ANMELDEN</span>
              <span className="tech-ci">
                <ArrowRight size={17} />
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCurrentView('public')}
              className="w-full py-2.5 text-xs font-bold text-[#585828] hover:text-[#384808] text-center transition-colors block cursor-pointer"
            >
              ← Zurück zur öffentlichen Startseite
            </button>
          </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#F8F7F0] text-[#384808] font-body flex flex-col antialiased selection:bg-[#A09048] selection:text-white">
      {/* =========================================================================
          1. ELEGANT FULL-WIDTH TOPBAR NAVIGATION (4 MAIN TABS)
         ========================================================================= */}
      <header className="sticky top-0 z-50 w-full bg-white/95 backdrop-blur-xl border-b border-[#A09048]/25 shadow-xs px-4 sm:px-8 py-3.5 flex items-center justify-between transition-all">
        {/* Brand Logo & Title */}
        <div className="flex items-center gap-4">
          <div
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-3 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-xl bg-[#384808] border-2 border-[#A09048] text-white flex items-center justify-center font-spartan font-black text-base shadow-sm group-hover:scale-105 transition-transform">
              <span className="text-[#A09048]">CVB</span>
            </div>
            <div>
              <span className="font-spartan font-black text-lg sm:text-xl tracking-tight text-[#242E05] block leading-none">
                CVB-OFFICE<span className="text-[#A09048]">.</span>
              </span>
              <span className="text-[10px] font-bold text-[#A09048] tracking-widest uppercase block mt-0.5">
                ADMIN CENTER
              </span>
            </div>
          </div>
        </div>

        {/* The 4 Main Navigation Buttons (Center) */}
        <nav className="hidden md:flex items-center gap-1 bg-[#F4F2E6] p-1.5 rounded-2xl border border-[#A09048]/30 shadow-xs">
          {/* 1. Übersicht */}
          <button
            onClick={() => {
              setActiveTab('dashboard');
              setEditingSection(null);
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-spartan font-black uppercase tracking-wider whitespace-nowrap transition-all cursor-pointer ${
              activeTab === 'dashboard'
                ? 'bg-[#384808] text-white shadow-sm'
                : 'text-[#585828] hover:text-[#242E05] hover:bg-white/80'
            }`}
          >
            <LayoutDashboard size={15} className={activeTab === 'dashboard' ? 'text-[#A09048]' : 'text-[#585828]'} />
            <span>Übersicht</span>
          </button>

          {/* 2. Anfragen */}
          <button
            onClick={() => {
              setActiveTab('requests');
              setEditingSection(null);
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-spartan font-black uppercase tracking-wider whitespace-nowrap transition-all cursor-pointer ${
              activeTab === 'requests'
                ? 'bg-[#384808] text-white shadow-sm'
                : 'text-[#585828] hover:text-[#242E05] hover:bg-white/80'
            }`}
          >
            <Inbox size={15} className={activeTab === 'requests' ? 'text-[#A09048]' : 'text-[#585828]'} />
            <span>Anfragen</span>
            {newRequestsCount > 0 && (
              <span
                className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-black leading-none ${
                  activeTab === 'requests' ? 'bg-[#A09048] text-[#172002]' : 'bg-[#384808] text-white'
                }`}
              >
                {newRequestsCount}
              </span>
            )}
          </button>

          {/* 3. Inhalte (Live Homepage Editor) */}
          <button
            onClick={() => {
              setActiveTab('content');
              setEditingSection(null);
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-spartan font-black uppercase tracking-wider whitespace-nowrap transition-all cursor-pointer ${
              activeTab === 'content'
                ? 'bg-[#384808] text-white shadow-sm'
                : 'text-[#585828] hover:text-[#242E05] hover:bg-white/80'
            }`}
          >
            <Layers size={15} className={activeTab === 'content' ? 'text-[#A09048]' : 'text-[#585828]'} />
            <span>Inhalte</span>
          </button>

          {/* 4. Passwort */}
          <button
            onClick={() => {
              setActiveTab('profile');
              setEditingSection(null);
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-spartan font-black uppercase tracking-wider whitespace-nowrap transition-all cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-[#384808] text-white shadow-sm'
                : 'text-[#585828] hover:text-[#242E05] hover:bg-white/80'
            }`}
          >
            <Lock size={15} className={activeTab === 'profile' ? 'text-[#A09048]' : 'text-[#585828]'} />
            <span>Passwort</span>
          </button>
        </nav>

        {/* Right Action Controls: Public Website & Logout */}
        <div className="flex items-center gap-3">
          <a
            href="/"
            target="_blank"
            rel="noopener"
            className="tech-cta-primary h-10 text-xs px-3 sm:px-4 cursor-pointer"
            title="Öffentliche Seite im neuen Tab ansehen"
          >
            <span className="hidden sm:inline">SEITE ANSEHEN</span>
            <span className="sm:hidden">SEITE</span>
            <span className="tech-ci w-6 h-6">
              <ArrowRight size={13} />
            </span>
          </a>

          <button
            type="button"
            onClick={async () => {
              const confirmed = await showConfirmPopup({
                title: 'Abmelden?',
                message: 'Möchtest Du Dich wirklich aus dem Admin-Bereich abmelden? Nicht gespeicherte Änderungen gehen verloren.',
                confirmText: 'Abmelden',
                danger: true,
              });
              if (confirmed) logoutAdmin();
            }}
            aria-label="Abmelden"
            className="p-2.5 text-[#585828] hover:text-red-700 hover:bg-red-50 rounded-xl transition-colors cursor-pointer border border-[#A09048]/20"
            title="Sicher abmelden"
          >
            <LogOut size={17} />
          </button>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-xl border border-[#A09048]/30 text-[#384808]"
          >
            <Sliders size={18} />
          </button>
        </div>
      </header>

      {/* Mobile Topbar Navigation Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-[#F4F2E6] border-b border-[#A09048]/30 p-4 space-y-2 animate-in slide-in-from-top-2">
          <button
            onClick={() => {
              setActiveTab('dashboard');
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center justify-between p-3 rounded-xl font-spartan font-black text-xs uppercase ${
              activeTab === 'dashboard' ? 'bg-[#384808] text-white' : 'bg-white text-[#242E05]'
            }`}
          >
            <span>Übersicht</span>
            <LayoutDashboard size={16} />
          </button>

          <button
            onClick={() => {
              setActiveTab('requests');
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center justify-between p-3 rounded-xl font-spartan font-black text-xs uppercase ${
              activeTab === 'requests' ? 'bg-[#384808] text-white' : 'bg-white text-[#242E05]'
            }`}
          >
            <span>Anfragen ({newRequestsCount > 0 ? `${newRequestsCount} neu` : requests.length})</span>
            <Inbox size={16} />
          </button>

          <button
            onClick={() => {
              setActiveTab('content');
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center justify-between p-3 rounded-xl font-spartan font-black text-xs uppercase ${
              activeTab === 'content' ? 'bg-[#384808] text-white' : 'bg-white text-[#242E05]'
            }`}
          >
            <span>Inhalte</span>
            <Layers size={16} />
          </button>

          <button
            onClick={() => {
              setActiveTab('profile');
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center justify-between p-3 rounded-xl font-spartan font-black text-xs uppercase ${
              activeTab === 'profile' ? 'bg-[#384808] text-white' : 'bg-white text-[#242E05]'
            }`}
          >
            <span>Passwort</span>
            <Lock size={16} />
          </button>
        </div>
      )}

      {/* Floating Save Toast Notification with 1-Click Live Preview Link */}
      {saveSuccessMsg && (
        <div className="fixed top-20 right-6 sm:right-10 z-[80] bg-[#384808] text-white px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-top duration-200 text-xs sm:text-sm font-bold border-2 border-[#A09048]">
          <CheckCircle size={20} className="text-[#A09048] shrink-0" />
          <span>{saveSuccessMsg}</span>
          <button
            type="button"
            onClick={() => {
              setSaveSuccessMsg(null);
              window.open('/', '_blank', 'noopener');
            }}
            className="ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#A09048] hover:bg-[#8D7F3E] text-[#172002] font-spartan font-black text-[11px] uppercase tracking-wider shrink-0 cursor-pointer transition-colors"
          >
            <span>Live-Website öffnen</span>
            <ArrowRight size={12} />
          </button>
          <button
            type="button"
            onClick={() => setSaveSuccessMsg(null)}
            className="text-stone-300 hover:text-white p-0.5 cursor-pointer"
            aria-label="Hinweis schließen"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* =========================================================================
          2. TAB 1: DASHBOARD
         ========================================================================= */}
      {activeTab === 'dashboard' && (
        <main className="flex-1 w-full max-w-[1720px] mx-auto px-6 sm:px-10 lg:px-12 py-8 space-y-8 animate-in fade-in duration-200">
          {/* Executive Welcome Card */}
          <div className="bg-[#F4F2E6] p-7 sm:p-10 rounded-[32px] border border-[#A09048]/35 shadow-xs relative overflow-hidden">
            <div className="absolute top-0 right-0 w-80 h-80 bg-[#A09048]/10 rounded-full blur-3xl pointer-events-none" />

            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <h1 className="font-spartan font-black text-3xl sm:text-4xl lg:text-5xl uppercase tracking-tight text-[#242E05]">
                  WILLKOMMEN, DETLEF<span className="text-[#889028]">.</span>
                </h1>
                <p className="text-sm sm:text-base text-[#585828] font-normal leading-relaxed mt-2 max-w-2xl font-body">
                  Über die obere Navigation gelangst Du direkt zu den <strong>Mietanfragen</strong> oder in das <strong>Content Management</strong>, um die gesamte Startseite live zu scrollen, anzupassen und mit einem Klick zu aktualisieren.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => setActiveTab('content')}
                  className="tech-cta-primary h-12 text-xs cursor-pointer"
                >
                  <span>ZUM CONTENT MANAGEMENT</span>
                  <span className="tech-ci">
                    <Layers size={16} />
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* 4 Clickable Metric KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
            <button
              type="button"
              onClick={() => {
                setStatusFilter('neu');
                setActiveTab('requests');
              }}
              className="text-left bg-white p-7 rounded-[28px] border border-[#A09048]/30 shadow-[0_12px_35px_-15px_rgba(56,72,8,0.08)] hover:shadow-xl hover:-translate-y-1 hover:border-[#A09048] transition-all relative overflow-hidden group flex flex-col justify-between cursor-pointer"
            >
              <span className="absolute -bottom-3 -right-2 font-spartan font-black text-7xl text-[#384808]/10 group-hover:text-[#A09048]/25 transition-colors select-none pointer-events-none">
                01
              </span>
              <div className="w-full">
                <div className="flex items-center justify-between mb-4">
                  <span className="font-spartan font-black text-xs uppercase tracking-wider text-[#585828]">
                    NEUE ANFRAGEN
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center font-bold border border-amber-200">
                    <Inbox size={18} />
                  </div>
                </div>
                <div className="font-spartan font-black text-5xl text-[#242E05] tabular-nums tracking-tight">
                  {newRequestsCount}
                </div>
              </div>
              <div className="w-full text-xs text-amber-800 font-bold mt-4 flex items-center justify-between gap-1.5 pt-3 border-t border-stone-100">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                  <span>Müssen noch kontaktiert werden</span>
                </span>
                <ChevronRight size={14} className="text-amber-700 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter('in_bearbeitung');
                setActiveTab('requests');
              }}
              className="text-left bg-white p-7 rounded-[28px] border border-[#A09048]/30 shadow-[0_12px_35px_-15px_rgba(56,72,8,0.08)] hover:shadow-xl hover:-translate-y-1 hover:border-[#A09048] transition-all relative overflow-hidden group flex flex-col justify-between cursor-pointer"
            >
              <span className="absolute -bottom-3 -right-2 font-spartan font-black text-7xl text-[#384808]/10 group-hover:text-[#A09048]/25 transition-colors select-none pointer-events-none">
                02
              </span>
              <div className="w-full">
                <div className="flex items-center justify-between mb-4">
                  <span className="font-spartan font-black text-xs uppercase tracking-wider text-[#585828]">
                    IN EINRICHTUNG
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-800 flex items-center justify-center font-bold border border-blue-200">
                    <Clock size={18} />
                  </div>
                </div>
                <div className="font-spartan font-black text-5xl text-[#242E05] tabular-nums tracking-tight">
                  {inProgressCount}
                </div>
              </div>
              <div className="w-full text-xs text-blue-800 font-bold mt-4 flex items-center justify-between gap-1.5 pt-3 border-t border-stone-100">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-blue-500" />
                  <span>Smarlps Zugang wird eingerichtet</span>
                </span>
                <ChevronRight size={14} className="text-blue-700 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter('erledigt');
                setActiveTab('requests');
              }}
              className="text-left bg-white p-7 rounded-[28px] border border-[#A09048]/30 shadow-[0_12px_35px_-15px_rgba(56,72,8,0.08)] hover:shadow-xl hover:-translate-y-1 hover:border-[#A09048] transition-all relative overflow-hidden group flex flex-col justify-between cursor-pointer"
            >
              <span className="absolute -bottom-3 -right-2 font-spartan font-black text-7xl text-[#384808]/10 group-hover:text-[#A09048]/25 transition-colors select-none pointer-events-none">
                03
              </span>
              <div className="w-full">
                <div className="flex items-center justify-between mb-4">
                  <span className="font-spartan font-black text-xs uppercase tracking-wider text-[#585828]">
                    ABGESCHLOSSEN
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center font-bold border border-emerald-200">
                    <CheckCircle size={18} />
                  </div>
                </div>
                <div className="font-spartan font-black text-5xl text-[#242E05] tabular-nums tracking-tight">
                  {doneCount}
                </div>
              </div>
              <div className="w-full text-xs text-emerald-800 font-bold mt-4 flex items-center justify-between gap-1.5 pt-3 border-t border-stone-100">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>Zugang übermittelt &amp; aktiv</span>
                </span>
                <ChevronRight size={14} className="text-emerald-700 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setActiveTab('requests');
              }}
              className="text-left bg-white p-7 rounded-[28px] border border-[#A09048]/30 shadow-[0_12px_35px_-15px_rgba(56,72,8,0.08)] hover:shadow-xl hover:-translate-y-1 hover:border-[#A09048] transition-all relative overflow-hidden group flex flex-col justify-between cursor-pointer"
            >
              <span className="absolute -bottom-3 -right-2 font-spartan font-black text-7xl text-[#384808]/10 group-hover:text-[#A09048]/25 transition-colors select-none pointer-events-none">
                04
              </span>
              <div className="w-full">
                <div className="flex items-center justify-between mb-4">
                  <span className="font-spartan font-black text-xs uppercase tracking-wider text-[#585828]">
                    GESAMTFLOTTE
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-[#F4F2E6] text-[#384808] flex items-center justify-center font-bold border border-[#A09048]/30">
                    <Car size={18} />
                  </div>
                </div>
                <div className="font-spartan font-black text-5xl text-[#384808] tabular-nums tracking-tight">
                  {totalVehiclesCount} <span className="text-base font-bold text-[#585828]">Camper</span>
                </div>
              </div>
              <div className="w-full text-xs text-[#585828] font-bold mt-4 pt-3 border-t border-stone-100 flex items-center justify-between">
                <span>Über alle {requests.length} Vermieter erfasst</span>
                <ChevronRight size={14} className="text-[#384808] opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </button>
          </div>

          {/* Recent Requests Bento Table */}
          <div className="bg-white rounded-[32px] p-7 sm:p-9 border border-[#A09048]/30 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <span className="font-spartan font-black text-xs uppercase tracking-wider text-[#A09048] block mb-1">
                  VERLAUF
                </span>
                <h3 className="font-spartan font-black text-xl sm:text-2xl uppercase tracking-tight text-[#242E05]">
                  DIE NEUESTEN ANFRAGEN
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={exportRequestsCsv}
                  className="inline-flex items-center gap-2 px-4 h-10 rounded-full bg-[#F4F2E6] hover:bg-[#e8e4ce] border border-[#A09048]/35 text-[#384808] font-spartan font-black text-xs uppercase tracking-wider cursor-pointer transition-colors"
                >
                  <Download size={14} />
                  <span>Excel / CSV Export</span>
                </button>
                <button
                  onClick={() => {
                    setStatusFilter('all');
                    setActiveTab('requests');
                  }}
                  className="tech-cta-ghost h-10 text-xs px-4 cursor-pointer"
                >
                  <span>Alle {requests.length} Anfragen im CRM verwalten</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#A09048]/25">
              <table className="w-full text-left text-xs sm:text-sm font-body">
                <thead className="bg-[#F4F2E6] border-b border-[#A09048]/25 text-[#384808] font-spartan font-black uppercase text-[11px] tracking-wider">
                  <tr>
                    <th className="px-5 py-4">Datum</th>
                    <th className="px-5 py-4">Vermieter / Kontakt</th>
                    <th className="px-5 py-4 text-center">Fahrzeuge</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-right">Aktion</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 bg-white">
                  {requests.slice(0, 5).map((req) => {
                    const { contactName, phone, cleanNotes } = parseRequestContact(req);
                    return (
                      <tr
                        key={req.id}
                        onClick={() => openRequestDetails(req, true)}
                        className="hover:bg-[#F9F8F3] transition-colors cursor-pointer"
                      >
                        <td className="px-5 py-4 text-stone-500 whitespace-nowrap tabular-nums">
                          {req.created_at}
                        </td>
                        <td className="px-5 py-4">
                          <span className="font-bold text-[#242E05] block">{req.email}</span>
                          {(contactName || phone) && (
                            <span className="text-[11px] text-[#384808] font-medium block mt-0.5">
                              {[contactName, phone].filter(Boolean).join(' · ')}
                            </span>
                          )}
                          {cleanNotes && (
                            <span className="text-[11px] text-stone-400 block truncate max-w-xs mt-0.5">
                              Notiz: {cleanNotes}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-4 text-center">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#F4F2E6] border border-[#A09048]/30 font-spartan font-black text-xs text-[#384808] tabular-nums">
                            <Car size={13} className="text-[#A09048]" />
                            <span>{req.vehicle_count}</span>
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-xs font-spartan font-bold uppercase tracking-wider ${
                              req.status === 'neu'
                                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                : req.status === 'in_bearbeitung'
                                ? 'bg-blue-100 text-blue-900 border border-blue-300'
                                : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                            }`}
                          >
                            {req.status === 'neu'
                              ? 'Neu'
                              : req.status === 'in_bearbeitung'
                              ? 'In Bearbeitung'
                              : 'Erledigt'}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openRequestDetails(req, true);
                            }}
                            className="px-3.5 py-1.5 text-xs font-spartan font-bold uppercase tracking-wider text-[#384808] hover:bg-[#F4F2E6] rounded-xl border border-[#A09048]/30 transition-colors cursor-pointer"
                          >
                            Öffnen
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      )}

      {/* =========================================================================
          3. TAB 2: MIETANFRAGEN CRM ("ALL THOSE USERS")
         ========================================================================= */}
      {activeTab === 'requests' && (
        <main className="flex-1 w-full max-w-[1720px] mx-auto px-6 sm:px-10 lg:px-12 py-8 space-y-6 animate-in fade-in duration-200">
          <div className="bg-white rounded-[32px] p-7 sm:p-10 border border-[#A09048]/30 shadow-xs">
            <div className="mb-6 pb-6 border-b border-[#A09048]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-spartan font-black text-2xl sm:text-3xl uppercase tracking-tight text-[#242E05]">
                  MIETANFRAGEN CRM
                </h2>
                <p className="text-xs sm:text-sm text-[#585828] mt-1 font-body">
                  Alle über das Registrierungsformular eingegangenen Anfragen von Wohnmobil-Vermietern mit Preisbestätigung.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={exportRequestsCsv}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#384808] hover:bg-[#242E05] text-white font-spartan font-black text-xs uppercase tracking-wider cursor-pointer transition-colors shadow-xs"
                >
                  <Download size={14} className="text-[#A09048]" />
                  <span>Excel / CSV Export</span>
                </button>
                <span className="px-4 py-2 bg-[#F4F2E6] border border-[#A09048]/30 rounded-xl font-spartan font-black text-xs uppercase text-[#384808]">
                  {requests.length} Anfragen im System
                </span>
              </div>
            </div>

            {/* Search & Filters */}
            <div className="flex flex-col lg:flex-row gap-4 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-3.5 text-[#A09048]" size={18} />
                <input
                  type="text"
                  placeholder="Nach E-Mail, Name, Telefon, Notiz oder ID suchen..."
                  value={searchEmail}
                  onChange={(e) => setSearchEmail(e.target.value)}
                  className="w-full pl-11 pr-10 py-3 rounded-2xl border border-[#A09048]/35 text-sm font-medium text-[#242E05] focus:outline-none focus:border-[#384808] focus:ring-2 focus:ring-[#384808]/15 bg-white"
                />
                {searchEmail && (
                  <button
                    onClick={() => setSearchEmail('')}
                    className="absolute right-3.5 top-3.5 text-stone-400 hover:text-stone-600 cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 p-1.5 bg-[#F4F2E6] border border-[#A09048]/30 rounded-2xl text-xs overflow-x-auto shrink-0">
                {[
                  { id: 'all', label: `Alle (${requests.length})` },
                  { id: 'neu', label: `Neu (${newRequestsCount})` },
                  { id: 'in_bearbeitung', label: `In Bearbeitung (${inProgressCount})` },
                  { id: 'erledigt', label: `Erledigt (${doneCount})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-4 py-2 rounded-xl font-spartan font-bold uppercase tracking-wider text-xs transition-all cursor-pointer whitespace-nowrap ${
                      statusFilter === tab.id
                        ? 'bg-[#384808] text-white shadow-xs'
                        : 'text-[#585828] hover:text-[#384808]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Date filter & sorting (brief 8.2) */}
            <div className="flex flex-wrap items-end gap-3 mb-6 text-xs">
              <div>
                <label htmlFor="req-date-from" className="block font-spartan font-bold uppercase tracking-wider text-[#384808] mb-1">Von</label>
                <input id="req-date-from" type="date" value={dateFrom} max={dateTo || undefined} onChange={(e) => setDateFrom(e.target.value)} className="px-3 py-2 rounded-xl border border-[#A09048]/35 bg-white text-[#242E05]" />
              </div>
              <div>
                <label htmlFor="req-date-to" className="block font-spartan font-bold uppercase tracking-wider text-[#384808] mb-1">Bis</label>
                <input id="req-date-to" type="date" value={dateTo} min={dateFrom || undefined} onChange={(e) => setDateTo(e.target.value)} className="px-3 py-2 rounded-xl border border-[#A09048]/35 bg-white text-[#242E05]" />
              </div>
              <div>
                <label htmlFor="req-sort" className="block font-spartan font-bold uppercase tracking-wider text-[#384808] mb-1">Sortierung</label>
                <select id="req-sort" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className="px-3 py-2 rounded-xl border border-[#A09048]/35 bg-white text-[#242E05] font-bold">
                  <option value="desc">Neueste zuerst</option>
                  <option value="asc">Älteste zuerst</option>
                </select>
              </div>
              {(dateFrom || dateTo) && (
                <button type="button" onClick={() => { setDateFrom(''); setDateTo(''); }} className="px-3 py-2 rounded-xl text-[#585828] hover:text-[#384808] underline cursor-pointer">
                  Zeitraum zurücksetzen
                </button>
              )}
              <span className="ml-auto text-[#585828]">{filteredRequests.length} Treffer</span>
            </div>

            {/* Inquiries Table */}
            <div className="overflow-x-auto rounded-2xl border border-[#A09048]/25">
              <table className="w-full text-left text-xs sm:text-sm font-body">
                <thead className="bg-[#F4F2E6] border-b border-[#A09048]/25 text-[#384808] font-spartan font-black uppercase text-[11px] tracking-wider">
                  <tr>
                    <th className="px-5 py-4">Datum</th>
                    <th className="px-5 py-4">Vermieter / Kontakt</th>
                    <th className="px-5 py-4 text-center">Flotte</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Preiseinwilligung</th>
                    <th className="px-5 py-4 text-right">Aktionen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 bg-white">
                  {filteredRequests.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center text-stone-400">
                        Keine Anfragen gefunden, die den Suchkriterien entsprechen.
                      </td>
                    </tr>
                  ) : (
                    filteredRequests.map((req) => {
                      const { contactName, phone, cleanNotes } = parseRequestContact(req);
                      return (
                        <tr
                          key={req.id}
                          onClick={() => openRequestDetails(req)}
                          className="hover:bg-[#F9F8F3] transition-colors cursor-pointer"
                        >
                          <td className="px-5 py-4 text-stone-500 whitespace-nowrap tabular-nums">
                            {req.created_at}
                          </td>
                          <td className="px-5 py-4">
                            <span className="font-bold text-[#242E05] block">{req.email}</span>
                            {(contactName || phone) && (
                              <div className="flex flex-wrap items-center gap-2 mt-1">
                                {contactName && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F4F2E6] text-[#384808] text-[11px] font-bold">
                                    <User size={11} className="text-[#889028]" />
                                    {contactName}
                                  </span>
                                )}
                                {phone && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-stone-100 text-[#585828] text-[11px] font-mono">
                                    <Phone size={11} className="text-[#889028]" />
                                    {phone}
                                  </span>
                                )}
                              </div>
                            )}
                            {cleanNotes && (
                              <span className="text-[11px] text-stone-400 block truncate max-w-sm mt-1">
                                Notiz: {cleanNotes}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-4 text-center">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#F4F2E6] border border-[#A09048]/30 font-spartan font-black text-xs text-[#384808] tabular-nums">
                              <Car size={13} className="text-[#A09048]" />
                              <span>{req.vehicle_count}</span>
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-block px-3 py-1 rounded-full text-xs font-spartan font-bold uppercase tracking-wider ${
                                req.status === 'neu'
                                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                  : req.status === 'in_bearbeitung'
                                  ? 'bg-blue-100 text-blue-900 border border-blue-300'
                                  : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                              }`}
                            >
                              {req.status === 'neu'
                                ? 'Neu'
                                : req.status === 'in_bearbeitung'
                                ? 'In Bearbeitung'
                                : 'Erledigt'}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-xs text-stone-500 max-w-xs truncate">
                            {req.price_consent_text}
                          </td>
                          <td className="px-5 py-4 text-right">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                openRequestDetails(req);
                              }}
                              className="px-3.5 py-1.5 text-xs font-spartan font-bold uppercase tracking-wider text-[#384808] hover:bg-[#F4F2E6] rounded-xl border border-[#A09048]/30 transition-colors cursor-pointer"
                            >
                              Details
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Request Detail Modal */}
          {selectedRequest && (() => {
            const selectedContact = parseRequestContact(selectedRequest);
            const closeAndAutoSave = () => {
              if ((tempNote || '').trim() !== selectedContact.cleanNotes.trim()) {
                saveLeadNote(selectedRequest, tempNote);
                showSaveNotice('Notiz gespeichert & Detailansicht geschlossen.');
              }
              setSelectedRequest(null);
            };
            return (
              <div className="fixed inset-0 bg-black/60 z-[70] flex items-center justify-center p-4 backdrop-blur-xs">
                <div className="bg-[#F4F2E6] rounded-[32px] p-6 sm:p-9 max-w-xl w-full max-h-[92vh] overflow-y-auto border-2 border-[#A09048] shadow-2xl space-y-5 animate-in zoom-in-95 duration-200">
                  <div className="flex items-start justify-between border-b border-[#A09048]/25 pb-4">
                    <div className="min-w-0 pr-3">
                      <span className="font-spartan font-black text-xs uppercase tracking-wider text-[#A09048] block mb-1">
                        ANFRAGE-DETAILS
                      </span>
                      <h3 className="font-spartan font-black text-lg sm:text-xl uppercase tracking-tight text-[#242E05] break-all">
                        {selectedRequest.email}
                      </h3>
                      <span className="text-xs text-stone-500 block mt-0.5">
                        Eingegangen am {selectedRequest.created_at} (ID: {selectedRequest.id})
                      </span>

                      {/* 1-Click Contact Actions */}
                      <div className="flex flex-wrap items-center gap-2 mt-3">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(selectedRequest.email);
                            showSaveNotice('E-Mail-Adresse in Zwischenablage kopiert.');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-stone-50 border border-[#A09048]/35 text-[11px] font-spartan font-bold uppercase text-[#242E05] cursor-pointer transition-colors"
                        >
                          <Copy size={12} className="text-[#889028]" />
                          <span>E-Mail kopieren</span>
                        </button>
                        <a
                          href={`mailto:${selectedRequest.email}?subject=${encodeURIComponent('Ihre Anfrage zu CVB-Office')}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#384808] hover:bg-[#242E05] text-white text-[11px] font-spartan font-bold uppercase transition-colors"
                        >
                          <Mail size={12} className="text-[#A09048]" />
                          <span>E-Mail senden</span>
                        </a>
                        {selectedContact.phone && (
                          <a
                            href={`tel:${selectedContact.phone.replace(/\s+/g, '')}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#A09048] hover:bg-[#8D7F3E] text-[#172002] text-[11px] font-spartan font-black uppercase transition-colors"
                          >
                            <Phone size={12} />
                            <span>Anrufen</span>
                          </a>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={closeAndAutoSave}
                      className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg cursor-pointer shrink-0"
                    >
                      <X size={20} />
                    </button>
                  </div>

                  <div className="space-y-4">
                    {/* Dedicated Customer Contact Info + Fleet Metrics */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="p-4 bg-white rounded-2xl border border-[#A09048]/30">
                        <span className="text-[11px] font-bold text-[#585828] uppercase tracking-wider block">
                          Ansprechpartner
                        </span>
                        <span className="font-spartan font-black text-base text-[#242E05] mt-1 block">
                          {selectedContact.contactName || 'Nicht angegeben'}
                        </span>
                      </div>

                      <div className="p-4 bg-white rounded-2xl border border-[#A09048]/30">
                        <span className="text-[11px] font-bold text-[#585828] uppercase tracking-wider block">
                          Telefonnummer
                        </span>
                        <span className="font-mono font-bold text-sm text-[#384808] mt-1 block">
                          {selectedContact.phone || 'Nicht angegeben'}
                        </span>
                      </div>

                      <div className="p-4 bg-white rounded-2xl border border-[#A09048]/30">
                        <span className="text-[11px] font-bold text-[#585828] uppercase tracking-wider block">
                          Flottengröße
                        </span>
                        <span className="font-spartan font-black text-2xl text-[#242E05] mt-1 block">
                          {selectedRequest.vehicle_count} Wohnmobile
                        </span>
                      </div>

                      <div className="p-4 bg-white rounded-2xl border border-[#A09048]/30">
                        <span className="text-[11px] font-bold text-[#585828] uppercase tracking-wider block">
                          Preismodell
                        </span>
                        <span className="font-spartan font-black text-lg text-[#384808] mt-1 block">
                          {(selectedRequest.price_monthly_net_at_signup || priceSettings.monthlyNet).toFixed(2)} € / Monat netto
                        </span>
                      </div>
                    </div>

                    {selectedRequest.email_sent === false && (
                      <div role="alert" className="mb-5 p-4 bg-red-50 border border-red-200 text-red-800 text-xs font-semibold rounded-2xl flex items-center gap-3">
                        <AlertTriangle size={18} className="shrink-0 text-red-600" />
                        <span>E-Mail nicht gesendet: Die Benachrichtigung zu dieser Anfrage konnte nicht verschickt werden. Die Anfrage ist trotzdem gespeichert.</span>
                      </div>
                    )}

                    <div>
                      <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1.5">
                        Bearbeitungsstatus
                      </label>
                      <select
                        value={selectedRequest.status}
                        onChange={(e) => {
                          const newStatus = e.target.value;
                          updateRequestStatus(selectedRequest.id, newStatus);
                          setSelectedRequest({ ...selectedRequest, status: newStatus });
                          showSaveNotice('Bearbeitungsstatus aktualisiert.');
                        }}
                        className="w-full px-4 py-3 rounded-2xl border border-[#A09048]/35 text-sm font-bold bg-white text-[#242E05] focus:outline-none focus:ring-2 focus:ring-[#384808]/20"
                      >
                        <option value="neu">Neu (Erfordert Kontaktaufnahme)</option>
                        <option value="in_bearbeitung">In Bearbeitung (Smarlps Zugang wird eingerichtet)</option>
                        <option value="erledigt">Erledigt (Zugangsdaten an Kunden übermittelt)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#585828] mb-1.5">
                        Bestätigter Preistext (Nachweis):
                      </label>
                      <div className="p-4 bg-white rounded-2xl border border-[#A09048]/30 text-xs text-[#585828] leading-relaxed italic">
                        „{selectedRequest.price_consent_text}“
                      </div>
                      <dl className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-[#585828]">
                        <div><dt className="inline font-bold">Preis bestätigt am: </dt><dd className="inline">{formatGermanDateTime(selectedRequest.price_consent_at || selectedRequest.created_at)}</dd></div>
                        <div><dt className="inline font-bold">Datenschutz bestätigt am: </dt><dd className="inline">{formatGermanDateTime(selectedRequest.privacy_consent_at || selectedRequest.created_at)}</dd></div>
                        <div><dt className="inline font-bold">Eingegangen am: </dt><dd className="inline">{formatGermanDateTime(selectedRequest.created_at)}</dd></div>
                        <div><dt className="inline font-bold">Preis zum Zeitpunkt: </dt><dd className="inline">{Number(selectedRequest.price_monthly_net_at_signup || 0).toFixed(2).replace('.', ',')} € / {Number(selectedRequest.price_yearly_net_at_signup || 0).toFixed(2).replace('.', ',')} € netto pro Fahrzeug</dd></div>
                      </dl>
                    </div>

                    <div>
                      <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1.5">
                        Interne Notiz (nur für Dich als Administrator)
                      </label>
                      <textarea
                        rows={3}
                        value={tempNote}
                        onChange={(e) => setTempNote(e.target.value)}
                        placeholder="z. B. Am 10.11. telefoniert. Möchte 5 Wohnmobile für 2026 einbinden..."
                        className="w-full px-4 py-3 rounded-2xl border border-[#A09048]/35 text-xs sm:text-sm text-[#242E05] bg-white focus:outline-none focus:ring-2 focus:ring-[#384808]/20"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const finalNote = saveLeadNote(selectedRequest, tempNote);
                          setSelectedRequest({ ...selectedRequest, notes: finalNote });
                          showSaveNotice('Interne Notiz erfolgreich gespeichert.');
                        }}
                        className="mt-2 px-4 py-2 bg-[#384808] hover:bg-[#242E05] text-white text-xs font-spartan font-bold uppercase tracking-wider rounded-xl transition-colors cursor-pointer"
                      >
                        Notiz speichern
                      </button>
                    </div>
                  </div>

                  <div className="flex justify-between items-center pt-5 border-t border-[#A09048]/25">
                    <button
                      onClick={async () => {
                        const confirmed = await showConfirmPopup({
                          title: 'Anfrage unwiderruflich löschen?',
                          message: `Möchtest Du die Anfrage von ${selectedRequest.email} wirklich endgültig löschen?`,
                          confirmText: 'Endgültig löschen',
                          danger: true,
                        });
                        if (confirmed) {
                          deleteRequest(selectedRequest.id);
                          setSelectedRequest(null);
                          showSaveNotice('Anfrage gelöscht.');
                        }
                      }}
                      className="text-red-600 hover:text-red-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 size={15} />
                      <span>Anfrage löschen</span>
                    </button>

                    <button
                      onClick={closeAndAutoSave}
                      className="px-5 py-2.5 bg-[#242E05] hover:bg-[#384808] text-white rounded-2xl text-xs font-spartan font-bold uppercase tracking-wider transition-colors cursor-pointer shadow-sm"
                    >
                      Speichern &amp; Schließen
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </main>
      )}

      {/* =========================================================================
          4. TAB 3: CONTENT MANAGEMENT (LIVE HOMEPAGE FLOW + INLINE CONTROLS)
         ========================================================================= */}
      {activeTab === 'content' && (
        <div className="w-full flex-1 flex flex-col relative animate-in fade-in duration-200">
          {/* Full Continuous Homepage View */}
          <div className="w-full bg-white relative">
            {homepageSections.map((sec) => (
              <div
                key={sec.id}
                id={sec.anchorId}
                className="relative group transition-all"
              >
                {/* Floating Edit Button: Always clickable above section preview */}
                <div
                  className={`absolute pointer-events-auto ${
                    sec.id === 'section-header'
                      ? 'top-2 right-4 sm:top-2.5 sm:right-8 z-[60]'
                      : 'top-4 right-4 sm:top-5 sm:right-8 z-40'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setEditingSection(sec.id)}
                    className="inline-flex items-center gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full bg-[#242E05]/95 hover:bg-[#384808] text-white hover:text-[#F4F2E6] border border-[#A09048] shadow-2xl backdrop-blur-md font-spartan font-black text-[11px] sm:text-xs uppercase tracking-wider transition-all duration-200 hover:scale-105 cursor-pointer group/btn"
                    title={`${sec.label} bearbeiten`}
                  >
                    <span className="w-5 h-5 rounded-full bg-[#889028] text-white flex items-center justify-center shrink-0 shadow-xs">
                      {sec.icon ? <sec.icon size={11} strokeWidth={2.5} /> : <FileEdit size={11} />}
                    </span>
                    <span>Bearbeiten</span>
                  </button>
                </div>

                {/* The Real Homepage Component Rendered With Isolated Stacking Context */}
                <div className={`relative z-0 ${sec.id === 'section-header' ? '[&>header]:!static [&>header]:!z-10 [&>div]:!z-10' : ''}`}>
                  {sec.component}
                </div>
              </div>
            ))}
          </div>

          {/* Slide-out Edit Drawer For The Selected Section */}
          {editingSection && (
            <div
              onClick={(e) => {
                if (e.target === e.currentTarget) handleCloseDrawer();
              }}
              className="fixed inset-0 z-[70] flex justify-end bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
            >
              <div className="w-full max-w-2xl bg-[#F4F2E6] h-full shadow-2xl flex flex-col border-l-2 border-[#A09048] animate-in slide-in-from-right duration-300">
                {/* Drawer Header with Update and Close Actions */}
                <div className="p-6 bg-[#242E05] text-white flex items-center justify-between border-b border-[#A09048]/30">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      {(() => {
                        const sec = homepageSections.find((s) => s.id === editingSection);
                        const SecIcon = sec?.icon || Sparkles;
                        return (
                          <span className="w-5 h-5 rounded-full bg-[#889028] text-white flex items-center justify-center shrink-0 shadow-xs">
                            <SecIcon size={12} strokeWidth={2.5} />
                          </span>
                        );
                      })()}
                      <span className="font-spartan font-black text-xs uppercase tracking-wider text-[#A09048]">
                        SEKTION BEARBEITEN
                      </span>
                    </div>
                    <h3 className="font-spartan font-black text-xl uppercase tracking-tight text-white">
                      {homepageSections.find((s) => s.id === editingSection)?.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const sec = homepageSections.find((s) => s.id === editingSection);
                        handleUpdateAndApply(sec ? sec.label : 'Sektion');
                      }}
                      className="px-3.5 py-1.5 bg-[#A09048] hover:bg-[#8D7F3E] text-[#172002] rounded-xl text-xs font-spartan font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-sm transition-all"
                      title="Änderungen jetzt anwenden"
                    >
                      <Check size={13} strokeWidth={3} />
                      <span>Aktualisieren</span>
                    </button>
                    <button
                      onClick={handleCloseDrawer}
                      className="p-2 text-stone-400 hover:text-white rounded-xl transition-colors cursor-pointer"
                    >
                      <X size={20} />
                    </button>
                  </div>
                </div>

                {/* Drawer Form Body */}
                <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6">
                  {/* NAVBAR & TOP SLIDING TICKER BAR */}
                  {editingSection === 'section-header' && (
                    <div className="space-y-6">
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-[#A09048]/20">
                          <div>
                            <span className="font-spartan font-black text-sm uppercase text-[#242E05] block">
                              Top Sliding Bar (Laufband-Ankündigung)
                            </span>
                            <span className="text-xs text-[#585828]">
                              Schlankes goldenes Laufband oberhalb der Navigationsleiste
                            </span>
                          </div>
                          <label className="relative inline-flex items-center cursor-pointer">
                            <input
                              type="checkbox"
                              checked={contentDraft.tickerVisible !== false}
                              onChange={(e) => setContentDraft({ ...contentDraft, tickerVisible: e.target.checked })}
                              className="sr-only peer"
                            />
                            <div className="w-11 h-6 bg-stone-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#384808]"></div>
                          </label>
                        </div>

                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05]">
                              Laufband-Texte (Nachrichten im Ticker)
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                const currentItems = contentDraft.tickerItems || [
                                  'OFFIZIELLES DIGITALES VERMIET-OFFICE DES CARAVAN-VERMIETER-BUND (CVB)',
                                  '14 TAGE VOLLSTÄNDIG KOSTENLOS TESTEN',
                                  'NUR {monatspreis} € NETTO PRO FAHRZEUG & MONAT',
                                  'TECHNOLOGIEPARTNER: SMARLPS',
                                ];
                                setContentDraft({
                                  ...contentDraft,
                                  tickerItems: [...currentItems, 'NEUE ANKÜNDIGUNG EINGEBEN'],
                                });
                              }}
                              className="text-xs font-spartan font-bold uppercase tracking-wider text-[#384808] hover:text-[#A09048] flex items-center gap-1 cursor-pointer"
                            >
                              + Text hinzufügen
                            </button>
                          </div>

                          {(contentDraft.tickerItems || [
                            'OFFIZIELLES DIGITALES VERMIET-OFFICE DES CARAVAN-VERMIETER-BUND (CVB)',
                            '14 TAGE VOLLSTÄNDIG KOSTENLOS TESTEN',
                            'NUR {monatspreis} € NETTO PRO FAHRZEUG & MONAT',
                            'TECHNOLOGIEPARTNER: SMARLPS',
                          ]).map((item, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-[#A09048] w-6 shrink-0">
                                {idx + 1}.
                              </span>
                              <input
                                type="text"
                                value={item}
                                onChange={(e) => {
                                  const list = [...(contentDraft.tickerItems || [
                                    'OFFIZIELLES DIGITALES VERMIET-OFFICE DES CARAVAN-VERMIETER-BUND (CVB)',
                                    '14 TAGE VOLLSTÄNDIG KOSTENLOS TESTEN',
                                    'NUR {monatspreis} € NETTO PRO FAHRZEUG & MONAT',
                                    'TECHNOLOGIEPARTNER: SMARLPS',
                                  ])];
                                  list[idx] = e.target.value;
                                  setContentDraft({ ...contentDraft, tickerItems: list });
                                }}
                                className="flex-1 px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold text-[#242E05] bg-white focus:outline-none focus:border-[#384808]"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  const list = [...(contentDraft.tickerItems || [
                                    'OFFIZIELLES DIGITALES VERMIET-OFFICE DES CARAVAN-VERMIETER-BUND (CVB)',
                                    '14 TAGE VOLLSTÄNDIG KOSTENLOS TESTEN',
                                    'NUR {monatspreis} € NETTO PRO FAHRZEUG & MONAT',
                                    'TECHNOLOGIEPARTNER: SMARLPS',
                                  ])];
                                  if (list.length > 1) {
                                    const confirmed = await showConfirmPopup({
                                      title: 'Nachricht löschen?',
                                      message: `Nachricht ${idx + 1} wird aus dem Laufband entfernt, sobald Du speicherst.`,
                                      confirmText: 'Löschen',
                                      danger: true,
                                    });
                                    if (!confirmed) return;
                                    list.splice(idx, 1);
                                    setContentDraft({ ...contentDraft, tickerItems: list });
                                  } else {
                                    await showAlertPopup({
                                      title: 'Löschen nicht möglich',
                                      message: 'Mindestens eine Nachricht muss im Laufband verbleiben.',
                                    });
                                  }
                                }}
                                className="p-2 text-stone-400 hover:text-red-600 rounded-lg cursor-pointer"
                                title="Nachricht entfernen"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          ))}
                        </div>
                        <span className="text-[11px] text-[#585828] block">{PRICE_PLACEHOLDER_HELP}</span>
                      </div>

                      {/* Header Logo Upload */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-sm uppercase text-[#242E05] block pb-2 border-b border-[#A09048]/20">
                          Header Logo &amp; Markenbild
                        </span>
                        <ImageUploadField
                          label="Offizielles CVB-Logo"
                          helperText="Transparentes PNG oder SVG (z.B. cvb_office_logo.png)"
                          value={contentDraft.headerLogo || '/images/cvb_office_logo.png'}
                          onChange={(newImg) => setContentDraft({ ...contentDraft, headerLogo: newImg })}
                          altValue={contentDraft.headerLogoAlt || 'CVB-Office Logo'}
                          onAltChange={(newAlt) => setContentDraft({ ...contentDraft, headerLogoAlt: newAlt })}
                          altPlaceholder="CVB-Office Logo"
                        />
                      </div>

                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-sm uppercase text-[#242E05] block pb-2 border-b border-[#A09048]/20">
                          Navbar Buttons &amp; Verlinkungen
                        </span>

                        <div>
                          <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1.5">
                            Button-Text für Testphase (Pill Button)
                          </label>
                          <input
                            type="text"
                            value={contentDraft.navCtaText || '14 Tage kostenlos testen'}
                            onChange={(e) => setContentDraft({ ...contentDraft, navCtaText: e.target.value })}
                            className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-xs font-bold text-[#242E05] bg-white"
                          />
                        </div>

                        <div>
                          <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1.5">
                            Smarlps Testphase Ziel-URL (Trial Link)
                          </label>
                          <input
                            type="url"
                            value={settingsDraft.trialLink}
                            onChange={(e) => setSettingsDraft({ ...settingsDraft, trialLink: e.target.value })}
                            className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-xs font-mono bg-white"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* HERO */}
                  {editingSection === 'section-hero' && (
                    <div className="space-y-5">
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Titelzeilen &amp; Hauptkicker
                        </span>
                        <div>
                          <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1">
                            Vertrauenszeile (Kicker über dem Titel)
                          </label>
                          <input
                            type="text"
                            value={contentDraft.trustLine || ''}
                            onChange={(e) => setContentDraft({ ...contentDraft, trustLine: e.target.value })}
                            className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-[#242E05] bg-white"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1">
                              Titel Präfix
                            </label>
                            <input
                              type="text"
                              value={contentDraft.heroTitlePrefix || ''}
                              onChange={(e) => setContentDraft({ ...contentDraft, heroTitlePrefix: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-spartan font-bold text-[#242E05] bg-white"
                            />
                          </div>
                          <div>
                            <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1">
                              Titel Highlight (Gold)
                            </label>
                            <input
                              type="text"
                              value={contentDraft.heroTitleHighlight || ''}
                              onChange={(e) => setContentDraft({ ...contentDraft, heroTitleHighlight: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-spartan font-bold text-[#A09048] bg-white"
                            />
                          </div>
                          <div>
                            <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1">
                              Titel Suffix
                            </label>
                            <input
                              type="text"
                              value={contentDraft.heroTitleSuffix || ''}
                              onChange={(e) => setContentDraft({ ...contentDraft, heroTitleSuffix: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-spartan font-bold text-[#242E05] bg-white"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1">
                            Einführungstext (Subheadline)
                          </label>
                          <textarea
                            rows={3}
                            value={contentDraft.heroText || ''}
                            onChange={(e) => setContentDraft({ ...contentDraft, heroText: e.target.value })}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-xs font-body text-[#242E05] bg-white leading-relaxed"
                          />
                        </div>
                      </div>

                      {/* Hero Image & Alt Text with ImageUploadField */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-3">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Hero Hauptbild &amp; SEO Alt-Text
                        </span>
                        <ImageUploadField
                          label="Hero Hintergrundbild"
                          helperText="Empfohlen: Hochwertiges Foto (z.B. 1920×1080 px oder PNG/JPG/WebP)"
                          value={contentDraft.heroImage || ''}
                          onChange={(newImg) => setContentDraft({ ...contentDraft, heroImage: newImg })}
                          altValue={contentDraft.heroImageAlt || ''}
                          onAltChange={(newAlt) => setContentDraft({ ...contentDraft, heroImageAlt: newAlt })}
                          altPlaceholder="z.B. Luxus Wohnmobil Übergabe in den Alpen"
                        />
                      </div>

                      {/* 3 Check Badges */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-3">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          3 Feature-Badges unter dem Intro
                        </span>
                        {(contentDraft.heroBadges || [
                          'Website-Buchungswidget',
                          'Digitale Verträge als PDF',
                          'Vorab-Einweisung per QR & Video',
                        ]).map((badge, bIdx) => (
                          <div key={bIdx} className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-[#384808] text-white font-spartan font-black text-xs flex items-center justify-center shrink-0">
                              ✓
                            </span>
                            <input
                              type="text"
                              value={badge}
                              onChange={(e) => {
                                const list = [...(contentDraft.heroBadges || [
                                  'Website-Buchungswidget',
                                  'Digitale Verträge als PDF',
                                  'Vorab-Einweisung per QR & Video',
                                ])];
                                list[bIdx] = e.target.value;
                                setContentDraft({ ...contentDraft, heroBadges: list });
                              }}
                              className="flex-1 px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-semibold text-[#242E05] bg-white"
                            />
                          </div>
                        ))}
                      </div>

                      {/* CTAs */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-3">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Buttons &amp; Call-to-Action
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1">
                              Haupt-Button (Primary CTA)
                            </label>
                            <input
                              type="text"
                              value={contentDraft.heroCtaPrimary || 'CVB-Office buchen'}
                              onChange={(e) => setContentDraft({ ...contentDraft, heroCtaPrimary: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold text-[#242E05] bg-white"
                            />
                          </div>
                          <div>
                            <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1">
                              Zweit-Button (Secondary CTA)
                            </label>
                            <input
                              type="text"
                              value={contentDraft.heroCtaSecondary || '14 Tage kostenlos testen'}
                              onChange={(e) => setContentDraft({ ...contentDraft, heroCtaSecondary: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold text-[#242E05] bg-white"
                            />
                          </div>
                        </div>
                      </div>

                      {/* 4 Trust Items */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-3">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          4 Sicherheits- &amp; Vertrauenspunkte (Trust Bar)
                        </span>
                        {(contentDraft.heroTrustItems || [
                          { title: 'Ein Angebot des CVB', subtitle: 'Caravan-Vermieter-Bund · über 1.000 betreute Fahrzeuge' },
                          { title: 'Technologiepartner Smarlps', subtitle: 'Die Software hinter CVB-Office' },
                          { title: 'Digitale Verträge', subtitle: 'Speziell für Reisemobil- & Caravan-Vermietung' },
                          { title: 'Offizieller CVB-Standard', subtitle: 'Entwickelt von Vermietern für Vermieter' },
                        ]).map((item, tIdx) => (
                          <div key={tIdx} className="p-3 bg-[#F9F8F3] rounded-xl border border-stone-200 space-y-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-[#A09048] w-6 shrink-0">
                                0{tIdx + 1}.
                              </span>
                              <input
                                type="text"
                                value={item.title}
                                onChange={(e) => {
                                  const list = [...(contentDraft.heroTrustItems || [
                                    { title: 'Ein Angebot des CVB', subtitle: 'Caravan-Vermieter-Bund · über 1.000 betreute Fahrzeuge' },
                                    { title: 'Technologiepartner Smarlps', subtitle: 'Die Software hinter CVB-Office' },
                                    { title: 'Digitale Verträge', subtitle: 'Speziell für Reisemobil- & Caravan-Vermietung' },
                                    { title: 'Offizieller CVB-Standard', subtitle: 'Entwickelt von Vermietern für Vermieter' },
                                  ])];
                                  list[tIdx] = { ...list[tIdx], title: e.target.value };
                                  setContentDraft({ ...contentDraft, heroTrustItems: list });
                                }}
                                placeholder="Titel"
                                className="flex-1 px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-bold text-[#242E05] bg-white"
                              />
                            </div>
                            <input
                              type="text"
                              value={item.subtitle}
                              onChange={(e) => {
                                const list = [...(contentDraft.heroTrustItems || [
                                  { title: 'Ein Angebot des CVB', subtitle: 'Caravan-Vermieter-Bund · über 1.000 betreute Fahrzeuge' },
                                  { title: 'Technologiepartner Smarlps', subtitle: 'Die Software hinter CVB-Office' },
                                  { title: 'Digitale Verträge', subtitle: 'Speziell für Reisemobil- & Caravan-Vermietung' },
                                  { title: 'Offizieller CVB-Standard', subtitle: 'Entwickelt von Vermietern für Vermieter' },
                                ])];
                                list[tIdx] = { ...list[tIdx], subtitle: e.target.value };
                                setContentDraft({ ...contentDraft, heroTrustItems: list });
                              }}
                              placeholder="Untertitel / Beschreibung"
                              className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs text-[#585828] bg-white"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* PROBLEM & SOLUTION */}
                  {editingSection === 'section-problem' && (
                    <div className="space-y-5">
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Kopfbereich &amp; Texte
                        </span>
                        <div>
                          <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1">
                            Sektions-Tag
                          </label>
                          <input
                            type="text"
                            value={contentDraft.problemTag || 'HERAUSFORDERUNG & LÖSUNG'}
                            onChange={(e) => setContentDraft({ ...contentDraft, problemTag: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold text-[#242E05] bg-white"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1">
                              Hauptüberschrift Zeile 1
                            </label>
                            <input
                              type="text"
                              value={contentDraft.problemHeadline || 'Vermietung kostet Zeit.'}
                              onChange={(e) => setContentDraft({ ...contentDraft, problemHeadline: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-spartan font-black uppercase text-[#242E05] bg-white"
                            />
                          </div>
                          <div>
                            <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1">
                              Unterzeile (Gold)
                            </label>
                            <input
                              type="text"
                              value={contentDraft.problemSubheadline || 'CVB-Office gibt sie Dir zurück.'}
                              onChange={(e) => setContentDraft({ ...contentDraft, problemSubheadline: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-spartan font-black uppercase text-[#889028] bg-white"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1">
                            Einführungstext (Rechte Spalte)
                          </label>
                          <textarea
                            rows={3}
                            value={contentDraft.problemIntro || ''}
                            onChange={(e) => setContentDraft({ ...contentDraft, problemIntro: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-[#585828] bg-white leading-relaxed"
                          />
                        </div>
                      </div>

                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Spalten-Titel
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-red-600 mb-1">
                              Linke Spalte (Problem)
                            </label>
                            <input
                              type="text"
                              value={contentDraft.problemColLeft || 'BISHERIGE VERMIETPRAXIS'}
                              onChange={(e) => setContentDraft({ ...contentDraft, problemColLeft: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold text-[#242E05] bg-white"
                            />
                          </div>
                          <div>
                            <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#889028] mb-1">
                              Rechte Spalte (Lösung)
                            </label>
                            <input
                              type="text"
                              value={contentDraft.problemColRight || 'MIT DEM CVB-OFFICE'}
                              onChange={(e) => setContentDraft({ ...contentDraft, problemColRight: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold text-[#242E05] bg-white"
                            />
                          </div>
                        </div>
                      </div>

                      {/* 1-to-1 Problem & Solution Items */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-3">
                        <div className="flex items-center justify-between pb-2 border-b border-[#A09048]/20">
                          <span className="font-spartan font-black text-xs uppercase text-[#384808]">
                            1-zu-1 Problem &amp; Lösungs-Paare ({(contentDraft.problems || []).length} Paare)
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const p = [...(contentDraft.problems || [])];
                              const s = [...(contentDraft.solutions || [])];
                              p.push('Neues Praxisproblem eingeben');
                              s.push('Passende digitale CVB-Lösung eingeben');
                              setContentDraft({ ...contentDraft, problems: p, solutions: s });
                            }}
                            className="text-xs font-spartan font-bold uppercase text-[#384808] hover:text-[#A09048] flex items-center gap-1 cursor-pointer"
                          >
                            + Paar hinzufügen
                          </button>
                        </div>

                        {(contentDraft.problems || []).map((prob, idx) => (
                          <div key={idx} className="p-3 bg-[#F9F8F3] rounded-xl border border-stone-200 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-xs font-bold text-[#A09048]">Paar {idx + 1}</span>
                              <button
                                type="button"
                                onClick={async () => {
                                  const p = [...(contentDraft.problems || [])];
                                  const s = [...(contentDraft.solutions || [])];
                                  if (p.length > 1) {
                                    const confirmed = await showConfirmPopup({
                                      title: 'Paar löschen?',
                                      message: `Problem-Lösungs-Paar ${idx + 1} wird entfernt, sobald Du speicherst.`,
                                      confirmText: 'Löschen',
                                      danger: true,
                                    });
                                    if (!confirmed) return;
                                    p.splice(idx, 1);
                                    s.splice(idx, 1);
                                    setContentDraft({ ...contentDraft, problems: p, solutions: s });
                                  } else {
                                    await showAlertPopup({
                                      title: 'Löschen nicht möglich',
                                      message: 'Mindestens ein Problem-Lösungs-Paar muss erhalten bleiben.',
                                    });
                                  }
                                }}
                                className="text-stone-400 hover:text-red-600 p-1 cursor-pointer"
                                title="Paar entfernen"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-red-600 mb-0.5">Problem (Rot):</label>
                              <input
                                type="text"
                                value={prob}
                                onChange={(e) => {
                                  const p = [...(contentDraft.problems || [])];
                                  p[idx] = e.target.value;
                                  setContentDraft({ ...contentDraft, problems: p });
                                }}
                                className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs bg-white text-[#585828]"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-[#384808] mb-0.5">Lösung (Grün):</label>
                              <input
                                type="text"
                                value={(contentDraft.solutions || [])[idx] || ''}
                                onChange={(e) => {
                                  const s = [...(contentDraft.solutions || [])];
                                  s[idx] = e.target.value;
                                  setContentDraft({ ...contentDraft, solutions: s });
                                }}
                                className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs bg-white text-[#242E05] font-semibold"
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Bottom Note & CTA */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-3">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Abschlusszeile &amp; Button
                        </span>
                        <div>
                          <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1">
                            Hinweistext unten
                          </label>
                          <input
                            type="text"
                            value={contentDraft.problemBottomNote || 'Alle Abläufe von der ersten Anfrage bis zur Übergabe in einem zentralen System.'}
                            onChange={(e) => setContentDraft({ ...contentDraft, problemBottomNote: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-[#242E05] bg-white"
                          />
                        </div>
                        <div>
                          <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1">
                            Button-Text
                          </label>
                          <input
                            type="text"
                            value={contentDraft.problemBottomCta || 'Jetzt umsteigen'}
                            onChange={(e) => setContentDraft({ ...contentDraft, problemBottomCta: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold text-[#242E05] bg-white"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* FEATURES */}
                  {editingSection === 'section-features' && (
                    <div className="space-y-5">
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Kopfbereich &amp; Texte
                        </span>
                        <div>
                          <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1">
                            Sektions-Tag
                          </label>
                          <input
                            type="text"
                            value={contentDraft.featuresTag || 'HAUPTFUNKTIONEN & SYSTEM'}
                            onChange={(e) => setContentDraft({ ...contentDraft, featuresTag: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold text-[#242E05] bg-white"
                          />
                        </div>
                        <div>
                          <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1">
                            Hauptüberschrift
                          </label>
                          <input
                            type="text"
                            value={contentDraft.featuresHeadline || 'DIE KOMPLETTLÖSUNG FÜR VERMIETER IM BUND.'}
                            onChange={(e) => setContentDraft({ ...contentDraft, featuresHeadline: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-spartan font-black uppercase text-[#242E05] bg-white"
                          />
                        </div>
                        <div>
                          <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1">
                            Einführungstext
                          </label>
                          <textarea
                            rows={3}
                            value={contentDraft.featuresIntro || ''}
                            onChange={(e) => setContentDraft({ ...contentDraft, featuresIntro: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-[#585828] bg-white leading-relaxed"
                          />
                        </div>
                        <div>
                          <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#242E05] mb-1">
                            CTA-Button Text
                          </label>
                          <input
                            type="text"
                            value={contentDraft.featuresCta || 'CVB-Office buchen'}
                            onChange={(e) => setContentDraft({ ...contentDraft, featuresCta: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold text-[#242E05] bg-white"
                          />
                        </div>
                      </div>

                      {/* 3 Spotlight Photo Cards */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          3 Spotlight Fotokarten (Obere Reihe)
                        </span>
                        {(contentDraft.featuresSpotlightModules || [
                          { num: '1', title: 'Flotten-Cockpit', desc: 'Alle Buchungen, Termine und Fahrzeugzustände in Echtzeit an einem zentralen Ort.', image: '/images/luxury_cockpit_tablet.jpg', imageAlt: 'Flotten-Cockpit Übersicht' },
                          { num: '2', title: 'Digitaler Vertrag', desc: 'Mietverträge papierlos und direkt digital unterschreiben, als PDF abgelegt.', image: '/images/hero_motorhome_handover.jpg', imageAlt: 'Schlüsselübergabe' },
                          { num: '3', title: 'Online-Buchungswidget', desc: 'Live-Verfügbarkeiten und Direktanfragen auf Deiner eigenen Website.', image: '/images/camper_digital_cockpit.jpg', imageAlt: 'Buchungskalender' },
                        ]).map((mod, mIdx) => (
                          <div key={mIdx} className="p-4 bg-[#F9F8F3] rounded-xl border border-stone-200 space-y-3">
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-full bg-[#384808] text-white font-spartan font-black text-xs flex items-center justify-center shrink-0">
                                {mIdx + 1}
                              </span>
                              <input
                                type="text"
                                value={mod.title}
                                onChange={(e) => {
                                  const list = [...(contentDraft.featuresSpotlightModules || [
                                    { num: '1', title: 'Flotten-Cockpit', desc: 'Alle Buchungen, Termine und Fahrzeugzustände in Echtzeit an einem zentralen Ort.', image: '/images/luxury_cockpit_tablet.jpg', imageAlt: 'Flotten-Cockpit Übersicht' },
                                    { num: '2', title: 'Digitaler Vertrag', desc: 'Mietverträge papierlos und direkt digital unterschreiben, als PDF abgelegt.', image: '/images/hero_motorhome_handover.jpg', imageAlt: 'Schlüsselübergabe' },
                                    { num: '3', title: 'Online-Buchungswidget', desc: 'Live-Verfügbarkeiten und Direktanfragen auf Deiner eigenen Website.', image: '/images/camper_digital_cockpit.jpg', imageAlt: 'Buchungskalender' },
                                  ])];
                                  list[mIdx] = { ...list[mIdx], title: e.target.value };
                                  setContentDraft({ ...contentDraft, featuresSpotlightModules: list });
                                }}
                                className="flex-1 px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-spartan font-bold text-[#242E05] bg-white"
                              />
                            </div>
                            <textarea
                              rows={2}
                              value={mod.desc}
                              onChange={(e) => {
                                const list = [...(contentDraft.featuresSpotlightModules || [
                                  { num: '1', title: 'Flotten-Cockpit', desc: 'Alle Buchungen, Termine und Fahrzeugzustände in Echtzeit an einem zentralen Ort.', image: '/images/luxury_cockpit_tablet.jpg', imageAlt: 'Flotten-Cockpit Übersicht' },
                                  { num: '2', title: 'Digitaler Vertrag', desc: 'Mietverträge papierlos und direkt digital unterschreiben, als PDF abgelegt.', image: '/images/hero_motorhome_handover.jpg', imageAlt: 'Schlüsselübergabe' },
                                  { num: '3', title: 'Online-Buchungswidget', desc: 'Live-Verfügbarkeiten und Direktanfragen auf Deiner eigenen Website.', image: '/images/camper_digital_cockpit.jpg', imageAlt: 'Buchungskalender' },
                                ])];
                                list[mIdx] = { ...list[mIdx], desc: e.target.value };
                                setContentDraft({ ...contentDraft, featuresSpotlightModules: list });
                              }}
                              className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs text-[#585828] bg-white"
                            />
                            <ImageUploadField
                              label={`Modul ${mIdx + 1} Bild`}
                              helperText="Drag & Drop oder Datei auswählen"
                              value={mod.image || ''}
                              onChange={(newImg) => {
                                const list = [...(contentDraft.featuresSpotlightModules || [
                                  { num: '1', title: 'Flotten-Cockpit', desc: 'Alle Buchungen, Termine und Fahrzeugzustände in Echtzeit an einem zentralen Ort.', image: '/images/luxury_cockpit_tablet.jpg', imageAlt: 'Flotten-Cockpit Übersicht' },
                                  { num: '2', title: 'Digitaler Vertrag', desc: 'Mietverträge papierlos und direkt digital unterschreiben, als PDF abgelegt.', image: '/images/hero_motorhome_handover.jpg', imageAlt: 'Schlüsselübergabe' },
                                  { num: '3', title: 'Online-Buchungswidget', desc: 'Live-Verfügbarkeiten und Direktanfragen auf Deiner eigenen Website.', image: '/images/camper_digital_cockpit.jpg', imageAlt: 'Buchungskalender' },
                                ])];
                                list[mIdx] = { ...list[mIdx], image: newImg };
                                setContentDraft({ ...contentDraft, featuresSpotlightModules: list });
                              }}
                              altValue={mod.imageAlt || ''}
                              onAltChange={(newAlt) => {
                                const list = [...(contentDraft.featuresSpotlightModules || [
                                  { num: '1', title: 'Flotten-Cockpit', desc: 'Alle Buchungen, Termine und Fahrzeugzustände in Echtzeit an einem zentralen Ort.', image: '/images/luxury_cockpit_tablet.jpg', imageAlt: 'Flotten-Cockpit Übersicht' },
                                  { num: '2', title: 'Digitaler Vertrag', desc: 'Mietverträge papierlos und direkt digital unterschreiben, als PDF abgelegt.', image: '/images/hero_motorhome_handover.jpg', imageAlt: 'Schlüsselübergabe' },
                                  { num: '3', title: 'Online-Buchungswidget', desc: 'Live-Verfügbarkeiten und Direktanfragen auf Deiner eigenen Website.', image: '/images/camper_digital_cockpit.jpg', imageAlt: 'Buchungskalender' },
                                ])];
                                list[mIdx] = { ...list[mIdx], imageAlt: newAlt };
                                setContentDraft({ ...contentDraft, featuresSpotlightModules: list });
                              }}
                              altPlaceholder={`Alt-Text für Modul ${mIdx + 1}`}
                            />
                          </div>
                        ))}
                      </div>

                      {/* Carousel Features */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-[#A09048]/20">
                          <span className="font-spartan font-black text-xs uppercase text-[#384808]">
                            Karussell Systemkarten ({featuresDraft.length} Karten)
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setFeaturesDraft((prev) => [
                                ...prev,
                                {
                                  id: `f_${Date.now()}`,
                                  title: 'Neue Funktion',
                                  text: 'Beschreibung dieser Systemfunktion hier eingeben.',
                                  icon: 'Sparkles',
                                  visible: true,
                                  sort_order: prev.length + 1,
                                },
                              ]);
                            }}
                            className="text-xs font-spartan font-bold uppercase text-[#384808] hover:text-[#A09048] flex items-center gap-1 cursor-pointer"
                          >
                            + Karte hinzufügen
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                          <div>
                            <label className="block text-[11px] font-bold text-[#242E05] mb-1">Karussell Tag</label>
                            <input
                              type="text"
                              value={contentDraft.featuresCarouselTag || 'WEITERE SYSTEMLEISTUNGEN'}
                              onChange={(e) => setContentDraft({ ...contentDraft, featuresCarouselTag: e.target.value })}
                              className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-bold bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-[#242E05] mb-1">Karussell Titel</label>
                            <input
                              type="text"
                              value={contentDraft.featuresCarouselHeadline || 'ALLE SYSTEMFUNKTIONEN IM ÜBERBLICK.'}
                              onChange={(e) => setContentDraft({ ...contentDraft, featuresCarouselHeadline: e.target.value })}
                              className="w-full px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-bold bg-white"
                            />
                          </div>
                        </div>

                        <div className="space-y-3">
                          {featuresDraft.map((feat, fIdx) => (
                            <div key={feat.id} className="p-3 bg-[#F9F8F3] rounded-xl border border-stone-200 space-y-2">
                              <div className="flex items-center justify-between gap-1.5">
                                <input
                                  type="text"
                                  value={feat.title}
                                  onChange={(e) => {
                                    const next = [...featuresDraft];
                                    next[fIdx] = { ...next[fIdx], title: e.target.value };
                                    setFeaturesDraft(next);
                                  }}
                                  className="w-full px-2.5 py-1 text-xs font-spartan font-bold text-[#242E05] border border-stone-300 rounded bg-white"
                                />
                                <ListItemControls
                                  index={fIdx}
                                  count={featuresDraft.length}
                                  itemLabel="Karte"
                                  onMove={(dir) => setFeaturesDraft(moveItem(featuresDraft, fIdx, dir))}
                                  visible={feat.visible !== false}
                                  onToggle={() => {
                                    const next = [...featuresDraft];
                                    next[fIdx] = { ...next[fIdx], visible: next[fIdx].visible === false };
                                    setFeaturesDraft(next);
                                  }}
                                  onDelete={() => setFeaturesDraft(featuresDraft.filter((item) => item.id !== feat.id))}
                                />
                              </div>
                              <textarea
                                rows={2}
                                value={feat.text}
                                onChange={(e) => {
                                  const next = [...featuresDraft];
                                  next[fIdx] = { ...next[fIdx], text: e.target.value };
                                  setFeaturesDraft(next);
                                }}
                                className="w-full px-2.5 py-1 text-xs text-[#585828] border border-stone-300 rounded bg-white"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 2 BAUSTEINE */}
                  {editingSection === 'section-blocks' && (
                    <div className="space-y-5">
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Sektions-Kopf
                        </span>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Sektions-Tag</label>
                          <input
                            type="text"
                            value={contentDraft.blocksTag || 'DIE ZWEI BAUSTEINE'}
                            onChange={(e) => setContentDraft({ ...contentDraft, blocksTag: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Hauptüberschrift</label>
                          <input
                            type="text"
                            value={contentDraft.blocksHeadline || 'Digitale Vorab-Einweisung & zentrales Vermiet-Cockpit.'}
                            onChange={(e) => setContentDraft({ ...contentDraft, blocksHeadline: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-spartan font-black uppercase bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Einführungstext</label>
                          <textarea
                            rows={3}
                            value={contentDraft.blocksIntro || ''}
                            onChange={(e) => setContentDraft({ ...contentDraft, blocksIntro: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-[#585828] bg-white leading-relaxed"
                          />
                        </div>
                      </div>

                      {/* BAUSTEIN A */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          BAUSTEIN A: FÜR DEINE MIETER (Vorab-Einweisung)
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Tag Baustein A</label>
                            <input
                              type="text"
                              value={contentDraft.blockATag || 'FÜR DEINE MIETER'}
                              onChange={(e) => setContentDraft({ ...contentDraft, blockATag: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Bild-Badge unten</label>
                            <input
                              type="text"
                              value={contentDraft.blockABadge || 'Vorab per Smartphone & QR-Code'}
                              onChange={(e) => setContentDraft({ ...contentDraft, blockABadge: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Titel Baustein A</label>
                          <input
                            type="text"
                            value={contentDraft.blockATitle || ''}
                            onChange={(e) => setContentDraft({ ...contentDraft, blockATitle: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm font-spartan font-bold bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Beschreibung Baustein A</label>
                          <textarea
                            rows={3}
                            value={contentDraft.blockAText || ''}
                            onChange={(e) => setContentDraft({ ...contentDraft, blockAText: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-[#585828] bg-white"
                          />
                        </div>

                        {/* Image & Alt */}
                        <ImageUploadField
                          label="Baustein A Hauptbild"
                          helperText="Visualisierung Mieter-Cockpit / Smartphone-App"
                          value={contentDraft.blockAImage || ''}
                          onChange={(newImg) => setContentDraft({ ...contentDraft, blockAImage: newImg })}
                          altValue={contentDraft.blockAImageAlt || ''}
                          onAltChange={(newAlt) => setContentDraft({ ...contentDraft, blockAImageAlt: newAlt })}
                          altPlaceholder="z.B. Mieter-App Videoübergabe"
                        />

                        {/* 3 Sub-Features */}
                        <div className="space-y-2 pt-2">
                          <label className="block font-spartan font-bold text-xs uppercase text-[#242E05]">
                            3 Unterpunkte Baustein A
                          </label>
                          {(contentDraft.blockAFeatures || [
                            { num: '01', title: 'Kurze Videos auf dem Smartphone', text: 'Deine Mieter sehen sich die wichtigsten Funktionen bereits vor der Übergabe an.' },
                            { num: '02', title: 'QR-Codes im Fahrzeug', text: 'Direkt im Camper scannen und unterwegs sofort die passende Anleitung finden.' },
                            { num: '03', title: 'Digitaler KI-Assistent', text: 'Beantwortet Mieterfragen rund um das gemietete Fahrzeug jederzeit direkt.' },
                          ]).map((fItem, fIdx) => (
                            <div key={fIdx} className="p-3 bg-[#F9F8F3] rounded-xl border border-stone-200 space-y-1.5">
                              <input
                                type="text"
                                value={fItem.title}
                                onChange={(e) => {
                                  const list = [...(contentDraft.blockAFeatures || [
                                    { num: '01', title: 'Kurze Videos auf dem Smartphone', text: 'Deine Mieter sehen sich die wichtigsten Funktionen bereits vor der Übergabe an.' },
                                    { num: '02', title: 'QR-Codes im Fahrzeug', text: 'Direkt im Camper scannen und unterwegs sofort die passende Anleitung finden.' },
                                    { num: '03', title: 'Digitaler KI-Assistent', text: 'Beantwortet Mieterfragen rund um das gemietete Fahrzeug jederzeit direkt.' },
                                  ])];
                                  list[fIdx] = { ...list[fIdx], title: e.target.value };
                                  setContentDraft({ ...contentDraft, blockAFeatures: list });
                                }}
                                className="w-full px-2.5 py-1 rounded border border-stone-300 text-xs font-bold text-[#242E05] bg-white"
                              />
                              <input
                                type="text"
                                value={fItem.text}
                                onChange={(e) => {
                                  const list = [...(contentDraft.blockAFeatures || [
                                    { num: '01', title: 'Kurze Videos auf dem Smartphone', text: 'Deine Mieter sehen sich die wichtigsten Funktionen bereits vor der Übergabe an.' },
                                    { num: '02', title: 'QR-Codes im Fahrzeug', text: 'Direkt im Camper scannen und unterwegs sofort die passende Anleitung finden.' },
                                    { num: '03', title: 'Digitaler KI-Assistent', text: 'Beantwortet Mieterfragen rund um das gemietete Fahrzeug jederzeit direkt.' },
                                  ])];
                                  list[fIdx] = { ...list[fIdx], text: e.target.value };
                                  setContentDraft({ ...contentDraft, blockAFeatures: list });
                                }}
                                className="w-full px-2.5 py-1 rounded border border-stone-300 text-xs text-[#585828] bg-white"
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* BAUSTEIN B */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#A09048] block pb-2 border-b border-[#A09048]/20">
                          BAUSTEIN B: FÜR DICH ALS VERMIETER (Vermiet-Office)
                        </span>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Tag Baustein B</label>
                          <input
                            type="text"
                            value={contentDraft.blockBTag || 'FÜR DICH ALS VERMIETER'}
                            onChange={(e) => setContentDraft({ ...contentDraft, blockBTag: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Titel Baustein B</label>
                          <input
                            type="text"
                            value={contentDraft.blockBTitle || ''}
                            onChange={(e) => setContentDraft({ ...contentDraft, blockBTitle: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm font-spartan font-bold bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Beschreibung Baustein B</label>
                          <textarea
                            rows={3}
                            value={contentDraft.blockBText || ''}
                            onChange={(e) => setContentDraft({ ...contentDraft, blockBText: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-[#585828] bg-white"
                          />
                        </div>

                        {/* 3 Sub-Features */}
                        <div className="space-y-2 pt-2">
                          <label className="block font-spartan font-bold text-xs uppercase text-[#242E05]">
                            3 Unterpunkte Baustein B
                          </label>
                          {(contentDraft.blockBFeatures || [
                            { num: '01', title: 'Zentrales Cockpit', text: 'Alle Termine, Verträge und Fahrzeugstatus in Echtzeit auf einen Blick.' },
                            { num: '02', title: 'Digitale Verträge', text: 'Mietverträge, Bestätigungen und Protokolle als PDF.' },
                            { num: '03', title: 'Standorte & Partnerflotten', text: 'Mehrere Übergabestationen oder Partnerflotten mit klarer Trennung verwalten.' },
                          ]).map((fItem, fIdx) => (
                            <div key={fIdx} className="p-3 bg-[#F9F8F3] rounded-xl border border-stone-200 space-y-1.5">
                              <input
                                type="text"
                                value={fItem.title}
                                onChange={(e) => {
                                  const list = [...(contentDraft.blockBFeatures || [
                                    { num: '01', title: 'Zentrales Cockpit', text: 'Alle Termine, Verträge und Fahrzeugstatus in Echtzeit auf einen Blick.' },
                                    { num: '02', title: 'Digitale Verträge', text: 'Mietverträge, Bestätigungen und Protokolle als PDF.' },
                                    { num: '03', title: 'Standorte & Partnerflotten', text: 'Mehrere Übergabestationen oder Partnerflotten mit klarer Trennung verwalten.' },
                                  ])];
                                  list[fIdx] = { ...list[fIdx], title: e.target.value };
                                  setContentDraft({ ...contentDraft, blockBFeatures: list });
                                }}
                                className="w-full px-2.5 py-1 rounded border border-stone-300 text-xs font-bold text-[#242E05] bg-white"
                              />
                              <input
                                type="text"
                                value={fItem.text}
                                onChange={(e) => {
                                  const list = [...(contentDraft.blockBFeatures || [
                                    { num: '01', title: 'Zentrales Cockpit', text: 'Alle Termine, Verträge und Fahrzeugstatus in Echtzeit auf einen Blick.' },
                                    { num: '02', title: 'Digitale Verträge', text: 'Mietverträge, Bestätigungen und Protokolle als PDF.' },
                                    { num: '03', title: 'Standorte & Partnerflotten', text: 'Mehrere Übergabestationen oder Partnerflotten mit klarer Trennung verwalten.' },
                                  ])];
                                  list[fIdx] = { ...list[fIdx], text: e.target.value };
                                  setContentDraft({ ...contentDraft, blockBFeatures: list });
                                }}
                                className="w-full px-2.5 py-1 rounded border border-stone-300 text-xs text-[#585828] bg-white"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 4 SCHRITTE */}
                  {editingSection === 'section-steps' && (
                    <div className="space-y-5">
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Kopfbereich &amp; Texte
                        </span>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Sektions-Tag</label>
                          <input
                            type="text"
                            value={contentDraft.stepsTag || 'DER VERMIETPROZESS'}
                            onChange={(e) => setContentDraft({ ...contentDraft, stepsTag: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Hauptüberschrift</label>
                          <input
                            type="text"
                            value={contentDraft.stepsHeadline || 'IN 4 SCHRITTEN VON DER ANFRAGE ZUR ÜBERGABE.'}
                            onChange={(e) => setContentDraft({ ...contentDraft, stepsHeadline: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-spartan font-black uppercase bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Einführungstext</label>
                          <textarea
                            rows={3}
                            value={contentDraft.stepsIntro || ''}
                            onChange={(e) => setContentDraft({ ...contentDraft, stepsIntro: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-[#585828] bg-white leading-relaxed"
                          />
                        </div>
                      </div>

                      {/* 4 Schritte */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-3">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Die 4 Prozess-Schritte
                        </span>
                        {stepsDraft.map((st, sIdx) => (
                          <div key={st.id} className={`p-4 bg-[#F9F8F3] rounded-2xl border border-stone-200 space-y-2${st.visible === false ? ' opacity-60' : ''}`}>
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-full bg-[#384808] text-white font-spartan font-black text-xs flex items-center justify-center shrink-0">
                                {sIdx + 1}
                              </span>
                              <input
                                type="text"
                                value={st.title}
                                onChange={(e) => {
                                  const next = [...stepsDraft];
                                  next[sIdx] = { ...next[sIdx], title: e.target.value };
                                  setStepsDraft(next);
                                }}
                                className="w-full px-3 py-1 text-xs font-spartan font-bold text-[#242E05] border border-stone-300 rounded-lg bg-white"
                              />
                              <ListItemControls
                                index={sIdx}
                                count={stepsDraft.length}
                                itemLabel="Schritt"
                                onMove={(dir) => setStepsDraft(moveItem(stepsDraft, sIdx, dir))}
                                visible={st.visible !== false}
                                onToggle={() => {
                                  const next = [...stepsDraft];
                                  next[sIdx] = { ...next[sIdx], visible: next[sIdx].visible === false };
                                  setStepsDraft(next);
                                }}
                                onDelete={() => setStepsDraft(stepsDraft.filter((item) => item.id !== st.id).map((item, i) => ({ ...item, number: i + 1 })))}
                              />
                            </div>
                            <textarea
                              rows={2}
                              value={st.text}
                              onChange={(e) => {
                                const next = [...stepsDraft];
                                next[sIdx] = { ...next[sIdx], text: e.target.value };
                                setStepsDraft(next);
                              }}
                              className="w-full px-3 py-1.5 text-xs text-[#585828] border border-stone-300 rounded-lg bg-white"
                            />
                          </div>
                        ))}
                        {stepsDraft.length < 8 && (
                          <button
                            type="button"
                            onClick={() => setStepsDraft([
                              ...stepsDraft,
                              { id: `s-${Date.now()}`, number: stepsDraft.length + 1, title: 'Neuer Schritt', text: '', icon: 'FileCheck', visible: true },
                            ])}
                            className="w-full py-2.5 rounded-xl border-2 border-dashed border-[#A09048]/40 text-xs font-bold text-[#384808] hover:bg-[#F4F2E6] transition-colors cursor-pointer"
                          >
                            + Schritt hinzufügen
                          </button>
                        )}
                      </div>

                      {/* Callout Box Unten */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-3">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Workflow-Banner unter den Schritten
                        </span>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Banner Titel</label>
                          <input
                            type="text"
                            value={contentDraft.stepsCalloutTitle || 'KEIN SYSTEMBRUCH MEHR:'}
                            onChange={(e) => setContentDraft({ ...contentDraft, stepsCalloutTitle: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Banner Beschreibung</label>
                          <input
                            type="text"
                            value={contentDraft.stepsCalloutText || 'Alle Schritte von der ersten Buchungsanfrage bis zum unterschriebenen Übergabeprotokoll greifen nahtlos ineinander.'}
                            onChange={(e) => setContentDraft({ ...contentDraft, stepsCalloutText: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-[#585828] bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Banner Button</label>
                          <input
                            type="text"
                            value={contentDraft.stepsCalloutCta || 'Jetzt Prozess digitalisieren'}
                            onChange={(e) => setContentDraft({ ...contentDraft, stepsCalloutCta: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TEIL 06: VORTEILE FÜR VERMIETER */}
                  {editingSection === 'section-benefits' && (
                    <div className="space-y-5">
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Vorteile für Vermieter (Kopfbereich &amp; CTA)
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Vorteile Tag</label>
                            <input
                              type="text"
                              value={contentDraft.benefitsTag || 'VORTEILE FÜR VERMIETER'}
                              onChange={(e) => setContentDraft({ ...contentDraft, benefitsTag: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Vorteile Button</label>
                            <input
                              type="text"
                              value={contentDraft.benefitsCta || 'Jetzt starten'}
                              onChange={(e) => setContentDraft({ ...contentDraft, benefitsCta: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Vorteile Überschrift</label>
                          <input
                            type="text"
                            value={contentDraft.benefitsHeadline || 'WARUM SICH CVB-OFFICE FÜR DEINEN BETRIEB AUSZAHLT.'}
                            onChange={(e) => setContentDraft({ ...contentDraft, benefitsHeadline: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-spartan font-black uppercase bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Vorteile Beschreibung</label>
                          <textarea
                            rows={3}
                            value={contentDraft.benefitsIntro || ''}
                            onChange={(e) => setContentDraft({ ...contentDraft, benefitsIntro: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-[#585828] bg-white leading-relaxed"
                          />
                        </div>

                        {/* 6 Vorteile List */}
                        <div className="space-y-2 pt-2">
                          <label className="block font-spartan font-bold text-xs uppercase text-[#242E05]">
                            Vorteile (Kacheln)
                          </label>
                          <TileListEditor
                            items={contentDraft.benefitsList || defaultSiteContent.benefitsList || []}
                            onChange={(list) => setContentDraft({ ...contentDraft, benefitsList: list })}
                            itemLabel="Vorteil"
                            numbered
                            newItem={{ title: 'Neuer Vorteil', text: '', icon: 'Sparkles' }}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TEIL 07: ZIELGRUPPEN & PRAXIS-STIMMEN */}
                  {editingSection === 'section-audience' && (
                    <div className="space-y-5">
                      {/* 3 Testimonials */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Stimmen aus der Praxis (Testimonials)
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Testimonials Tag</label>
                            <input
                              type="text"
                              value={contentDraft.testimonialsTag || 'STIMMEN AUS DER VERMIETPRAXIS'}
                              onChange={(e) => setContentDraft({ ...contentDraft, testimonialsTag: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Testimonials Überschrift</label>
                            <input
                              type="text"
                              value={contentDraft.testimonialsHeadline || 'WAS VERMIETER AN CVB-OFFICE SCHÄTZEN.'}
                              onChange={(e) => setContentDraft({ ...contentDraft, testimonialsHeadline: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-spartan font-black uppercase bg-white"
                            />
                          </div>
                        </div>

                        {(testimonialSlots(contentDraft.testimonials)).map((testi, tIdx) => (
                          <div key={tIdx} className="p-3 bg-[#F9F8F3] rounded-xl border border-stone-200 space-y-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-[#A09048] w-6 shrink-0">
                                0{tIdx + 1}.
                              </span>
                              <input
                                type="text"
                                value={testi.title}
                                onChange={(e) => {
                                  const list = [...(testimonialSlots(contentDraft.testimonials))];
                                  list[tIdx] = { ...list[tIdx], title: e.target.value };
                                  setContentDraft({ ...contentDraft, testimonials: list });
                                }}
                                placeholder="Betrieb / Name"
                                className="flex-1 px-2.5 py-1 rounded border border-stone-300 text-xs font-bold text-[#242E05] bg-white"
                              />
                              <input
                                type="text"
                                value={testi.region}
                                onChange={(e) => {
                                  const list = [...(testimonialSlots(contentDraft.testimonials))];
                                  list[tIdx] = { ...list[tIdx], region: e.target.value };
                                  setContentDraft({ ...contentDraft, testimonials: list });
                                }}
                                placeholder="Region / Kennzahl"
                                className="w-1/3 px-2.5 py-1 rounded border border-stone-300 text-xs font-mono text-[#889028] bg-white"
                              />
                            </div>
                            <textarea
                              rows={2}
                              value={testi.quote}
                              onChange={(e) => {
                                const list = [...(testimonialSlots(contentDraft.testimonials))];
                                list[tIdx] = { ...list[tIdx], quote: e.target.value };
                                setContentDraft({ ...contentDraft, testimonials: list });
                              }}
                              className="w-full px-2.5 py-1 rounded border border-stone-300 text-xs text-[#585828] bg-white leading-relaxed"
                            />
                          </div>
                        ))}
                      </div>

                      {/* Zielgruppen Banner */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Zielgruppen &amp; Flotten (Banner)
                        </span>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Banner Tag</label>
                          <input
                            type="text"
                            value={contentDraft.audienceTag || 'ZIELGRUPPEN & FLOTTEN'}
                            onChange={(e) => setContentDraft({ ...contentDraft, audienceTag: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Banner Überschrift</label>
                          <input
                            type="text"
                            value={contentDraft.audienceHeadline || 'FÜR JEDE VERMIETUNG GEBAUT. VOM EINZELCAMPER BIS ZUR FLOTTE.'}
                            onChange={(e) => setContentDraft({ ...contentDraft, audienceHeadline: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-spartan font-black uppercase bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Banner Beschreibung</label>
                          <textarea
                            rows={2}
                            value={contentDraft.audienceIntro || ''}
                            onChange={(e) => setContentDraft({ ...contentDraft, audienceIntro: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-[#585828] bg-white"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Haupt-Button (Primary CTA)</label>
                            <input
                              type="text"
                              value={contentDraft.audienceCtaPrimary || 'Jetzt anfragen'}
                              onChange={(e) => setContentDraft({ ...contentDraft, audienceCtaPrimary: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Zweit-Button (Secondary CTA)</label>
                            <input
                              type="text"
                              value={contentDraft.audienceCtaSecondary || '14 Tage kostenlos testen'}
                              onChange={(e) => setContentDraft({ ...contentDraft, audienceCtaSecondary: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                            />
                          </div>
                        </div>

                        {/* 4 Audience Pills */}
                        <div className="space-y-2 pt-2">
                          <label className="block font-spartan font-bold text-xs uppercase text-[#242E05]">
                            Zielgruppen (Kacheln)
                          </label>
                          <TileListEditor
                            items={contentDraft.audienceList || defaultSiteContent.audienceList || []}
                            onChange={(list) => setContentDraft({ ...contentDraft, audienceList: list })}
                            itemLabel="Zielgruppe"
                            newItem={{ title: 'Neue Zielgruppe', text: '', icon: 'Caravan' }}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* PREISE & TARIFE */}
                  {editingSection === 'section-prices' && (
                    <div className="space-y-5">
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Sektions-Kopf &amp; Tarife
                        </span>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Sektions-Tag</label>
                          <input
                            type="text"
                            value={contentDraft.pricesTag || 'TARIFE & EXKLUSIVKONDITIONEN'}
                            onChange={(e) => setContentDraft({ ...contentDraft, pricesTag: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Hauptüberschrift</label>
                          <input
                            type="text"
                            value={contentDraft.pricesHeadline || 'EINFACHE, TRANSPARENTE PREISSTRUKTUR FÜR CVB-MITGLIEDER.'}
                            onChange={(e) => setContentDraft({ ...contentDraft, pricesHeadline: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-spartan font-black uppercase bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Einführungstext</label>
                          <textarea
                            rows={3}
                            value={contentDraft.pricesIntro || ''}
                            onChange={(e) => setContentDraft({ ...contentDraft, pricesIntro: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-[#585828] bg-white leading-relaxed"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Tarif-Badge</label>
                            <input
                              type="text"
                              value={contentDraft.pricesBadge || 'CVB-MITGLIEDSTARIF'}
                              onChange={(e) => setContentDraft({ ...contentDraft, pricesBadge: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Einheit-Text</label>
                            <input
                              type="text"
                              value={contentDraft.pricesUnit || 'netto / Fahrzeug / Monat'}
                              onChange={(e) => setContentDraft({ ...contentDraft, pricesUnit: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Preiswerte & Abrechnung */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Preiseinstellungen &amp; Berechnungslogik
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block font-spartan font-bold text-xs uppercase text-[#242E05] mb-1">
                              Monatspreis netto pro Fahrzeug (€)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              value={priceDraft.monthlyNet}
                              onChange={(e) => setPriceDraft({ ...priceDraft, monthlyNet: parseFloat(e.target.value) || 0 })}
                              className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-base font-spartan font-black text-[#242E05] bg-white"
                            />
                          </div>
                          <div>
                            <label className="block font-spartan font-bold text-xs uppercase text-[#242E05] mb-1">
                              Jahrespreis netto pro Fahrzeug (€)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              value={priceDraft.yearlyNet}
                              onChange={(e) => setPriceDraft({ ...priceDraft, yearlyNet: parseFloat(e.target.value) || 0 })}
                              className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-base font-spartan font-black text-[#242E05] bg-white"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block font-spartan font-bold text-xs uppercase text-[#242E05] mb-1">
                            Hinweistext zur Abrechnung
                          </label>
                          <textarea
                            rows={2}
                            value={priceDraft.noteText}
                            onChange={(e) => setPriceDraft({ ...priceDraft, noteText: e.target.value })}
                            className="w-full px-4 py-2 rounded-xl border border-stone-300 text-xs text-[#585828] bg-white"
                          />
                          <span className="text-[11px] text-[#585828] mt-1 block">{PRICE_PLACEHOLDER_HELP}</span>
                        </div>
                      </div>

                      {/* 4 Checklist Items */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-3">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Checklisten-Punkte in der Preis-Box
                        </span>
                        {(contentDraft.pricesChecklist || [
                          'Voller Funktionsumfang & Website-Buchungswidget',
                          'Digitale Vorab-Einweisung per QR-Code & Video',
                          'Unbegrenzte Buchungen, Verträge und Mieterdaten',
                          '14 Tage kostenlos testen',
                        ]).map((chk, cIdx) => (
                          <div key={cIdx} className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-[#A09048] text-white font-spartan font-black text-xs flex items-center justify-center shrink-0">
                              ✓
                            </span>
                            <input
                              type="text"
                              value={chk}
                              onChange={(e) => {
                                const list = [...(contentDraft.pricesChecklist || [
                                  'Voller Funktionsumfang & Website-Buchungswidget',
                                  'Digitale Vorab-Einweisung per QR-Code & Video',
                                  'Unbegrenzte Buchungen, Verträge und Mieterdaten',
                                  '14 Tage kostenlos testen',
                                ])];
                                list[cIdx] = e.target.value;
                                setContentDraft({ ...contentDraft, pricesChecklist: list });
                              }}
                              className="flex-1 px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-medium text-[#242E05] bg-white"
                            />
                          </div>
                        ))}
                      </div>

                      {/* CVB Membership Notice Box */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          CVB-Mitgliedschaft Hinweiskasten
                        </span>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Hinweis Titel</label>
                          <input
                            type="text"
                            value={contentDraft.membershipTitle || 'Voraussetzung: CVB-Mitgliedschaft'}
                            onChange={(e) => setContentDraft({ ...contentDraft, membershipTitle: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Hinweis Text</label>
                          <textarea
                            rows={2}
                            value={contentDraft.membershipText || ''}
                            onChange={(e) => setContentDraft({ ...contentDraft, membershipText: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-[#585828] bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Kurzhinweis im Anfrageformular</label>
                          <input
                            type="text"
                            value={contentDraft.membershipShortNote ?? 'Exklusiv für CVB-Mitglieder (ab 249 € netto/Fzg./Jahr)'}
                            onChange={(e) => setContentDraft({ ...contentDraft, membershipShortNote: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-[#585828] bg-white"
                          />
                          <span className="text-[11px] text-[#585828] mt-1 block">Die kurze Zeile über dem Formular, inkl. Mitgliedsbeitrag. Der Link oben gilt für alle „Mitglied werden“-Links.</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Link-Text</label>
                            <input
                              type="text"
                              value={contentDraft.membershipLinkText || 'Jetzt Mitglied werden'}
                              onChange={(e) => setContentDraft({ ...contentDraft, membershipLinkText: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Link-URL</label>
                            <input
                              type="url"
                              value={contentDraft.membershipLinkUrl || 'https://caravan-vermieter-bund.de/mitglied-werden'}
                              onChange={(e) => setContentDraft({ ...contentDraft, membershipLinkUrl: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-mono bg-white"
                            />
                          </div>
                        </div>
                      </div>

                      {/* CTAs & Calculator Title */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Buttons &amp; Rechner-Titel
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Haupt-Button (Primary)</label>
                            <input
                              type="text"
                              value={contentDraft.pricesCtaPrimary || 'CVB-Office buchen'}
                              onChange={(e) => setContentDraft({ ...contentDraft, pricesCtaPrimary: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Zweit-Button (Secondary)</label>
                            <input
                              type="text"
                              value={contentDraft.pricesCtaSecondary || '14 Tage kostenlos testen'}
                              onChange={(e) => setContentDraft({ ...contentDraft, pricesCtaSecondary: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Rechner Kasten-Titel</label>
                          <input
                            type="text"
                            value={contentDraft.calcTitle || 'FLOTTEN-RECHNER & ROI'}
                            onChange={(e) => setContentDraft({ ...contentDraft, calcTitle: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* BUCHUNGSFORMULAR */}
                  {editingSection === 'section-form' && (
                    <div className="space-y-5">
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Formular-Kopf &amp; Texte
                        </span>
                        <div>
                          <label className="block font-spartan font-bold text-xs uppercase text-[#242E05] mb-1">
                            Sektions-Tag
                          </label>
                          <input
                            type="text"
                            value={contentDraft.formTag || 'JETZT STARTEN'}
                            onChange={(e) => setContentDraft({ ...contentDraft, formTag: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                          />
                        </div>
                        <div>
                          <label className="block font-spartan font-bold text-xs uppercase text-[#242E05] mb-1">
                            Formular-Überschrift (H2)
                          </label>
                          <input
                            type="text"
                            value={contentDraft.formHeading || 'DEIN DIGITALES OFFICE WARTET.'}
                            onChange={(e) => setContentDraft({ ...contentDraft, formHeading: e.target.value })}
                            className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-sm font-spartan font-bold text-[#242E05] bg-white"
                          />
                        </div>
                        <div>
                          <label className="block font-spartan font-bold text-xs uppercase text-[#242E05] mb-1">
                            Einleitungstext
                          </label>
                          <textarea
                            rows={3}
                            value={contentDraft.formIntro || ''}
                            onChange={(e) => setContentDraft({ ...contentDraft, formIntro: e.target.value })}
                            className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-xs text-[#585828] bg-white leading-relaxed"
                          />
                        </div>
                        <div>
                          <label className="block font-spartan font-bold text-xs uppercase text-[#242E05] mb-1">
                            Absende-Button Text
                          </label>
                          <input
                            type="text"
                            value={contentDraft.formSubmitButton || 'CVB-Office jetzt anfragen'}
                            onChange={(e) => setContentDraft({ ...contentDraft, formSubmitButton: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                          />
                        </div>
                      </div>

                      {/* Logo & Alt Text */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-3">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Formular Logo &amp; Bildmarke
                        </span>
                        <ImageUploadField
                          label="Formular Firmenlogo"
                          helperText="Transparentes Logo (z.B. cvb_office_logo.png)"
                          value={contentDraft.formLogo || '/images/cvb_office_logo.png'}
                          onChange={(newImg) => setContentDraft({ ...contentDraft, formLogo: newImg })}
                          altValue={contentDraft.formLogoAlt || 'CVB-Office Logo'}
                          onAltChange={(newAlt) => setContentDraft({ ...contentDraft, formLogoAlt: newAlt })}
                          altPlaceholder="CVB-Office Logo"
                        />
                      </div>

                      {/* 3 Trust Checklist Points */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-3">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          3 Vertrauenspunkte (Checkliste)
                        </span>
                        {(contentDraft.formTrustPoints || [
                          '14 Tage kostenlose Testphase',
                          'Keine Einrichtungsgebühr',
                          'Persönliche Betreuung durch das CVB-Team',
                        ]).map((pt, pIdx) => (
                          <div key={pIdx} className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-[#A09048] text-white font-spartan font-black text-xs flex items-center justify-center shrink-0">
                              ✓
                            </span>
                            <input
                              type="text"
                              value={pt}
                              onChange={(e) => {
                                const list = [...(contentDraft.formTrustPoints || [
                                  '14 Tage kostenlose Testphase',
                                  'Keine Einrichtungsgebühr',
                                  'Persönliche Betreuung durch das CVB-Team',
                                ])];
                                list[pIdx] = e.target.value;
                                setContentDraft({ ...contentDraft, formTrustPoints: list });
                              }}
                              className="flex-1 px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-medium text-[#242E05] bg-white"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* FAQ */}
                  {editingSection === 'section-faq' && (
                    <div className="space-y-5">
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Sektions-Kopf &amp; Texte
                        </span>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Sektions-Tag</label>
                          <input
                            type="text"
                            value={contentDraft.faqTag || 'HÄUFIG GESTELLTE FRAGEN'}
                            onChange={(e) => setContentDraft({ ...contentDraft, faqTag: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Hauptüberschrift</label>
                          <input
                            type="text"
                            value={contentDraft.faqHeadline || 'ALLES, WAS DU ZU CVB-OFFICE WISSEN MUSST.'}
                            onChange={(e) => setContentDraft({ ...contentDraft, faqHeadline: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-spartan font-black uppercase bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Einführungstext</label>
                          <textarea
                            rows={3}
                            value={contentDraft.faqIntro || ''}
                            onChange={(e) => setContentDraft({ ...contentDraft, faqIntro: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-[#585828] bg-white leading-relaxed"
                          />
                        </div>
                      </div>

                      {/* Sidebar Box */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Support-Kasten ("Noch Fragen offen?")
                        </span>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Kasten Titel</label>
                          <input
                            type="text"
                            value={contentDraft.faqBoxTitle || 'Noch Fragen offen?'}
                            onChange={(e) => setContentDraft({ ...contentDraft, faqBoxTitle: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Kasten Text</label>
                          <textarea
                            rows={2}
                            value={contentDraft.faqBoxText || 'Unser CVB-Team hilft Dir gerne bei Fragen zu Funktionen, Preisen und der Umstellung Deiner Vermietung.'}
                            onChange={(e) => setContentDraft({ ...contentDraft, faqBoxText: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-[#585828] bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Kasten Button-Text</label>
                          <input
                            type="text"
                            value={contentDraft.faqBoxCta || 'Team kontaktieren'}
                            onChange={(e) => setContentDraft({ ...contentDraft, faqBoxCta: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                          />
                        </div>
                      </div>

                      {/* All FAQs */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-3">
                        <div className="flex items-center justify-between pb-2 border-b border-[#A09048]/20">
                          <span className="font-spartan font-black text-xs uppercase text-[#242E05]">
                            FAQ Fragen anpassen ({faqsDraft.length} Fragen):
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const newId = `faq_${Date.now()}`;
                              setFaqsDraft((prev) => [
                                ...prev,
                                {
                                  id: newId,
                                  question: 'Neue Frage hier eingeben?',
                                  answer: 'Antwort auf die Frage hier eingeben.',
                                  category: 'software',
                                  visible: true,
                                  sort_order: prev.length + 1,
                                },
                              ]);
                            }}
                            className="text-xs font-spartan font-bold uppercase text-[#384808] hover:text-[#A09048] flex items-center gap-1 cursor-pointer"
                          >
                            + Neue FAQ hinzufügen
                          </button>
                        </div>
                        {faqsDraft.map((f, i) => (
                          <div key={f.id} className="p-4 bg-[#F9F8F3] rounded-2xl border border-stone-200 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5">
                                <span className="font-mono text-xs font-bold text-[#A09048]">Frage {i + 1}</span>
                                <select
                                  value={inferFaqCategory(f)}
                                  onChange={(e) => {
                                    const next = [...faqsDraft];
                                    next[i] = { ...next[i], category: e.target.value };
                                    setFaqsDraft(next);
                                  }}
                                  aria-label={`Kategorie für Frage ${i + 1}`}
                                  className="px-2.5 py-1 rounded-lg border border-stone-300 text-[11px] font-bold text-[#384808] bg-white focus:outline-none focus:border-[#384808]"
                                >
                                  {FAQ_CATEGORIES.map((cat) => (
                                    <option key={cat.id} value={cat.id}>
                                      {cat.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <ListItemControls
                                index={i}
                                count={faqsDraft.length}
                                itemLabel="Frage"
                                onMove={(dir) => setFaqsDraft(moveItem(faqsDraft, i, dir))}
                                visible={f.visible !== false}
                                onToggle={() => {
                                  const next = [...faqsDraft];
                                  next[i] = { ...next[i], visible: next[i].visible === false };
                                  setFaqsDraft(next);
                                }}
                                onDelete={() => setFaqsDraft(faqsDraft.filter((item) => item.id !== f.id))}
                              />
                            </div>
                            <input
                              type="text"
                              value={f.question}
                              onChange={(e) => {
                                const next = [...faqsDraft];
                                next[i] = { ...next[i], question: e.target.value };
                                setFaqsDraft(next);
                              }}
                              className="w-full px-3 py-1.5 text-xs font-spartan font-bold text-[#242E05] border border-stone-300 rounded-lg bg-white"
                            />
                            <textarea
                              rows={2}
                              value={f.answer}
                              onChange={(e) => {
                                const next = [...faqsDraft];
                                next[i] = { ...next[i], answer: e.target.value };
                                setFaqsDraft(next);
                              }}
                              className="w-full px-3 py-1.5 text-xs text-[#585828] border border-stone-300 rounded-lg bg-white"
                            />
                          </div>
                        ))}
                        <span className="text-[11px] text-[#585828] block">{PRICE_PLACEHOLDER_HELP}</span>
                      </div>
                    </div>
                  )}

                  {/* ABOUT */}
                  {editingSection === 'section-about' && (
                    <div className="space-y-5">
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Sektions-Kopf &amp; Narrative
                        </span>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Sektions-Tag</label>
                          <input
                            type="text"
                            value={contentDraft.aboutTag || 'ÜBER DAS CVB-NETZWERK'}
                            onChange={(e) => setContentDraft({ ...contentDraft, aboutTag: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Hauptüberschrift</label>
                          <input
                            type="text"
                            value={contentDraft.aboutHeadline || 'MIT WEITSICHT GEGRÜNDET. FÜR VERMIETER GEBAUT.'}
                            onChange={(e) => setContentDraft({ ...contentDraft, aboutHeadline: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-spartan font-black uppercase bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Netzwerk-Beschreibung</label>
                          <textarea
                            rows={3}
                            value={contentDraft.aboutText || ''}
                            onChange={(e) => setContentDraft({ ...contentDraft, aboutText: e.target.value })}
                            className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-xs text-[#585828] bg-white leading-relaxed"
                          />
                        </div>
                      </div>

                      {/* 3 Pills */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-3">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          3 Feature-Pills
                        </span>
                        {(contentDraft.aboutPills || ['1.000+ Fahrzeuge', 'Versicherungen & Vorlagen', 'Starkes Netzwerk']).map((pill, pIdx) => (
                          <div key={pIdx} className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-[#889028] text-white font-spartan font-black text-xs flex items-center justify-center shrink-0">
                              ✓
                            </span>
                            <input
                              type="text"
                              value={pill}
                              onChange={(e) => {
                                const list = [...(contentDraft.aboutPills || ['1.000+ Fahrzeuge', 'Versicherungen & Vorlagen', 'Starkes Netzwerk'])];
                                list[pIdx] = e.target.value;
                                setContentDraft({ ...contentDraft, aboutPills: list });
                              }}
                              className="flex-1 px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-bold text-[#242E05] bg-white"
                            />
                          </div>
                        ))}
                      </div>

                      {/* Link & Firmendetails */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Unternehmenssitz &amp; CVB-Website
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Button-Text</label>
                            <input
                              type="text"
                              value={contentDraft.aboutLinkText || 'Mehr über den CVB erfahren'}
                              onChange={(e) => setContentDraft({ ...contentDraft, aboutLinkText: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">CVB Website-URL</label>
                            <input
                              type="url"
                              value={settingsDraft.cvbWebsiteLink}
                              onChange={(e) => setSettingsDraft({ ...settingsDraft, cvbWebsiteLink: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-mono bg-white"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Organisation</label>
                            <input
                              type="text"
                              value={contentDraft.aboutCompany || 'Caravan-Vermieter-Bund (CVB)'}
                              onChange={(e) => setContentDraft({ ...contentDraft, aboutCompany: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Standort / GF</label>
                            <input
                              type="text"
                              value={contentDraft.aboutLocation || 'DS-Caravaning GmbH, Detlef Scheer · Niederkrüchten'}
                              onChange={(e) => setContentDraft({ ...contentDraft, aboutLocation: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs bg-white"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Wide Banner */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Grosser Netzwerk-Banner (Unten)
                        </span>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Banner Titel</label>
                          <input
                            type="text"
                            value={contentDraft.aboutBannerTitle || 'Offizielles Vermieter-Office'}
                            onChange={(e) => setContentDraft({ ...contentDraft, aboutBannerTitle: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Banner Text</label>
                          <textarea
                            rows={3}
                            value={contentDraft.aboutBannerText || 'Gemeinsam stark im Netzwerk – wir geben unabhängigen Wohnmobil- und Caravan-Vermietern die besten Werkzeuge an die Hand.'}
                            onChange={(e) => setContentDraft({ ...contentDraft, aboutBannerText: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-[#585828] bg-white leading-relaxed"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* FOOTER */}
                  {editingSection === 'section-footer' && (
                    <div className="space-y-5">
                      {/* Logo & Alt */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-3">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Footer Logo &amp; Bildmarke
                        </span>
                        <ImageUploadField
                          label="Footer Logo"
                          helperText="Weißes oder kontrastreiches Logo für dunklen Hintergrund"
                          value={contentDraft.footerLogo || '/images/cvb_office_logo.png'}
                          onChange={(newImg) => setContentDraft({ ...contentDraft, footerLogo: newImg })}
                          altValue={contentDraft.footerLogoAlt || 'CVB-Office Logo'}
                          onAltChange={(newAlt) => setContentDraft({ ...contentDraft, footerLogoAlt: newAlt })}
                          altPlaceholder="CVB-Office Logo"
                        />
                      </div>

                      {/* Spalte 1: Beschreibung & Partner */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Beschreibung &amp; Technologiepartner
                        </span>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">
                            Footer Beschreibungstext
                          </label>
                          <textarea
                            rows={3}
                            value={contentDraft.footerDescription || ''}
                            onChange={(e) => setContentDraft({ ...contentDraft, footerDescription: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs text-[#585828] bg-white leading-relaxed"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Technologiepartner Notiz</label>
                            <input
                              type="text"
                              value={contentDraft.partnerNote || 'Technologiepartner: Smarlps'}
                              onChange={(e) => setContentDraft({ ...contentDraft, partnerNote: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Serverstandort</label>
                            <input
                              type="text"
                              value={contentDraft.footerServerLocation || ''}
                              placeholder="Leer lassen, solange nicht bestätigt"
                              onChange={(e) => setContentDraft({ ...contentDraft, footerServerLocation: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs bg-white font-bold"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Kontakt & Support */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Kontakt &amp; Buttons
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Kontakt Name</label>
                            <input
                              type="text"
                              value={contentDraft.footerContactName || 'Caravan-Vermieter-Bund'}
                              onChange={(e) => setContentDraft({ ...contentDraft, footerContactName: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs bg-white font-bold"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Kontakt Rolle</label>
                            <input
                              type="text"
                              value={contentDraft.footerContactRole || 'Detlef Scheer (Vorstand)'}
                              onChange={(e) => setContentDraft({ ...contentDraft, footerContactRole: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs bg-white"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Kontakt-E-Mail</label>
                            <input
                              type="email"
                              value={contentDraft.contactEmail || settingsDraft.contactEmail || ''}
                              onChange={(e) => {
                                setContentDraft({ ...contentDraft, contactEmail: e.target.value });
                                setSettingsDraft({ ...settingsDraft, contactEmail: e.target.value });
                              }}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-mono bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[#242E05] mb-1">Button-Text Testphase</label>
                            <input
                              type="text"
                              value={contentDraft.footerCtaText || '14 Tage kostenlos testen'}
                              onChange={(e) => setContentDraft({ ...contentDraft, footerCtaText: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Copyright & Badges */}
                      <div className="p-5 bg-white rounded-2xl border border-[#A09048]/30 space-y-4">
                        <span className="font-spartan font-black text-xs uppercase text-[#384808] block pb-2 border-b border-[#A09048]/20">
                          Copyright &amp; Compliance Badges
                        </span>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Copyright Zeile</label>
                          <input
                            type="text"
                            value={contentDraft.footerCopyright || 'CARAVAN-VERMIETER-BUND (CVB). ALLE RECHTE VORBEHALTEN.'}
                            onChange={(e) => setContentDraft({ ...contentDraft, footerCopyright: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-mono bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#242E05] mb-1">Compliance Badges (3 Badges)</label>
                          {(contentDraft.footerBadges || ['EIN ANGEBOT DES CVB', 'ÜBER 1.000 BETREUTE FAHRZEUGE', 'TECHNOLOGIEPARTNER SMARLPS']).map((badge, bIdx) => (
                            <div key={bIdx} className="flex items-center gap-2 mb-2">
                              <span className="font-mono text-xs font-bold text-[#889028] w-6 shrink-0">
                                0{bIdx + 1}.
                              </span>
                              <input
                                type="text"
                                value={badge}
                                onChange={(e) => {
                                  const list = [...(contentDraft.footerBadges || ['EIN ANGEBOT DES CVB', 'ÜBER 1.000 BETREUTE FAHRZEUGE', 'TECHNOLOGIEPARTNER SMARLPS'])];
                                  list[bIdx] = e.target.value;
                                  setContentDraft({ ...contentDraft, footerBadges: list });
                                }}
                                className="flex-1 px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-bold text-[#242E05] bg-white font-mono"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Drawer Footer Actions */}
                <div className="p-6 bg-white border-t border-[#A09048]/30 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={handleCloseDrawer}
                    className="px-5 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Abbrechen
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      // Preview before publishing (brief 8.2): opens the page with these unsaved changes in a new tab
                      try {
                        localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify({
                          at: Date.now(),
                          content: contentDraft,
                          priceSettings: priceDraft,
                          generalSettings: settingsDraft,
                          features: featuresDraft,
                          steps: stepsDraft,
                          faqs: faqsDraft,
                        }));
                        window.open('/?vorschau=1', '_blank', 'noopener');
                      } catch {
                        showAlertPopup({
                          title: 'Vorschau nicht möglich',
                          message: 'Die Vorschau konnte nicht geöffnet werden (Speicher des Browsers voll oder gesperrt).',
                          tone: 'error',
                        });
                      }
                    }}
                    className="px-4 py-2.5 rounded-xl border border-[#A09048]/50 text-[#384808] hover:bg-[#F4F2E6] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                    title="Änderungen ansehen, bevor sie live gehen"
                  >
                    <Eye size={14} />
                    <span>Vorschau</span>
                  </button>

                  <button
                    onClick={() => {
                      const sec = homepageSections.find((s) => s.id === editingSection);
                      handleUpdateAndApply(sec ? sec.label : 'Sektion');
                    }}
                    className="tech-cta-primary h-11 text-xs px-6 cursor-pointer"
                  >
                    <span>AKTUALISIEREN &amp; ANWENDEN</span>
                    <span className="tech-ci w-7 h-7">
                      <Save size={14} />
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          5. TAB 4: ADMIN PROFIL & SYSTEM EINSTELLUNGEN
         ========================================================================= */}
      {activeTab === 'profile' && (
        <main className="flex-1 w-full max-w-3xl mx-auto px-6 sm:px-10 py-10 space-y-6 animate-in fade-in duration-200">
          <div className="bg-white rounded-[32px] p-7 sm:p-10 border border-[#A09048]/30 shadow-xs space-y-6">
            <div className="pb-5 border-b border-[#A09048]/20 flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#384808] text-[#A09048] flex items-center justify-center shrink-0">
                <Lock size={18} />
              </span>
              <div>
                <h2 className="font-spartan font-black text-2xl uppercase tracking-tight text-[#242E05]">
                  Passwort ändern
                </h2>
                <p className="text-xs sm:text-sm text-[#585828] mt-0.5">
                  Bestätige zuerst Dein aktuelles Passwort, um ein neues festzulegen.
                </p>
              </div>
            </div>

            {!oldPasswordVerified ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setPwFeedback(null);
                  if (!oldAdminPassword) {
                    setPwFeedback({ type: 'error', text: 'Bitte gib Dein aktuelles Passwort ein.' });
                    return;
                  }
                  setVerifyingOldPassword(true);
                  const res = await verifyAdminPassword(oldAdminPassword);
                  setVerifyingOldPassword(false);
                  if (res.success) {
                    setOldPasswordVerified(true);
                    setPwFeedback(null);
                  } else {
                    setPwFeedback({ type: 'error', text: res.error || 'Das aktuelle Passwort ist falsch.' });
                  }
                }}
                className="space-y-4"
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block font-spartan font-bold text-xs uppercase tracking-wider text-[#384808]">
                      Aktuelles Passwort
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowOldPassword((prev) => !prev)}
                      className="text-xs font-bold text-[#585828] hover:text-[#242E05] inline-flex items-center gap-1 cursor-pointer"
                    >
                      {showOldPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                      <span>{showOldPassword ? 'Verbergen' : 'Anzeigen'}</span>
                    </button>
                  </div>
                  <input
                    type={showOldPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={oldAdminPassword}
                    onChange={(e) => setOldAdminPassword(e.target.value)}
                    placeholder="Aktuelles Passwort eingeben..."
                    className="w-full px-4 py-3 rounded-2xl border border-[#A09048]/35 text-sm bg-white text-[#242E05] focus:outline-none focus:border-[#384808]"
                  />
                </div>

                {pwFeedback && (
                  <div
                    className={`text-xs font-semibold px-3.5 py-2 rounded-xl border ${
                      pwFeedback.type === 'error'
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    }`}
                  >
                    {pwFeedback.text}
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={verifyingOldPassword}
                    className="px-5 py-2.5 rounded-xl bg-[#384808] hover:bg-[#242E05] text-white font-spartan font-black text-xs uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
                  >
                    <ShieldCheck size={14} className="text-[#A09048]" />
                    <span>{verifyingOldPassword ? 'Wird geprüft...' : 'Verifizieren'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setPwFeedback(null);
                  if (newAdminPassword.length < 12) {
                    setPwFeedback({ type: 'error', text: 'Das neue Passwort muss mindestens 12 Zeichen lang sein.' });
                    return;
                  }
                  if (newAdminPassword !== confirmAdminPassword) {
                    setPwFeedback({ type: 'error', text: 'Die beiden Passwörter stimmen nicht überein.' });
                    return;
                  }
                  const res = await changeAdminPassword(oldAdminPassword, newAdminPassword);
                  if (res.success) {
                    setOldAdminPassword('');
                    setOldPasswordVerified(false);
                    setNewAdminPassword('');
                    setConfirmAdminPassword('');
                    setPwFeedback({ type: 'success', text: 'Passwort erfolgreich geändert und sofort aktiv.' });
                    showSaveNotice('Administrator-Passwort wurde erfolgreich geändert.');
                  } else {
                    setPwFeedback({ type: 'error', text: res.error || 'Passwort konnte nicht geändert werden.' });
                  }
                }}
                className="space-y-4"
              >
                <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck size={15} />
                    Aktuelles Passwort bestätigt
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setOldPasswordVerified(false);
                      setNewAdminPassword('');
                      setConfirmAdminPassword('');
                      setPwFeedback(null);
                    }}
                    className="text-[#384808] underline cursor-pointer"
                  >
                    Abbrechen
                  </button>
                </div>

                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    className="text-xs font-bold text-[#585828] hover:text-[#242E05] inline-flex items-center gap-1 cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                    <span>{showNewPassword ? 'Verbergen' : 'Anzeigen'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-spartan font-bold text-[11px] uppercase tracking-wider text-[#384808] mb-1">
                      Neues Passwort
                    </label>
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={newAdminPassword}
                      onChange={(e) => setNewAdminPassword(e.target.value)}
                      placeholder="Mind. 12 Zeichen..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#A09048]/35 text-xs sm:text-sm bg-white text-[#242E05] focus:outline-none focus:border-[#384808]"
                    />
                  </div>
                  <div>
                    <label className="block font-spartan font-bold text-[11px] uppercase tracking-wider text-[#384808] mb-1">
                      Neues Passwort bestätigen
                    </label>
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmAdminPassword}
                      onChange={(e) => setConfirmAdminPassword(e.target.value)}
                      placeholder="Passwort wiederholen..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#A09048]/35 text-xs sm:text-sm bg-white text-[#242E05] focus:outline-none focus:border-[#384808]"
                    />
                  </div>
                </div>

                {pwFeedback && (
                  <div
                    className={`text-xs font-semibold px-3.5 py-2 rounded-xl border ${
                      pwFeedback.type === 'error'
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    }`}
                  >
                    {pwFeedback.text}
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-[#384808] hover:bg-[#242E05] text-white font-spartan font-black text-xs uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <KeyRound size={14} className="text-[#A09048]" />
                    <span>Passwort aktualisieren</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Account tools: email, two-step login, admin users, version history */}
          <AdminAccountTools />

          {/* System settings: notifications, legal links, social networks, Google & sharing */}
          <div className="bg-white rounded-[32px] p-7 sm:p-10 border border-[#A09048]/30 shadow-xs space-y-6">
            <div className="pb-5 border-b border-[#A09048]/20 flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#384808] text-[#A09048] flex items-center justify-center shrink-0">
                <Settings size={18} />
              </span>
              <div>
                <h2 className="font-spartan font-black text-xl uppercase tracking-tight text-[#242E05]">
                  System-Einstellungen
                </h2>
                <p className="text-xs sm:text-sm text-[#585828] mt-1">
                  E-Mail-Benachrichtigungen, rechtliche Links, soziale Netzwerke und Google-Darstellung.
                </p>
              </div>
            </div>

            <div className="space-y-5 font-body">
              <SettingInput
                type="email"
                label="E-Mail für neue Anfragen"
                help="An diese Adresse schickt das System eine Benachrichtigung, sobald ein Vermieter das Formular ausfüllt. Mehrere Adressen mit Komma trennen."
                value={settingsDraft.alertEmail}
                onChange={(v) => setSettingsDraft({ ...settingsDraft, alertEmail: v })}
              />
              <SettingInput
                label="Absendername der E-Mails"
                help="So steht der Absender in der Benachrichtigungs-E-Mail, z. B. „CVB-Office“."
                value={settingsDraft.senderName}
                onChange={(v) => setSettingsDraft({ ...settingsDraft, senderName: v })}
              />
              <SettingInput
                label="Erfolgsmeldung nach dem Absenden"
                help="Diesen Text sieht ein Besucher, nachdem er das Formular abgeschickt hat."
                value={contentDraft.successMessage}
                onChange={(v) => setContentDraft({ ...contentDraft, successMessage: v })}
                multiline
              />

              <div className="pt-4 border-t border-[#A09048]/20 space-y-5">
                <h3 className="font-spartan font-black text-sm uppercase tracking-wider text-[#242E05]">Rechtliches</h3>
                <SettingInput
                  type="url"
                  label="Impressum-Link"
                  help="Die Seite, die sich im Fußbereich unter „Impressum“ öffnet."
                  value={settingsDraft.impressumLink}
                  onChange={(v) => setSettingsDraft({ ...settingsDraft, impressumLink: v })}
                />
                <SettingInput
                  type="url"
                  label="Datenschutz-Link"
                  help="Die Seite, die sich im Fußbereich und im Formular unter „Datenschutzerklärung“ öffnet."
                  value={settingsDraft.privacyLink}
                  onChange={(v) => setSettingsDraft({ ...settingsDraft, privacyLink: v })}
                />
              </div>

              <div className="pt-4 border-t border-[#A09048]/20 space-y-5">
                <h3 className="font-spartan font-black text-sm uppercase tracking-wider text-[#242E05]">Soziale Netzwerke</h3>
                <p className="text-[11px] text-[#585828] -mt-3">Leer lassen, wenn ein Netzwerk nicht angezeigt werden soll.</p>
                <SettingInput type="url" label="Facebook" value={settingsDraft.socialFacebook} onChange={(v) => setSettingsDraft({ ...settingsDraft, socialFacebook: v })} />
                <SettingInput type="url" label="Instagram" value={settingsDraft.socialInstagram} onChange={(v) => setSettingsDraft({ ...settingsDraft, socialInstagram: v })} />
                <SettingInput type="url" label="LinkedIn" value={settingsDraft.socialLinkedin} onChange={(v) => setSettingsDraft({ ...settingsDraft, socialLinkedin: v })} />
              </div>

              <div className="pt-4 border-t border-[#A09048]/20 space-y-5">
                <h3 className="font-spartan font-black text-sm uppercase tracking-wider text-[#242E05]">Google &amp; Teilen</h3>
                <SettingInput
                  label="Seitentitel"
                  help={`So erscheint die Seite bei Google und im Browser-Tab. Gut sind bis zu 60 Zeichen (jetzt: ${(settingsDraft.pageTitle || '').length}).`}
                  value={settingsDraft.pageTitle}
                  onChange={(v) => setSettingsDraft({ ...settingsDraft, pageTitle: v })}
                />
                <SettingInput
                  label="Seitenbeschreibung"
                  help={`Der kurze Text unter dem Titel bei Google. Gut sind bis zu 160 Zeichen (jetzt: ${(settingsDraft.pageDescription || '').length}).`}
                  value={settingsDraft.pageDescription}
                  onChange={(v) => setSettingsDraft({ ...settingsDraft, pageDescription: v })}
                  multiline
                />
                <ImageUploadField
                  label="Vorschaubild zum Teilen"
                  helperText="Erscheint, wenn die Seite auf WhatsApp, Facebook oder LinkedIn geteilt wird. Ideal: 1200 × 630 Pixel. Leer = automatisches CVB-Office-Bild."
                  value={settingsDraft.shareImage || ''}
                  onChange={(url) => setSettingsDraft({ ...settingsDraft, shareImage: url })}
                />
                <ImageUploadField
                  label="Favicon (kleines Symbol im Browser-Tab)"
                  helperText="Quadratisches Bild, am besten PNG oder SVG. Leer = CVB-Office-Symbol."
                  value={settingsDraft.favicon || ''}
                  onChange={(url) => setSettingsDraft({ ...settingsDraft, favicon: url })}
                />
              </div>
            </div>

            <div className="pt-6 border-t border-[#A09048]/25 flex flex-col-reverse sm:flex-row items-center justify-between gap-4">
              <button
                type="button"
                onClick={async () => {
                  const confirmed = await showConfirmPopup({
                    title: 'Alle Inhalte zurücksetzen?',
                    message: 'Alle Texte, Listen und Preise werden auf die Standardinhalte zurückgesetzt. Die bisherigen Stände bleiben im Versionsverlauf erhalten.',
                    confirmText: 'Zurücksetzen',
                    danger: true,
                  });
                  if (!confirmed) return;
                  const res = await resetAllToDefaults();
                  if (res?.success) showSaveNotice('Inhalte auf die Standardinhalte zurückgesetzt.');
                }}
                className="text-xs text-stone-500 hover:text-red-700 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw size={14} />
                <span>Auf Standardinhalte zurücksetzen</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  const results = [await updateGeneralSettings(settingsDraft)];
                  if ((contentDraft.successMessage || '') !== (content.successMessage || '')) {
                    results.push(await updateContent({ successMessage: contentDraft.successMessage }));
                  }
                  if (results.every((r) => r?.success)) showSaveNotice('System-Einstellungen gespeichert.');
                }}
                className="tech-cta-primary group h-11 text-xs px-5"
              >
                <span>EINSTELLUNGEN SPEICHERN</span>
                <span className="tech-ci !w-7 !h-7">
                  <Save size={14} />
                </span>
              </button>
            </div>
          </div>
        </main>
      )}
      <ConfirmDialogHost />
    </div>
  );
};
