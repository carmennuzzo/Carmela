import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  House,
  Link2,
  LockKeyhole,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Pencil,
  Phone,
  ShieldCheck,
  Stethoscope,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useCareData } from '../context/CareDataContext.jsx';
import Brand from '../components/ui/Brand.jsx';
import CarmelinaWidget from '../components/CarmelinaWidget.jsx';
import DeleteProfileBanner from '../components/DeleteProfileBanner.jsx';
import { loadProPreviewProfile } from '../lib/professionalProfile.js';

// TEAM 1 owns only the shell and navigation. TEAM 2 owns AuthContext.
// Purposefully few destinations: care first, discovery second.
// Carmelina non è una pagina: la voce del menu apre lo stesso riquadro del pulsante in basso a destra.
const carmelina = { id: 'ai', title: 'Carmelina', icon: MessageCircle };
const primary = [
  { id: 'dashboard', title: 'Home', icon: House },
  { id: 'tasks', title: 'Registro e Storico', icon: ClipboardCheck },
  { id: 'calendar', title: 'Calendario', icon: CalendarDays },
  carmelina,
];
// RF-20: i tutorial (per ora la Legge 104) stanno in Esplora, fuori dal limite di 5 voci principali.
const guida = { id: 'guide', title: 'Tutorial', icon: BookOpen };
const secondary = [guida, { id: 'professionals', title: 'Professionisti', icon: UsersRound }];
// Una voce resta evidenziata anche nelle sue sottopagine (es. 'guide-104' sotto 'guide').
const attiva = (currentPage, id) => currentPage === id || currentPage.startsWith(`${id}-`);
const proPrimary = [
  { id: 'pro-area', title: 'Area professionista', icon: Stethoscope },
  { id: 'professionals', title: 'Elenco pubblico', icon: UsersRound },
];
const connections = { id: 'connections', title: 'Collegamenti', icon: Link2 };
const all = [
  connections,
  ...primary,
  ...proPrimary,
  ...secondary,
  { id: 'billing', title: 'Carmela Pro' },
  { id: 'benvenuto', title: 'Benvenuto' },
  { id: 'percorso', title: 'Percorso guidato' },
  { id: 'guide-104', title: 'Tutorial Legge 104' },
];

function loadPersonalProfile(user) {
  const defaults = {
    displayName: user?.name || 'Caregiver',
    phone: user?.isDemo ? '+39 333 000 0000 (esempio)' : '',
    city: user?.isDemo ? 'Caserta, Campania' : '',
  };
  if (typeof window === 'undefined' || !window.localStorage || !user?.id) return defaults;
  try {
    const raw = window.localStorage.getItem(`carmela.personalProfile.${user.id}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return { ...defaults, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
  } catch {
    return defaults;
  }
}

function savePersonalProfile(userId, profile) {
  if (typeof window === 'undefined' || !window.localStorage || !userId) return;
  try {
    window.localStorage.setItem(`carmela.personalProfile.${userId}`, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors in preview mode.
  }
}

// Carmelina: la voce del menu la apre a tutto schermo, il pulsante in basso a destra nel riquadro piccolo.
export default function AppLayout({ currentPage, navigate, children, chatMode = null, onChatModeChange }) {
  const { user, signOut } = useAuth();
  const { recipients } = useCareData();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [personalProfile, setPersonalProfile] = useState(() => loadPersonalProfile(user));
  const [draftProfile, setDraftProfile] = useState(() => loadPersonalProfile(user));
  const accountMenuRef = useRef(null);

  useEffect(() => {
    const loaded = loadPersonalProfile(user);
    setPersonalProfile(loaded);
    setDraftProfile(loaded);
    setEditingProfile(false);
  }, [user]);

  useEffect(() => {
    if (!accountMenuOpen) return undefined;
    const handleOutsideClick = (event) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target)) {
        setAccountMenuOpen(false);
        setEditingProfile(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setAccountMenuOpen(false);
        setEditingProfile(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [accountMenuOpen]);

  const go = (page) => {
    navigate(page);
    setSidebarOpen(false);
    setAccountMenuOpen(false);
    setEditingProfile(false);
    if (page !== 'ai') window.scrollTo({ top: 0, behavior: 'auto' });
  };

  function handleSavePersonalProfile(event) {
    event.preventDefault();
    const cleaned = {
      displayName: draftProfile.displayName.trim() || user?.name || 'Caregiver',
      phone: draftProfile.phone.trim(),
      city: draftProfile.city.trim(),
    };
    setPersonalProfile(cleaned);
    savePersonalProfile(user?.id, cleaned);
    setEditingProfile(false);
  }

  const patient = user.role === 'patient';
  const professional = user.role === 'professional';
  const availablePrimary = patient ? [connections, guida, carmelina] : professional ? proPrimary : primary;
  const shownName = personalProfile.displayName || user.name || 'Caregiver';
  const initials = shownName.trim().slice(0, 1).toUpperCase();
  const currentLabel = all.find((item) => item.id === currentPage)?.title || 'Home';
  const roleLabel = user.isDemo
    ? 'Accesso dimostrativo'
    : patient
      ? 'Paziente'
      : professional
        ? 'Dottore · Professionista'
        : 'Caregiver familiare';
  const roleExtended = patient
    ? 'Paziente (account collegato)'
    : professional
      ? 'Dottore / Professionista'
      : 'Caregiver familiare';
  const proInfo = professional ? loadProPreviewProfile(shownName) : null;
  const recipientNames = recipients.map((r) => r.nickname).filter(Boolean);
  // Con Carmelina a tutto schermo la pagina sotto non si vede: nel menu resta evidenziata solo lei.
  const evidenziata = (id) => (chatMode === 'grande' ? id === 'ai' : attiva(currentPage, id) || (id === 'ai' && Boolean(chatMode)));

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <button className="nav-overlay" onClick={() => setSidebarOpen(false)} aria-label="Chiudi il menu" />
      )}
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`} aria-label="Navigazione">
        <div className="sidebar-top">
          <button
            className="brand-button"
            aria-label="Torna alla home"
            onClick={() => go(professional ? 'pro-area' : 'dashboard')}
          >
            <Brand />
          </button>
          <button className="icon-btn sidebar-close" aria-label="Chiudi il menu" onClick={() => setSidebarOpen(false)}>
            <X size={20} />
          </button>
        </div>
        <div className="sidebar-group-label">IL TUO SPAZIO</div>
        <nav className="side-nav" aria-label="Navigazione principale">
          {availablePrimary.map(({ id, title, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`side-link ${evidenziata(id) ? 'active' : ''} ${id === 'ai' ? 'side-link-ai' : ''}`}
              onClick={() =>
                id === 'ai'
                  ? (setSidebarOpen(false), setAccountMenuOpen(false), onChatModeChange(chatMode === 'grande' ? null : 'grande'))
                  : go(id)
              }
              aria-current={currentPage === id ? 'page' : undefined}
              aria-expanded={id === 'ai' ? Boolean(chatMode) : undefined}
              aria-controls={id === 'ai' ? 'carmelina-panel' : undefined}
            >
              <Icon size={19} strokeWidth={1.85} />
              <span>{title}</span>
              {id === 'ai' && <span className="new-label">AI</span>}
            </button>
          ))}
        </nav>
        {!patient && !professional && (
          <>
            <div className="sidebar-group-label sidebar-second-label">ESPLORA</div>
            <nav className="side-nav" aria-label="Altre risorse">
              {secondary.map(({ id, title, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  className={`side-link ${evidenziata(id) ? 'active' : ''}`}
                  onClick={() => go(id)}
                  aria-current={currentPage === id ? 'page' : undefined}
                >
                  <Icon size={19} strokeWidth={1.85} />
                  <span>{title}</span>
                </button>
              ))}
            </nav>
          </>
        )}
        {professional && (
          <>
            <div className="sidebar-group-label sidebar-second-label">PIANO</div>
            <nav className="side-nav" aria-label="Abbonamento professionista">
              <button
                type="button"
                className={`side-link ${currentPage === 'billing' ? 'active' : ''}`}
                onClick={() => go('billing')}
              >
                <ArrowUpRight size={19} />
                <span>Carmela Pro</span>
              </button>
            </nav>
          </>
        )}
        <div className="sidebar-spacer" />
        <div className="side-support-note">
          <span className="support-note-icon">
            <ShieldCheck size={18} />
          </span>
          <p>
            <strong>La tua privacy conta.</strong>
            <span>Usa dati fittizi in questa anteprima.</span>
          </p>
        </div>

        <div className="sidebar-account-wrap" ref={accountMenuRef}>
          {accountMenuOpen && (
            <div className="account-menu-popover" role="dialog" aria-label="Profilo personale e opzioni account">
              <div className="account-menu-head">
                <span className="account-avatar">{initials}</span>
                <div className="account-menu-identity">
                  <strong>{shownName}</strong>
                  <small>{user.email || 'demo@carmela.example'}</small>
                  <span className="account-role-pill">{roleExtended}</span>
                </div>
              </div>

              <div className="account-profile-card">
                <div className="account-profile-top">
                  <span className="eyebrow">IL TUO PROFILO PERSONALE</span>
                  {!editingProfile && (
                    <button
                      type="button"
                      className="account-edit-btn"
                      onClick={() => {
                        setDraftProfile(personalProfile);
                        setEditingProfile(true);
                      }}
                    >
                      <Pencil size={12} /> Modifica
                    </button>
                  )}
                </div>

                {editingProfile ? (
                  <form className="account-profile-form" onSubmit={handleSavePersonalProfile}>
                    <label>
                      Nome visualizzato
                      <input
                        required
                        maxLength={60}
                        value={draftProfile.displayName}
                        onChange={(e) => setDraftProfile({ ...draftProfile, displayName: e.target.value })}
                      />
                    </label>
                    <label>
                      Telefono personale
                      <input
                        maxLength={40}
                        value={draftProfile.phone}
                        onChange={(e) => setDraftProfile({ ...draftProfile, phone: e.target.value })}
                        placeholder="+39 333 000 0000"
                      />
                    </label>
                    <label>
                      Città / Zona
                      <input
                        maxLength={60}
                        value={draftProfile.city}
                        onChange={(e) => setDraftProfile({ ...draftProfile, city: e.target.value })}
                        placeholder="Es. Caserta, Campania"
                      />
                    </label>
                    <div className="inline-check-actions">
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setEditingProfile(false)}
                      >
                        Annulla
                      </button>
                      <button type="submit" className="btn btn-primary btn-sm">
                        <Check size={13} /> Salva
                      </button>
                    </div>
                  </form>
                ) : (
                  <dl className="account-info-list">
                    <div className="account-info-row">
                      <dt>
                        <UserRound size={13} /> Ruolo
                      </dt>
                      <dd>{roleExtended}</dd>
                    </div>
                    <div className="account-info-row">
                      <dt>
                        <Mail size={13} /> Email
                      </dt>
                      <dd>{user.email || 'demo@carmela.example'}</dd>
                    </div>
                    <div className="account-info-row">
                      <dt>
                        <Phone size={13} /> Telefono
                      </dt>
                      <dd>{personalProfile.phone || 'Non indicato'}</dd>
                    </div>
                    <div className="account-info-row">
                      <dt>
                        <MapPin size={13} /> Zona
                      </dt>
                      <dd>{personalProfile.city || 'Non indicata'}</dd>
                    </div>
                    {!patient && !professional && (
                      <div className="account-info-row">
                        <dt>
                          <UsersRound size={13} /> Assistiti
                        </dt>
                        <dd>
                          {recipientNames.length ? `${recipientNames.length} (${recipientNames.join(', ')})` : 'Nessuno'}
                        </dd>
                      </div>
                    )}
                    {professional && proInfo && (
                      <div className="account-info-row">
                        <dt>
                          <Stethoscope size={13} /> Albo
                        </dt>
                        <dd>
                          {proInfo.numeroIscrizione || 'Da verificare'} · {proInfo.provinciaOrdine || proInfo.provincia}
                        </dd>
                      </div>
                    )}
                  </dl>
                )}

                <div className="account-menu-privacy">
                  <LockKeyhole size={13} />
                  <span>{user.isDemo ? 'Sessione demo locale (dati non salvati online)' : 'Account protetto · Dati privati'}</span>
                </div>
              </div>

              <div className="account-menu-divider" />

              <div className="account-menu-section">
                <button
                  type="button"
                  className="account-menu-item"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    setEditingProfile(false);
                    signOut();
                  }}
                >
                  <LogOut size={15} />
                  <span>Esci dall’account</span>
                </button>
                <DeleteProfileBanner compact />
              </div>
            </div>
          )}

          <div className="sidebar-account">
            <button
              type="button"
              className={`sidebar-account-trigger ${accountMenuOpen ? 'is-open' : ''}`}
              onClick={() => setAccountMenuOpen((open) => !open)}
              aria-expanded={accountMenuOpen}
              aria-haspopup="dialog"
              aria-label={`Profilo personale di ${shownName}`}
            >
              <span className="account-avatar">{initials}</span>
              <div className="account-text">
                <strong>{shownName}</strong>
                <span>{roleLabel}</span>
              </div>
              <ChevronUp size={16} className="account-chevron" />
            </button>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="topbar-leading">
            <button className="icon-btn menu-toggle" aria-label="Apri menu" onClick={() => setSidebarOpen(true)}>
              <Menu size={21} />
            </button>
            <span className="breadcrumbs">
              Il tuo spazio <ChevronRight size={14} /> <strong>{currentLabel}</strong>
            </span>
          </div>
          <div className="topbar-trailing">
            <span className="session-pill">
              <span className="session-indicator" />
              {user.isDemo ? 'Demo' : 'Account attivo'}
            </span>
            <span className="topbar-avatar" aria-label={`Utente ${shownName}`}>
              {initials}
            </span>
          </div>
        </header>
        <main className="workspace-main" id="main-content">
          {children}
        </main>
        <footer className="workspace-footer">
          Carmela · Prototipo Startup Weekend Caserta <span>Non è un servizio medico.</span>
        </footer>
      </div>
      <CarmelinaWidget mode={chatMode} onModeChange={onChatModeChange} />
    </div>
  );
}
