import { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Star, ShoppingCart } from "lucide-react";
import { getProductById } from "../services/api";
import { useCart } from "../context/CartContext";

import FavoriteButton from "../components/FavoriteButton";
import Reviews from "../components/Reviews";

// Anime une copie de l'image jusqu'à l'icône du panier
function flyToCart(imgEl, onDone) {
  const target = document.querySelector("[data-cart-target]");
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  if (!imgEl || !target || reduceMotion) {
    onDone();
    return;
  }

  const from = imgEl.getBoundingClientRect();
  const to = target.getBoundingClientRect();

  const clone = imgEl.cloneNode();
  clone.className = "fly-img";
  clone.style.left = `${from.left}px`;
  clone.style.top = `${from.top}px`;
  clone.style.width = `${from.width}px`;
  clone.style.height = `${from.height}px`;
  document.body.appendChild(clone);

  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const endScale = 0.08;

  const animation = clone.animate(
    [
      { transform: "translate(0, 0) scale(1)", opacity: 1 },
      {
        transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 80}px) scale(0.45)`,
        opacity: 0.95,
        offset: 0.45,
      },
      {
        transform: `translate(${dx}px, ${dy}px) scale(${endScale})`,
        opacity: 0.5,
      },
    ],
    { duration: 850, easing: "cubic-bezier(0.45, 0, 0.55, 1)" }
  );

  animation.onfinish = () => {
    clone.remove();
    onDone();
  };
}

export default function ProductDetails() {
  const { id } = useParams();
  const { addToCart } = useCart();
  const imgRef = useRef(null);
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      try {
        setProduct(await getProductById(id));
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  const handleAdd = () => {
    // Le produit est ajouté quand l'image arrive : le badge s'incrémente alors
    flyToCart(imgRef.current, () => addToCart(product));
  };

  if (loading) return <p>Chargement du produit...</p>;
  if (error) return <p className="error">{error}</p>;

  return (
    <div>
      <Link to="/produits">← Retour au catalogue</Link>

      <div className="details">
        <img ref={imgRef} src={product.thumbnail} alt={product.title} />
        <div className="details-info">
          <h1>{product.title}</h1>
          <p className="category">{product.category}</p>
          <p>{product.description}</p>
          <p className="price big">{product.price} DH</p>
          <p className="rating">
            <Star size={16} fill="#f97316" color="#f97316" /> {Number((product.rating ?? 0).toFixed(2))}/5 · {product.ratingCount ?? 0} avis
          </p>
          <FavoriteButton product={product} />
          <button className="btn" onClick={handleAdd}>
            <ShoppingCart size={18} /> Ajouter au panier
          </button>
        </div>
      </div>
      <Reviews key={id} id={id} onProduct={setProduct} />
    </div>
  );
}
