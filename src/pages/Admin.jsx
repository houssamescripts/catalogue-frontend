import { useContext, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BadgeCheck, LayoutGrid, ShoppingCart, LogOut, Pencil, Trash2, Plus } from "lucide-react";
import { FavoritesContext } from "../context/FavoritesContext";
import { useAuth } from "../context/AuthContext";
import {
  getProducts,
  getArchivedProducts,
  restoreProduct,
  createProduct,
  updateProduct,
  deleteProduct,
} from "../services/api";

const EMPTY_FORM = {
  title: "",
  description: "",
  category: "",
  price: "",
  stock: "",
  rating: "",
  thumbnail: "",
};

const PAGE_SIZE = 10;

export default function Admin() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const favorites = useContext(FavoritesContext);
  const [archived, setArchived] = useState(false);
  const [changing, setChanging] = useState(false);
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState({ data: [], page: 1, total: 0, pages: 1 });
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0); // incrémenté pour recharger la liste
  const [completed, setCompleted] = useState(null);
  const [error, setError] = useState("");

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null); // null = création
  const [showForm, setShowForm] = useState(false);
  const [formError, setFormError] = useState("");
  const [formDetails, setFormDetails] = useState([]);
  const [saving, setSaving] = useState(false);

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const initial = user?.nom?.[0]?.toUpperCase() || "A";

  const request = useMemo(() => ({ page, reload, archived }), [page, reload, archived]);
  const loading = completed !== request;

  // Liste des produits (paginée par le serveur)
  useEffect(() => {
    let cancelled = false;
    const fetchPage = request.archived ? getArchivedProducts : getProducts;
    fetchPage({ page: request.page, limit: PAGE_SIZE })
      .then((res) => {
        if (!cancelled) {
          setResult(res);
          setError("");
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

  const handleChange = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError("");
    setFormDetails([]);
    setShowForm(true);
  };

  const openEdit = (p) => {
    setEditingId(p.id);
    setForm({
      title: p.title ?? "",
      description: p.description ?? "",
      category: p.category ?? "",
      price: String(p.price ?? ""),
      stock: String(p.stock ?? ""),
      rating: String(p.rating ?? ""),
      thumbnail: p.thumbnail ?? "",
    });
    setFormError("");
    setFormDetails([]);
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setFormDetails([]);
    setSaving(true);

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category.trim(),
      price: Number(form.price),
      stock: Number(form.stock),
      rating: form.rating === "" ? 0 : Number(form.rating),
      thumbnail: form.thumbnail.trim(),
    };

    try {
      if (editingId) await updateProduct(editingId, payload);
      else await createProduct(payload);
      closeForm();
      setReload((n) => n + 1);
    } catch (err) {
      if (err.status === 400) {
        setFormError("Données invalides :");
        const list = err.details?.errors;
        if (Array.isArray(list)) setFormDetails(list.map((x) => x.msg || x.message));
        else setFormError(err.message || "Données invalides.");
      } else if (err.status === 403) {
        setFormError("Accès refusé : droits administrateur requis.");
      } else {
        setFormError(err.message || "Erreur lors de l'enregistrement.");
      }
    } finally {
      setSaving(false);
    }
  };

  const changeArchive = async (p) => {
    if (!archived && !window.confirm(`Archiver « ${p.title} » ? Vous pourrez le restaurer dans les archives.`)) return;
    setChanging(true);
    setNotice("");
    setError("");
    try {
      if (archived) await restoreProduct(p.id);
      else await deleteProduct(p.id);
      closeForm();
      favorites?.retry();
      setNotice(`« ${p.title} » ${archived ? "restauré" : "archivé"}.`);
      // si on vide la dernière page, on recule d'une page
      if (result.data.length === 1 && page > 1) setPage(page - 1);
      else setReload((n) => n + 1);
    } catch (err) {
      if (err.status === 403) setError("Accès refusé : droits administrateur requis.");
      else if (err.status === 404) {
        setError("Ce produit n'existe plus.");
        setReload((n) => n + 1);
      } else setError(err.message || "Opération impossible.");
    } finally {
      setChanging(false);
    }
  };

  const cell = { padding: "0.5rem", textAlign: "left", borderBottom: "1px solid #ddd" };

  return (
    <div className="admin-wrap">
      <div className="profile-card">
        <span className="profile-chip">Espace administration</span>

        <div className="profile-avatar">{initial}</div>

        <h1 className="profile-name">
          {user?.nom}
          <BadgeCheck size={18} className="profile-verified" />
        </h1>
        <p className="profile-role">Administrateur · Catalogue produits</p>
        <p className="profile-bio">Bienvenue dans votre espace protégé.</p>

        <Link to="/produits" className="profile-cta">
          <LayoutGrid size={16} /> Voir le catalogue
        </Link>

        <Link to="/commandes" className="profile-cta secondary">
          <ShoppingCart size={16} /> Voir les commandes
        </Link>

        <button className="profile-logout" onClick={handleLogout}>
          <LogOut size={14} /> Déconnexion
        </button>
      </div>

      {/* ---------- Gestion des produits ---------- */}
      <section style={{ marginTop: "2rem" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", justifyContent: "space-between", alignItems: "center" }}>
          <h2>{archived ? "Produits archivés" : "Produits"} {!loading && !error && `(${result.total})`}</h2>
          <button className="chip" disabled={changing || saving} onClick={() => {
            closeForm();
            setNotice("");
            setError("");
            setPage(1);
            setArchived(!archived);
          }}>{archived ? "Produits actifs" : "Archives"}</button>
          {!archived && <button className="btn" onClick={openCreate}>
            <Plus size={16} /> Ajouter un produit
          </button>}
        </div>

        {notice && <p role="status">{notice}</p>}
        {showForm && (
          <form onSubmit={handleSubmit} className="login-box" style={{ margin: "1rem 0" }}>
            <h3>{editingId ? "Modifier le produit" : "Nouveau produit"}</h3>
            <label>
              Titre
              <input name="title" value={form.title} onChange={handleChange} required />
            </label>
            <label>
              Description
              <input name="description" value={form.description} onChange={handleChange} />
            </label>
            <label>
              Catégorie
              <input name="category" value={form.category} onChange={handleChange} required />
            </label>
            <label>
              Prix
              <input name="price" type="number" min="0" step="0.01" value={form.price} onChange={handleChange} required />
            </label>
            <label>
              Stock
              <input name="stock" type="number" min="0" step="1" value={form.stock} onChange={handleChange} required />
            </label>
            <label>
              Note (0 à 5)
              <input name="rating" type="number" min="0" max="5" step="0.1" value={form.rating} onChange={handleChange} />
            </label>
            <label>
              Image (URL)
              <input name="thumbnail" value={form.thumbnail} onChange={handleChange} />
            </label>

            {formError && <p className="error">{formError}</p>}
            {formDetails.length > 0 && (
              <ul className="error">
                {formDetails.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            )}

            <button className="btn" type="submit" disabled={saving}>
              {saving ? "Enregistrement..." : "Enregistrer"}
            </button>
            <button className="btn" type="button" onClick={closeForm} disabled={saving}>
              Annuler
            </button>
          </form>
        )}

        {error && <p className="error">{error}</p>}
        {loading && <p>Chargement des produits...</p>}

        {!loading && !error && !result.data.length && <p>{archived ? "Aucun produit archivé." : "Aucun produit."}</p>}
        {!loading && !error && result.data.length > 0 && (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th style={cell}>Titre</th>
                  <th style={cell}>Catégorie</th>
                  <th style={cell}>Prix</th>
                  <th style={cell}>Stock</th>
                  <th style={cell}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((p) => (
                  <tr key={p.id}>
                    <td style={cell}>{p.title}</td>
                    <td style={cell}>{p.category}</td>
                    <td style={cell}>{p.price} DH</td>
                    <td style={cell}>{p.stock}</td>
                    <td style={cell}>
                      {archived ? (
                        <button className="chip" disabled={changing} onClick={() => changeArchive(p)}>
                          Restaurer
                        </button>
                      ) : <>
                      <button
                        className="link-btn"
                        onClick={() => openEdit(p)}
                        aria-label={`Modifier ${p.title}`}
                      >
                        <Pencil size={14} /> Modifier
                      </button>{" "}
                      <button
                        className="remove-btn"
                        disabled={changing || saving}
                        onClick={() => changeArchive(p)}
                        aria-label={`Archiver ${p.title}`}
                      >
                        <Trash2 size={14} /> Archiver
                      </button>
                      </>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {result.pages > 1 && (
          <nav
            aria-label="Pagination"
            style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "1rem", marginTop: "1rem" }}
          >
            <button className="chip" onClick={() => setPage(page - 1)} disabled={page <= 1}>
              Précédent
            </button>
            <span>
              Page {result.page} sur {result.pages}
            </span>
            <button className="chip" onClick={() => setPage(page + 1)} disabled={page >= result.pages}>
              Suivant
            </button>
          </nav>
        )}
      </section>
    </div>
  );
}
