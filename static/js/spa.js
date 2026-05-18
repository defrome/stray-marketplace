const BASE_URL = "http://localhost:8000";
const API_PREFIX = "/api";
const TOKEN_KEY = "access_token";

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
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function toast(message, type = "error") {
  const host = document.getElementById("toastHost");
  const item = document.createElement("div");
  const style = type === "success" ? "bg-emerald-600" : "bg-rose-600";
  item.className = `${style} text-white px-4 py-2 rounded-xl shadow-card text-sm animate-[fadeIn_.2s_ease]`;
  item.textContent = message;
  host.appendChild(item);
  setTimeout(() => {
    item.classList.add("opacity-0", "transition");
    setTimeout(() => item.remove(), 250);
  }, 2600);
}

function logout(withMessage = true) {
  clearToken();
  state.me = null;
  state.favorites = new Set();
  updateHeader();
  if (withMessage) toast("Сессия завершена", "success");
  location.hash = "#catalog";
}

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${BASE_URL}${API_PREFIX}${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data?.error?.detail || data?.detail || "Ошибка запроса";
    if (response.status === 401) logout(false);
    throw new Error(message);
  }
  return data;
}

function stars(value) {
  const rounded = Math.round(Number(value) || 0);
  return "★★★★★".split("").map((s, i) => (i < rounded ? "★" : "☆")).join("");
}

function setLoading(message = "Загрузка...") {
  app.innerHTML = `<div class="bg-white border border-slate-200 rounded-2xl p-8 text-center text-muted">${message}</div>`;
}

function setEmpty(message) {
  app.innerHTML = `<div class="bg-white border border-slate-200 rounded-2xl p-8 text-center text-muted">${message}</div>`;
}

function productCardTemplate(product) {
  const inFav = state.favorites.has(product.id);
  return `
  <article class="group bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden hover:-translate-y-0.5 transition">
    <div class="relative">
      <img class="w-full h-52 object-cover bg-slate-100" src="${escapeHtml(product.image_url || "https://placehold.co/500x360/f5f7fa/707f94?text=No+Image")}" alt="${escapeHtml(product.title)}" />
      <button data-fav="${product.id}" class="fav-btn absolute top-2 right-2 w-9 h-9 rounded-full border border-slate-300 bg-white/95 hover:bg-white transition text-xl">
        <span class="${inFav ? "text-ozonPink" : "text-slate-400"}">${inFav ? "♥" : "♡"}</span>
      </button>
    </div>
    <div class="p-3 space-y-2">
      <div class="text-2xl font-black text-ozonPink">${Number(product.price).toLocaleString("ru-RU")} ₽</div>
      <h3 class="font-semibold line-clamp-2 min-h-12">${escapeHtml(product.title)}</h3>
      <div class="text-xs text-muted">${escapeHtml(product.category)}</div>
      <button data-seller="${product.seller_id}" class="text-xs text-ozonBlue hover:underline">Продавец: ${escapeHtml(product.seller_name)}</button>
      <div class="text-sm text-muted">${stars(product.avg_rating)} ${Number(product.avg_rating).toFixed(1)} • ${product.reviews_count} отзывов</div>
      <button data-open="${product.id}" class="w-full rounded-xl bg-ozonBlue text-white py-2 text-sm font-semibold hover:opacity-90 transition">Подробнее</button>
    </div>
  </article>`;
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
    rolePanelBtn.textContent = "Панель продавца";
    rolePanelBtn.classList.remove("hidden");
  }

  const count = state.favorites.size;
  favoritesBadge.textContent = String(count);
  favoritesBadge.classList.toggle("hidden", count === 0);
}

function bindProductGridActions(scope = app) {
  scope.querySelectorAll("[data-open]").forEach((btn) => {
    btn.addEventListener("click", () => {
      location.hash = `#product/${btn.getAttribute("data-open")}`;
    });
  });
  scope.querySelectorAll("[data-fav]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const productId = Number(btn.getAttribute("data-fav"));
      if (!state.me) {
        openAuthModal("login");
        toast("Авторизуйтесь для работы с избранным");
        return;
      }
      try {
        const inFavoritesRoute = location.hash === "#favorites";
        const card = btn.closest("article");
        if (state.favorites.has(productId)) {
          await api(`/favorites/${productId}`, { method: "DELETE" });
          state.favorites.delete(productId);
          if (inFavoritesRoute && card) {
            card.classList.add("opacity-0", "scale-95", "transition", "duration-200");
            await new Promise((resolve) => setTimeout(resolve, 220));
          }
        } else {
          await api(`/favorites/${productId}`, { method: "POST" });
          state.favorites.add(productId);
        }
        updateHeader();
        const icon = btn.querySelector("span");
        if (icon) {
          icon.textContent = state.favorites.has(productId) ? "♥" : "♡";
          icon.className = state.favorites.has(productId) ? "text-ozonPink" : "text-slate-400";
        }
        if (location.hash === "#favorites") renderFavorites();
      } catch (err) {
        toast(err.message);
      }
    });
  });
  scope.querySelectorAll("[data-seller]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sellerId = btn.getAttribute("data-seller");
      location.hash = `#seller-view/${sellerId}`;
    });
  });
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
  } catch (err) {
    state.me = null;
    state.favorites = new Set();
    clearToken();
  }
  updateHeader();
}

async function refreshFavorites() {
  if (!state.me) return;
  try {
    const items = await api("/favorites");
    state.favorites = new Set(items.map((p) => p.id));
  } catch {
    state.favorites = new Set();
  }
}

async function renderCatalog() {
  const query = new URLSearchParams(location.hash.split("?")[1] || "");
  const q = query.get("q") || "";
  const category = query.get("category") || "";
  const min = query.get("min_price") || "";
  const max = query.get("max_price") || "";
  const seller = query.get("seller_id") || "";
  const sort = query.get("sort") || "new";

  app.innerHTML = `
    <section class="space-y-4">
      <div class="bg-white border border-slate-200 rounded-2xl p-3 md:p-4">
        <form id="filtersForm" class="grid grid-cols-1 md:grid-cols-6 gap-2">
          <input name="category" value="${escapeHtml(category)}" placeholder="Категория" class="rounded-xl border border-slate-300 px-3 py-2" />
          <input name="min_price" value="${escapeHtml(min)}" type="number" min="0" placeholder="Цена от" class="rounded-xl border border-slate-300 px-3 py-2" />
          <input name="max_price" value="${escapeHtml(max)}" type="number" min="0" placeholder="Цена до" class="rounded-xl border border-slate-300 px-3 py-2" />
          <input name="seller_id" value="${escapeHtml(seller)}" type="number" min="1" placeholder="ID продавца" class="rounded-xl border border-slate-300 px-3 py-2" />
          <select name="sort" class="rounded-xl border border-slate-300 px-3 py-2">
            <option value="new" ${sort === "new" ? "selected" : ""}>Сначала новые</option>
            <option value="price_asc" ${sort === "price_asc" ? "selected" : ""}>Цена по возрастанию</option>
            <option value="price_desc" ${sort === "price_desc" ? "selected" : ""}>Цена по убыванию</option>
            <option value="rating_desc" ${sort === "rating_desc" ? "selected" : ""}>По рейтингу</option>
          </select>
          <button class="rounded-xl bg-ozonBlue text-white py-2 font-semibold hover:opacity-90 transition">Применить</button>
        </form>
      </div>
      <div id="catalogGrid" class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-4"></div>
    </section>`;

  document.getElementById("globalSearch").value = q;

  const grid = document.getElementById("catalogGrid");
  grid.innerHTML = `<div class="col-span-full bg-white rounded-2xl border border-slate-200 p-7 text-center text-muted">Загрузка товаров...</div>`;

  const filtersForm = document.getElementById("filtersForm");
  filtersForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = new FormData(filtersForm);
    const params = new URLSearchParams();
    const currentQ = document.getElementById("globalSearch").value.trim();
    if (currentQ) params.set("q", currentQ);
    for (const [key, value] of form.entries()) {
      const v = String(value).trim();
      if (v) params.set(key, v);
    }
    location.hash = `#catalog?${params.toString()}`;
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
    if (!state.products.length) {
      grid.innerHTML = `<div class="col-span-full bg-white rounded-2xl border border-slate-200 p-7 text-center text-muted">Ничего не найдено по заданным фильтрам</div>`;
      return;
    }
    grid.innerHTML = state.products.map(productCardTemplate).join("");
    bindProductGridActions(grid);
  } catch (err) {
    grid.innerHTML = `<div class="col-span-full bg-white rounded-2xl border border-rose-200 p-7 text-center text-rose-600">${escapeHtml(err.message)}</div>`;
  }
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

async function renderProduct() {
  const id = Number(location.hash.split("/")[1] || 0);
  if (!id) {
    location.hash = "#catalog";
    return;
  }
  setLoading("Загрузка карточки товара...");
  try {
    const product = await api(`/products/${id}`);
    const reviews = await api(`/products/${id}/reviews`);
    app.innerHTML = `
      <section class="space-y-4">
        <button id="backBtn" class="rounded-xl bg-white border border-slate-300 px-4 py-2 hover:bg-slate-100 transition">← Назад в каталог</button>
        <div class="bg-white rounded-2xl border border-slate-200 p-4 md:p-6 grid grid-cols-1 lg:grid-cols-2 gap-5">
          <img class="w-full h-80 md:h-[430px] object-cover rounded-2xl bg-slate-100" src="${escapeHtml(product.image_url || "https://placehold.co/700x700/f5f7fa/707f94?text=No+Image")}" alt="${escapeHtml(product.title)}" />
          <div class="space-y-3">
            <h1 class="text-2xl font-bold">${escapeHtml(product.title)}</h1>
            <div class="text-sm text-muted">Категория: ${escapeHtml(product.category)}</div>
            <div class="text-sm">Продавец: <button id="openSellerBtn" class="text-ozonBlue hover:underline">${escapeHtml(product.seller_name)} #${product.seller_id}</button></div>
            <div class="text-4xl font-black text-ozonPink">${Number(product.price).toLocaleString("ru-RU")} ₽</div>
            <div class="text-muted">${stars(product.avg_rating)} ${Number(product.avg_rating).toFixed(1)} • ${product.reviews_count} отзывов</div>
            <p class="text-sm leading-relaxed">${escapeHtml(product.description)}</p>
            <div class="flex gap-2">
              <button id="favDetailBtn" class="rounded-xl px-4 py-2 border ${state.favorites.has(product.id) ? "border-ozonPink text-ozonPink" : "border-slate-300"} hover:bg-slate-50 transition">
                ${state.favorites.has(product.id) ? "♥ Убрать из избранного" : "♡ В избранное"}
              </button>
            </div>
          </div>
        </div>

        <div class="bg-white rounded-2xl border border-slate-200 p-4 md:p-6">
          <h2 class="text-xl font-bold mb-4">Отзывы</h2>
          <div id="reviewsList" class="space-y-3">
            ${reviews.length ? reviews.map(reviewTemplate).join("") : `<div class="text-muted">Пока нет отзывов</div>`}
          </div>
          <div id="reviewFormWrap" class="mt-5 border-t border-slate-200 pt-4"></div>
        </div>
      </section>`;

    document.getElementById("backBtn").addEventListener("click", () => history.back());
    document.getElementById("openSellerBtn").addEventListener("click", () => {
      location.hash = `#seller-view/${product.seller_id}`;
    });
    document.getElementById("favDetailBtn").addEventListener("click", async () => {
      if (!state.me) {
        openAuthModal("login");
        toast("Нужна авторизация");
        return;
      }
      try {
        if (state.favorites.has(product.id)) {
          await api(`/favorites/${product.id}`, { method: "DELETE" });
          state.favorites.delete(product.id);
        } else {
          await api(`/favorites/${product.id}`, { method: "POST" });
          state.favorites.add(product.id);
        }
        updateHeader();
        renderProduct();
      } catch (err) {
        toast(err.message);
      }
    });

    renderReviewForm(product.id);
  } catch (err) {
    setEmpty(err.message);
  }
}

function reviewTemplate(review) {
  const date = new Date(review.created_at).toLocaleDateString("ru-RU");
  return `
    <article class="border border-slate-200 rounded-xl p-3 bg-slate-50">
      <div class="flex justify-between items-center">
        <div class="font-semibold">${escapeHtml(review.username)}</div>
        <div class="text-xs text-muted">${date}</div>
      </div>
      <div class="text-amber-500">${stars(review.rating)}</div>
      <p class="text-sm mt-1">${escapeHtml(review.text)}</p>
    </article>`;
}

function renderReviewForm(productId) {
  const wrap = document.getElementById("reviewFormWrap");
  if (!state.me) {
    wrap.innerHTML = `<button id="loginToReviewBtn" class="rounded-xl bg-ozonBlue text-white px-4 py-2 hover:opacity-90 transition">Войти, чтобы оставить отзыв</button>`;
    document.getElementById("loginToReviewBtn").addEventListener("click", () => openAuthModal("login"));
    return;
  }
  wrap.innerHTML = `
    <h3 class="font-semibold mb-2">Добавить отзыв</h3>
    <form id="reviewForm" class="space-y-2">
      <label class="text-sm text-muted">Оценка</label>
      <select id="reviewRating" class="w-full rounded-xl border border-slate-300 px-3 py-2">
        <option value="5">5</option>
        <option value="4">4</option>
        <option value="3">3</option>
        <option value="2">2</option>
        <option value="1">1</option>
      </select>
      <textarea id="reviewText" class="w-full rounded-xl border border-slate-300 px-3 py-2 min-h-24" placeholder="Ваш отзыв"></textarea>
      <button class="rounded-xl bg-ozonBlue text-white px-4 py-2 hover:opacity-90 transition">Отправить</button>
    </form>`;
  document.getElementById("reviewForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const rating = Number(document.getElementById("reviewRating").value);
    const text = document.getElementById("reviewText").value.trim();
    if (!text || text.length < 2) {
      toast("Текст отзыва должен быть не короче 2 символов");
      return;
    }
    try {
      await api(`/products/${productId}/reviews`, {
        method: "POST",
        body: JSON.stringify({ rating, text }),
      });
      toast("Отзыв добавлен", "success");
      renderProduct();
    } catch (err) {
      toast(err.message);
    }
  });
}

async function renderFavorites() {
  if (!state.me) {
    setEmpty("Избранное доступно только авторизованным пользователям");
    return;
  }
  setLoading("Загрузка избранного...");
  try {
    const favorites = await api("/favorites");
    state.favorites = new Set(favorites.map((p) => p.id));
    updateHeader();
    if (!favorites.length) {
      setEmpty("В избранном пока пусто");
      return;
    }
    app.innerHTML = `
      <section class="space-y-3">
        <h1 class="text-2xl font-black">Избранное</h1>
        <div id="favGrid" class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-4">${favorites.map(productCardTemplate).join("")}</div>
      </section>`;
    bindProductGridActions(document.getElementById("favGrid"));
  } catch (err) {
    setEmpty(err.message);
  }
}

async function renderSellerDashboard() {
  if (!state.me || state.me.role !== "seller") {
    setEmpty("Доступ только для продавца");
    return;
  }
  if (!state.me.seller_approved) {
    app.innerHTML = `
      <section class="min-h-[70vh] bg-white border border-amber-200 rounded-2xl flex items-center justify-center p-8">
        <div class="text-center space-y-2">
          <h1 class="text-2xl font-bold">Ваш аккаунт ожидает проверки администратором</h1>
          <p class="text-muted">Создание товаров временно заблокировано</p>
        </div>
      </section>`;
    return;
  }

  setLoading("Загрузка кабинета продавца...");
  try {
    const myProducts = await api(`/sellers/${state.me.id}/products`);
    app.innerHTML = `
      <section class="space-y-4">
        <h1 class="text-2xl font-black">Кабинет продавца</h1>
        <div class="bg-white border border-slate-200 rounded-2xl p-4">
          <h2 class="font-bold mb-3">Добавить товар</h2>
          <form id="sellerProductForm" class="grid md:grid-cols-2 gap-2">
            <input id="pTitle" class="rounded-xl border border-slate-300 px-3 py-2" placeholder="Название" />
            <input id="pCategory" class="rounded-xl border border-slate-300 px-3 py-2" placeholder="Категория" />
            <input id="pPrice" type="number" min="1" class="rounded-xl border border-slate-300 px-3 py-2" placeholder="Цена" />
            <input id="pImage" class="rounded-xl border border-slate-300 px-3 py-2" placeholder="URL картинки" />
            <textarea id="pDescription" class="md:col-span-2 rounded-xl border border-slate-300 px-3 py-2 min-h-24" placeholder="Описание"></textarea>
            <button class="md:col-span-2 rounded-xl bg-ozonBlue text-white py-2.5 font-semibold hover:opacity-90 transition">Создать товар</button>
          </form>
        </div>
        <div class="bg-white border border-slate-200 rounded-2xl p-4">
          <h2 class="font-bold mb-3">Мои товары</h2>
          <div id="sellerProductsGrid" class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">${myProducts.map(productCardTemplate).join("")}</div>
        </div>
      </section>`;

    bindProductGridActions(document.getElementById("sellerProductsGrid"));
    document.getElementById("sellerProductForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const payload = {
        title: document.getElementById("pTitle").value.trim(),
        description: document.getElementById("pDescription").value.trim(),
        category: document.getElementById("pCategory").value.trim(),
        price: Number(document.getElementById("pPrice").value),
        image_url: document.getElementById("pImage").value.trim() || null,
      };
      if (!payload.title || !payload.description || !payload.category || !payload.price) {
        toast("Заполните все обязательные поля");
        return;
      }
      try {
        await api("/seller/products", { method: "POST", body: JSON.stringify(payload) });
        toast("Товар создан", "success");
        renderSellerDashboard();
      } catch (err) {
        toast(err.message);
      }
    });
  } catch (err) {
    setEmpty(err.message);
  }
}

async function renderPublicSeller() {
  const sellerId = Number(location.hash.split("/")[1] || 0);
  if (!sellerId) {
    setEmpty("Некорректный ID продавца");
    return;
  }
  setLoading("Загрузка продавца...");
  try {
    const seller = await api(`/sellers/${sellerId}`);
    const products = await api(`/sellers/${sellerId}/products`);
    app.innerHTML = `
      <section class="space-y-4">
        <button id="backToCatalogFromSeller" class="rounded-xl bg-white border border-slate-300 px-4 py-2 hover:bg-slate-100 transition">← Назад в каталог</button>
        <div class="bg-white border border-slate-200 rounded-2xl p-4">
          <h1 class="text-2xl font-black">${escapeHtml(seller.username)}</h1>
          <p class="text-muted">ID продавца: ${seller.id} • Товаров: ${seller.products_count}</p>
        </div>
        <div id="publicSellerGrid" class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-4">
          ${products.length ? products.map(productCardTemplate).join("") : `<div class="col-span-full bg-white border border-slate-200 rounded-2xl p-6 text-center text-muted">У продавца пока нет товаров</div>`}
        </div>
      </section>`;
    document.getElementById("backToCatalogFromSeller").addEventListener("click", () => {
      location.hash = "#catalog";
    });
    bindProductGridActions(document.getElementById("publicSellerGrid"));
  } catch (err) {
    setEmpty(err.message);
  }
}

async function renderAdminDashboard() {
  if (!state.me || state.me.role !== "admin") {
    setEmpty("Доступ только для администратора");
    return;
  }
  app.innerHTML = `
    <section class="space-y-4">
      <h1 class="text-2xl font-black">Панель администратора</h1>
      <div class="bg-white border border-slate-200 rounded-2xl p-4">
        <div class="flex gap-2 mb-4">
          <button id="adminTabPending" class="rounded-xl bg-ozonBlue text-white px-4 py-2 text-sm">Заявки продавцов</button>
          <button id="adminTabProducts" class="rounded-xl bg-slate-100 px-4 py-2 text-sm">Создание товара</button>
        </div>
        <div id="adminTabContent"></div>
      </div>
    </section>`;

  document.getElementById("adminTabPending").addEventListener("click", () => loadAdminTab("pending"));
  document.getElementById("adminTabProducts").addEventListener("click", () => loadAdminTab("products"));
  loadAdminTab("pending");
}

async function loadAdminTab(tab) {
  const pendingBtn = document.getElementById("adminTabPending");
  const productsBtn = document.getElementById("adminTabProducts");
  pendingBtn.className = `rounded-xl px-4 py-2 text-sm ${tab === "pending" ? "bg-ozonBlue text-white" : "bg-slate-100"}`;
  productsBtn.className = `rounded-xl px-4 py-2 text-sm ${tab === "products" ? "bg-ozonBlue text-white" : "bg-slate-100"}`;

  const content = document.getElementById("adminTabContent");
  if (tab === "pending") {
    content.innerHTML = `<div class="text-muted">Загрузка заявок...</div>`;
    try {
      const users = await api("/admin/pending-sellers");
      if (!users.length) {
        content.innerHTML = `<div class="text-muted">Нет заявок продавцов</div>`;
        return;
      }
      content.innerHTML = users.map((user) => `
        <article class="flex items-center justify-between border border-slate-200 rounded-xl p-3 mb-2">
          <div>
            <div class="font-semibold">${escapeHtml(user.username)}</div>
            <div class="text-xs text-muted">ID: ${user.id}</div>
          </div>
          <button data-approve="${user.id}" class="rounded-xl bg-ozonBlue text-white px-3 py-2 text-sm hover:opacity-90 transition">Одобрить</button>
        </article>`).join("");
      content.querySelectorAll("[data-approve]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = Number(btn.getAttribute("data-approve"));
          try {
            await api(`/admin/approve-seller/${id}`, { method: "POST" });
            toast("Продавец одобрен", "success");
            loadAdminTab("pending");
          } catch (err) {
            toast(err.message);
          }
        });
      });
    } catch (err) {
      content.innerHTML = `<div class="text-rose-600">${escapeHtml(err.message)}</div>`;
    }
    return;
  }

  content.innerHTML = `
    <form id="adminCreateProductForm" class="grid md:grid-cols-2 gap-2">
      <input id="aSellerId" type="number" min="1" class="rounded-xl border border-slate-300 px-3 py-2" placeholder="seller_id" />
      <input id="aTitle" class="rounded-xl border border-slate-300 px-3 py-2" placeholder="Название" />
      <input id="aCategory" class="rounded-xl border border-slate-300 px-3 py-2" placeholder="Категория" />
      <input id="aPrice" type="number" min="1" class="rounded-xl border border-slate-300 px-3 py-2" placeholder="Цена" />
      <input id="aImage" class="md:col-span-2 rounded-xl border border-slate-300 px-3 py-2" placeholder="URL картинки" />
      <textarea id="aDescription" class="md:col-span-2 rounded-xl border border-slate-300 px-3 py-2 min-h-24" placeholder="Описание"></textarea>
      <button class="md:col-span-2 rounded-xl bg-ozonBlue text-white py-2.5 font-semibold hover:opacity-90 transition">Создать товар</button>
    </form>`;

  document.getElementById("adminCreateProductForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const payload = {
      seller_id: Number(document.getElementById("aSellerId").value),
      title: document.getElementById("aTitle").value.trim(),
      description: document.getElementById("aDescription").value.trim(),
      category: document.getElementById("aCategory").value.trim(),
      price: Number(document.getElementById("aPrice").value),
      image_url: document.getElementById("aImage").value.trim() || null,
    };
    if (!payload.seller_id || !payload.title || !payload.description || !payload.category || !payload.price) {
      toast("Заполните все обязательные поля");
      return;
    }
    try {
      await api("/admin/products", { method: "POST", body: JSON.stringify(payload) });
      toast("Товар создан от имени продавца", "success");
      event.target.reset();
    } catch (err) {
      toast(err.message);
    }
  });
}

function openAuthModal(mode = "login") {
  state.authMode = mode;
  document.getElementById("authTitle").textContent = mode === "login" ? "Вход" : "Регистрация";
  document.getElementById("authSubmitBtn").textContent = mode === "login" ? "Войти" : "Зарегистрироваться";
  document.getElementById("roleWrap").classList.toggle("hidden", mode !== "register");
  document.getElementById("modeLoginBtn").className = `flex-1 rounded-xl px-3 py-2 text-sm ${mode === "login" ? "bg-ozonBlue text-white" : "bg-slate-100"}`;
  document.getElementById("modeRegisterBtn").className = `flex-1 rounded-xl px-3 py-2 text-sm ${mode === "register" ? "bg-ozonBlue text-white" : "bg-slate-100"}`;
  authModal.classList.remove("hidden");
}

function closeAuthModal() {
  authModal.classList.add("hidden");
}

async function submitAuth(event) {
  event.preventDefault();
  const username = document.getElementById("authUsername").value.trim();
  const password = document.getElementById("authPassword").value.trim();
  const role = document.getElementById("authRole").value;
  if (username.length < 3) {
    toast("Username должен быть не короче 3 символов");
    return;
  }
  if (password.length < 4) {
    toast("Password должен быть не короче 4 символов");
    return;
  }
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
    toast(state.authMode === "register" ? "Регистрация и вход выполнены" : "Вход выполнен", "success");
    closeAuthModal();
    if (state.me?.role === "admin") location.hash = "#admin";
    else if (state.me?.role === "seller") location.hash = "#seller";
    else route();
  } catch (err) {
    toast(err.message);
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
  document.getElementById("logoutBtn").addEventListener("click", () => logout());
  document.getElementById("modeLoginBtn").addEventListener("click", () => openAuthModal("login"));
  document.getElementById("modeRegisterBtn").addEventListener("click", () => openAuthModal("register"));
  document.getElementById("closeAuthModal").addEventListener("click", closeAuthModal);
  authModal.addEventListener("click", (event) => {
    if (event.target === authModal) closeAuthModal();
  });
  document.getElementById("authForm").addEventListener("submit", submitAuth);

  document.getElementById("searchForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const current = new URLSearchParams(location.hash.split("?")[1] || "");
    const query = document.getElementById("globalSearch").value.trim();
    if (query) current.set("q", query);
    else current.delete("q");
    const suffix = current.toString();
    location.hash = suffix ? `#catalog?${suffix}` : "#catalog";
  });
  window.addEventListener("hashchange", route);
}

async function init() {
  setupEvents();
  await refreshMe();
  updateHeader();
  await route();
}

init();
