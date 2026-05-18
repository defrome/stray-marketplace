const BASE_URL = window.location.origin;
const API_PREFIX = "/api";
const TOKEN_KEY = "access_token";
const PLACEHOLDER_IMAGE = "https://placehold.co/700x700/f5f7fa/707f94?text=No+Image";

const state = {
  me: null,
  products: [],
  favorites: new Set(),
  authMode: "login",
};

const app = document.getElementById("app");
const authModal = document.getElementById("authModal");
const rolePanelBtn = document.getElementById("rolePanelBtn");
const favoritesBadge = document.getElementById("favoritesBadge");

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

function getToken() {
  return localStorage.getItem(TOKEN_KEY) || "";
}

function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatPrice(value) {
  return `${Number(value || 0).toLocaleString("ru-RU")} ₽`;
}

function stars(value) {
  const rounded = Math.round(Number(value) || 0);
  return "★★★★★".split("").map((symbol, index) => (index < rounded ? "★" : "☆")).join("");
}

function toast(message, type = "error") {
  const host = document.getElementById("toastHost");
  const tone = {
    success: {
      wrap: "border-emerald-200 bg-emerald-50 text-emerald-900",
      badge: "bg-emerald-600 text-white",
      icon: "✓",
    },
    warning: {
      wrap: "border-amber-200 bg-amber-50 text-amber-900",
      badge: "bg-amber-500 text-white",
      icon: "!",
    },
    error: {
      wrap: "border-rose-200 bg-rose-50 text-rose-900",
      badge: "bg-rose-600 text-white",
      icon: "×",
    },
  }[type] || {
    wrap: "border-rose-200 bg-rose-50 text-rose-900",
    badge: "bg-rose-600 text-white",
    icon: "×",
  };

  const item = document.createElement("div");
  item.className = `translate-y-2 opacity-0 transition-all duration-200 ease-in-out`;
  item.innerHTML = `
    <div class="flex items-start gap-3 rounded-2xl border px-4 py-3 shadow-card ${tone.wrap}">
      <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${tone.badge}">${tone.icon}</div>
      <div class="pr-1 text-sm font-medium">${escapeHtml(message)}</div>
    </div>`;
  host.appendChild(item);
  requestAnimationFrame(() => {
    item.classList.remove("translate-y-2", "opacity-0");
  });
  setTimeout(() => {
    item.classList.add("translate-y-2", "opacity-0");
    setTimeout(() => item.remove(), 220);
  }, 3000);
}

function buttonClass({ primary = false, subtle = false } = {}) {
  if (primary) {
    return "rounded-2xl bg-[linear-gradient(135deg,#0a67ff_0%,#0052e0_100%)] px-4 py-2.5 font-semibold text-white shadow-card ring-1 ring-[#0d5ae0]/10 transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:shadow-lg hover:brightness-[1.02] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";
  }
  if (subtle) {
    return "rounded-2xl border border-slate-200 bg-[linear-gradient(180deg,#ffffff_0%,#f5f7fb_100%)] px-4 py-2.5 font-semibold text-slate-700 shadow-sm transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300 active:scale-[0.98]";
  }
  return "rounded-2xl border border-slate-200 bg-[linear-gradient(180deg,#ffffff_0%,#f8fafc_100%)] px-4 py-2.5 font-semibold text-slate-800 shadow-sm transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:shadow-lg hover:border-slate-300 active:scale-[0.98]";
}

function tabButtonClass(active) {
  return active
    ? "rounded-2xl bg-[linear-gradient(135deg,#0a67ff_0%,#0052e0_100%)] px-4 py-2.5 text-sm font-semibold text-white shadow-card transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.98]"
    : "rounded-2xl border border-slate-200 bg-[linear-gradient(180deg,#ffffff_0%,#f5f7fb_100%)] px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98]";
}

function setTouched(input, touched = true) {
  input.dataset.touched = touched ? "true" : "false";
}

function hasTouched(input) {
  return input.dataset.touched === "true";
}

function openAuthModal(mode = "login", reason = "") {
  state.authMode = mode;
  document.getElementById("authTitle").textContent = mode === "login" ? "Вход" : "Регистрация";
  document.getElementById("authSubtitle").textContent = mode === "login" ? "Продолжите покупки в STRAY" : "Создайте аккаунт для покупок или продаж";
  document.getElementById("authSubmitBtn").textContent = mode === "login" ? "Войти" : "Зарегистрироваться";
  document.getElementById("roleWrap").classList.toggle("hidden", mode !== "register");
  document.getElementById("modeLoginBtn").className = `flex-1 rounded-xl px-3 py-2 text-sm font-semibold transition-all duration-200 ease-in-out active:scale-[0.98] ${mode === "login" ? "bg-ozonBlue text-white" : "text-slate-700"}`;
  document.getElementById("modeRegisterBtn").className = `flex-1 rounded-xl px-3 py-2 text-sm font-semibold transition-all duration-200 ease-in-out active:scale-[0.98] ${mode === "register" ? "bg-ozonBlue text-white" : "text-slate-700"}`;
  const reasonBox = document.getElementById("authReason");
  if (reason) {
    reasonBox.textContent = reason;
    reasonBox.classList.remove("hidden");
  } else {
    reasonBox.classList.add("hidden");
    reasonBox.textContent = "";
  }
  const authForm = document.getElementById("authForm");
  authForm.dataset.submitted = "false";
  setTouched(document.getElementById("authUsername"), false);
  setTouched(document.getElementById("authPassword"), false);
  authModal.classList.remove("hidden");
  validateAuthForm();
}

function closeAuthModal() {
  authModal.classList.add("hidden");
}

function updateHeader() {
  const profileBtn = document.getElementById("profileBtn");
  const logoutBtn = document.getElementById("logoutBtn");
  if (state.me) {
    profileBtn.textContent = state.me.username;
    logoutBtn.classList.remove("hidden");
  } else {
    profileBtn.textContent = "Войти";
    logoutBtn.classList.add("hidden");
  }

  rolePanelBtn.classList.add("hidden");
  if (state.me?.role === "admin") {
    rolePanelBtn.textContent = "Админка";
    rolePanelBtn.classList.remove("hidden");
  } else if (state.me?.role === "seller") {
    rolePanelBtn.textContent = state.me.seller_approved ? "Панель продавца" : "Панель продавца · проверка";
    rolePanelBtn.classList.remove("hidden");
  }

  const count = state.favorites.size;
  favoritesBadge.textContent = String(count);
  favoritesBadge.classList.toggle("hidden", count === 0);
}

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${BASE_URL}${API_PREFIX}${path}`, {
    ...options,
    headers,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data?.error?.detail || data?.detail || "Ошибка запроса";
    if (response.status === 401 && path !== "/auth/login") {
      clearToken();
      state.me = null;
      state.favorites = new Set();
      updateHeader();
      openAuthModal("login", "Сессия истекла. Войдите снова.");
      toast("Требуется повторная авторизация", "warning");
    }
    throw new ApiError(message, response.status);
  }
  return data;
}

function renderEmptyState({
  title,
  description,
  actionLabel = "Перейти в каталог",
  actionHash = "#catalog",
  icon = "◎",
  full = false,
}) {
  const heightClass = full ? "min-h-[70vh]" : "min-h-[340px]";
  return `
    <section class="${heightClass} page-enter flex items-center justify-center">
      <div class="w-full rounded-[28px] border border-slate-200 bg-white p-8 text-center shadow-card">
        <div class="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-slate-100 text-4xl">${icon}</div>
        <h2 class="text-2xl font-black">${escapeHtml(title)}</h2>
        <p class="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted">${escapeHtml(description)}</p>
        <button data-empty-action="${escapeHtml(actionHash)}" class="${buttonClass({ primary: true })} mt-5">${escapeHtml(actionLabel)}</button>
      </div>
    </section>`;
}

function renderRestrictedState({
  title = "Доступ ограничен",
  description = "Эта часть интерфейса недоступна для вашей текущей роли или статуса.",
  actionLabel = "Вернуться в каталог",
  actionHash = "#catalog",
}) {
  app.innerHTML = renderEmptyState({
    title,
    description,
    actionLabel,
    actionHash,
    icon: "!",
    full: true,
  });
  bindEmptyAction(app);
}

function bindEmptyAction(scope = app) {
  scope.querySelectorAll("[data-empty-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      location.hash = btn.getAttribute("data-empty-action");
    });
  });
}

function catalogSkeleton(count = 10) {
  return `
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      ${Array.from({ length: count }).map(() => `
        <article class="overflow-hidden rounded-[26px] border border-slate-200 bg-white p-3 shadow-card">
          <div class="skeleton h-52 rounded-2xl"></div>
          <div class="mt-4 skeleton h-7 w-28 rounded-xl"></div>
          <div class="mt-3 skeleton h-4 w-full rounded-lg"></div>
          <div class="mt-2 skeleton h-4 w-3/4 rounded-lg"></div>
          <div class="mt-3 skeleton h-4 w-1/2 rounded-lg"></div>
          <div class="mt-4 skeleton h-11 rounded-2xl"></div>
        </article>`).join("")}
    </div>`;
}

function productSkeleton() {
  return `
    <section class="page-enter space-y-4">
      <div class="skeleton h-11 w-40 rounded-2xl"></div>
      <div class="grid grid-cols-1 gap-5 lg:grid-cols-[1.1fr_.9fr]">
        <div class="skeleton h-[440px] rounded-[28px]"></div>
        <div class="rounded-[28px] border border-slate-200 bg-white p-6 shadow-card">
          <div class="skeleton h-10 w-2/3 rounded-xl"></div>
          <div class="mt-3 skeleton h-4 w-1/3 rounded-lg"></div>
          <div class="mt-6 skeleton h-12 w-40 rounded-xl"></div>
          <div class="mt-5 skeleton h-4 w-2/3 rounded-lg"></div>
          <div class="mt-2 skeleton h-4 w-full rounded-lg"></div>
          <div class="mt-2 skeleton h-4 w-full rounded-lg"></div>
          <div class="mt-2 skeleton h-4 w-4/5 rounded-lg"></div>
          <div class="mt-6 skeleton h-12 w-56 rounded-2xl"></div>
        </div>
      </div>
      <div class="rounded-[28px] border border-slate-200 bg-white p-6 shadow-card">
        <div class="skeleton h-8 w-32 rounded-xl"></div>
        <div class="mt-5 space-y-3">
          ${Array.from({ length: 3 }).map(() => `
            <div class="rounded-2xl border border-slate-200 p-4">
              <div class="skeleton h-4 w-28 rounded-lg"></div>
              <div class="mt-2 skeleton h-4 w-16 rounded-lg"></div>
              <div class="mt-3 skeleton h-4 w-full rounded-lg"></div>
              <div class="mt-2 skeleton h-4 w-3/4 rounded-lg"></div>
            </div>`).join("")}
        </div>
      </div>
    </section>`;
}

function setPage(html) {
  app.innerHTML = `<div class="page-enter">${html}</div>`;
}

function favoriteIcon(isFavorite) {
  return isFavorite ? "♥" : "♡";
}

function favoriteButtonClass(isFavorite) {
  return isFavorite
    ? "border-ozonPink bg-rose-50 text-ozonPink"
    : "border-slate-300 bg-white text-slate-500";
}

function productCardTemplate(product) {
  const isFavorite = state.favorites.has(product.id);
  return `
    <article data-card-product="${product.id}" class="group overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-card transition-all duration-200 ease-in-out hover:-translate-y-1 hover:shadow-lg">
      <div class="relative">
        <img class="h-56 w-full bg-slate-100 object-cover" src="${escapeHtml(product.image_url || PLACEHOLDER_IMAGE)}" alt="${escapeHtml(product.title)}" />
        <button data-fav="${product.id}" class="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-sm transition-all duration-200 ease-in-out hover:scale-105 active:scale-[0.98] ${favoriteButtonClass(isFavorite)}">
          <span class="text-lg">${favoriteIcon(isFavorite)}</span>
        </button>
      </div>
      <div class="space-y-2 p-4">
        <div class="text-[28px] font-black leading-none text-ozonPink">${formatPrice(product.price)}</div>
        <h3 class="min-h-12 text-[15px] font-bold leading-6 line-clamp-2">${escapeHtml(product.title)}</h3>
        <div class="text-xs font-medium uppercase tracking-[0.14em] text-muted">${escapeHtml(product.category)}</div>
        <button data-seller="${product.seller_id}" class="text-left text-xs font-semibold text-ozonBlue transition-all duration-200 ease-in-out hover:underline active:scale-[0.98]">
          Продавец: ${escapeHtml(product.seller_name)}
        </button>
        <div class="text-sm text-muted">${stars(product.avg_rating)} ${Number(product.avg_rating).toFixed(1)} • ${product.reviews_count} отзывов</div>
        <button data-open="${product.id}" class="${buttonClass({ primary: true })} w-full text-sm">Подробнее</button>
      </div>
    </article>`;
}

function updateFavoriteButtons(productId) {
  const isFavorite = state.favorites.has(productId);
  document.querySelectorAll(`[data-fav="${productId}"]`).forEach((button) => {
    button.className = `absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-sm transition-all duration-200 ease-in-out hover:scale-105 active:scale-[0.98] ${favoriteButtonClass(isFavorite)}`;
    const icon = button.querySelector("span");
    if (icon) icon.textContent = favoriteIcon(isFavorite);
  });
  document.querySelectorAll(`[data-fav-detail="${productId}"]`).forEach((button) => {
    button.className = `${buttonClass()} ${isFavorite ? "border-ozonPink bg-rose-50 text-ozonPink" : ""}`;
    button.textContent = isFavorite ? "♥ Убрать из избранного" : "♡ В избранное";
  });
}

function setFavoriteState(productId, shouldBeFavorite) {
  if (shouldBeFavorite) state.favorites.add(productId);
  else state.favorites.delete(productId);
  updateHeader();
  updateFavoriteButtons(productId);
}

async function toggleFavorite(productId, { triggerElement = null, favoritesView = false } = {}) {
  if (!state.me) {
    openAuthModal("login", "Авторизуйтесь, чтобы управлять избранным");
    toast("Нужна авторизация", "warning");
    return;
  }

  const wasFavorite = state.favorites.has(productId);
  const nextFavorite = !wasFavorite;
  const card = triggerElement?.closest("[data-card-product]");

  setFavoriteState(productId, nextFavorite);

  if (favoritesView && wasFavorite && card) {
    card.classList.add("scale-95", "opacity-0");
  }

  try {
    await api(`/favorites/${productId}`, { method: wasFavorite ? "DELETE" : "POST" });
    if (favoritesView && wasFavorite) {
      setTimeout(() => {
        if (location.hash === "#favorites") renderFavorites();
      }, 180);
    }
  } catch (error) {
    setFavoriteState(productId, wasFavorite);
    if (card) card.classList.remove("scale-95", "opacity-0");
    toast(error.message, "error");
  }
}

function bindProductGridActions(scope = app, options = {}) {
  scope.querySelectorAll("[data-open]").forEach((button) => {
    button.addEventListener("click", () => {
      location.hash = `#product/${button.getAttribute("data-open")}`;
    });
  });

  scope.querySelectorAll("[data-fav]").forEach((button) => {
    button.addEventListener("click", () => {
      toggleFavorite(Number(button.getAttribute("data-fav")), {
        triggerElement: button,
        favoritesView: Boolean(options.favoritesView),
      });
    });
  });

  scope.querySelectorAll("[data-seller]").forEach((button) => {
    button.addEventListener("click", () => {
      location.hash = `#seller-view/${button.getAttribute("data-seller")}`;
    });
  });
}

function validateUsername(value) {
  if (value.trim().length < 3) return "Минимум 3 символа";
  return "";
}

function validatePassword(value) {
  if (value.trim().length < 4) return "Минимум 4 символа";
  return "";
}

function validatePrice(value) {
  if (!String(value).trim()) return "Укажите цену";
  if (Number(value) <= 0) return "Цена должна быть больше 0";
  return "";
}

function applyFieldState(input, errorElement, message, showError = false) {
  const hasError = Boolean(message) && showError;
  input.classList.toggle("border-rose-300", hasError);
  input.classList.toggle("bg-rose-50", hasError);
  input.classList.toggle("focus:border-rose-400", hasError);
  input.classList.toggle("focus:ring-rose-100", hasError);
  errorElement.textContent = hasError ? message : "";
  errorElement.classList.toggle("hidden", !hasError);
}

function validateAuthForm() {
  const authForm = document.getElementById("authForm");
  const usernameInput = document.getElementById("authUsername");
  const passwordInput = document.getElementById("authPassword");
  const usernameError = document.getElementById("authUsernameError");
  const passwordError = document.getElementById("authPasswordError");
  const submit = document.getElementById("authSubmitBtn");

  const usernameMessage = validateUsername(usernameInput.value);
  const passwordMessage = validatePassword(passwordInput.value);

  const forceShow = authForm.dataset.submitted === "true";
  applyFieldState(usernameInput, usernameError, usernameMessage, forceShow || hasTouched(usernameInput));
  applyFieldState(passwordInput, passwordError, passwordMessage, forceShow || hasTouched(passwordInput));

  const valid = !usernameMessage && !passwordMessage;
  submit.disabled = !valid;
  submit.classList.toggle("opacity-50", !valid);
  return valid;
}

function bindValidatedField(inputId, handler) {
  const input = document.getElementById(inputId);
  input.addEventListener("input", handler);
  input.addEventListener("blur", () => {
    setTouched(input, true);
    handler();
  });
}

function reviewTemplate(review) {
  const date = new Date(review.created_at).toLocaleDateString("ru-RU");
  return `
    <article class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <div class="flex items-center justify-between gap-4">
        <div class="font-bold">${escapeHtml(review.username)}</div>
        <div class="text-xs text-muted">${date}</div>
      </div>
      <div class="mt-1 text-amber-500">${stars(review.rating)}</div>
      <p class="mt-2 text-sm leading-6">${escapeHtml(review.text)}</p>
    </article>`;
}

function sortProducts(items, sort) {
  const cloned = [...items];
  switch (sort) {
    case "price_asc":
      return cloned.sort((a, b) => a.price - b.price);
    case "price_desc":
      return cloned.sort((a, b) => b.price - a.price);
    case "rating_desc":
      return cloned.sort((a, b) => b.avg_rating - a.avg_rating);
    default:
      return cloned;
  }
}

async function refreshFavorites() {
  if (!state.me) return;
  try {
    const items = await api("/favorites");
    state.favorites = new Set(items.map((product) => product.id));
  } catch {
    state.favorites = new Set();
  }
}

async function refreshMe() {
  if (!getToken()) {
    state.me = null;
    state.favorites = new Set();
    updateHeader();
    return;
  }
  try {
    state.me = await api("/me");
    await refreshFavorites();
  } catch {
    state.me = null;
    state.favorites = new Set();
    clearToken();
  }
  updateHeader();
}

async function renderCatalog() {
  const query = new URLSearchParams(location.hash.split("?")[1] || "");
  const q = query.get("q") || "";
  const category = query.get("category") || "";
  const min = query.get("min_price") || "";
  const max = query.get("max_price") || "";
  const seller = query.get("seller_id") || "";
  const sort = query.get("sort") || "new";

  setPage(`
    <section class="space-y-4">
      <div class="rounded-[28px] border border-slate-200 bg-white p-4 shadow-card">
        <form id="filtersForm" class="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
          <input name="category" value="${escapeHtml(category)}" placeholder="Категория" class="rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition-all duration-200 ease-in-out focus:border-ozonBlue focus:ring-4 focus:ring-ozonBlue/10" />
          <input name="min_price" value="${escapeHtml(min)}" type="number" min="0" placeholder="Цена от" class="rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition-all duration-200 ease-in-out focus:border-ozonBlue focus:ring-4 focus:ring-ozonBlue/10" />
          <input name="max_price" value="${escapeHtml(max)}" type="number" min="0" placeholder="Цена до" class="rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition-all duration-200 ease-in-out focus:border-ozonBlue focus:ring-4 focus:ring-ozonBlue/10" />
          <input name="seller_id" value="${escapeHtml(seller)}" type="number" min="1" placeholder="ID продавца" class="rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition-all duration-200 ease-in-out focus:border-ozonBlue focus:ring-4 focus:ring-ozonBlue/10" />
          <select name="sort" class="rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition-all duration-200 ease-in-out focus:border-ozonBlue focus:ring-4 focus:ring-ozonBlue/10">
            <option value="new" ${sort === "new" ? "selected" : ""}>Сначала новые</option>
            <option value="price_asc" ${sort === "price_asc" ? "selected" : ""}>Цена по возрастанию</option>
            <option value="price_desc" ${sort === "price_desc" ? "selected" : ""}>Цена по убыванию</option>
            <option value="rating_desc" ${sort === "rating_desc" ? "selected" : ""}>По рейтингу</option>
          </select>
          <button class="${buttonClass({ primary: true })} text-sm">Применить</button>
        </form>
      </div>
      <div id="catalogGrid">${catalogSkeleton()}</div>
    </section>`);

  document.getElementById("globalSearch").value = q;

  document.getElementById("filtersForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    const search = document.getElementById("globalSearch").value.trim();
    if (search) params.set("q", search);
    for (const [key, value] of formData.entries()) {
      if (String(value).trim()) params.set(key, String(value).trim());
    }
    location.hash = `#catalog${params.toString() ? `?${params.toString()}` : ""}`;
  });

  try {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category) params.set("category", category);
    if (min) params.set("min_price", min);
    if (max) params.set("max_price", max);
    if (seller) params.set("seller_id", seller);
    const items = await api(`/products?${params.toString()}`);
    state.products = sortProducts(items, sort);
    const grid = document.getElementById("catalogGrid");

    if (!state.products.length) {
      grid.innerHTML = renderEmptyState({
        title: "По вашему запросу ничего не найдено",
        description: "Попробуйте убрать часть фильтров или измените поисковый запрос.",
        actionLabel: "Сбросить фильтры",
        actionHash: "#catalog",
        icon: "⌕",
      });
      bindEmptyAction(grid);
      return;
    }

    grid.innerHTML = `
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        ${state.products.map(productCardTemplate).join("")}
      </div>`;
    bindProductGridActions(grid);
  } catch (error) {
    const grid = document.getElementById("catalogGrid");
    grid.innerHTML = renderEmptyState({
      title: "Не удалось загрузить каталог",
      description: error.message,
      actionLabel: "Повторить",
      actionHash: location.hash || "#catalog",
      icon: "×",
    });
    bindEmptyAction(grid);
  }
}

function bindReviewForm(productId) {
  const form = document.getElementById("reviewForm");
  if (!form) return;
  const textInput = document.getElementById("reviewText");
  const textError = document.getElementById("reviewTextError");
  const submit = document.getElementById("reviewSubmit");

  function validate() {
    const message = textInput.value.trim().length < 2 ? "Минимум 2 символа" : "";
    const showError = form.dataset.submitted === "true" || hasTouched(textInput);
    applyFieldState(textInput, textError, message, showError);
    submit.disabled = Boolean(message);
    submit.classList.toggle("opacity-50", Boolean(message));
    return !message;
  }

  textInput.addEventListener("input", validate);
  textInput.addEventListener("blur", () => {
    setTouched(textInput, true);
    validate();
  });
  setTouched(textInput, false);
  form.dataset.submitted = "false";
  validate();

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    form.dataset.submitted = "true";
    if (!validate()) return;
    try {
      await api(`/products/${productId}/reviews`, {
        method: "POST",
        body: JSON.stringify({
          rating: Number(document.getElementById("reviewRating").value),
          text: textInput.value.trim(),
        }),
      });
      toast("Отзыв добавлен", "success");
      renderProduct();
    } catch (error) {
      toast(error.message, "error");
    }
  });
}

function renderReviewForm(productId) {
  const wrap = document.getElementById("reviewFormWrap");
  if (!state.me) {
    wrap.innerHTML = `<button id="loginToReviewBtn" class="${buttonClass({ primary: true })}">Войти, чтобы оставить отзыв</button>`;
    document.getElementById("loginToReviewBtn").addEventListener("click", () => {
      openAuthModal("login", "Авторизуйтесь, чтобы оставлять отзывы");
    });
    return;
  }

  wrap.innerHTML = `
    <h3 class="mb-3 text-lg font-bold">Добавить отзыв</h3>
    <form id="reviewForm" class="space-y-3" novalidate>
      <div>
        <label class="mb-1 block text-sm text-muted">Оценка</label>
        <select id="reviewRating" class="w-full rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition-all duration-200 ease-in-out focus:border-ozonBlue focus:ring-4 focus:ring-ozonBlue/10">
          <option value="5">5</option>
          <option value="4">4</option>
          <option value="3">3</option>
          <option value="2">2</option>
          <option value="1">1</option>
        </select>
      </div>
      <div>
        <textarea id="reviewText" class="min-h-28 w-full rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition-all duration-200 ease-in-out focus:border-ozonBlue focus:ring-4 focus:ring-ozonBlue/10" placeholder="Поделитесь впечатлениями о товаре"></textarea>
        <p id="reviewTextError" class="mt-1 hidden text-xs text-rose-600"></p>
      </div>
      <button id="reviewSubmit" disabled class="${buttonClass({ primary: true })} opacity-50">Отправить</button>
    </form>`;
  bindReviewForm(productId);
}

async function renderProduct() {
  const id = Number(location.hash.split("/")[1] || 0);
  if (!id) {
    location.hash = "#catalog";
    return;
  }

  setPage(productSkeleton());

  try {
    const [product, reviews] = await Promise.all([
      api(`/products/${id}`),
      api(`/products/${id}/reviews`),
    ]);

    setPage(`
      <section class="space-y-5">
        <button id="backBtn" class="${buttonClass()}">← Назад</button>
        <div class="grid grid-cols-1 gap-5 lg:grid-cols-[1.1fr_.9fr]">
          <div class="overflow-hidden rounded-[30px] border border-slate-200 bg-white shadow-card">
            <img class="h-[420px] w-full bg-slate-100 object-cover md:h-[520px]" src="${escapeHtml(product.image_url || PLACEHOLDER_IMAGE)}" alt="${escapeHtml(product.title)}" />
          </div>
          <div class="rounded-[30px] border border-slate-200 bg-white p-6 shadow-card">
            <div class="text-xs font-bold uppercase tracking-[0.16em] text-muted">${escapeHtml(product.category)}</div>
            <h1 class="mt-2 text-3xl font-black leading-tight">${escapeHtml(product.title)}</h1>
            <button id="openSellerBtn" class="mt-4 text-sm font-semibold text-ozonBlue transition-all duration-200 ease-in-out hover:underline active:scale-[0.98]">Продавец: ${escapeHtml(product.seller_name)} #${product.seller_id}</button>
            <div class="mt-5 text-5xl font-black leading-none text-ozonPink">${formatPrice(product.price)}</div>
            <div class="mt-4 text-sm text-muted">${stars(product.avg_rating)} ${Number(product.avg_rating).toFixed(1)} • ${product.reviews_count} отзывов</div>
            <p class="mt-5 text-sm leading-7 text-slate-700">${escapeHtml(product.description)}</p>
            <div class="mt-6">
              <button data-fav-detail="${product.id}" class="${buttonClass()} ${state.favorites.has(product.id) ? "border-ozonPink bg-rose-50 text-ozonPink" : ""}">
                ${state.favorites.has(product.id) ? "♥ Убрать из избранного" : "♡ В избранное"}
              </button>
            </div>
          </div>
        </div>

        <div class="rounded-[30px] border border-slate-200 bg-white p-6 shadow-card">
          <h2 class="text-2xl font-black">Отзывы</h2>
          <div id="reviewsList" class="mt-5 space-y-3">
            ${reviews.length ? reviews.map(reviewTemplate).join("") : renderEmptyState({
              title: "У этого товара еще нет отзывов",
              description: "Станьте первым покупателем, который поделится впечатлениями.",
              actionLabel: "Оставить отзыв",
              actionHash: `#product/${product.id}`,
              icon: "★",
            })}
          </div>
          <div id="reviewFormWrap" class="mt-6 border-t border-slate-200 pt-5"></div>
        </div>
      </section>`);

    document.getElementById("backBtn").addEventListener("click", () => history.back());
    document.getElementById("openSellerBtn").addEventListener("click", () => {
      location.hash = `#seller-view/${product.seller_id}`;
    });
    document.querySelector(`[data-fav-detail="${product.id}"]`).addEventListener("click", (event) => {
      toggleFavorite(product.id, { triggerElement: event.currentTarget });
    });
    bindEmptyAction(document.getElementById("reviewsList"));
    renderReviewForm(product.id);
  } catch (error) {
    if (error.status === 403) {
      renderRestrictedState({ description: error.message });
      return;
    }
    setPage(renderEmptyState({
      title: "Не удалось открыть карточку товара",
      description: error.message,
      actionLabel: "Вернуться в каталог",
      actionHash: "#catalog",
      icon: "×",
    }));
    bindEmptyAction(app);
  }
}

async function renderFavorites() {
  if (!state.me) {
    setPage(renderEmptyState({
      title: "Избранное доступно после входа",
      description: "Авторизуйтесь, чтобы сохранять понравившиеся товары и возвращаться к ним позже.",
      actionLabel: "Войти",
      actionHash: "#favorites",
      icon: "♥",
    }));
    bindEmptyAction(app);
    app.querySelector("[data-empty-action]").addEventListener("click", () => openAuthModal("login"));
    return;
  }

  setPage(`
    <section class="space-y-4">
      <div class="flex items-end justify-between gap-4">
        <div>
          <h1 class="text-3xl font-black">Избранное</h1>
          <p class="mt-1 text-sm text-muted">Ваши отложенные товары в одном месте</p>
        </div>
      </div>
      <div id="favGrid">${catalogSkeleton(5)}</div>
    </section>`);

  try {
    const favorites = await api("/favorites");
    state.favorites = new Set(favorites.map((product) => product.id));
    updateHeader();
    const grid = document.getElementById("favGrid");

    if (!favorites.length) {
      grid.innerHTML = renderEmptyState({
        title: "В избранном пока ничего нет",
        description: "Сохраняйте товары сердечком, чтобы быстро вернуться к ним позже.",
        actionLabel: "Перейти в каталог",
        actionHash: "#catalog",
        icon: "♥",
      });
      bindEmptyAction(grid);
      return;
    }

    grid.innerHTML = `
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        ${favorites.map(productCardTemplate).join("")}
      </div>`;
    bindProductGridActions(grid, { favoritesView: true });
  } catch (error) {
    setPage(renderEmptyState({
      title: "Не удалось загрузить избранное",
      description: error.message,
      actionLabel: "Повторить",
      actionHash: "#favorites",
      icon: "×",
    }));
    bindEmptyAction(app);
  }
}

function bindManagedForm({ formId, fields, submitId, onSubmit }) {
  const form = document.getElementById(formId);
  const submit = document.getElementById(submitId);
  form.dataset.submitted = "false";

  function validate() {
    const forceShow = form.dataset.submitted === "true";
    let valid = true;
    fields.forEach(({ inputId, errorId, validateField }) => {
      const input = document.getElementById(inputId);
      const error = document.getElementById(errorId);
      const message = validateField(input.value);
      applyFieldState(input, error, message, forceShow || hasTouched(input));
      if (message) valid = false;
    });
    submit.disabled = !valid;
    submit.classList.toggle("opacity-50", !valid);
    return valid;
  }

  fields.forEach(({ inputId }) => {
    const input = document.getElementById(inputId);
    setTouched(input, false);
    input.addEventListener("input", validate);
    input.addEventListener("blur", () => {
      setTouched(input, true);
      validate();
    });
  });

  validate();

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    form.dataset.submitted = "true";
    if (!validate()) return;
    await onSubmit(event);
  });
}

async function renderSellerDashboard() {
  if (!state.me || state.me.role !== "seller") {
    renderRestrictedState({
      description: "Эта страница доступна только пользователям с ролью продавца.",
      actionLabel: "Перейти в каталог",
    });
    return;
  }

  if (!state.me.seller_approved) {
    setPage(renderEmptyState({
      title: "Аккаунт продавца ожидает проверки",
      description: "Администратор еще не одобрил ваш профиль. Создание товаров временно заблокировано.",
      actionLabel: "Вернуться в каталог",
      actionHash: "#catalog",
      icon: "⌛",
      full: true,
    }));
    bindEmptyAction(app);
    return;
  }

  setPage(`
    <section class="space-y-5">
      <div class="rounded-[30px] border border-slate-200 bg-white p-6 shadow-card">
        <h1 class="text-3xl font-black">Кабинет продавца</h1>
        <p class="mt-2 text-sm text-muted">Управляйте товарами и пополняйте витрину в пару кликов</p>
      </div>
      <div class="grid grid-cols-1 gap-5 xl:grid-cols-[420px_1fr]">
        <div class="rounded-[30px] border border-slate-200 bg-white p-5 shadow-card">
          <h2 class="text-xl font-black">Добавить товар</h2>
          <form id="sellerProductForm" class="mt-4 space-y-3" novalidate>
            <div>
              <input id="pTitle" class="w-full rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition-all duration-200 ease-in-out focus:border-ozonBlue focus:ring-4 focus:ring-ozonBlue/10" placeholder="Название" />
              <p id="pTitleError" class="mt-1 hidden text-xs text-rose-600"></p>
            </div>
            <div>
              <input id="pCategory" class="w-full rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition-all duration-200 ease-in-out focus:border-ozonBlue focus:ring-4 focus:ring-ozonBlue/10" placeholder="Категория" />
              <p id="pCategoryError" class="mt-1 hidden text-xs text-rose-600"></p>
            </div>
            <div>
              <input id="pPrice" type="number" min="1" class="w-full rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition-all duration-200 ease-in-out focus:border-ozonBlue focus:ring-4 focus:ring-ozonBlue/10" placeholder="Цена" />
              <p id="pPriceError" class="mt-1 hidden text-xs text-rose-600"></p>
            </div>
            <div>
              <input id="pImage" class="w-full rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition-all duration-200 ease-in-out focus:border-ozonBlue focus:ring-4 focus:ring-ozonBlue/10" placeholder="URL картинки" />
              <p id="pImageError" class="mt-1 hidden text-xs text-rose-600"></p>
            </div>
            <div>
              <textarea id="pDescription" class="min-h-28 w-full rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition-all duration-200 ease-in-out focus:border-ozonBlue focus:ring-4 focus:ring-ozonBlue/10" placeholder="Описание"></textarea>
              <p id="pDescriptionError" class="mt-1 hidden text-xs text-rose-600"></p>
            </div>
            <button id="sellerProductSubmit" disabled class="${buttonClass({ primary: true })} w-full opacity-50">Создать товар</button>
          </form>
        </div>
        <div class="rounded-[30px] border border-slate-200 bg-white p-5 shadow-card">
          <h2 class="text-xl font-black">Мои товары</h2>
          <div id="sellerProductsGrid" class="mt-4">${catalogSkeleton(5)}</div>
        </div>
      </div>
    </section>`);

  try {
    const myProducts = await api(`/sellers/${state.me.id}/products`);
    const grid = document.getElementById("sellerProductsGrid");
    grid.innerHTML = myProducts.length
      ? `<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">${myProducts.map(productCardTemplate).join("")}</div>`
      : renderEmptyState({
        title: "У вас пока нет товаров",
        description: "Добавьте первую карточку товара и начните наполнять свою витрину.",
        actionLabel: "Заполнить форму выше",
        actionHash: "#seller",
        icon: "+",
      });
    bindProductGridActions(grid);
    bindEmptyAction(grid);
  } catch (error) {
    if (error.status === 403) {
      renderRestrictedState({ description: error.message });
      return;
    }
    document.getElementById("sellerProductsGrid").innerHTML = renderEmptyState({
      title: "Не удалось загрузить товары продавца",
      description: error.message,
      actionLabel: "Обновить",
      actionHash: "#seller",
      icon: "×",
    });
    bindEmptyAction(document.getElementById("sellerProductsGrid"));
  }

  bindManagedForm({
    formId: "sellerProductForm",
    submitId: "sellerProductSubmit",
    fields: [
      { inputId: "pTitle", errorId: "pTitleError", validateField: (v) => v.trim() ? "" : "Укажите название" },
      { inputId: "pCategory", errorId: "pCategoryError", validateField: (v) => v.trim() ? "" : "Укажите категорию" },
      { inputId: "pPrice", errorId: "pPriceError", validateField: validatePrice },
      { inputId: "pImage", errorId: "pImageError", validateField: () => "" },
      { inputId: "pDescription", errorId: "pDescriptionError", validateField: (v) => v.trim().length >= 4 ? "" : "Минимум 4 символа" },
    ],
    onSubmit: async () => {
      const payload = {
        title: document.getElementById("pTitle").value.trim(),
        description: document.getElementById("pDescription").value.trim(),
        category: document.getElementById("pCategory").value.trim(),
        price: Number(document.getElementById("pPrice").value),
        image_url: document.getElementById("pImage").value.trim() || null,
      };
      try {
        await api("/seller/products", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast("Товар создан", "success");
        renderSellerDashboard();
      } catch (error) {
        if (error.status === 403) {
          renderRestrictedState({ description: error.message });
          return;
        }
        toast(error.message, "error");
      }
    },
  });
}

async function renderPublicSeller() {
  const sellerId = Number(location.hash.split("/")[1] || 0);
  if (!sellerId) {
    setPage(renderEmptyState({
      title: "Некорректный ID продавца",
      description: "Проверьте ссылку и попробуйте снова.",
      actionLabel: "Вернуться в каталог",
      actionHash: "#catalog",
      icon: "×",
    }));
    bindEmptyAction(app);
    return;
  }

  setPage(`
    <section class="space-y-4">
      <div class="rounded-[30px] border border-slate-200 bg-white p-6 shadow-card">
        <div class="skeleton h-9 w-52 rounded-xl"></div>
        <div class="mt-3 skeleton h-4 w-32 rounded-lg"></div>
      </div>
      ${catalogSkeleton(5)}
    </section>`);

  try {
    const [seller, products] = await Promise.all([
      api(`/sellers/${sellerId}`),
      api(`/sellers/${sellerId}/products`),
    ]);
    setPage(`
      <section class="space-y-5">
        <button id="backToCatalogFromSeller" class="${buttonClass()}">← Назад в каталог</button>
        <div class="rounded-[30px] border border-slate-200 bg-white p-6 shadow-card">
          <h1 class="text-3xl font-black">${escapeHtml(seller.username)}</h1>
          <p class="mt-2 text-sm text-muted">ID продавца: ${seller.id} • Товаров: ${seller.products_count}</p>
        </div>
        <div id="publicSellerGrid">
          ${products.length
            ? `<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">${products.map(productCardTemplate).join("")}</div>`
            : renderEmptyState({
              title: "У продавца пока нет товаров",
              description: "Загляните позже или вернитесь к общему каталогу.",
              actionLabel: "Открыть каталог",
              actionHash: "#catalog",
              icon: "◎",
            })}
        </div>
      </section>`);
    document.getElementById("backToCatalogFromSeller").addEventListener("click", () => {
      location.hash = "#catalog";
    });
    bindProductGridActions(document.getElementById("publicSellerGrid"));
    bindEmptyAction(document.getElementById("publicSellerGrid"));
  } catch (error) {
    if (error.status === 403) {
      renderRestrictedState({ description: error.message });
      return;
    }
    setPage(renderEmptyState({
      title: "Не удалось открыть страницу продавца",
      description: error.message,
      actionLabel: "Вернуться в каталог",
      actionHash: "#catalog",
      icon: "×",
    }));
    bindEmptyAction(app);
  }
}

async function loadAdminTab(tab) {
  const pendingBtn = document.getElementById("adminTabPending");
  const productsBtn = document.getElementById("adminTabProducts");
  const analyticsBtn = document.getElementById("adminTabAnalytics");
  pendingBtn.className = tabButtonClass(tab === "pending");
  productsBtn.className = tabButtonClass(tab === "products");
  analyticsBtn.className = tabButtonClass(tab === "analytics");

  const content = document.getElementById("adminTabContent");

  if (tab === "pending") {
    content.innerHTML = `
      <div class="space-y-3">
        ${Array.from({ length: 4 }).map(() => `
          <div class="rounded-2xl border border-slate-200 bg-white p-4">
            <div class="skeleton h-5 w-32 rounded-lg"></div>
            <div class="mt-2 skeleton h-4 w-20 rounded-lg"></div>
          </div>`).join("")}
      </div>`;
    try {
      const users = await api("/admin/pending-sellers");
      if (!users.length) {
        content.innerHTML = renderEmptyState({
          title: "Нет заявок продавцов",
          description: "Новые регистрации продавцов появятся здесь.",
          actionLabel: "В каталог",
          actionHash: "#catalog",
          icon: "✓",
        });
        bindEmptyAction(content);
        return;
      }

      content.innerHTML = users.map((user) => `
        <article class="mb-3 flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4">
          <div>
            <div class="font-bold">${escapeHtml(user.username)}</div>
            <div class="mt-1 text-xs text-muted">ID: ${user.id}</div>
          </div>
          <button data-approve="${user.id}" class="${buttonClass({ primary: true })} text-sm">Одобрить</button>
        </article>`).join("");

      content.querySelectorAll("[data-approve]").forEach((button) => {
        button.addEventListener("click", async () => {
          const id = Number(button.getAttribute("data-approve"));
          try {
            await api(`/admin/approve-seller/${id}`, { method: "POST" });
            button.closest("article")?.classList.add("opacity-0", "translate-x-2");
            setTimeout(() => loadAdminTab("pending"), 180);
            toast("Продавец одобрен", "success");
          } catch (error) {
            if (error.status === 403) {
              renderRestrictedState({ description: error.message });
              return;
            }
            toast(error.message, "error");
          }
        });
      });
    } catch (error) {
      if (error.status === 403) {
        renderRestrictedState({ description: error.message });
        return;
      }
      content.innerHTML = renderEmptyState({
        title: "Не удалось загрузить заявки",
        description: error.message,
        actionLabel: "Повторить",
        actionHash: "#admin",
        icon: "×",
      });
      bindEmptyAction(content);
    }
    return;
  }

  if (tab === "analytics") {
    content.innerHTML = `
      <div class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        ${Array.from({ length: 8 }).map(() => `
          <div class="rounded-2xl border border-slate-200 bg-white p-4">
            <div class="skeleton h-4 w-24 rounded-lg"></div>
            <div class="mt-3 skeleton h-8 w-16 rounded-lg"></div>
          </div>`).join("")}
      </div>`;
    try {
      const analytics = await api("/admin/analytics");
      content.innerHTML = `
        <div class="space-y-5">
          <div class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            ${[
              ["Пользователи", analytics.total_users],
              ["Продавцы", analytics.total_sellers],
              ["Одобрено", analytics.approved_sellers],
              ["Ожидают", analytics.pending_sellers],
              ["Товары", analytics.total_products],
              ["Отзывы", analytics.total_reviews],
              ["Избранное", analytics.total_favorites],
              ["Средняя цена", `${analytics.average_product_price} ₽`],
            ].map(([label, value]) => `
              <article class="rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-slate-50 p-4 shadow-card">
                <div class="text-xs font-bold uppercase tracking-[0.16em] text-muted">${escapeHtml(label)}</div>
                <div class="mt-3 text-3xl font-black text-slate-900">${escapeHtml(String(value))}</div>
              </article>`).join("")}
          </div>
          <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            <h3 class="text-xl font-black">Топ категорий</h3>
            <div class="mt-4 space-y-3">
              ${analytics.top_categories.length
                ? analytics.top_categories.map((item, index) => `
                  <div class="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
                    <div class="flex items-center gap-3">
                      <div class="flex h-8 w-8 items-center justify-center rounded-full bg-ozonBlue text-sm font-bold text-white">${index + 1}</div>
                      <div class="font-semibold">${escapeHtml(item.category)}</div>
                    </div>
                    <div class="text-sm text-muted">${item.products_count} товаров</div>
                  </div>`).join("")
                : `<div class="text-sm text-muted">Категории появятся после создания товаров.</div>`}
            </div>
          </div>
        </div>`;
    } catch (error) {
      if (error.status === 403) {
        renderRestrictedState({ description: error.message });
        return;
      }
      content.innerHTML = renderEmptyState({
        title: "Не удалось загрузить аналитику",
        description: error.message,
        actionLabel: "Повторить",
        actionHash: "#admin",
        icon: "×",
      });
      bindEmptyAction(content);
    }
    return;
  }

  content.innerHTML = `
    <form id="adminCreateProductForm" class="space-y-3" novalidate>
      <div>
        <input id="aSellerId" type="number" min="1" class="w-full rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition-all duration-200 ease-in-out focus:border-ozonBlue focus:ring-4 focus:ring-ozonBlue/10" placeholder="seller_id" />
        <p id="aSellerIdError" class="mt-1 hidden text-xs text-rose-600"></p>
      </div>
      <div>
        <input id="aTitle" class="w-full rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition-all duration-200 ease-in-out focus:border-ozonBlue focus:ring-4 focus:ring-ozonBlue/10" placeholder="Название" />
        <p id="aTitleError" class="mt-1 hidden text-xs text-rose-600"></p>
      </div>
      <div>
        <input id="aCategory" class="w-full rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition-all duration-200 ease-in-out focus:border-ozonBlue focus:ring-4 focus:ring-ozonBlue/10" placeholder="Категория" />
        <p id="aCategoryError" class="mt-1 hidden text-xs text-rose-600"></p>
      </div>
      <div>
        <input id="aPrice" type="number" min="1" class="w-full rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition-all duration-200 ease-in-out focus:border-ozonBlue focus:ring-4 focus:ring-ozonBlue/10" placeholder="Цена" />
        <p id="aPriceError" class="mt-1 hidden text-xs text-rose-600"></p>
      </div>
      <div>
        <input id="aImage" class="w-full rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition-all duration-200 ease-in-out focus:border-ozonBlue focus:ring-4 focus:ring-ozonBlue/10" placeholder="URL картинки" />
        <p id="aImageError" class="mt-1 hidden text-xs text-rose-600"></p>
      </div>
      <div>
        <textarea id="aDescription" class="min-h-28 w-full rounded-2xl border border-slate-300 px-4 py-3 text-sm outline-none transition-all duration-200 ease-in-out focus:border-ozonBlue focus:ring-4 focus:ring-ozonBlue/10" placeholder="Описание"></textarea>
        <p id="aDescriptionError" class="mt-1 hidden text-xs text-rose-600"></p>
      </div>
      <button id="adminProductSubmit" disabled class="${buttonClass({ primary: true })} w-full opacity-50">Создать товар</button>
    </form>`;

  bindManagedForm({
    formId: "adminCreateProductForm",
    submitId: "adminProductSubmit",
    fields: [
      { inputId: "aSellerId", errorId: "aSellerIdError", validateField: (v) => Number(v) > 0 ? "" : "Укажите seller_id" },
      { inputId: "aTitle", errorId: "aTitleError", validateField: (v) => v.trim() ? "" : "Укажите название" },
      { inputId: "aCategory", errorId: "aCategoryError", validateField: (v) => v.trim() ? "" : "Укажите категорию" },
      { inputId: "aPrice", errorId: "aPriceError", validateField: validatePrice },
      { inputId: "aImage", errorId: "aImageError", validateField: () => "" },
      { inputId: "aDescription", errorId: "aDescriptionError", validateField: (v) => v.trim().length >= 4 ? "" : "Минимум 4 символа" },
    ],
    onSubmit: async (event) => {
      const payload = {
        seller_id: Number(document.getElementById("aSellerId").value),
        title: document.getElementById("aTitle").value.trim(),
        description: document.getElementById("aDescription").value.trim(),
        category: document.getElementById("aCategory").value.trim(),
        price: Number(document.getElementById("aPrice").value),
        image_url: document.getElementById("aImage").value.trim() || null,
      };
      try {
        await api("/admin/products", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast("Товар создан от имени продавца", "success");
        event.currentTarget.reset();
        loadAdminTab("products");
      } catch (error) {
        if (error.status === 403) {
          renderRestrictedState({ description: error.message });
          return;
        }
        toast(error.message, "error");
      }
    },
  });
}

async function renderAdminDashboard() {
  if (!state.me || state.me.role !== "admin") {
    renderRestrictedState({
      description: "Панель администратора доступна только пользователю с ролью admin.",
      actionLabel: "Перейти в каталог",
    });
    return;
  }

  setPage(`
    <section class="space-y-5">
      <div class="rounded-[30px] border border-slate-200 bg-white p-6 shadow-card">
        <h1 class="text-3xl font-black">Панель администратора</h1>
        <p class="mt-2 text-sm text-muted">Модерация продавцов и создание товаров от имени магазинов</p>
      </div>
      <div class="rounded-[30px] border border-slate-200 bg-white p-5 shadow-card">
        <div class="mb-4 flex flex-wrap gap-2">
          <button id="adminTabPending" class="${buttonClass({ primary: true })} text-sm">Заявки продавцов</button>
          <button id="adminTabProducts" class="${buttonClass({ subtle: true })} text-sm">Создание товара</button>
          <button id="adminTabAnalytics" class="${buttonClass({ subtle: true })} text-sm">Аналитика</button>
        </div>
        <div id="adminTabContent"></div>
      </div>
    </section>`);

  document.getElementById("adminTabPending").addEventListener("click", () => loadAdminTab("pending"));
  document.getElementById("adminTabProducts").addEventListener("click", () => loadAdminTab("products"));
  document.getElementById("adminTabAnalytics").addEventListener("click", () => loadAdminTab("analytics"));
  await loadAdminTab("pending");
}

async function submitAuth(event) {
  event.preventDefault();
  document.getElementById("authForm").dataset.submitted = "true";
  if (!validateAuthForm()) return;

  const username = document.getElementById("authUsername").value.trim();
  const password = document.getElementById("authPassword").value.trim();
  const role = document.getElementById("authRole").value;

  try {
    if (state.authMode === "register") {
      await api("/auth/register", {
        method: "POST",
        body: JSON.stringify({ username, password, role }),
      });
    }

    const loginData = await api("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });

    setToken(loginData.access_token);
    await refreshMe();
    closeAuthModal();
    toast(state.authMode === "register" ? "Регистрация и вход выполнены" : "Вход выполнен", "success");

    if (state.me?.role === "admin") location.hash = "#admin";
    else if (state.me?.role === "seller") location.hash = "#seller";
    else await route();
  } catch (error) {
    toast(error.message, error.status === 401 ? "warning" : "error");
  }
}

async function route() {
  const hash = location.hash || "#catalog";
  if (hash.startsWith("#product/")) {
    await renderProduct();
    return;
  }
  if (hash === "#favorites") {
    await renderFavorites();
    return;
  }
  if (hash === "#seller") {
    await renderSellerDashboard();
    return;
  }
  if (hash.startsWith("#seller-view/")) {
    await renderPublicSeller();
    return;
  }
  if (hash === "#admin") {
    await renderAdminDashboard();
    return;
  }
  await renderCatalog();
}

function setupEvents() {
  document.getElementById("catalogBtn").addEventListener("click", () => {
    location.hash = "#catalog";
  });
  document.getElementById("favoritesBtn").addEventListener("click", () => {
    location.hash = "#favorites";
  });
  rolePanelBtn.addEventListener("click", () => {
    if (state.me?.role === "admin") location.hash = "#admin";
    if (state.me?.role === "seller") location.hash = "#seller";
  });
  document.getElementById("profileBtn").addEventListener("click", () => {
    if (state.me) return;
    openAuthModal("login");
  });
  document.getElementById("logoutBtn").addEventListener("click", () => {
    clearToken();
    state.me = null;
    state.favorites = new Set();
    updateHeader();
    toast("Сессия завершена", "success");
    location.hash = "#catalog";
  });
  document.getElementById("modeLoginBtn").addEventListener("click", () => openAuthModal("login"));
  document.getElementById("modeRegisterBtn").addEventListener("click", () => openAuthModal("register"));
  document.getElementById("closeAuthModal").addEventListener("click", closeAuthModal);
  authModal.addEventListener("click", (event) => {
    if (event.target === authModal) closeAuthModal();
  });
  document.getElementById("authForm").addEventListener("submit", submitAuth);
  bindValidatedField("authUsername", validateAuthForm);
  bindValidatedField("authPassword", validateAuthForm);

  document.getElementById("searchForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const current = new URLSearchParams(location.hash.split("?")[1] || "");
    const query = document.getElementById("globalSearch").value.trim();
    if (query) current.set("q", query);
    else current.delete("q");
    location.hash = `#catalog${current.toString() ? `?${current.toString()}` : ""}`;
  });

  window.addEventListener("hashchange", route);
}

async function init() {
  setupEvents();
  validateAuthForm();
  await refreshMe();
  updateHeader();
  await route();
}

init();
