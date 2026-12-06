'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { get, post, setToken, getToken } from './api.js';
import { clearOptionCache } from './hooks.js';

const AuthContext = createContext(null);
const EMPTY = { user: null, profile: {}, school: {}, meta: {} };

/**
 * Session state for the whole app. Status starts as "loading" on both server and client
 * (the token lives in localStorage, which only the browser can read), then resolves to
 * "ready" or "anonymous" after mount, so server and client render the same first frame.
 */
export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', ...EMPTY });

  const load = useCallback(async () => {
    try {
      const [me, meta] = await Promise.all([get('/auth/me'), get('/meta')]);
      setState({ status: 'ready', user: me.user, profile: me.profile || {}, school: me.school || {}, meta: meta.resources || {} });
    } catch {
      setToken(null);
      setState({ status: 'anonymous', ...EMPTY });
    }
  }, []);

  useEffect(() => {
    if (getToken()) load();
    else setState({ status: 'anonymous', ...EMPTY });
    const onExpired = () => setState({ status: 'anonymous', ...EMPTY });
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, [load]);

  const login = useCallback(async (username, password) => {
    const { token } = await post('/auth/login', { username, password });
    setToken(token);
    clearOptionCache();
    await load();
  }, [load]);

  const logout = useCallback(() => {
    setToken(null);
    clearOptionCache();
    setState({ status: 'anonymous', ...EMPTY });
  }, []);

  const value = useMemo(() => ({ ...state, login, logout, reload: load }), [state, login, logout, load]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

export const MANAGEMENT = ['admin', 'principal'];
export const isFamily = (role) => role === 'student' || role === 'parent';
/** Home screen for a role. */
export const homeFor = (role) => (role === 'superadmin' ? '/superadmin' : isFamily(role) ? '/portal' : '/dashboard');

/** True when the signed-in role is one of the given roles. */
export function useRole(...roles) {
  const { user } = useAuth();
  return !!user && roles.flat().includes(user.role);
}
