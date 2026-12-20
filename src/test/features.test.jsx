import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { CartProvider } from "../context/CartProvider";
import { AuthProvider } from "../context/AuthProvider";
import { setToken, clearToken } from "../services/api";
import App from "../App";

const item = { _id: "p1", title: "Lampe", rating: 4, ratingCount: 1, price: 30 };
const review = { _id: "r1", user: { nom: "Lina" }, createdAt: "2026-01-02", rating: 4, comment: "Très pratique" };
let calls, favorites, posted, status;
function ok(data, code = 200) {
  return { ok: code < 400, status: code, json: async () => data };
}
beforeEach(() => {
  let archived = false;
  calls = [];
  favorites = [];
  posted = null;
  status = 201;
  vi.stubGlobal("fetch", vi.fn(async (url, options) => {
    const { pathname, searchParams } = new URL(url);
    const path = pathname.split("/api/v1")[1];
    const { method, body } = options;
    calls.push({ path, method, searchParams });
    if (path === "/auth/me") return ok({ user: { nom: "Sara", role: "user" } });
    if (path === "/auth/refresh") return ok({}, 401);
    if (path === "/users/me/favorites") return ok({ data: favorites });
    if (path === "/users/me/favorites/p1") {
      favorites = method === "POST" ? [item] : [];
      return ok({}, method === "POST" ? 200 : 204);
    }
    if (path === "/products/categories") return ok(["beauty"]);
    if (path === "/products/p1" && method === "DELETE") {
      archived = true;
      return ok(null, 204);
    }
    if (path === "/products/p1/restore" && method === "PATCH") {
      archived = false;
      return ok(item);
    }
    if (path === "/products" || path === "/products/archived") {
      const data = archived === (path === "/products/archived") ? [item] : [];
      return ok({ data, page: 1, pages: 1, total: data.length });
    }
    if (path === "/products/p1") return ok(posted ? {...item, rating: 4.5, ratingCount: 2} : item);
    if (path === "/products/p1/reviews") {
      if (method === "POST") {
        if (status !== 201) return ok({ message: "Erreur" }, status);
        posted = { ...review, ...JSON.parse(body), _id: "r3" };
        return ok({ review: posted }, 201);
      }
      if (searchParams.get("cursor") === "r1") {
        return ok({ data: [{ ...review, _id: "r0", comment: "Solide" }], nextCursor: null });
      }
      return ok({ data: posted ? [posted, review] : [review], nextCursor: "r1" });
    }
    if (path === "/stats/top-customers") return ok({ data: [{userId:"u",nom:"Karim",revenue:20,orderCount:1}] });
    if (path === "/stats/monthly-revenue") return ok({ data: [{month:"2026-01",revenue:20,orderCount:1}] });
    if (path === "/stats/sales-by-category") return ok({ data: [{category:"beauty",revenue:20}] });
    return ok({},404);
  }));
});
afterEach(() => { clearToken(); vi.unstubAllGlobals(); });

function open(path, role = "user") {
  const user = role ? { nom:"Sara", role } : null;
  render(<MemoryRouter initialEntries={[path]}>
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, isAdmin: role === "admin" }}>
      <CartProvider><App /></CartProvider>
    </AuthContext.Provider>
  </MemoryRouter>);
  return userEvent.setup();
}

it("affiche les avis et conserve la première page au chargement suivant", async () => {
  const u = open("/produits/p1", null);
  expect(await screen.findByText("Lina")).toBeInTheDocument();
  await u.click(screen.getByText("Charger plus"));
  expect(await screen.findByText("Solide")).toBeInTheDocument();
  expect(screen.getByText("Très pratique")).toBeInTheDocument();
  expect(screen.queryByText("Charger plus")).toBeNull();
});

it("publie une note entière et actualise la moyenne et le compteur", async () => {
  const u = open("/produits/p1");
  await u.selectOptions(await screen.findByLabelText("Votre note"), "5");
  await u.type(screen.getByLabelText(/Commentaire/), "Excellent");
  await u.click(screen.getByText("Publier mon avis"));
  expect(await screen.findByText("Excellent")).toBeInTheDocument();
  expect(posted.rating).toBe(5);
  expect(screen.getByText(/4.5\/5 · 2 avis/)).toBeInTheDocument();
});

it.each([[409, "Vous avez déjà noté ce produit"], [401, "Se connecter"]])(
  "gère la réponse %i à la publication", async (code, message) => {
    status = code;
    setToken("session-test");
    const u = userEvent.setup();
    render(<MemoryRouter initialEntries={["/produits/p1"]}>
      <AuthProvider><CartProvider><App /></CartProvider></AuthProvider>
    </MemoryRouter>);
    await u.selectOptions(await screen.findByLabelText("Votre note"), "3");
    await u.click(screen.getByText("Publier mon avis"));
    expect(calls.some(c => c.path.endsWith("/reviews") && c.method === "POST")).toBe(true);
    expect(await screen.findByText(message)).toBeInTheDocument();
  }
);

it("ajoute un favori depuis la fiche et le retire depuis Mes favoris", async () => {
  const u = open("/produits/p1");
  await u.click(await screen.findByRole("button", {name:/Ajouter aux favoris/}));
  await u.click(screen.getByText("Favoris"));
  await u.click(await screen.findByRole("button", {name:/Retirer des favoris/}));
  expect(await screen.findByText(/Aucun favori/)).toBeInTheDocument();
  expect(calls.filter(c=>c.path.endsWith("/favorites/p1")).map(c=>c.method)).toEqual(["POST","DELETE"]);
});

it("bloque les statistiques avant toute requête pour un client", async () => {
  open("/admin/stats");
  expect(await screen.findByText("Accès refusé")).toBeInTheDocument();
  expect(calls.some(c=>c.path.startsWith("/stats/"))).toBe(false);
});

it("affiche les trois tableaux pour un administrateur", async () => {
  open("/admin/stats","admin");
  expect(await screen.findByText("Karim")).toBeInTheDocument();
  expect(screen.getByText("janvier 2026")).toBeInTheDocument();
  expect(screen.getAllByRole("table")).toHaveLength(3);
});

it("combine recherche, stock et bornes de prix, y compris zéro", async () => {
  const u = open("/produits", null);
  await u.type(await screen.findByLabelText("Minimum"),"0");
  await u.type(screen.getByLabelText("Maximum"),"35");
  await u.click(screen.getByLabelText("En stock uniquement"));
  await u.type(screen.getByRole("searchbox"),"Lampe");
  await waitFor(()=>expect(Object.fromEntries(calls.at(-1).searchParams)).toMatchObject({
    page:"1",minPrice:"0",maxPrice:"35",inStock:"true",q:"Lampe"
  }));
});

it("conserve le prix et le tri par note lors du changement de catégorie, puis réinitialise", async () => {
  const u = open("/produits", null);
  await u.type(await screen.findByLabelText("Maximum"), "75");
  await u.selectOptions(screen.getByLabelText("Trier par"), "rating");
  await u.click(await screen.findByRole("button", {name:"Beauty"}));
  const params = () => Object.fromEntries(calls.filter(c => c.path === "/products").at(-1).searchParams);
  await waitFor(() => expect(params()).toMatchObject({ maxPrice:"75", category:"beauty", sort:"-rating" }));
  await u.click(screen.getByRole("button", {name:"Réinitialiser"}));
  await waitFor(() => expect(params()).toEqual({page:"1",limit:"12"}));
});

it("archive et restaure le produit depuis la page administrateur", async () => {
  const u = open("/admin", "admin");
  vi.stubGlobal("confirm", () => true);
  await u.click(await screen.findByRole("button", { name: "Archiver Lampe" }));
  expect(await screen.findByText("Aucun produit.")).toBeInTheDocument();
  await u.click(screen.getByText("Archives"));
  await u.click(await screen.findByText("Restaurer"));
  expect(await screen.findByText("Aucun produit archivé.")).toBeInTheDocument();
  await u.click(screen.getByText("Produits actifs"));
  expect(await screen.findByText("Lampe")).toBeInTheDocument();
});

it("redirige le visiteur de la page Favoris vers la connexion", async () => {
  open("/favoris", null);
  expect(await screen.findByRole("button", {name:"Se connecter"})).toBeInTheDocument();
  expect(calls).toHaveLength(0);
});

it("active le plein texte avec une recherche et revient au mode simple", async () => {
  const u = open("/produits", null);
  const checkbox = await screen.findByLabelText("Titre et description");
  const params = () => calls.filter(c => c.path === "/products").at(-1).searchParams;
  await u.click(checkbox);
  expect(params().has("fullText")).toBe(false);
  await u.type(screen.getByRole("searchbox"), "lampe");
  await waitFor(() => expect(params().get("fullText")).toBe("true"));
  expect(params().get("q")).toBe("lampe");
  await u.click(checkbox);
  await waitFor(() => expect(params().has("fullText")).toBe(false));
  expect(params().get("q")).toBe("lampe");
});
