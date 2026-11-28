import { useState } from 'react';
import { ArrowUpRight, CalendarDays, ChevronRight, ClipboardCheck, Clock3, House, Link2, LogOut, Menu, MessageCircle, ShieldCheck, Stethoscope, UserRound, UsersRound, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import Brand from '../components/ui/Brand.jsx';
import CarmelinaWidget from '../components/CarmelinaWidget.jsx';

// TEAM 1 owns only the shell and navigation. TEAM 2 owns AuthContext.
// Purposefully few destinations: care first, discovery second.
// Carmelina non è una pagina: la voce del menu apre lo stesso riquadro del pulsante in basso a destra.
const carmelina = { id: 'ai', title: 'Carmelina', icon: MessageCircle };
const primary = [
  { id: 'dashboard', title: 'Home', icon: House },
  { id: 'recipients', title: 'Assistiti', icon: UserRound },
  { id: 'tasks', title: 'Registro', icon: ClipboardCheck },
  { id: 'calendar', title: 'Calendario', icon: CalendarDays },
  { id: 'history', title: 'Storico & Report', icon: Clock3 },
  carmelina,
];
const secondary = [{ id: 'professionals', title: 'Trova supporto', icon: UsersRound }];
const proPrimary = [
  { id: 'pro-area', title: 'Area professionista', icon: Stethoscope },
  { id: 'professionals', title: 'Elenco pubblico', icon: UsersRound },
];
const connections = { id: 'connections', title: 'Collegamenti', icon: Link2 };
const all = [connections, ...primary, ...proPrimary, ...secondary, { id: 'billing', title: 'Carmela Pro' }, { id: 'benvenuto', title: 'Benvenuto' }, { id: 'percorso', title: 'Percorso guidato' }];

// Carmelina: la voce del menu la apre a tutto schermo, il pulsante in basso a destra nel riquadro piccolo.
export default function AppLayout({ currentPage, navigate, children, chatMode = null, onChatModeChange }) {
  const { user, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const go = (page) => {
    navigate(page);
    setSidebarOpen(false);
    if (page !== 'ai') window.scrollTo({ top: 0, behavior: 'auto' });
  };
  const patient = user.role === 'patient';
  const professional = user.role === 'professional';
  // Il caregiver gestisce i collegamenti dalla pagina Assistiti: nel menu restano solo per il paziente.
  const availablePrimary = patient ? [connections, carmelina] : professional ? proPrimary : primary;
  const initials = (user.name || 'C').trim().slice(0, 1).toUpperCase();
  const currentLabel = all.find((item) => item.id === currentPage)?.title || 'Home';
  return <div className="app-shell">
    {sidebarOpen && <button className="nav-overlay" onClick={() => setSidebarOpen(false)} aria-label="Chiudi il menu" />}
    <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`} aria-label="Navigazione">
      <div className="sidebar-top">
        <button className="brand-button" aria-label="Torna alla home" onClick={() => go('dashboard')}><Brand /></button>
        <button className="icon-btn sidebar-close" aria-label="Chiudi il menu" onClick={() => setSidebarOpen(false)}><X size={20}/></button>
      </div>
      <div className="sidebar-group-label">IL TUO SPAZIO</div>
      <nav className="side-nav" aria-label="Navigazione principale">
        {availablePrimary.map(({ id, title, icon: Icon }) => <button key={id} type="button" className={`side-link ${currentPage === id || (id === 'ai' && chatMode) ? 'active' : ''} ${id === 'ai' ? 'side-link-ai' : ''}`}
          onClick={() => (id === 'ai' ? (setSidebarOpen(false), onChatModeChange(chatMode === 'grande' ? null : 'grande')) : go(id))}
          aria-current={currentPage === id ? 'page' : undefined} aria-expanded={id === 'ai' ? Boolean(chatMode) : undefined} aria-controls={id === 'ai' ? 'carmelina-panel' : undefined}>
          <Icon size={19} strokeWidth={1.85}/><span>{title}</span>{id === 'ai' && <span className="new-label">AI</span>}
        </button>)}
      </nav>
      {!patient && !professional && <>
      <div className="sidebar-group-label sidebar-second-label">ESPLORA</div>
      <nav className="side-nav" aria-label="Altre risorse">
        {secondary.map(({ id, title, icon: Icon }) => <button key={id} type="button" className={`side-link ${currentPage === id ? 'active' : ''}`} onClick={() => go(id)} aria-current={currentPage === id ? 'page' : undefined}><Icon size={19} strokeWidth={1.85}/><span>{title}</span></button>)}
      </nav>
      </>}
      {professional && <>
      <div className="sidebar-group-label sidebar-second-label">PIANO</div>
      <nav className="side-nav" aria-label="Abbonamento professionista">
        <button type="button" className={`side-link ${currentPage === 'billing' ? 'active' : ''}`} onClick={() => go('billing')}><ArrowUpRight size={19}/><span>Carmela Pro</span></button>
      </nav>
      </>}
      <div className="sidebar-spacer" />
      <div className="side-support-note"><span className="support-note-icon"><ShieldCheck size={18}/></span><p><strong>La tua privacy conta.</strong><span>Usa dati fittizi in questa anteprima.</span></p></div>
      <div className="sidebar-account"><span className="account-avatar">{initials}</span><div className="account-text"><strong>{user.name || 'Caregiver'}</strong><span>{user.isDemo ? 'Accesso dimostrativo' : (patient ? 'Paziente' : user.role === 'professional' ? 'Professionista' : 'Caregiver')}</span></div><button className="icon-btn signout-btn" type="button" onClick={signOut} title="Esci" aria-label="Esci"><LogOut size={18}/></button></div>
    </aside>
    <div className="workspace">
      <header className="topbar"><div className="topbar-leading"><button className="icon-btn menu-toggle" aria-label="Apri menu" onClick={() => setSidebarOpen(true)}><Menu size={21}/></button><span className="breadcrumbs">Il tuo spazio <ChevronRight size={14}/> <strong>{currentLabel}</strong></span></div><div className="topbar-trailing"><span className="session-pill"><span className="session-indicator"/>{user.isDemo ? 'Demo' : 'Account attivo'}</span><span className="topbar-avatar" aria-label={`Utente ${user.name}`}>{initials}</span></div></header>
      <main className="workspace-main" id="main-content">{children}</main>
      <footer className="workspace-footer">Carmela · Prototipo Startup Weekend Caserta <span>Non è un servizio medico.</span></footer>
    </div>
    <CarmelinaWidget mode={chatMode} onModeChange={onChatModeChange} />
  </div>;
}
