import { useState } from "react";
import { Link } from "react-router-dom";
import { Star, ShoppingCart, Check } from "lucide-react";
import { useCart } from "../context/CartContext";

import FavoriteButton from "./FavoriteButton";

export default function ProductCard({ product }) {
  const { addToCart } = useCart();
  const [added, setAdded] = useState(false);

  const handleAdd = () => {
    addToCart(product);
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  };

  return (
    <div className="card">
      <FavoriteButton product={product} />
      <Link to={`/produits/${product.id}`} className="card-link">
        <img src={product.thumbnail} alt={product.title} />
        <div className="card-body">
          <h3>{product.title}</h3>
          {product.category && <p className="category">{product.category}</p>}
          <div className="card-footer">
            <span className="price">{product.price} DH</span>
            {product.rating != null && <span className="rating">
              <Star size={14} fill="#f97316" color="#f97316" /> {Number(product.rating.toFixed(2))}
            </span>}
          </div>
        </div>
      </Link>

      <div className="card-actions">
        <button className="btn" onClick={handleAdd}>
          {added ? (
            <>
              <Check size={16} /> Ajouté
            </>
          ) : (
            <>
              <ShoppingCart size={16} /> Ajouter au panier
            </>
          )}
        </button>
      </div>
    </div>
  );
}
