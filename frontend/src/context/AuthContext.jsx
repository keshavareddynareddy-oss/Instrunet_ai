import React, { createContext, useCallback, useEffect, useMemo, useState } from "react";
import {
  loadSession,
  login as apiLogin,
  loginGoogle as apiLoginGoogle,
  me as apiMe,
  saveSession,
  signup as apiSignup,
} from "../services/authService.js";
import { validatePassword, validateUsername } from "../utils/validators.js";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => loadSession());
  const [authError, setAuthError] = useState("");

  const login = useCallback(async (username, password) => {
    setAuthError("");
    try {
      const res = await apiLogin(String(username || ""), String(password || ""));
      const next = { token: res.token, username: res.username, at: new Date().toISOString() };
      setSession(next);
      saveSession(next);
      return true;
    } catch {
      setAuthError("Incorrect username or password. Please try again.");
      return false;
    }
  }, []);

  const signup = useCallback(async (username, email, password, confirm) => {
    setAuthError("");
    const uErr = validateUsername(username);
    if (uErr) {
      setAuthError(uErr);
      return false;
    }
    const e = String(email || "").trim();
    if (!e || !e.includes("@")) {
      setAuthError("Please enter a valid email address.");
      return false;
    }
    const pErr = validatePassword(password);
    if (pErr) {
      setAuthError(pErr);
      return false;
    }
    if (password !== confirm) {
      setAuthError("Passwords do not match.");
      return false;
    }
    try {
      await apiSignup(String(username).trim(), e, String(password));
      return true;
    } catch {
      setAuthError("That username is already taken.");
      return false;
    }
  }, []);

  const loginWithGoogle = useCallback(async (credential) => {
    setAuthError("");
    try {
      const res = await apiLoginGoogle(String(credential || ""));
      const next = { token: res.token, username: res.username, at: new Date().toISOString(), provider: "google" };
      setSession(next);
      saveSession(next);
      return true;
    } catch {
      setAuthError("Google sign-in failed. Please try again.");
      return false;
    }
  }, []);

  const logout = useCallback(() => {
    setSession(null);
    saveSession(null);
  }, []);

  const refresh = useCallback(async () => {
    if (!session?.token) return false;
    try {
      const r = await apiMe();
      const next = { ...session, username: r.username };
      setSession(next);
      saveSession(next);
      return true;
    } catch {
      setSession(null);
      saveSession(null);
      return false;
    }
  }, [session]);

  useEffect(() => {
    if (!session?.token) return;
    refresh();
  }, [session?.token, refresh]);

  const value = useMemo(
    () => ({
      session,
      authError,
      setAuthError,
      login,
      signup,
      logout,
      refresh,
      loginWithGoogle,
    }),
    [session, authError, login, signup, logout, refresh, loginWithGoogle],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
