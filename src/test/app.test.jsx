// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import Navbar from "../components/Navbar";
import ProtectedRoute from "../components/ProtectedRoute";
import ErrorBoundary from "../components/ErrorBoundary";
import Login from "../pages/Login";
import Products from "../pages/Products";
import Cart from "../pages/Cart";
import { useCart } from "../context/CartContext";
import { CartProvider } from "../context/CartProvider";
import { AuthProvider } from "../context/AuthProvider";
import {
  getProducts,
  getCategories,
  getToken,
  getMe,
  login,
  createOrder,
} from "../services/api";

window.scrollTo = vi.fn();

// Tout ce que les composants importent depuis api.js doit être simulé
vi.mock("../services/api", () => ({
  getProducts: vi.fn(),
  getProductsByCategory: vi.fn(),
  getCategories: vi.fn(),
  getToken: vi.fn(),
  getMe: vi.fn(),
  clearToken: vi.fn(),
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  createOrder: vi.fn(),
}));

beforeEach(() => {
  vi.resetAllMocks();
  getToken.mockReturnValue(null); // visiteur par défaut
  getCategories.mockResolvedValue([]);
});

// Simule un utilisateur déjà connecté (jeton stocké + /auth/me qui répond)
function mockLoggedIn(user) {
  getToken.mockReturnValue("fake-token");
  getMe.mockResolvedValue(user);
}

/* ---------- ProductCard ---------- */
const product = {
  id: 7,
  title: "iPhone 13 Pro",
  category: "smartphones",
  price: 1099.99,
  rating: 4.12,
  thumbnail: "https://example.com/phone.png",
};

function renderCard() {
  return render(
    <MemoryRouter>
      <CartProvider>
        <ProductCard product={product} />
      </CartProvider>
    </MemoryRouter>
  );
}

describe("ProductCard", () => {
  it("affiche le titre, le prix et la catégorie", () => {
    renderCard();
    expect(screen.getByText("iPhone 13 Pro")).toBeInTheDocument();
    expect(screen.getByText(/1099.99/)).toBeInTheDocument();
    expect(screen.getByText("smartphones")).toBeInTheDocument();
  });

  it("pointe vers la page de détails du produit", () => {
    renderCard();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/produits/7");
  });
});

/* ---------- CartContext ---------- */
const phone = { id: 1, title: "Phone", price: 100, thumbnail: "x.png" };
const watch = { id: 2, title: "Watch", price: 50, thumbnail: "y.png" };

function TestCart() {
  const { addToCart, removeFromCart, updateQuantity, totalItems, totalPrice } =
    useCart();
  return (
    <div>
      <p data-testid="items">{totalItems}</p>
      <p data-testid="total">{totalPrice}</p>
      <button onClick={() => addToCart(phone)}>add-phone</button>
      <button onClick={() => addToCart(watch)}>add-watch</button>
      <button onClick={() => updateQuantity(1, 5)}>qty-phone</button>
      <button onClick={() => removeFromCart(1)}>remove-phone</button>
    </div>
  );
}

function setupCart() {
  const user = userEvent.setup();
  render(
    <CartProvider>
      <TestCart />
    </CartProvider>
  );
  return user;
}

describe("CartContext", () => {
  it("démarre avec un panier vide", () => {
    setupCart();
    expect(screen.getByTestId("items")).toHaveTextContent("0");
    expect(screen.getByTestId("total")).toHaveTextContent("0");
  });

  it("ajoute un produit puis incrémente sa quantité", async () => {
    const user = setupCart();
    await user.click(screen.getByText("add-phone"));
    await user.click(screen.getByText("add-phone"));
    expect(screen.getByTestId("items")).toHaveTextContent("2");
    expect(screen.getByTestId("total")).toHaveTextContent("200");
  });

  it("calcule le total avec plusieurs produits", async () => {
    const user = setupCart();
    await user.click(screen.getByText("add-phone"));
    await user.click(screen.getByText("add-watch"));
    expect(screen.getByTestId("items")).toHaveTextContent("2");
    expect(screen.getByTestId("total")).toHaveTextContent("150");
  });

  it("modifie la quantité", async () => {
    const user = setupCart();
    await user.click(screen.getByText("add-phone"));
    await user.click(screen.getByText("qty-phone"));
    expect(screen.getByTestId("items")).toHaveTextContent("5");
    expect(screen.getByTestId("total")).toHaveTextContent("500");
  });

  it("supprime un produit", async () => {
    const user = setupCart();
    await user.click(screen.getByText("add-phone"));
    await user.click(screen.getByText("remove-phone"));
    expect(screen.getByTestId("items")).toHaveTextContent("0");
  });
});

/* ---------- Navbar ---------- */
function AddOne() {
  const { addToCart } = useCart();
  return (
    <button
      onClick={() => addToCart({ id: 1, title: "P", price: 10, thumbnail: "" })}
    >
      ajouter
    </button>
  );
}

function renderNavbar() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <CartProvider>
          <Navbar />
          <AddOne />
        </CartProvider>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("Navbar", () => {
  it("affiche les liens principaux pour un visiteur", () => {
    renderNavbar();
    expect(screen.getByText("Accueil")).toBeInTheDocument();
    expect(screen.getByText("Produits")).toBeInTheDocument();
    expect(screen.getByText(/Panier/)).toBeInTheDocument();
    expect(screen.getByText("Connexion")).toBeInTheDocument();
    expect(screen.getByText("Inscription")).toBeInTheDocument();
  });

  it("cache le lien Admin à un visiteur", () => {
    renderNavbar();
    expect(screen.queryByText("Admin")).not.toBeInTheDocument();
    expect(screen.queryByText("Mes commandes")).not.toBeInTheDocument();
  });

  it("affiche Admin et Mes commandes pour un administrateur connecté", async () => {
    mockLoggedIn({ nom: "Alice", email: "a@a.com", role: "admin" });
    renderNavbar();
    expect(await screen.findByText("Admin")).toBeInTheDocument();
    expect(screen.getByText("Mes commandes")).toBeInTheDocument();
    expect(screen.getByText("Déconnexion")).toBeInTheDocument();
  });

  it("cache Admin à un simple utilisateur connecté", async () => {
    mockLoggedIn({ nom: "Bob", email: "b@b.com", role: "user" });
    renderNavbar();
    expect(await screen.findByText("Déconnexion")).toBeInTheDocument();
    expect(screen.queryByText("Admin")).not.toBeInTheDocument();
    expect(screen.getByText("Mes commandes")).toBeInTheDocument();
  });

  it("n'affiche pas de badge quand le panier est vide", () => {
    renderNavbar();
    expect(document.querySelector(".badge")).toBeNull();
  });

  it("affiche le nombre d'articles après un ajout", async () => {
    const user = userEvent.setup();
    renderNavbar();
    await user.click(screen.getByText("ajouter"));
    expect(document.querySelector(".badge")).toHaveTextContent("1");
  });
});

/* ---------- ProtectedRoute ---------- */
function renderProtected(role) {
  return render(
    <MemoryRouter initialEntries={["/admin"]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<p>Page de connexion</p>} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute role={role}>
                <p>Zone admin</p>
              </ProtectedRoute>
            }
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("ProtectedRoute", () => {
  it("redirige vers /login quand l'utilisateur n'est pas connecté", () => {
    renderProtected("admin");
    expect(screen.getByText("Page de connexion")).toBeInTheDocument();
    expect(screen.queryByText("Zone admin")).not.toBeInTheDocument();
  });

  it("affiche « Accès refusé » à un utilisateur sans le rôle admin", async () => {
    mockLoggedIn({ nom: "Bob", email: "b@b.com", role: "user" });
    renderProtected("admin");
    expect(await screen.findByText("Accès refusé")).toBeInTheDocument();
    expect(screen.queryByText("Zone admin")).not.toBeInTheDocument();
  });

  it("laisse passer un administrateur", async () => {
    mockLoggedIn({ nom: "Alice", email: "a@a.com", role: "admin" });
    renderProtected("admin");
    expect(await screen.findByText("Zone admin")).toBeInTheDocument();
  });

  it("déconnecte et redirige vers /login quand l'API répond 401", async () => {
    mockLoggedIn({ nom: "Alice", email: "a@a.com", role: "admin" });
    renderProtected("admin");
    expect(await screen.findByText("Zone admin")).toBeInTheDocument();

    // api.js émet cet événement quand une requête reçoit un 401
    act(() => {
      window.dispatchEvent(new Event("auth:logout"));
    });
    expect(await screen.findByText("Page de connexion")).toBeInTheDocument();
  });
});

/* ---------- Login ---------- */
function renderLoginApp() {
  return render(
    <MemoryRouter initialEntries={["/admin"]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute role="admin">
                <p>Zone admin</p>
              </ProtectedRoute>
            }
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("Login", () => {
  it("affiche une erreur pour de mauvais identifiants (401)", async () => {
    login.mockRejectedValue({ status: 401, message: "Identifiants incorrects" });
    const user = userEvent.setup();
    renderLoginApp();
    await user.type(screen.getByLabelText("Email"), "admin@catalogue.com");
    await user.type(screen.getByLabelText("Mot de passe"), "faux");
    await user.click(screen.getByRole("button", { name: "Se connecter" }));
    expect(
      await screen.findByText("Email ou mot de passe incorrect")
    ).toBeInTheDocument();
  });

  it("connecte l'admin et ouvre la page protégée", async () => {
    login.mockResolvedValue({
      id: "1",
      nom: "Admin",
      email: "admin@catalogue.com",
      role: "admin",
    });
    const user = userEvent.setup();
    renderLoginApp();
    await user.type(screen.getByLabelText("Email"), "admin@catalogue.com");
    await user.type(screen.getByLabelText("Mot de passe"), "Admin1234");
    await user.click(screen.getByRole("button", { name: "Se connecter" }));
    expect(await screen.findByText("Zone admin")).toBeInTheDocument();
    expect(login).toHaveBeenCalledWith("admin@catalogue.com", "Admin1234");
  });
});

/* ---------- Products (API mockée) ---------- */
const fakeProducts = [
  { id: "1", title: "iPhone 5s", category: "smartphones", price: 199.99, rating: 2.8, thumbnail: "a.png" },
  { id: "2", title: "iPhone 6", category: "smartphones", price: 299.99, rating: 3.4, thumbnail: "b.png" },
];

function renderProducts() {
  return render(
    <MemoryRouter>
      <CartProvider>
        <Products />
      </CartProvider>
    </MemoryRouter>
  );
}

describe("Products", () => {
  it("affiche le chargement puis la liste des produits", async () => {
    getProducts.mockResolvedValue({ data: fakeProducts, page: 1, total: 2, pages: 1 });
    renderProducts();
    expect(screen.getByText(/Chargement/)).toBeInTheDocument();
    expect(await screen.findByText("iPhone 5s")).toBeInTheDocument();
    expect(screen.getByText("iPhone 6")).toBeInTheDocument();
    expect(screen.getByText(/2 résultat/)).toBeInTheDocument();
  });

  it("affiche un message d'erreur si l'API échoue", async () => {
    getProducts.mockRejectedValue(
      new Error("Erreur lors du chargement des produits")
    );
    renderProducts();
    expect(
      await screen.findByText("Erreur lors du chargement des produits")
    ).toBeInTheDocument();
  });

  it("demande la page suivante à l'API (pagination serveur)", async () => {
    getProducts.mockResolvedValue({ data: fakeProducts, page: 1, total: 30, pages: 3 });
    const user = userEvent.setup();
    renderProducts();
    expect(await screen.findByText("Page 1 sur 3")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Suivant/ }));

    await waitFor(() =>
      expect(getProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2 })
      )
    );
  });
});

/* ---------- Cart : validation de commande ---------- */
const cartProduct = { id: "abc123", title: "Phone", price: 100, thumbnail: "x.png" };

function SeedCart() {
  const { addToCart } = useCart();
  return (
    <button
      onClick={() => {
        addToCart(cartProduct);
        addToCart(cartProduct);
      }}
    >
      seed
    </button>
  );
}

function renderCartApp() {
  return render(
    <MemoryRouter initialEntries={["/panier"]}>
      <AuthProvider>
        <CartProvider>
          <SeedCart />
          <Routes>
            <Route path="/panier" element={<Cart />} />
            <Route path="/commandes" element={<p>Page commandes</p>} />
            <Route path="/login" element={<p>Page de connexion</p>} />
          </Routes>
        </CartProvider>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("Cart : validation de la commande", () => {
  it("envoie seulement productId et quantity puis ouvre /commandes", async () => {
    mockLoggedIn({ nom: "Bob", email: "b@b.com", role: "user" });
    createOrder.mockResolvedValue({ _id: "o1" });
    const user = userEvent.setup();
    renderCartApp();
    await user.click(screen.getByText("seed"));
    // attendre que /auth/me ait répondu (le message « Connectez-vous » disparaît)
    await waitFor(() =>
      expect(screen.queryByText(/Connectez-vous/)).not.toBeInTheDocument()
    );

    await user.click(screen.getByRole("button", { name: "Valider la commande" }));

    expect(await screen.findByText("Page commandes")).toBeInTheDocument();
    // aucun prix n'est envoyé : le serveur le recalcule
    expect(createOrder).toHaveBeenCalledWith([{ productId: "abc123", quantity: 2 }]);
  });

  it("affiche l'erreur de stock (400) et garde le panier", async () => {
    mockLoggedIn({ nom: "Bob", email: "b@b.com", role: "user" });
    createOrder.mockRejectedValue({
      status: 400,
      message: 'Stock insuffisant pour "Phone"',
    });
    const user = userEvent.setup();
    renderCartApp();
    await user.click(screen.getByText("seed"));
    await waitFor(() =>
      expect(screen.queryByText(/Connectez-vous/)).not.toBeInTheDocument()
    );

    await user.click(screen.getByRole("button", { name: "Valider la commande" }));

    expect(await screen.findByText(/Stock insuffisant/)).toBeInTheDocument();
    expect(screen.queryByText("Page commandes")).not.toBeInTheDocument();
    expect(screen.getByText("Phone")).toBeInTheDocument(); // panier conservé
  });

  it("redirige un visiteur vers /login sans appeler l'API", async () => {
    const user = userEvent.setup();
    renderCartApp();
    await user.click(screen.getByText("seed"));
    await user.click(screen.getByRole("button", { name: "Valider la commande" }));

    expect(await screen.findByText("Page de connexion")).toBeInTheDocument();
    expect(createOrder).not.toHaveBeenCalled();
  });
});

/* ---------- ErrorBoundary ---------- */
function Broken() {
  throw new Error("Boom");
}

describe("ErrorBoundary", () => {
  it("affiche un message quand un composant enfant plante", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>
    );
    expect(screen.getByText("Une erreur est survenue")).toBeInTheDocument();
    expect(screen.getByText("Boom")).toBeInTheDocument();
  });

  it("affiche les enfants quand tout va bien", () => {
    render(
      <ErrorBoundary>
        <p>Tout va bien</p>
      </ErrorBoundary>
    );
    expect(screen.getByText("Tout va bien")).toBeInTheDocument();
  });
});