const CART_KEY = "coffee_cart_state";

function normalizeCartItem(item) {
  const normalized = {
    id: String(item?.id || "").trim(),
    name: String(item?.name || "Menu Item").trim(),
    price: Number(item?.price ?? 0),
    image: String(item?.image || "").trim(),
    quantity: Number(item?.quantity ?? 1)
  };

  if (!Number.isFinite(normalized.price) || normalized.price < 0) {
    normalized.price = 0;
  }

  if (!Number.isInteger(normalized.quantity) || normalized.quantity < 1) {
    normalized.quantity = 1;
  }

  return normalized;
}

function readCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .map(normalizeCartItem)
      .filter((item) => item.id);
  } catch {
    return [];
  }
}

function writeCart(items) {
  const safeItems = Array.isArray(items)
    ? items.map(normalizeCartItem).filter((item) => item.id)
    : [];

  localStorage.setItem(CART_KEY, JSON.stringify(safeItems));
}

export function getCart() {
  return readCart();
}

export function getCartCount(cart = readCart()) {
  return cart.reduce((count, item) => count + item.quantity, 0);
}

export function getCartTotal(cart = readCart()) {
  return cart.reduce((total, item) => total + item.price * item.quantity, 0);
}

export function formatIDR(amount) {
  const total = Number(amount) || 0;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(total);
}

export function addToCart(menuItem, quantity = 1) {
  const item = normalizeCartItem({
    id: menuItem?.id,
    name: menuItem?.name,
    price: menuItem?.price,
    image: menuItem?.image,
    quantity
  });

  if (!item.id) {
    return readCart();
  }

  const cart = readCart();
  const existing = cart.find((entry) => entry.id === item.id);

  if (existing) {
    existing.quantity += item.quantity;
  } else {
    cart.push(item);
  }

  writeCart(cart);
  return cart;
}

export function updateCartQuantity(itemId, quantity) {
  const targetId = String(itemId || "").trim();
  const nextQuantity = Number(quantity);

  if (!targetId || !Number.isFinite(nextQuantity)) {
    return readCart();
  }

  const cart = readCart();
  const index = cart.findIndex((item) => item.id === targetId);

  if (index < 0) {
    return cart;
  }

  if (nextQuantity <= 0) {
    cart.splice(index, 1);
  } else {
    cart[index].quantity = Math.max(1, Math.floor(nextQuantity));
  }

  writeCart(cart);
  return cart;
}

export function removeFromCart(itemId) {
  const targetId = String(itemId || "").trim();
  const next = readCart().filter((item) => item.id !== targetId);
  writeCart(next);
  return next;
}

export function clearCart() {
  writeCart([]);
}
