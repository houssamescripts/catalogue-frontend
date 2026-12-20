import { NavLink, useNavigate } from "react-router-dom";
import { ShoppingCart } from "lucide-react";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { totalItems } = useCart();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <nav className="navbar">
      <NavLink to="/" className="logo">
        Catalogue
      </NavLink>
      <div className="links">
        <NavLink to="/">Accueil</NavLink>
        <NavLink to="/produits">Produits</NavLink>
        <NavLink to="/panier">
          <ShoppingCart size={18} data-cart-target /> Panier{" "}
          {totalItems > 0 && (
            <span key={totalItems} className="badge">
              {" "}
              {totalItems}{" "}
            </span>
          )}
        </NavLink>
        {isAuthenticated && <NavLink to="/commandes">Mes commandes</NavLink>}
        {isAuthenticated && <NavLink to="/favoris">Favoris</NavLink>}
        {isAdmin && <NavLink end to="/admin">Admin</NavLink>}
        {isAdmin && <NavLink to="/admin/stats">Statistiques</NavLink>}
        {isAuthenticated ? (
          <>
            <span className="user-name">{user?.nom}</span>
            <button className="link-btn" onClick={handleLogout}>
              Déconnexion
            </button>
          </>
        ) : (
          <>
            <NavLink to="/login">Connexion</NavLink>
            <NavLink to="/register">Inscription</NavLink>
          </>
        )}
      </div>
    </nav>
  );
}
