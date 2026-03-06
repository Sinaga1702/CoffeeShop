const CUSTOM_MENU_KEY = "coffee_custom_menu";

function normalizeCategory(category) {
  const value = String(category || "coffee").trim().toLowerCase();
  if (["coffee", "non-coffee", "pastry"].includes(value)) {
    return value;
  }

  return "coffee";
}

function normalizeItem(item, fallback = {}) {
  const normalized = {
    id: String(item?.id || fallback.id || "").trim(),
    name: String(item?.name || fallback.name || "Unnamed Menu").trim(),
    description: String(item?.description || fallback.description || "").trim(),
    price: Number(item?.price ?? fallback.price ?? 0),
    image: String(item?.image || fallback.image || "").trim(),
    category: normalizeCategory(item?.category || fallback.category),
    source: String(item?.source || fallback.source || "default").trim()
  };

  if (!normalized.id) {
    normalized.id = buildMenuId(normalized.name);
  }

  if (!normalized.image) {
    normalized.image = "https://images.unsplash.com/photo-1447933601403-0c6688de566e?auto=format&fit=crop&w=900&q=80";
  }

  if (!Number.isFinite(normalized.price) || normalized.price < 0) {
    normalized.price = 0;
  }

  return normalized;
}

export function buildMenuId(name) {
  const slug = String(name || "menu")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28);

  const stamp = Date.now().toString(36).slice(-6);
  return `admin-${slug || "menu"}-${stamp}`;
}

export function getCustomMenu() {
  try {
    const raw = localStorage.getItem(CUSTOM_MENU_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .map((item) => normalizeItem(item, { source: "admin" }))
      .filter((item) => item.id);
  } catch {
    return [];
  }
}

function setCustomMenu(items) {
  const safeItems = Array.isArray(items) ? items.map((item) => normalizeItem(item, { source: "admin" })) : [];
  localStorage.setItem(CUSTOM_MENU_KEY, JSON.stringify(safeItems));
}

export async function getBaseMenu() {
  try {
    const response = await fetch("./data/menu.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Failed loading menu: ${response.status}`);
    }

    const data = await response.json();
    if (!Array.isArray(data)) {
      return [];
    }

    return data.map((item) => normalizeItem(item, { source: "default" }));
  } catch {
    return [];
  }
}

export async function getMergedMenu() {
  const [baseMenu, customMenu] = await Promise.all([getBaseMenu(), Promise.resolve(getCustomMenu())]);
  const result = [];
  const seen = new Set();

  for (const item of [...baseMenu, ...customMenu]) {
    if (seen.has(item.id)) {
      const index = result.findIndex((entry) => entry.id === item.id);
      if (index >= 0) {
        result[index] = normalizeItem(item, result[index]);
      }
      continue;
    }

    seen.add(item.id);
    result.push(normalizeItem(item));
  }

  return result;
}

export function saveCustomItem(item) {
  const current = getCustomMenu();
  const normalized = normalizeItem(item, { source: "admin" });

  const index = current.findIndex((entry) => entry.id === normalized.id);
  if (index >= 0) {
    current[index] = normalized;
  } else {
    current.push(normalized);
  }

  setCustomMenu(current);
  return normalized;
}

export function removeCustomItem(id) {
  const targetId = String(id || "").trim();
  if (!targetId) {
    return;
  }

  const next = getCustomMenu().filter((item) => item.id !== targetId);
  setCustomMenu(next);
}

export function formatCategory(category) {
  const value = normalizeCategory(category);
  if (value === "non-coffee") {
    return "Non-Coffee";
  }

  return value.charAt(0).toUpperCase() + value.slice(1);
}
