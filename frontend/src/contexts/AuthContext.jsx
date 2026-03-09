import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import * as api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const normalizeUser = (u) => {
    if (!u) return null;
    return { ...u, role: u.role_name || u.role };
  };

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.auth.me();
      setUser(normalizeUser(res?.data ?? res));
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function initAuth() {
      try {
        await api.auth.refresh();
        if (!cancelled) {
          await refreshUser();
        }
      } catch {
        if (!cancelled) {
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    initAuth();
    return () => { cancelled = true; };
  }, [refreshUser]);

  const login = async (email, password) => {
    const res = await api.auth.login(email, password);
    const payload = res?.data ?? res;
    api.setToken(payload.access_token);
    setUser(normalizeUser(payload.user));
  };

  const register = async (name, email, password) => {
    await api.auth.register(name, email, password);
  };

  const logout = async () => {
    try {
      await api.auth.logout();
    } finally {
      api.clearToken();
      setUser(null);
    }
  };

  const value = {
    user,
    loading,
    login,
    register,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
