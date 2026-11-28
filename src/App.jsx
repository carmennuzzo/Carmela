import { useState } from 'react';
import { useAuth } from './context/AuthContext.jsx';
import { usePercorso } from './context/PercorsoContext.jsx';
import LandingPage from './pages/LandingPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import AppLayout from './layout/AppLayout.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import RecipientsPage from './pages/RecipientsPage.jsx';
import TasksPage from './pages/TasksPage.jsx';
import CarmelinaPage from './pages/CarmelinaPage.jsx';
import ProfessionalsPage from './pages/ProfessionalsPage.jsx';
import ConnectionsPage from './pages/ConnectionsPage.jsx';
import BillingPage from './pages/BillingPage.jsx';
import BenvenutoPage from './pages/BenvenutoPage.jsx';
import PercorsoPage from './pages/PercorsoPage.jsx';

const screens = {
  dashboard: DashboardPage,
  recipients: RecipientsPage,
  tasks: TasksPage,
  ai: CarmelinaPage,
  professionals: ProfessionalsPage,
  billing: BillingPage,
  connections: ConnectionsPage,
  benvenuto: BenvenutoPage,
  percorso: PercorsoPage,
};

// TEAM 1 — deliberately simple internal routing for hackathon; later migrate to React Router.
export default function App() {
  const { user, loading } = useAuth();
  const { attivo: percorsoAttivo, percorso } = usePercorso();
  const [publicPage, setPublicPage] = useState('landing');
  const [page, setPage] = useState('dashboard');
  if (loading) return <div className="fullscreen-loader" role="status">Caricamento Carmela…</div>;
  if (!user) {
    return publicPage === 'landing'
      ? <LandingPage onStart={() => setPublicPage('login')} />
      : <LoginPage onBack={() => setPublicPage('landing')} />;
  }
  const canManageConnections = user.role === 'caregiver' && !user.isDemo;
  const pagina = user.role === 'patient' ? 'connections'
    : page === 'connections' && !canManageConnections ? 'dashboard'
    : ['benvenuto', 'percorso'].includes(page) && !percorsoAttivo ? 'dashboard' : page;
  // RF-08: al primo accesso il caregiver vede il benvenuto, finché non sceglie se iniziare.
  const currentPage = percorsoAttivo && !percorso.benvenutoVisto && pagina !== 'percorso' ? 'benvenuto' : pagina;
  const Screen = screens[currentPage] || DashboardPage;
  return <AppLayout currentPage={currentPage} navigate={setPage}>
    <Screen key={user.id} navigate={setPage} />
  </AppLayout>;
}
