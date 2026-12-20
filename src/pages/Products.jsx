import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Search, RotateCcw, ChevronLeft, ChevronRight } from "lucide-react";
import { getProducts, getCategories } from "../services/api";
import ProductCard from "../components/ProductCard";

// `api` = valeur envoyée au serveur (?sort=...)
const SORTS = [
  { value: "default", label: "Pertinence", api: "" },
  { value: "price-asc", label: "Prix croissant", api: "price" },
  { value: "price-desc", label: "Prix décroissant", api: "-price" },
  { value: "rating", label: "Mieux notés", api: "-rating" },
];

const LIMIT = 12; // produits par page
const HOVER_DELAY = 120; // ms
const SEARCH_DELAY = 400; // ms : attend la fin de la saisie avant d'appeler l'API

export default function Products() {
  const { category = "" } = useParams(); // "" = tous
  const navigate = useNavigate();

  const [categoryError, setCategoryError] = useState(null);
  const [categories, setCategories] = useState([]);
  const [result, setResult] = useState({ data: [], page: 1, total: 0, pages: 1 });
  const [completed, setCompleted] = useState(null);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState(""); // texte tapé
  const [query, setQuery] = useState(""); // texte envoyé à l'API (après délai)
  const [sort, setSort] = useState("default");
  const [page, setPage] = useState(1);

  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [fullText, setFullText] = useState(false);
  const [inStock, setInStock] = useState(false);

  const hoverTimer = useRef(null);
  const sortApi = SORTS.find((s) => s.value === sort)?.api || "";

  const request = useMemo(
    () => ({ page, limit: LIMIT, category, q: query, sort: sortApi, minPrice, maxPrice, inStock, fullText }),
    [page, category, query, sortApi, minPrice, maxPrice, inStock, fullText]
  );
  const loading = completed !== request;

  // Catégories : GET /products/categories
  useEffect(() => {
    getCategories()
      .then(setCategories)
      .catch((err) => setCategoryError(err.message));
  }, []);

  // Recherche avec délai : revient à la page 1
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, SEARCH_DELAY);
    return () => clearTimeout(t);
  }, [search]);

  // Produits : GET /products?page=&limit=&category=&q=&sort=
  useEffect(() => {
    let cancelled = false;

    getProducts(request)
      .then((res) => {
        if (!cancelled) {
          setResult(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setCompleted(request);
      });

    return () => {
      cancelled = true;
    };
  }, [request]);

  // Nettoie le minuteur si on quitte la page
  useEffect(() => () => clearTimeout(hoverTimer.current), []);

  const selectCategory = (slug) => {
    if (slug === category) return;
    setPage(1);
    navigate(slug ? `/produits/categorie/${slug}` : "/produits", { replace: true });
  };

  // Survol : change de catégorie quand la souris s'arrête sur l'élément
  const hoverCategory = (slug) => {
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => selectCategory(slug), HOVER_DELAY);
  };

  const cancelHover = () => clearTimeout(hoverTimer.current);

  const resetFilters = () => {
    clearTimeout(hoverTimer.current);
    setSearch("");
    setQuery("");
    setMinPrice("");
    setMaxPrice("");
    setFullText(false);
    setInStock(false);
    selectCategory("");
    setSort("default");
    setPage(1);
  };

  const goToPage = (p) => {
    setPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const currentName =
    categories.find((c) => c.slug === category)?.name || "Tous les produits";

  return (
    <div>
      <h1>Catalogue</h1>

      <div className="shop">
        {/* ---------- Filtres ---------- */}
        <aside className="filters">
          <div className="filters-head">
            <h2>Filtres</h2>
            <button className="reset-btn" onClick={resetFilters}>
              <RotateCcw size={13} /> Réinitialiser
            </button>
          </div>

          <div className="filter-block">
            <label className="search-field">
              <Search size={16} />
              <input
                type="search"
                aria-label="Rechercher un produit"
                placeholder={fullText ? "Mot du titre ou du descriptif" : "Rechercher un produit..."}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <label className="stock-check">
              <input type="checkbox" checked={fullText}
                onChange={e => { setFullText(e.target.checked); setPage(1); }} />
              Titre et description
            </label>
          </div>

          <div className="filter-block">
            <h3>Prix (DH)</h3>
            <div className="price-fields">
              <label>Minimum<input type="number" min="0" step="0.01" value={minPrice}
                onChange={e => { setMinPrice(e.target.value); setPage(1); }} /></label>
              <label>Maximum<input type="number" min="0" step="0.01" value={maxPrice}
                onChange={e => { setMaxPrice(e.target.value); setPage(1); }} /></label>
            </div>
            <label className="stock-check">
              <input type="checkbox" checked={inStock}
                onChange={e => { setInStock(e.target.checked); setPage(1); }} />
              En stock uniquement
            </label>
          </div>

          <div className="filter-block">
            <h3>Catégories</h3>
            {categoryError && <p className="error">{categoryError}</p>}
            <ul className="cat-list" onMouseLeave={cancelHover}>
              {[{ slug: "", name: "Tous les produits" }, ...categories].map(({ slug, name }) => (
                <li key={slug}>
                  <button
                    className={category === slug ? "cat-item active" : "cat-item"}
                    onMouseEnter={() => hoverCategory(slug)}
                    onFocus={() => hoverCategory(slug)}
                    onClick={() => {
                      cancelHover();
                      selectCategory(slug);
                    }}
                  >
                    {name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* ---------- Résultats ---------- */}
        <section className="results">
          <div className="results-bar">
            <p className="results-count">
              <strong>{currentName}</strong>
              {!loading && !error && <> · {result.total} résultat(s)</>}
            </p>

            <select
              className="sort-select"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              aria-label="Trier par"
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          {loading && <p>Chargement des produits...</p>}
          {!loading && error && <p className="error">{error}</p>}

          {!loading && !error && result.data.length === 0 && (
            <p className="no-result">Aucun produit ne correspond à votre recherche.</p>
          )}

          {!loading && !error && result.data.length > 0 && (
            <>
              <div className="grid grid-fade" key={category}>
                {result.data.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>

              {result.pages > 1 && (
                <nav
                  aria-label="Pagination"
                  style={{
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    gap: "1rem",
                    marginTop: "1.5rem",
                  }}
                >
                  <button
                    className="chip"
                    onClick={() => goToPage(result.page - 1)}
                    disabled={result.page <= 1}
                  >
                    <ChevronLeft size={14} /> Précédent
                  </button>
                  <span>
                    Page {result.page} sur {result.pages}
                  </span>
                  <button
                    className="chip"
                    onClick={() => goToPage(result.page + 1)}
                    disabled={result.page >= result.pages}
                  >
                    Suivant <ChevronRight size={14} />
                  </button>
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
