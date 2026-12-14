import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { createOrder } from "../services/api";

export default function Cart() {
  const {
    items,
    removeFromCart,
    updateQuantity,
    clearCart,
    totalItems,
    totalPrice,
  } = useCart();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Validation du panier : POST /orders avec uniquement { productId, quantity }
  // (le prix est recalculé côté serveur)
  const handleCheckout = async () => {
    setError("");

    if (!isAuthenticated) {
      // le panier est conservé ; après connexion on revient ici
      navigate("/login", { state: { from: location } });
      return;
    }

    setSubmitting(true);
    try {
      await createOrder(
        items.map((item) => ({ productId: item.id, quantity: item.quantity }))
      );
      clearCart();
      navigate("/commandes");
    } catch (err) {
      if (err.status === 400) {
        // ex. "Stock insuffisant pour ..."
        setError(err.message || "Commande invalide.");
      } else if (err.status === 404) {
        setError("Un produit de votre panier n'existe plus. Retirez-le et réessayez.");
      } else if (err.status === 401) {
        // api.js a déjà déconnecté l'utilisateur
        navigate("/login", { state: { from: location } });
      } else {
        setError(err.message || "Impossible de valider la commande.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div>
        <h1>Panier</h1>
        <p>Votre panier est vide.</p>
        <Link to="/produits">Voir le catalogue</Link>
      </div>
    );
  }

  return (
    <div>
      <h1>Panier</h1>

      <div className="cart-list">
        {items.map((item) => (
          <div key={item.id} className="cart-item">
            <img src={item.thumbnail} alt={item.title} />
            <div className="cart-info">
              <h3>{item.title}</h3>
              <p className="price">{item.price} DH</p>
            </div>

            <div className="qty">
              <button
                onClick={() => updateQuantity(item.id, item.quantity - 1)}
                aria-label={`Diminuer la quantité de ${item.title}`}
              >
                Moins
              </button>
              <span>{item.quantity}</span>
              <button
                onClick={() => updateQuantity(item.id, item.quantity + 1)}
                aria-label={`Augmenter la quantité de ${item.title}`}
              >
                Plus
              </button>
            </div>

            <p className="line-total">
              {(item.price * item.quantity).toFixed(2)} DH
            </p>

            <button
              className="remove-btn"
              onClick={() => removeFromCart(item.id)}
              aria-label={`Supprimer ${item.title}`}
            >
              <Trash2 size={15} /> Supprimer
            </button>
          </div>
        ))}
      </div>

      <div className="cart-summary">
        <p>
          Nombre d'articles : <strong>{totalItems}</strong>
        </p>
        <p>
          Total : <strong>{totalPrice.toFixed(2)} DH</strong>
        </p>

        {error && <p className="error">{error}</p>}
        {!isAuthenticated && (
          <p className="hint">Connectez-vous pour valider votre commande.</p>
        )}

        <button className="btn" onClick={handleCheckout} disabled={submitting}>
          {submitting ? "Validation..." : "Valider la commande"}
        </button>
        <button className="btn" onClick={clearCart} disabled={submitting}>
          Vider le panier
        </button>
      </div>
    </div>
  );
}