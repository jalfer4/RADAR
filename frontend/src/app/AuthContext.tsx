import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  api,
  setAccessToken,
  type TenantBranding,
  type UserSession,
} from '@/lib/api';
import { createRealtimeSocket, type LiveAlertEvent } from '@/lib/realtime';

interface AuthContextValue {
  booting: boolean;
  requiresSetup: boolean;
  user: UserSession | null;
  tenant: TenantBranding | null;
  theme: 'dark' | 'light';
  wsConnected: boolean;
  liveNotifications: LiveAlertEvent[];
  toggleTheme: () => void;
  login: (username: string, password: string, tenantSlug?: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshBoot: () => Promise<void>;
  updateTenantLocal: (next: Partial<TenantBranding>) => void;
  clearNotifications: () => void;
  hasPermission: (perm: string) => boolean;
  hasModule: (code: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function applyBrandingCss(branding: TenantBranding | null) {
  if (!branding) return;
  const root = document.documentElement;
  if (branding.primaryColor) {
    root.style.setProperty('--radar-primary', branding.primaryColor);
  }
  if (branding.accentColor) {
    root.style.setProperty('--radar-accent', branding.accentColor);
  }
  if (branding.commercialName) {
    document.title = `${branding.commercialName} — RADAR NOC`;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [booting, setBooting] = useState(true);
  const [requiresSetup, setRequiresSetup] = useState(false);
  const [user, setUser] = useState<UserSession | null>(null);
  const [tenant, setTenant] = useState<TenantBranding | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [liveNotifications, setLiveNotifications] = useState<LiveAlertEvent[]>([]);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = window.localStorage.getItem('radar_ui_theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    window.localStorage.setItem('radar_ui_theme', theme);
  }, [theme]);

  const refreshBoot = useCallback(async () => {
    setBooting(true);
    try {
      const setup = await api.getSetupStatus();
      setRequiresSetup(setup.requiresSetup);

      if (setup.requiresSetup) {
        const pub = await api.getPublicBranding();
        setTenant(pub);
        applyBrandingCss(pub);
        setUser(null);
        setAccessToken(null);
        return;
      }

      try {
        const auth = await api.refresh();
        setAccessToken(auth.accessToken);
        setUser(auth.user);
        setTenant(auth.tenant);
        applyBrandingCss(auth.tenant);
      } catch {
        setAccessToken(null);
        setUser(null);
        const pub = await api.getPublicBranding();
        setTenant(pub);
        applyBrandingCss(pub);
      }
    } finally {
      setBooting(false);
    }
  }, []);

  useEffect(() => {
    void refreshBoot();
  }, [refreshBoot]);

  // Conexión Socket.IO aislada por Tenant cuando hay usuario autenticado
  useEffect(() => {
    if (!user) {
      setWsConnected(false);
      return;
    }

    const socket = createRealtimeSocket();
    if (!socket) return;

    socket.on('connect', () => setWsConnected(true));
    socket.on('disconnect', () => setWsConnected(false));

    socket.on('alert:created', (event: LiveAlertEvent) => {
      setLiveNotifications((prev) => [event, ...prev].slice(0, 20));
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    });

    socket.on('alert:updated', () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    });

    socket.on('asset:statusChanged', () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['topology'] });
      void queryClient.invalidateQueries({ queryKey: ['sites'] });
    });

    socket.on('topology:changed', () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['topology'] });
      void queryClient.invalidateQueries({ queryKey: ['sites'] });
    });

    return () => {
      socket.disconnect();
    };
  }, [user, queryClient]);

  const login = async (username: string, password: string, tenantSlug?: string) => {
    const auth = await api.login(username, password, tenantSlug);
    setAccessToken(auth.accessToken);
    setUser(auth.user);
    setTenant(auth.tenant);
    applyBrandingCss(auth.tenant);
  };

  const logout = async () => {
    try {
      await api.logout();
    } finally {
      setAccessToken(null);
      setUser(null);
      setLiveNotifications([]);
      queryClient.clear();
    }
  };

  const updateTenantLocal = (next: Partial<TenantBranding>) => {
    setTenant((prev) => {
      const merged = prev ? { ...prev, ...next } : (next as TenantBranding);
      applyBrandingCss(merged);
      return merged;
    });
  };

  const hasPermission = (perm: string) => {
    if (!user) return false;
    return user.isSuperAdmin || user.permissions.includes(perm);
  };

  const hasModule = (code: string) => {
    if (code === 'core') return true;
    return Boolean(tenant?.enabledModules?.includes(code));
  };

  return (
    <AuthContext.Provider
      value={{
        booting,
        requiresSetup,
        user,
        tenant,
        theme,
        wsConnected,
        liveNotifications,
        toggleTheme: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
        login,
        logout,
        refreshBoot,
        updateTenantLocal,
        clearNotifications: () => setLiveNotifications([]),
        hasPermission,
        hasModule,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
