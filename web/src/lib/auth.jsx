import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { get, post, setToken, getToken } from './api.js';
import { clearOptionCache } from './hooks.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: getToken() ? 'loading' : 'anonymous', user: null, profile: {}, school: {}, meta: {} });

  const load = useCallback(async () => {
    try {
      const [me, meta] = await Promise.all([get('/auth/me'), get('/meta')]);
      setState({ status: 'ready', user: me.user, profile: me.profile || {}, school: me.school || {}, meta: meta.resources || {} });
    } catch {
      setToken(null);
      setState((s) => ({ ...s, status: 'anonymous', user: null }));
    }
  }, []);

  useEffect(() => {
    if (getToken()) load();
    const onExpired = () => setState((s) => ({ ...s, status: 'anonymous', user: null }));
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
    setState({ status: 'anonymous', user: null, profile: {}, school: {}, meta: {} });
  }, []);

  const value = useMemo(() => ({ ...state, login, logout, reload: load }), [state, login, logout, load]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

export const MANAGEMENT = ['admin', 'principal'];
export const isFamily = (role) => role === 'student' || role === 'parent';
/** True when the signed-in role is one of the given roles. */
export function useRole(...roles) {
  const { user } = useAuth();
  return !!user && roles.flat().includes(user.role);
}
