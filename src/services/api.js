const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api/v1";
// Seul un indicateur de session persiste entre deux chargements.
localStorage.removeItem('token');
let accessToken = null;
let pendingRefresh;
let generation = 0;
export const getToken = () => accessToken;
export function setToken(token) {
  accessToken = token;
  localStorage.setItem('catalogue.session', '1');
}
export function clearToken() {
  generation++;
  accessToken = null;
  localStorage.removeItem('catalogue.session');
}

// Une seule rotation si plusieurs requêtes expirent en même temps.
function renew() {
  if (!pendingRefresh) {
    const current = generation;
    pendingRefresh = request('/auth/refresh', { method: 'POST', auth: false })
      .then(data => {
        if (generation !== current) throw new ApiError('Session terminée', 401);
        setToken(data.token);
      })
      .catch(error => {
        if (error.status === 401 && generation === current) {
          clearToken();
          window.dispatchEvent(new Event('auth:logout'));
        }
        throw error;
      })
      .finally(() => { pendingRefresh = null; });
  }
  return pendingRefresh;
}

// ---------- Erreur typée ----------
export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = "ApiError";
    this.status = status; // 400, 401, 403, 404, 409, 429, 500...
    this.details = details; // corps de la réponse (ex. liste d'erreurs de validation)
  }
}

// ---------- Requête centralisée ----------
async function request(path, { method = "GET", body, auth = true, retry = true } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth && !accessToken && localStorage.getItem('catalogue.session')) await renew();
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      credentials: path.startsWith('/auth/') ? 'include' : 'omit',
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Serveur injoignable. Réessayez plus tard.", 0);
  }

  if (response.status === 204) return null;

  let data = null;
  try {
    data = await response.json();
  } catch {
    /* corps vide ou non JSON */
  }

  if (!response.ok) {
    // 401 sur une requête authentifiée : session expirée -> déconnexion automatique
    if (response.status === 401 && auth && token && retry && accessToken) {
      if (token === accessToken) await renew();
      return request(path, { method, body, auth, retry: false });
    }
    if (response.status === 401 && auth && token) {
      clearToken();
      window.dispatchEvent(new Event("auth:logout"));
    }
    throw new ApiError(
      data?.message || "Une erreur est survenue",
      response.status,
      data
    );
  }
  return data;
}

// L'API renvoie _id (MongoDB) : on ajoute aussi id pour les composants existants
const normalize = (p) => (p ? { ...p, id: p._id ?? p.id } : p);
const unwrap = (data) => normalize(data?.product ?? data?.data ?? data);

// ---------- Produits (public) ----------
// Retourne { data, page, total, pages }
export async function getProducts({ page = 1, limit = 12, category, q, sort, minPrice, maxPrice, inStock, fullText } = {}) {
  const params = new URLSearchParams({ page, limit });
  if (category) params.set("category", category);
  if (q) params.set("q", q);
  for (const [key, value] of Object.entries({ minPrice, maxPrice })) {
    if (value != null && value !== "") params.set(key, value);
  }
  if (fullText && q) params.set('fullText', 'true');
  if (inStock) params.set("inStock", "true");
  if (sort) params.set("sort", sort);
  const res = await request(`/products?${params}`, { auth: false });
  return { ...res, data: res.data.map(normalize) };
}

export async function getProductById(id) {
  return unwrap(await request(`/products/${id}`, { auth: false }));
}

// Compatibilité avec l'ancien code : renvoie un simple tableau
export async function getProductsByCategory(category) {
  const res = await getProducts({ category, limit: 50 });
  return res.data;
}

// L'API renvoie ["beauty", ...] : on garde le format { slug, name } de DummyJSON
export async function getCategories() {
  const list = await request("/products/categories", { auth: false });
  return list.map((c) => ({ slug: c, name: c.charAt(0).toUpperCase() + c.slice(1) }));
}

// ---------- Produits (admin) ----------
export async function createProduct(product) {
  return unwrap(await request("/products", { method: "POST", body: product }));
}

export async function updateProduct(id, product) {
  return unwrap(await request(`/products/${id}`, { method: "PUT", body: product }));
}

export async function getArchivedProducts({ page, limit }) {
  const result = await request(`/products/archived?page=${page}&limit=${limit}`);
  return { ...result, data: result.data.map(normalize) };
}

export function restoreProduct(id) {
  return request(`/products/${id}/restore`, { method: "PATCH" });
}

export function deleteProduct(id) {
  return request(`/products/${id}`, { method: "DELETE" });
}

// ---------- Authentification ----------
export async function login(email, password) {
  const data = await request("/auth/login", {
    method: "POST",
    body: { email, password },
    auth: false,
  });
  setToken(data.token);
  return data.user;
}

export function register(nom, email, password) {
  return request("/auth/register", {
    method: "POST",
    body: { nom, email, password },
    auth: false,
  });
}

export async function getMe() {
  const data = await request("/auth/me");
  return data.user;
}

export async function logout() {
  clearToken();
  await pendingRefresh?.catch(() => {});
  try {
    await request('/auth/logout', { method: 'POST', auth: false });
  } catch {
    console.warn('Déconnexion locale effectuée. Révocation distante non confirmée.');
  }
}

export function getReviews(id, cursor) {
  const params = new URLSearchParams({ limit: 5 });
  if (cursor) params.set("cursor", cursor);
  return request(`/products/${id}/reviews?${params}`, { auth: false });
}

export function publishReview(id, body) {
  return request(`/products/${id}/reviews`, { method: "POST", body });
}

export async function getFavorites() {
  const { data } = await request("/users/me/favorites");
  return data.map(normalize);
}

export function changeFavorite(id, remove) {
  return request(`/users/me/favorites/${id}`, { method: remove ? "DELETE" : "POST" });
}

export async function getStats(metric) {
  const { data } = await request(`/stats/${metric}`);
  return data;
}

// ---------- Commandes ----------
// items: [{ productId, quantity }]
export async function createOrder(items) {
  const data = await request("/orders", { method: "POST", body: { items } });
  return data.order;
}

export async function getOrders() {
  const data = await request("/orders");
  return data.data;
}

export async function getOrderById(id) {
  const data = await request(`/orders/${id}`);
  return data.order;
}
