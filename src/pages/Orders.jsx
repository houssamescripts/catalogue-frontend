import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getOrders } from "../services/api";
import { useAuth } from "../context/AuthContext";

const STATUS_LABELS = {
  pending: "En attente",
  paid: "Payée",
  shipped: "Expédiée",
};

const formatPrice = (n) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "USD" }).format(n);

export default function Orders() {
  const { isAdmin } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getOrders()
      .then((data) => {
        if (!cancelled) setOrders(data);
      })
      .catch((err) => {
        // un 401 déclenche déjà la déconnexion automatique (voir api.js)
        if (!cancelled) setError(err.message || "Impossible de charger les commandes.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) return <p>Chargement des commandes...</p>;
  if (error) return <p role="alert" style={{ color: "crimson" }}>{error}</p>;

  return (
    <section>
      <h1>{isAdmin ? "Toutes les commandes" : "Mes commandes"}</h1>

      {orders.length === 0 ? (
        <p>
          Vous n'avez pas encore de commande. <Link to="/produits">Voir les produits</Link>
        </p>
      ) : (
        orders.map((order) => (
          <article
            key={order._id}
            style={{ border: "1px solid #ccc", borderRadius: 8, padding: "1rem", marginBottom: "1rem" }}
          >
            <header>
              <strong>Commande du {new Date(order.createdAt).toLocaleDateString("fr-FR")}</strong>
              {" - "}
              <span>{STATUS_LABELS[order.status] || order.status}</span>
              {isAdmin && order.user?.nom && <span> - {order.user.nom} ({order.user.email})</span>}
            </header>
            <ul>
              {order.items.map((item, i) => (
                <li key={i}>
                  {item.title} x {item.quantity} ({formatPrice(item.price)})
                </li>
              ))}
            </ul>
            <p>
              <strong>Total : {formatPrice(order.total)}</strong>
            </p>
          </article>
        ))
      )}
    </section>
  );
}