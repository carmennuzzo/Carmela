import { useState } from 'react';
import { useAuth } from './context/AuthContext.jsx';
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

const screens = {
  dashboard: DashboardPage,
  recipients: RecipientsPage,
  tasks: TasksPage,
  ai: CarmelinaPage,
  professionals: ProfessionalsPage,
  billing: BillingPage,
  connections: ConnectionsPage,
};

// TEAM 1 — deliberately simple internal routing for hackathon; later migrate to React Router.
export default function App() {
  const { user, loading } = useAuth();
  const [publicPage, setPublicPage] = useState('landing');
  const [page, setPage] = useState('dashboard');
  if (loading) return <div className="fullscreen-loader" role="status">Caricamento Carmela…</div>;
  if (!user) {
    return publicPage === 'landing'
      ? <LandingPage onStart={() => setPublicPage('login')} />
      : <LoginPage onBack={() => setPublicPage('landing')} />;
  }
  const canManageConnections = user.role === 'caregiver' && !user.isDemo;
  const currentPage = user.role === 'patient' ? 'connections'
    : page === 'connections' && !canManageConnections ? 'dashboard' : page;
  const Screen = screens[currentPage] || DashboardPage;
  return <AppLayout currentPage={currentPage} navigate={setPage}>
    <Screen key={user.id} navigate={setPage} />
  </AppLayout>;
}
