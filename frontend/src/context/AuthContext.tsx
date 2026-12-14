import React, { createContext, useContext, useEffect, useState } from 'react';
import type { ActionKey, AuthUser, ResourceKey } from '../types/crm';

const TOKEN_STORAGE_KEY = 'simplecrm_auth_token';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  hasUsers: boolean;
  login: (email: string, password: string) => Promise<string | null>;
  setupFirstAdmin: (email: string, password: string) => Promise<string | null>;
  logout: () => void;
  can: (resource: ResourceKey, action: ActionKey) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

let fetchPatched = false;
function ensureFetchAuthInterceptor() {
  if (fetchPatched) return;
  fetchPatched = true;
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.pathname
          : input.url;
    if (url.startsWith('/api')) {
      const token = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (token) {
        const headers = new Headers(init?.headers ?? {});
        if (!headers.has('Authorization')) {
          headers.set('Authorization', `Bearer ${token}`);
        }
        return originalFetch(input, { ...init, headers });
      }
    }
    return originalFetch(input, init);
  };
}

ensureFetchAuthInterceptor();

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [hasUsers, setHasUsers] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);

  const bootstrapAuth = async () => {
    setLoading(true);
    try {
      const statusRes = await fetch('/api/auth/status');
      if (statusRes.ok) {
        const st = await statusRes.json();
        setHasUsers(Boolean(st.hasUsers));
      }

      const token = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (token) {
        const meRes = await fetch('/api/auth/me');
        if (meRes.ok) {
          const data = await meRes.json();
          setUser(data.user);
        } else {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          setUser(null);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    bootstrapAuth();
  }, []);

  const login = async (email: string, password: string): Promise<string | null> => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return data.error ?? 'Error al iniciar sesión';
    }
    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
    setUser(data.user);
    setHasUsers(true);
    return null;
  };

  const setupFirstAdmin = async (
    email: string,
    password: string
  ): Promise<string | null> => {
    const res = await fetch('/api/auth/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return data.error ?? 'Error al crear administrador';
    }
    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
    setUser(data.user);
    setHasUsers(true);
    return null;
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setUser(null);
  };

  const can = (resource: ResourceKey, action: ActionKey): boolean => {
    if (!user) return false;
    if (user.isAdmin) return true;
    return Boolean(user.permissions?.[resource]?.[action]);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, hasUsers, login, setupFirstAdmin, logout, can }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
};
