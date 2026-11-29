import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { authApi } from "../api/endpoints";
import { setToken, setUnauthorizedHandler } from "../api/client";
import { safeStorage } from "../utils/format";
import { useToast } from "./ToastContext";

const AuthContext = createContext(null);
const TOKEN_KEY = "clinic_token";
const ACTIVE_KEY = "clinic_last_active";
// The session lives in sessionStorage, so closing the browser/tab signs the user out.
// An inactivity limit also covers browsers that restore tabs after a restart and shared lab PCs.
const IDLE_MS = (Number(import.meta.env.VITE_IDLE_MINUTES) || 30) * 60 * 1000;
const touch = () => safeStorage.set(ACTIVE_KEY, String(Date.now()), "session");
const isIdle = () => {
  const last = Number(safeStorage.get(ACTIVE_KEY, "session"));
  return !last || Date.now() - last > IDLE_MS;
};

export function AuthProvider({ children }) {
  const toast = useToast();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const userRef = useRef(null);
  userRef.current = user;

  const clearSession = useCallback(() => {
    setToken(null);
    safeStorage.remove(TOKEN_KEY, "session");
    safeStorage.remove(ACTIVE_KEY, "session");
    safeStorage.remove(TOKEN_KEY); // older versions kept the token in localStorage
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
    safeStorage.remove(TOKEN_KEY); // never trust a token left over in localStorage
    const saved = safeStorage.get(TOKEN_KEY, "session");
    if (saved && isIdle()) {
      clearSession();
      setLoading(false);
      return;
    }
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

  // Sign out after a period of inactivity.
  useEffect(() => {
    if (!user) return undefined;
    let last = 0;
    const mark = () => {
      const now = Date.now();
      if (now - last > 15000) {
        last = now;
        touch();
      }
    };
    const events = ["pointerdown", "keydown", "scroll", "touchstart"];
    events.forEach((e) => window.addEventListener(e, mark, { passive: true }));
    const timer = setInterval(() => {
      if (isIdle()) {
        toast.info("You were signed out after a period of inactivity.");
        clearSession();
      }
    }, 30000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, mark));
      clearInterval(timer);
    };
  }, [user, clearSession, toast]);

  const startSession = useCallback((res) => {
    setToken(res.token);
    safeStorage.set(TOKEN_KEY, res.token, "session");
    touch();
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
