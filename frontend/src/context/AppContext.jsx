import React, { createContext, useCallback, useMemo, useState } from "react";
import { DEFAULT_SETTINGS, LS } from "../utils/constants.js";

export const AppContext = createContext(null);

function safeParse(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function loadSettings() {
  const s = safeParse(localStorage.getItem(LS.settings) || "null", null);
  return { ...DEFAULT_SETTINGS, ...(s || {}) };
}

function saveSettings(settings) {
  localStorage.setItem(LS.settings, JSON.stringify(settings));
}

function loadHistory() {
  return safeParse(localStorage.getItem(LS.history) || "[]", []);
}

function saveHistory(items) {
  localStorage.setItem(LS.history, JSON.stringify(items));
}

export function AppProvider({ children }) {
  const [settings, setSettingsState] = useState(() => loadSettings());
  const [history, setHistory] = useState(() => loadHistory());
  const [toasts, setToasts] = useState([]);

  const setSettings = useCallback((next) => {
    setSettingsState(next);
    saveSettings(next);
  }, []);

  const addHistory = useCallback(
    (entry) => {
      const next = [entry, ...history].slice(0, 200);
      setHistory(next);
      saveHistory(next);
    },
    [history],
  );

  const clearHistory = useCallback(() => {
    setHistory([]);
    saveHistory([]);
  }, []);

  const pushToast = useCallback((title, desc) => {
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const toast = { id, title: String(title || ""), desc: String(desc || "") };
    setToasts((prev) => [toast, ...prev].slice(0, 3));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  }, []);

  const value = useMemo(
    () => ({
      settings,
      setSettings,
      history,
      addHistory,
      clearHistory,
      toasts,
      pushToast,
    }),
    [settings, setSettings, history, addHistory, clearHistory, toasts, pushToast],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
