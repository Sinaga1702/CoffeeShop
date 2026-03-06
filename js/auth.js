const ADMIN_SESSION_KEY = "coffee_admin_session";
const SESSION_DURATION_MS = 1000 * 60 * 60 * 8;

const ADMIN_CREDENTIALS = Object.freeze({
  username: "admin",
  password: "admin123"
});

function readSession() {
  try {
    const raw = localStorage.getItem(ADMIN_SESSION_KEY);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return null;
    }

    const username = String(parsed.username || "").trim();
    const loggedInAt = Number(parsed.loggedInAt || 0);
    const expiresAt = Number(parsed.expiresAt || 0);

    if (!username || !Number.isFinite(loggedInAt) || !Number.isFinite(expiresAt)) {
      return null;
    }

    return {
      username,
      loggedInAt,
      expiresAt
    };
  } catch {
    return null;
  }
}

function writeSession(session) {
  localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
}

export function sanitizeNextPath(nextPath) {
  const value = String(nextPath || "").trim();

  if (!value || value.includes("://") || value.startsWith("//")) {
    return "admin.html";
  }

  const cleaned = value.replace(/^\.\//, "").replace(/^\/+/, "");

  if (cleaned.includes("..")) {
    return "admin.html";
  }

  if (!cleaned.endsWith(".html")) {
    return "admin.html";
  }

  return cleaned;
}

export function loginAdmin(username, password) {
  const safeUsername = String(username || "").trim();
  const safePassword = String(password || "");
  const isValid =
    safeUsername.toLowerCase() === ADMIN_CREDENTIALS.username &&
    safePassword === ADMIN_CREDENTIALS.password;

  if (!isValid) {
    return false;
  }

  const now = Date.now();
  writeSession({
    username: safeUsername,
    loggedInAt: now,
    expiresAt: now + SESSION_DURATION_MS
  });

  return true;
}

export function getAdminSession() {
  const session = readSession();
  if (!session) {
    return null;
  }

  if (session.expiresAt <= Date.now()) {
    logoutAdmin();
    return null;
  }

  return session;
}

export function isAdminLoggedIn() {
  return Boolean(getAdminSession());
}

export function logoutAdmin() {
  localStorage.removeItem(ADMIN_SESSION_KEY);
}

export function requireAdminLogin(nextPath = "admin.html") {
  if (isAdminLoggedIn()) {
    return true;
  }

  const target = sanitizeNextPath(nextPath);
  const loginUrl = `login.html?next=${encodeURIComponent(target)}`;
  if (window.location.pathname.endsWith("/login.html")) {
    return false;
  }

  window.location.href = loginUrl;
  return false;
}
