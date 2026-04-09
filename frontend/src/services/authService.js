import { apiGet, apiPost } from "./api.js";
import { LS } from "../utils/constants.js";

function safeParse(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

export function loadSession() {
  return safeParse(localStorage.getItem(LS.session) || "null", null);
}

export function saveSession(session) {
  if (!session) localStorage.removeItem(LS.session);
  else localStorage.setItem(LS.session, JSON.stringify(session));
}

export async function signup(username, email, password) {
  return apiPost("/auth/signup", { username, email, password });
}

export async function login(username, password) {
  return apiPost("/auth/login", { username, password });
}

export async function loginGoogle(credential) {
  return apiPost("/auth/google", { credential });
}

export async function me() {
  return apiGet("/auth/me");
}

export async function forgotPassword(email) {
  return apiPost("/auth/forgot-password", { email });
}

export async function resetPassword(token, newPassword) {
  return apiPost("/auth/reset-password", { token, new_password: newPassword });
}
