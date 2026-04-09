export function validateUsername(username) {
  const u = String(username ?? "").trim();
  if (u.length < 3) return "Username must be at least 3 characters.";
  return "";
}

export function validatePassword(password) {
  const p = String(password ?? "");
  if (p.length < 4) return "Password must be at least 4 characters.";
  return "";
}

