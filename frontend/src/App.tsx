import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Activity } from 'lucide-react';
import { AuthProvider, useAuth } from '@/app/AuthContext';
import { AppShell } from '@/layouts/AppShell';
import { SetupWizardPage } from '@/features/setup-wizard/SetupWizardPage';
import { LoginPage } from '@/features/auth/LoginPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { SitesPage } from '@/features/sites/SitesPage';
import { TopologyPage } from '@/features/topology/TopologyPage';
import { AlertsPage } from '@/features/alerts/AlertsPage';
import { AdminPage } from '@/features/admin/AdminPage';
import { HelpCenterPage } from '@/features/help-center/HelpCenterPage';
import { ModulePlaceholderPage } from '@/features/modules/ModulePlaceholderPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 10_000,
    },
  },
});

function RadarRouter() {
  const { booting, requiresSetup, user } = useAuth();

  if (booting) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <div
          className="flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg animate-pulse"
          style={{ backgroundColor: 'var(--radar-primary)' }}
        >
          <Activity className="h-6 w-6" />
        </div>
        <p className="text-xs font-medium text-[var(--text-muted)]">
          Inicializando consola RADAR...
        </p>
      </div>
    );
  }

  if (requiresSetup) {
    return (
      <Routes>
        <Route path="*" element={<SetupWizardPage />} />
      </Routes>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/sites" element={<SitesPage />} />
        <Route path="/topology" element={<TopologyPage />} />
        <Route path="/alerts" element={<AlertsPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/ayuda" element={<HelpCenterPage />} />
        <Route path="/modules/:moduleCode" element={<ModulePlaceholderPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <RadarRouter />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
