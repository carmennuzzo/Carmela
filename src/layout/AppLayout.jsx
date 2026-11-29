import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  House,
  Link2,
  Menu,
  MessageCircle,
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
import UserAvatar from '../components/ui/UserAvatar.jsx';
import { avatarAssistito } from '../lib/avatar.js';
import { EVENTO_PROFILO, loadPersonalProfile } from '../lib/profiloPersonale.js';

// TEAM 1 owns only the shell and navigation. TEAM 2 owns AuthContext.
// Purposefully few destinations: care first, discovery second.
// Carmelina non è una pagina: la voce del menu apre lo stesso riquadro del pulsante in basso a destra.
const carmelina = { id: 'ai', title: 'Carmelina', icon: MessageCircle };
const primary = [
  { id: 'dashboard', title: 'Home', icon: House },
  { id: 'recipients', title: 'Assistiti', icon: UserRound },
  { id: 'tasks', title: 'Registro e storico', icon: ClipboardCheck },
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
  { id: 'account', title: 'Il tuo profilo' },
];

// Carmelina: la voce del menu la apre a tutto schermo, il pulsante in basso a destra nel riquadro piccolo.
export default function AppLayout({ currentPage, navigate, children, chatMode = null, onChatModeChange, recipientFocus = null }) {
  const { user, signOut } = useAuth();
  const { recipients } = useCareData();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [personalProfile, setPersonalProfile] = useState(() => loadPersonalProfile(user));

  // Il nome mostrato si aggiorna quando lo modifichi dalla pagina "Il tuo profilo".
  useEffect(() => { setPersonalProfile(loadPersonalProfile(user)); }, [user]);
  // Con il menu aperto sul telefono la pagina sotto non scorre.
  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const prima = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prima; };
  }, [sidebarOpen]);
  useEffect(() => {
    const aggiorna = (e) => setPersonalProfile(e.detail);
    window.addEventListener(EVENTO_PROFILO, aggiorna);
    return () => window.removeEventListener(EVENTO_PROFILO, aggiorna);
  }, []);

  const go = (page, recipientId) => {
    navigate(page, recipientId);
    setSidebarOpen(false);
    if (page !== 'ai') window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const patient = user.role === 'patient';
  const professional = user.role === 'professional';
  // Il paziente gestisce il suo profilo come un caregiver: stesse voci, più i collegamenti.
  const availablePrimary = patient ? [...primary.filter((v) => v !== carmelina), connections, carmelina]
    : professional ? proPrimary : primary;
  const shownName = personalProfile.displayName || user.name || 'Caregiver';
  const currentLabel = all.find((item) => item.id === currentPage)?.title || 'Home';
  const roleLabel = user.isDemo
    ? 'Accesso dimostrativo'
    : patient
      ? 'Paziente'
      : professional
        ? 'Dottore · Professionista'
        : 'Caregiver familiare';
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
          {availablePrimary.map(({ id, title: titolo, icon: Icon }) => { const title = patient && id === 'recipients' ? 'Profilo di cura' : titolo; return (
            <button
              key={id}
              type="button"
              className={`side-link ${evidenziata(id) ? 'active' : ''} ${id === 'ai' ? 'side-link-ai' : ''}`}
              onClick={() =>
                id === 'ai'
                  ? (setSidebarOpen(false), onChatModeChange(chatMode === 'grande' ? null : 'grande'))
                  : go(id, id === 'recipients' ? recipientFocus || recipients[0]?.id : undefined)
              }
              aria-current={currentPage === id ? 'page' : undefined}
              aria-expanded={id === 'ai' ? Boolean(chatMode) : undefined}
              aria-controls={id === 'ai' ? 'carmelina-panel' : undefined}
            >
              <Icon size={19} strokeWidth={1.85} />
              <span>{title}</span>
              {id === 'ai' && <span className="new-label">AI</span>}
            </button>
          ); })}
        </nav>
        {!professional && !patient && recipients.length > 0 && (
          <>
            {/* Gli assistiti a portata di clic: aprono la loro scheda nella pagina Assistiti.
                Il paziente non ne ha bisogno: il suo profilo è la voce "Profilo di cura". */}
            <div className="sidebar-group-label sidebar-second-label">LE PERSONE CHE SEGUI</div>
            <nav className="side-nav side-people" aria-label="Le persone che segui">
              {recipients.map((r, i) => {
                const aperto = currentPage === 'recipients' && (recipientFocus ? recipientFocus === r.id : i === 0) && chatMode !== 'grande';
                return (
                  <button key={r.id} type="button" className={`side-person ${aperto ? 'active' : ''}`}
                    onClick={() => go('recipients', r.id)} aria-current={aperto ? 'page' : undefined}>
                    <UserAvatar className={`side-person-avatar avatar-shade-${i % 4}`} src={avatarAssistito(r)} nome={r.nickname || 'A'} />
                    <span className="side-person-name">{r.nickname}</span>
                    {r.relationship && <small>{r.relationship}</small>}
                  </button>
                );
              })}
            </nav>
          </>
        )}
        {!professional && (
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

        <div className="sidebar-account-wrap">
          <div className="sidebar-account">
            <button
              type="button"
              className={`sidebar-account-trigger ${currentPage === 'account' ? 'is-current' : ''}`}
              onClick={() => go('account')}
              aria-current={currentPage === 'account' ? 'page' : undefined}
              aria-label={`Apri il tuo profilo: ${shownName}`}
            >
              <UserAvatar className="account-avatar" profilo={personalProfile} nome={shownName} />
              <div className="account-text">
                <strong>{shownName}</strong>
                <span>{roleLabel}</span>
              </div>
              <ChevronRight size={16} className="account-chevron" />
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
            <button type="button" className="topbar-avatar-btn" onClick={() => go('account')} aria-label={`Apri il tuo profilo: ${shownName}`} title="Il tuo profilo">
              <UserAvatar className="topbar-avatar" profilo={personalProfile} nome={shownName} />
            </button>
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
