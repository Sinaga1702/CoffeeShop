import { formatIDR } from "./cart.js";
import { getAdminSession, logoutAdmin, requireAdminLogin } from "./auth.js";
import {
  buildMenuId,
  formatCategory,
  getMergedMenu,
  removeCustomItem,
  saveCustomItem
} from "./menu.js";

const hasAccess = requireAdminLogin("admin.html");

const state = {
  menu: [],
  editingId: null
};

const elements = {
  form: document.querySelector("#menuForm"),
  menuId: document.querySelector("#menuId"),
  formTitle: document.querySelector("#formTitle"),
  submitBtn: document.querySelector("#menuSubmitBtn"),
  cancelEditBtn: document.querySelector("#cancelEditBtn"),
  notice: document.querySelector("#adminNotice"),
  logoutBtn: document.querySelector("#logoutBtn"),
  tableBody: document.querySelector("#adminTableBody"),
  statTotalMenu: document.querySelector("#statTotalMenu"),
  statCustomMenu: document.querySelector("#statCustomMenu"),
  statAvgPrice: document.querySelector("#statAvgPrice")
};

if (hasAccess) {
  bootstrap();
}

async function bootstrap() {
  bindEvents();
  showSessionInfo();
  registerServiceWorker();
  await refreshMenu();
}

function bindEvents() {
  elements.form?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const formData = new FormData(elements.form);
    const name = String(formData.get("menuName") || "").trim();
    const description = String(formData.get("menuDescription") || "").trim();
    const price = Number(formData.get("menuPrice") || 0);
    const image = String(formData.get("menuImage") || "").trim();
    const category = String(formData.get("menuCategory") || "coffee").trim();
    const existingId = String(formData.get("menuId") || "").trim();
    const itemId = existingId || buildMenuId(name);
    const isEdit = Boolean(existingId);

    if (!name || !description || !image || !Number.isFinite(price) || price < 1000) {
      setNotice("Data menu belum valid. Periksa lagi input form.", true);
      return;
    }

    saveCustomItem({
      id: itemId,
      name,
      description,
      price,
      image,
      category,
      source: "admin"
    });

    resetFormState();
    setNotice(
      isEdit
        ? `Menu \"${name}\" berhasil diperbarui.`
        : `Menu \"${name}\" berhasil ditambahkan.`
    );
    await refreshMenu();
  });

  elements.tableBody?.addEventListener("click", async (event) => {
    const actionButton = event.target.closest("button[data-action]");
    if (!actionButton) {
      return;
    }

    const itemId = actionButton.dataset.id;
    const itemName = actionButton.dataset.name;
    const action = actionButton.dataset.action;
    const targetItem = state.menu.find((item) => item.id === itemId && item.source === "admin");

    if (!itemId || !targetItem) {
      return;
    }

    if (action === "edit") {
      startEdit(targetItem);
      return;
    }

    if (action !== "delete") {
      return;
    }

    const approved = window.confirm(`Hapus menu \"${itemName}\" dari custom admin?`);
    if (!approved) {
      return;
    }

    removeCustomItem(itemId);
    if (state.editingId === itemId) {
      resetFormState();
    }
    setNotice(`Menu \"${itemName}\" dihapus dari custom admin.`);
    await refreshMenu();
  });

  elements.cancelEditBtn?.addEventListener("click", () => {
    resetFormState();
    setNotice("Mode edit dibatalkan.");
  });

  elements.logoutBtn?.addEventListener("click", () => {
    logoutAdmin();
    window.location.href = "login.html";
  });

  window.addEventListener("storage", async (event) => {
    if (event.key === "coffee_custom_menu") {
      await refreshMenu();
      return;
    }

    if (event.key === "coffee_admin_session") {
      const session = getAdminSession();
      if (!session) {
        window.location.href = "login.html";
      }
    }
  });
}

async function refreshMenu() {
  state.menu = await getMergedMenu();
  if (state.editingId) {
    const stillExists = state.menu.some((item) => item.id === state.editingId && item.source === "admin");
    if (!stillExists) {
      resetFormState();
    }
  }
  renderStats();
  renderTable();
}

function showSessionInfo() {
  const session = getAdminSession();
  if (!session) {
    return;
  }

  const loggedAt = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(session.loggedInAt);

  setNotice(`Login sebagai \"${session.username}\" sejak ${loggedAt}.`);
}

function startEdit(item) {
  state.editingId = item.id;

  if (elements.menuId) {
    elements.menuId.value = item.id;
  }

  if (elements.form) {
    const nameInput = elements.form.querySelector("#menuName");
    const descriptionInput = elements.form.querySelector("#menuDescription");
    const priceInput = elements.form.querySelector("#menuPrice");
    const imageInput = elements.form.querySelector("#menuImage");
    const categoryInput = elements.form.querySelector("#menuCategory");

    if (nameInput) {
      nameInput.value = item.name;
    }
    if (descriptionInput) {
      descriptionInput.value = item.description;
    }
    if (priceInput) {
      priceInput.value = String(item.price);
    }
    if (imageInput) {
      imageInput.value = item.image;
    }
    if (categoryInput) {
      categoryInput.value = item.category;
    }
  }

  if (elements.formTitle) {
    elements.formTitle.textContent = "Edit Menu";
  }
  if (elements.submitBtn) {
    elements.submitBtn.textContent = "Update Menu";
  }
  if (elements.cancelEditBtn) {
    elements.cancelEditBtn.classList.remove("hidden");
  }

  setNotice(`Mode edit aktif untuk menu \"${item.name}\".`);
}

function resetFormState() {
  state.editingId = null;

  elements.form?.reset();
  if (elements.menuId) {
    elements.menuId.value = "";
  }

  if (elements.formTitle) {
    elements.formTitle.textContent = "Tambah Menu Baru";
  }
  if (elements.submitBtn) {
    elements.submitBtn.textContent = "Simpan Menu";
  }
  if (elements.cancelEditBtn) {
    elements.cancelEditBtn.classList.add("hidden");
  }
}

function renderStats() {
  const totalCount = state.menu.length;
  const customCount = state.menu.filter((item) => item.source === "admin").length;
  const averagePrice = totalCount
    ? Math.round(state.menu.reduce((sum, item) => sum + item.price, 0) / totalCount)
    : 0;

  if (elements.statTotalMenu) {
    elements.statTotalMenu.textContent = String(totalCount);
  }

  if (elements.statCustomMenu) {
    elements.statCustomMenu.textContent = String(customCount);
  }

  if (elements.statAvgPrice) {
    elements.statAvgPrice.textContent = formatIDR(averagePrice);
  }
}

function renderTable() {
  if (!elements.tableBody) {
    return;
  }

  if (!state.menu.length) {
    elements.tableBody.innerHTML = `
      <tr>
        <td colspan="5">Belum ada menu.</td>
      </tr>
    `;
    return;
  }

  elements.tableBody.innerHTML = state.menu
    .map((item) => {
      const isCustom = item.source === "admin";
      const sourceLabel = isCustom ? "Admin" : "Default";
      const sourceClass = isCustom ? "source-admin" : "source-default";
      const actions = isCustom
        ? `
          <div class="table-actions">
            <button type=\"button\" class=\"table-action edit\" data-action=\"edit\" data-id=\"${escapeHtml(item.id)}\" data-name=\"${escapeHtml(item.name)}\">Edit</button>
            <button type=\"button\" class=\"table-action delete\" data-action=\"delete\" data-id=\"${escapeHtml(item.id)}\" data-name=\"${escapeHtml(item.name)}\">Hapus</button>
          </div>
        `
        : "<span>-</span>";

      return `
        <tr>
          <td>${escapeHtml(item.name)}</td>
          <td>${escapeHtml(formatCategory(item.category))}</td>
          <td>${formatIDR(item.price)}</td>
          <td><span class="source-chip ${sourceClass}">${sourceLabel}</span></td>
          <td>${actions}</td>
        </tr>
      `;
    })
    .join("");
}

function setNotice(message, isError = false) {
  if (!elements.notice) {
    return;
  }

  elements.notice.textContent = message;
  elements.notice.style.color = isError ? "var(--error)" : "var(--charcoal-700)";
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  window.addEventListener("load", async () => {
    try {
      await navigator.serviceWorker.register("./service-worker.js");
    } catch {
      // Ignore registration errors in unsupported contexts.
    }
  });
}
