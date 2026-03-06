import { getMergedMenu, formatCategory } from "./menu.js";
import {
  addToCart,
  clearCart,
  formatIDR,
  getCart,
  getCartCount,
  getCartTotal,
  removeFromCart,
  updateCartQuantity
} from "./cart.js";

const RATING_KEY = "coffee_item_ratings";

const state = {
  menu: [],
  cart: getCart(),
  activeFilter: "all",
  ratings: readRatings(),
  deferredPrompt: null,
  cartOpen: false,
  checkoutOpen: false,
  motion: null
};

const elements = {
  menuGrid: document.querySelector("#menuGrid"),
  template: document.querySelector("#menuCardTemplate"),
  filterGroup: document.querySelector("#filterGroup"),
  cartCountBadge: document.querySelector("#cartCountBadge"),
  cartToggleBtn: document.querySelector("#cartToggleBtn"),
  closeCartBtn: document.querySelector("#closeCartBtn"),
  cartDrawer: document.querySelector("#cartDrawer"),
  cartItems: document.querySelector("#cartItems"),
  cartTotal: document.querySelector("#cartTotal"),
  checkoutBtn: document.querySelector("#checkoutBtn"),
  checkoutModal: document.querySelector("#checkoutModal"),
  closeCheckoutBtn: document.querySelector("#closeCheckoutBtn"),
  checkoutItems: document.querySelector("#checkoutItems"),
  checkoutTotal: document.querySelector("#checkoutTotal"),
  placeOrderBtn: document.querySelector("#placeOrderBtn"),
  overlay: document.querySelector("#overlay"),
  installAppBtn: document.querySelector("#installAppBtn")
};

bootstrap();

async function bootstrap() {
  bindEvents();
  registerPWAInstallPrompt();
  registerServiceWorker();

  state.menu = await getMergedMenu();
  renderMenu();
  renderCart();

  await loadMotionLibrary();
  animateHero();
  animateMenuCards();
}

function bindEvents() {
  elements.filterGroup?.addEventListener("click", (event) => {
    const button = event.target.closest(".filter-btn");
    if (!button) {
      return;
    }

    state.activeFilter = button.dataset.filter || "all";
    syncFilterButtons();
    renderMenu();
    animateMenuCards();
  });

  elements.menuGrid?.addEventListener("click", (event) => {
    const addButton = event.target.closest(".add-btn");
    if (addButton) {
      const targetId = addButton.dataset.id;
      const item = state.menu.find((entry) => entry.id === targetId);
      if (!item) {
        return;
      }

      state.cart = addToCart(item, 1);
      renderCart();
      pulseCartButton();
      return;
    }

    const starButton = event.target.closest(".star-btn");
    if (!starButton) {
      return;
    }

    const itemId = starButton.dataset.id;
    const value = Number(starButton.dataset.value);

    if (!itemId || !Number.isFinite(value)) {
      return;
    }

    state.ratings[itemId] = Math.max(1, Math.min(5, Math.floor(value)));
    persistRatings();
    renderMenu();
    animateMenuCards();
  });

  elements.cartItems?.addEventListener("click", (event) => {
    const actionButton = event.target.closest("button[data-action]");
    if (!actionButton) {
      return;
    }

    const itemId = actionButton.dataset.id;
    const action = actionButton.dataset.action;
    const item = state.cart.find((entry) => entry.id === itemId);

    if (!item) {
      return;
    }

    if (action === "inc") {
      state.cart = updateCartQuantity(itemId, item.quantity + 1);
    } else if (action === "dec") {
      state.cart = updateCartQuantity(itemId, item.quantity - 1);
    } else if (action === "remove") {
      state.cart = removeFromCart(itemId);
    }

    renderCart();
    renderCheckout();
  });

  elements.checkoutItems?.addEventListener("input", (event) => {
    const input = event.target.closest("input[data-id]");
    if (!input) {
      return;
    }

    const itemId = input.dataset.id;
    const nextQuantity = Number(input.value);

    if (!itemId || !Number.isFinite(nextQuantity)) {
      return;
    }

    state.cart = updateCartQuantity(itemId, Math.max(0, Math.floor(nextQuantity)));
    renderCart();
    renderCheckout();
  });

  elements.cartToggleBtn?.addEventListener("click", openCart);
  elements.closeCartBtn?.addEventListener("click", closeCart);
  elements.checkoutBtn?.addEventListener("click", openCheckout);
  elements.closeCheckoutBtn?.addEventListener("click", closeCheckout);
  elements.overlay?.addEventListener("click", () => {
    closeCart();
    closeCheckout();
  });

  elements.placeOrderBtn?.addEventListener("click", () => {
    if (!state.cart.length) {
      return;
    }

    const total = formatIDR(getCartTotal(state.cart));
    clearCart();
    state.cart = getCart();
    closeCheckout();
    closeCart();
    renderCart();
    renderCheckout();
    window.alert(`Checkout berhasil. Total pembayaran: ${total}. Terima kasih sudah order.`);
  });

  window.addEventListener("storage", (event) => {
    if (event.key === "coffee_custom_menu") {
      refreshMenuFromStorage();
    }
  });
}

async function refreshMenuFromStorage() {
  state.menu = await getMergedMenu();
  renderMenu();
  animateMenuCards();
}

function syncFilterButtons() {
  const filterButtons = elements.filterGroup?.querySelectorAll(".filter-btn") || [];
  filterButtons.forEach((button) => {
    const isActive = button.dataset.filter === state.activeFilter;
    button.classList.toggle("active", isActive);
  });
}

function getVisibleMenu() {
  if (state.activeFilter === "all") {
    return state.menu;
  }

  return state.menu.filter((item) => item.category === state.activeFilter);
}

function renderMenu() {
  if (!elements.menuGrid || !elements.template) {
    return;
  }

  const visibleMenu = getVisibleMenu();
  elements.menuGrid.innerHTML = "";

  if (!visibleMenu.length) {
    const emptyNode = document.createElement("div");
    emptyNode.className = "empty-state";
    emptyNode.textContent = "Menu untuk kategori ini belum tersedia.";
    elements.menuGrid.appendChild(emptyNode);
    return;
  }

  for (const item of visibleMenu) {
    const fragment = elements.template.content.cloneNode(true);
    const card = fragment.querySelector(".menu-card");
    const image = fragment.querySelector(".menu-image");
    const category = fragment.querySelector(".category-pill");
    const name = fragment.querySelector(".menu-name");
    const desc = fragment.querySelector(".menu-desc");
    const price = fragment.querySelector(".menu-price");
    const stars = fragment.querySelector(".rating-stars");
    const addButton = fragment.querySelector(".add-btn");

    card.dataset.id = item.id;
    image.src = item.image;
    image.alt = item.name;
    image.loading = "lazy";
    image.addEventListener("error", () => {
      image.src = "https://images.unsplash.com/photo-1447933601403-0c6688de566e?auto=format&fit=crop&w=900&q=80";
    });

    category.textContent = formatCategory(item.category);
    name.textContent = item.name;
    desc.textContent = item.description;
    price.textContent = formatIDR(item.price);

    const ratingValue = Number(state.ratings[item.id] || 0);
    stars.setAttribute(
      "aria-label",
      ratingValue ? `Rating dipilih ${ratingValue} dari 5` : "Belum ada rating"
    );
    stars.replaceChildren(createStars(item.id, ratingValue));

    addButton.dataset.id = item.id;
    addButton.setAttribute("aria-label", `Tambah ${item.name} ke cart`);

    elements.menuGrid.appendChild(fragment);
  }
}

function createStars(itemId, value) {
  const wrapper = document.createDocumentFragment();

  for (let index = 1; index <= 5; index += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `star-btn${index <= value ? " active" : ""}`;
    button.dataset.id = itemId;
    button.dataset.value = String(index);
    button.setAttribute("role", "radio");
    button.setAttribute("aria-checked", index === value ? "true" : "false");
    button.setAttribute("aria-label", `Beri rating ${index} bintang`);
    button.innerHTML = "&#9733;";
    wrapper.appendChild(button);
  }

  return wrapper;
}

function renderCart() {
  if (!elements.cartItems || !elements.cartTotal || !elements.cartCountBadge || !elements.checkoutBtn) {
    return;
  }

  const total = getCartTotal(state.cart);
  elements.cartCountBadge.textContent = String(getCartCount(state.cart));
  elements.cartTotal.textContent = formatIDR(total);
  elements.checkoutBtn.disabled = state.cart.length === 0;

  if (!state.cart.length) {
    elements.cartItems.innerHTML = "<p class='empty-state'>Cart masih kosong.</p>";
    return;
  }

  elements.cartItems.innerHTML = state.cart
    .map(
      (item) => `
        <article class="cart-item">
          <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" loading="lazy">

          <div>
            <h4>${escapeHtml(item.name)}</h4>
            <p>${formatIDR(item.price)}</p>
            <div class="qty-box">
              <button type="button" class="qty-btn" data-action="dec" data-id="${escapeHtml(item.id)}" aria-label="Kurangi qty">-</button>
              <span class="qty-value">${item.quantity}</span>
              <button type="button" class="qty-btn" data-action="inc" data-id="${escapeHtml(item.id)}" aria-label="Tambah qty">+</button>
            </div>
          </div>

          <button type="button" class="remove-btn" data-action="remove" data-id="${escapeHtml(item.id)}">Hapus</button>
        </article>
      `
    )
    .join("");
}

function renderCheckout() {
  if (!elements.checkoutItems || !elements.checkoutTotal || !elements.placeOrderBtn) {
    return;
  }

  const total = getCartTotal(state.cart);
  elements.checkoutTotal.textContent = formatIDR(total);
  elements.placeOrderBtn.disabled = state.cart.length === 0;

  if (!state.cart.length) {
    elements.checkoutItems.innerHTML = "<p class='empty-state'>Tidak ada item untuk checkout.</p>";
    return;
  }

  elements.checkoutItems.innerHTML = state.cart
    .map(
      (item) => `
        <article class="checkout-item">
          <div>
            <h4>${escapeHtml(item.name)}</h4>
            <small>${formatIDR(item.price)} / item</small>
          </div>

          <div>
            <div class="checkout-controls">
              <label for="qty-${escapeHtml(item.id)}">Qty</label>
              <input id="qty-${escapeHtml(item.id)}" type="number" min="0" step="1" value="${item.quantity}" data-id="${escapeHtml(item.id)}">
            </div>
            <p class="checkout-subtotal">${formatIDR(item.price * item.quantity)}</p>
          </div>
        </article>
      `
    )
    .join("");
}

function openCart() {
  if (!elements.cartDrawer) {
    return;
  }

  state.cartOpen = true;
  elements.cartDrawer.classList.add("open");
  elements.cartDrawer.setAttribute("aria-hidden", "false");
  syncOverlay();
}

function closeCart() {
  if (!elements.cartDrawer) {
    return;
  }

  state.cartOpen = false;
  elements.cartDrawer.classList.remove("open");
  elements.cartDrawer.setAttribute("aria-hidden", "true");
  syncOverlay();
}

function openCheckout() {
  if (!state.cart.length || !elements.checkoutModal) {
    return;
  }

  renderCheckout();
  closeCart();
  state.checkoutOpen = true;
  elements.checkoutModal.classList.add("open");
  elements.checkoutModal.setAttribute("aria-hidden", "false");
  syncOverlay();
}

function closeCheckout() {
  if (!elements.checkoutModal) {
    return;
  }

  state.checkoutOpen = false;
  elements.checkoutModal.classList.remove("open");
  elements.checkoutModal.setAttribute("aria-hidden", "true");
  syncOverlay();
}

function syncOverlay() {
  if (!elements.overlay) {
    return;
  }

  elements.overlay.classList.toggle("show", state.cartOpen || state.checkoutOpen);
}

function pulseCartButton() {
  if (!state.motion || !elements.cartToggleBtn) {
    return;
  }

  state.motion.animate(
    elements.cartToggleBtn,
    { scale: [1, 1.08, 1] },
    { duration: 0.34, easing: "ease-out" }
  );
}

async function loadMotionLibrary() {
  try {
    state.motion = await import("https://cdn.jsdelivr.net/npm/motion@11.11.13/+esm");
  } catch {
    state.motion = null;
  }
}

function animateHero() {
  const nodes = document.querySelectorAll(".motion-fade");
  if (!nodes.length) {
    return;
  }

  if (!state.motion) {
    nodes.forEach((node) => {
      node.style.opacity = "1";
      node.style.transform = "translateY(0)";
    });
    return;
  }

  state.motion.animate(
    nodes,
    { opacity: [0, 1], y: [18, 0] },
    { delay: state.motion.stagger(0.08), duration: 0.6, easing: "ease-out" }
  );
}

function animateMenuCards() {
  const cards = document.querySelectorAll(".motion-card");
  if (!cards.length) {
    return;
  }

  if (!state.motion) {
    cards.forEach((card) => {
      card.style.opacity = "1";
      card.style.transform = "translateY(0)";
    });
    return;
  }

  state.motion.animate(
    cards,
    { opacity: [0, 1], y: [18, 0] },
    { delay: state.motion.stagger(0.06), duration: 0.45, easing: "ease-out" }
  );
}

function registerPWAInstallPrompt() {
  if (!elements.installAppBtn) {
    return;
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    state.deferredPrompt = event;
    elements.installAppBtn.classList.remove("hidden");
  });

  elements.installAppBtn.addEventListener("click", async () => {
    if (!state.deferredPrompt) {
      return;
    }

    state.deferredPrompt.prompt();
    await state.deferredPrompt.userChoice;
    state.deferredPrompt = null;
    elements.installAppBtn.classList.add("hidden");
  });

  window.addEventListener("appinstalled", () => {
    state.deferredPrompt = null;
    elements.installAppBtn.classList.add("hidden");
  });
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  window.addEventListener("load", async () => {
    try {
      await navigator.serviceWorker.register("./service-worker.js");
    } catch {
      // Silent fail for unsupported contexts.
    }
  });
}

function readRatings() {
  try {
    const raw = localStorage.getItem(RATING_KEY);
    if (!raw) {
      return {};
    }

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return {};
    }

    return parsed;
  } catch {
    return {};
  }
}

function persistRatings() {
  localStorage.setItem(RATING_KEY, JSON.stringify(state.ratings));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
