import { lazy, Suspense } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import ErrorBoundary from "./components/ErrorBoundary";
import ProtectedRoute from "./components/ProtectedRoute";

import { FavoritesProvider } from "./context/FavoritesProvider";

const Favorites = lazy(() => import("./pages/Favorites"));
const Stats = lazy(() => import("./pages/Stats"));
const Home = lazy(() => import("./pages/Home"));
const Products = lazy(() => import("./pages/Products"));
const ProductDetails = lazy(() => import("./pages/ProductDetails"));
const Cart = lazy(() => import("./pages/Cart"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Orders = lazy(() => import("./pages/Orders"));
const Admin = lazy(() => import("./pages/Admin"));
const NotFound = lazy(() => import("./pages/NotFound"));

export default function App() {
  const location = useLocation();
  const boundaryKey = location.pathname.startsWith("/produits/categorie/")
    ? "/produits"
    : location.pathname;

  return (
    <FavoritesProvider>
      <Navbar />
      <main className="container">
        <ErrorBoundary key={boundaryKey}>
          <Suspense fallback={<p>Chargement de la page...</p>}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/produits" element={<Products />} />
              <Route
                path="/produits/categorie/:category"
                element={<Products />}
              />
              <Route path="/produits/:id" element={<ProductDetails />} />
              <Route path="/panier" element={<Cart />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route
                path="/commandes"
                element={
                  <ProtectedRoute>
                    <Orders />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute role="admin">
                    <Admin />
                  </ProtectedRoute>
                }
              />
              <Route path="/favoris" element={<ProtectedRoute><Favorites /></ProtectedRoute>} />
              <Route path="/admin/stats" element={<ProtectedRoute role="admin"><Stats /></ProtectedRoute>} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>
    </FavoritesProvider>
  );
}
