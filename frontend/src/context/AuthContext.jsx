import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const AuthContext = createContext(null);
const STORAGE_KEY = 'swiftparcel.auth';

function readStored() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved?.token && saved?.customer) return saved;
  } catch { /* ignore corrupt storage */ }
  return { token: null, customer: null };
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(readStored);

  const login = useCallback((token, customer) => {
    const next = { token, customer };
    setAuth(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  }, []);

  const logout = useCallback(() => {
    setAuth({ token: null, customer: null });
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  }, []);

  // { customer, token, role } + login() + logout()
  const value = useMemo(
    () => ({ customer: auth.customer, token: auth.token, role: auth.customer?.role ?? null, login, logout }),
    [auth, login, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
