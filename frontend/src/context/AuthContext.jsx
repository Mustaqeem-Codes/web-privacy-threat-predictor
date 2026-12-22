import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  login as apiLogin,
  register as apiRegister,
  me as apiMe,
  getStoredToken,
  setStoredToken,
  clearStoredToken,
  setOnUnauthorized,
} from '../services/api';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(() => (getStoredToken() ? 'loading' : 'anon'));

  const handleSessionExpired = useCallback(() => {
    clearStoredToken();
    setUser(null);
    setStatus('anon');
    navigate('/login', {
      replace: true,
      state: { notice: 'Your session ended. Please log in again.' },
    });
  }, [navigate]);

  useEffect(() => {
    setOnUnauthorized(handleSessionExpired);
    return () => setOnUnauthorized(null);
  }, [handleSessionExpired]);

  useEffect(() => {
    let isMounted = true;
    const token = getStoredToken();

    if (!token) {
      setStatus('anon');
      return () => {
        isMounted = false;
      };
    }

    apiMe({ skipUnauthorizedHandler: true })
      .then((data) => {
        if (!isMounted) return;
        if (data && data.user) {
          setUser(data.user);
          setStatus('authed');
        } else {
          clearStoredToken();
          setUser(null);
          setStatus('anon');
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        if (err && err.status === 401) {
          clearStoredToken();
        }
        setUser(null);
        setStatus('anon');
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const setSession = useCallback(({ token, user: nextUser }) => {
    setStoredToken(token);
    setUser(nextUser || null);
    setStatus('authed');
    return nextUser || null;
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await apiLogin(email, password);
    return setSession({ token: data.token, user: data.user });
  }, [setSession]);

  const register = useCallback(async (email, password) => {
    const data = await apiRegister(email, password);
    return setSession({ token: data.token, user: data.user });
  }, [setSession]);

  const logout = useCallback(() => {
    clearStoredToken();
    setUser(null);
    setStatus('anon');
  }, []);

  const value = useMemo(
    () => ({
      user,
      status,
      login,
      register,
      logout,
      setSession,
    }),
    [user, status, login, register, logout, setSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}