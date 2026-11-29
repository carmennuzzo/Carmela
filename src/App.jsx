import { useEffect, useState } from 'react';
import { useAuth } from './context/AuthContext.jsx';
import { usePercorso } from './context/PercorsoContext.jsx';
import { useCareData } from './context/CareDataContext.jsx';
import LandingPage from './pages/LandingPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import AppLayout from './layout/AppLayout.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import TasksPage from './pages/TasksPage.jsx';
import CalendarPage from './pages/CalendarPage.jsx';
import ProfessionalsPage from './pages/ProfessionalsPage.jsx';
import ProAreaPage from './pages/ProAreaPage.jsx';
import ConnectionsPage from './pages/ConnectionsPage.jsx';
import BillingPage from './pages/BillingPage.jsx';
import BenvenutoPage from './pages/BenvenutoPage.jsx';
import PercorsoPage from './pages/PercorsoPage.jsx';
import GuidePage from './pages/GuidePage.jsx';
import RecipientsPage from './pages/RecipientsPage.jsx';
import AccountPage from './pages/AccountPage.jsx';

const screens = {
  dashboard: DashboardPage,
  tasks: TasksPage,
  daily: TasksPage,
  calendar: CalendarPage,
  history: TasksPage,
  professionals: ProfessionalsPage,
  'pro-area': ProAreaPage,
  billing: BillingPage,
  connections: ConnectionsPage,
  recipients: (props) => <RecipientsPage {...props} selectedIdOverride={props.recipientFocus} onSelectRecipient={props.onRecipientFocus} />,
  benvenuto: BenvenutoPage,
  percorso: PercorsoPage,
  guide: GuidePage,
  'guide-104': (props) => <GuidePage {...props} tutorial="legge104" />,
  account: AccountPage,
};

// TEAM 1 — deliberately simple internal routing for hackathon; later migrate to React Router.
export default function App() {
  const { user, loading } = useAuth();
  const { attivo: percorsoAttivo, percorso, segnaBenvenuto } = usePercorso();
  const { pronto: careReady } = useCareData();
  const [publicPage, setPublicPage] = useState('landing');
  const [loginAudience, setLoginAudience] = useState('family');
  const [page, setPage] = useState('dashboard');
  // Carmelina: null = chiusa, 'piccola' = riquadro in basso a destra, 'grande' = a tutto schermo.
  const [chatMode, setChatMode] = useState(null);
  // Assistito aperto nella pagina Assistiti (dalla sidebar "Le persone che segui").
  const [recipientFocus, setRecipientFocus] = useState(null);

  useEffect(() => {
    if (user?.role === 'professional') {
      setPage('pro-area');
    } else if (!user) {
      setPage('dashboard');
    }
  }, [user?.id, user?.role]);
  // Si aspettano anche gli assistiti: da loro dipendono benvenuto e percorso guidato.
  if (loading || (user && !careReady)) return <div className="fullscreen-loader" role="status">Caricamento Carmela…</div>;
  if (!user) {
    return publicPage === 'landing'
      ? <LandingPage onStart={(audience = 'family') => { setLoginAudience(audience); setPublicPage('login'); }} />
      : <LoginPage initialAudience={loginAudience} onBack={() => setPublicPage('landing')} />;
  }
  const professional = user.role === 'professional';
  // Gli assistiti vivono dentro la Home. Il paziente usa le stesse pagine del
  // caregiver sul suo profilo, più la pagina dei collegamenti con i caregiver.
  const patient = user.role === 'patient';
  const pagina = professional ? (['pro-area', 'billing', 'professionals', 'account'].includes(page) ? page : 'pro-area')
    : page === 'connections' && !patient ? 'dashboard'
    : ['benvenuto', 'percorso'].includes(page) && !percorsoAttivo ? 'dashboard' : page;
  // RF-08: al primo accesso il caregiver vede il benvenuto, finché non sceglie se iniziare.
  const currentPage = !professional && percorsoAttivo && !percorso.benvenutoVisto && pagina !== 'percorso' ? 'benvenuto' : pagina;
  const Screen = screens[currentPage] || DashboardPage;
  // RF-09: "ai" non è più una pagina, apre Carmelina in basso a destra.
  // Cambiando pagina Carmelina a tutto schermo si chiude, altrimenti la pagina nuova
  // resterebbe nascosta sotto; il riquadro piccolo invece resta aperto.
  const navigate = (destinazione, recipientId) => {
    if (destinazione === 'ai') return setChatMode('piccola');
    if (recipientId) setRecipientFocus(recipientId);
    // Dal benvenuto, scegliere una voce del menu vale come "Lo faccio più tardi":
    // altrimenti la pagina resterebbe il benvenuto e il menu sembrerebbe non andare.
    if (percorsoAttivo && !percorso.benvenutoVisto && destinazione !== 'percorso') segnaBenvenuto();
    setPage(destinazione);
    setChatMode((modo) => (modo === 'grande' ? null : modo));
  };
  return <AppLayout currentPage={currentPage === 'history' ? 'tasks' : currentPage} navigate={navigate} chatMode={chatMode} onChatModeChange={setChatMode} recipientFocus={recipientFocus}>
    <Screen key={`${user.id}-${currentPage}`} navigate={navigate} initialTab={currentPage === 'history' ? 'history' : 'today'}
      recipientFocus={recipientFocus} onRecipientFocus={setRecipientFocus} />
  </AppLayout>;
}
