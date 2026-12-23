const ADMIN_SESSION_KEY = "qasr_admin_session_v1";

export function setAdminSession(adminUser) {
  const payload = {
    email: String(adminUser?.email || "").trim(),
    role: "admin",
    loggedInAt: Date.now(),
  };
  localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(payload));
  return payload;
}

export function getAdminSession() {
  try {
    const raw = localStorage.getItem(ADMIN_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.role !== "admin" || !parsed.email) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearAdminSession() {
  localStorage.removeItem(ADMIN_SESSION_KEY);
}
