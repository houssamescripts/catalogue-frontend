import { useContext } from "react";
import { Heart } from "lucide-react";
import { FavoritesContext } from "../context/FavoritesContext";

export default function FavoriteButton({ product }) {
  const favorites = useContext(FavoritesContext);
  if (!favorites) return null;
  const { items, toggle, busy, loading, error, retry, failure } = favorites;
  const saved = items.some(p => p.id === product.id);
  const label = error ? "Recharger les favoris" : saved ? "Retirer des favoris" : "Ajouter aux favoris";
  return (
    <div className="favorite-control">
      <button type="button" title={label} aria-label={label + " · " + product.title}
        aria-pressed={saved} disabled={loading || busy.includes(product.id)}
        onClick={() => error ? retry() : toggle(product)}>
        <Heart size={19} fill={saved ? "currentColor" : "none"} />
      </button>
      {(error || failure?.id === product.id) &&
        <small role="alert">{error ? "Favoris indisponibles" : failure.message}</small>}
    </div>
  );
}
