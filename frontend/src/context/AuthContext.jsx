import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import api from "../services/api.js";
import * as authService from "../services/authService.js";

// Holds "who is logged in" for the whole app.
// The token itself is in an HTTP-only cookie that JavaScript can't read, so after a
// page refresh we simply ask the backend: GET /api/auth/me. If the cookie is valid the
// backend answers with the user; if not, with 401 and we know nobody is logged in.
export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true); // true until the first /me check finishes

  // 1. On app start: who am I?
  useEffect(() => {
    let cancelled = false;
    authService
      .getMe()
      .then((me) => !cancelled && setUser(me))
      .catch(() => !cancelled && setUser(null))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  // 2. If ANY request later answers 401 (session expired, password changed elsewhere),
  //    forget the user. The protected routes then send them to the login page.
  useEffect(() => {
    const interceptorId = api.interceptors.response.use(
      (response) => response,
      (error) => {
        const url = error.config?.url ?? "";
        if (error.response?.status === 401 && !url.endsWith("/auth/login")) {
          setUser(null);
        }
        return Promise.reject(error);
      }
    );
    return () => api.interceptors.response.eject(interceptorId);
  }, []);

  const login = useCallback(async (credentials) => {
    const loggedIn = await authService.login(credentials);
    setUser(loggedIn);
    return loggedIn;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null); // log out locally even if the request failed
    }
  }, []);

  const value = useMemo(() => ({ user, loading, login, logout, setUser }), [user, loading, login, logout]);

  return <AuthContext value={value}>{children}</AuthContext>;
}
