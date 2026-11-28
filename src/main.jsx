import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { CareDataProvider } from './context/CareDataContext.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <CareDataProvider>
        <App />
      </CareDataProvider>
    </AuthProvider>
  </React.StrictMode>,
);
