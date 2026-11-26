import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { authApi } from "../api/endpoints";
import { setToken, setUnauthorizedHandler } from "../api/client";
import { safeStorage } from "../utils/format";
import { useToast } from "./ToastContext";

const AuthContext = createContext(null);
const TOKEN_KEY = "clinic_token";

export function AuthProvider({ children }) {
  const toast = useToast();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const userRef = useRef(null);
  userRef.current = user;

  const clearSession = useCallback(() => {
    setToken(null);
    safeStorage.remove(TOKEN_KEY);
    setUser(null);
  }, []);

  // A 401 on an authenticated request (expired/invalid token, deleted account) ends the session.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (userRef.current) toast.info("Your session has ended. Please sign in again.");
      clearSession();
    });
  }, [clearSession, toast]);

  // Restore the session on first load.
  useEffect(() => {
    const saved = safeStorage.get(TOKEN_KEY);
    if (!saved) {
      setLoading(false);
      return;
    }
    setToken(saved);
    authApi
      .me()
      .then((res) => setUser(res.user))
      .catch(() => clearSession())
      .finally(() => setLoading(false));
  }, [clearSession]);

  const startSession = useCallback((res) => {
    setToken(res.token);
    safeStorage.set(TOKEN_KEY, res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const login = useCallback(async (email, password) => startSession(await authApi.login({ email, password })), [startSession]);
  const register = useCallback(
    async (payload) => startSession(await authApi.register(payload)),
    [startSession]
  );
  const logout = useCallback(() => clearSession(), [clearSession]);

  const refreshUser = useCallback(async () => {
    const res = await authApi.me();
    setUser(res.user);
    return res.user;
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, logout, refreshUser, setUser }),
    [user, loading, login, register, logout, refreshUser]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
