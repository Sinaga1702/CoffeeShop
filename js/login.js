import { isAdminLoggedIn, loginAdmin, sanitizeNextPath } from "./auth.js";

const elements = {
  form: document.querySelector("#loginForm"),
  notice: document.querySelector("#loginNotice"),
  username: document.querySelector("#username"),
  password: document.querySelector("#password")
};

const nextPath = resolveNextPath();

if (isAdminLoggedIn()) {
  redirectToNext();
}

bindEvents();

function bindEvents() {
  elements.form?.addEventListener("submit", (event) => {
    event.preventDefault();

    const formData = new FormData(elements.form);
    const username = String(formData.get("username") || "");
    const password = String(formData.get("password") || "");

    const loggedIn = loginAdmin(username, password);
    if (!loggedIn) {
      setNotice("Username atau password salah.", true);
      elements.password?.focus();
      return;
    }

    setNotice("Login berhasil. Membuka dashboard admin...");
    redirectToNext();
  });
}

function resolveNextPath() {
  const query = new URLSearchParams(window.location.search);
  const nextRaw = query.get("next");
  return sanitizeNextPath(nextRaw || "admin.html");
}

function redirectToNext() {
  window.location.href = nextPath;
}

function setNotice(message, isError = false) {
  if (!elements.notice) {
    return;
  }

  elements.notice.textContent = message;
  elements.notice.style.color = isError ? "var(--error)" : "var(--charcoal-700)";
}
