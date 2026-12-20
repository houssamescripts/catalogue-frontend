import { useContext } from "react";
import { Link } from "react-router-dom";
import { FavoritesContext } from "../context/FavoritesContext";
import ProductCard from "../components/ProductCard";

export default function Favorites() {
  const { items, loading, error, retry } = useContext(FavoritesContext);
  return (
    <section>
      <h1>Mes favoris</h1>
      {loading ? <p>Chargement des favoris…</p> : error ?
        <p role="alert">{error} <button className="chip" onClick={retry}>Réessayer</button></p> :
        items.length ? <div className="grid">
          {items.map(product => <ProductCard key={product.id} product={product} />)}
        </div> : <p>Aucun favori pour le moment. <Link to="/produits">Parcourir le catalogue</Link></p>}
    </section>
  );
}
