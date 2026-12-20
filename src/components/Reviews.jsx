import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { getProductById, getReviews, publishReview } from "../services/api";
import { useAuth } from "../context/AuthContext";

function ReviewList({ id }) {
  const [rows, setRows] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [next, setNext] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getReviews(id, cursor).then(({ data, nextCursor }) => {
      if (!active) return;
      setRows(previous => cursor ? [...previous, ...data] : data);
      setNext(nextCursor);
    }).catch(err => {
      if (active) setError(err.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [id, cursor, attempt]);

  return (
    <div className="review-list">
      {rows.map(review => (
        <article key={review._id}>
          <header>
            <strong>{review.user?.nom || "Compte supprimé"}</strong>
            <span className="review-score">★ {review.rating}/5</span>
            <time dateTime={review.createdAt}>
              {new Date(review.createdAt).toLocaleDateString("fr-FR")}
            </time>
          </header>
          {review.comment && <p>{review.comment}</p>}
        </article>
      ))}
      {loading ? <p>Chargement des avis…</p> : error ?
        <p role="alert">{error} <button className="chip" onClick={() => {
          setLoading(true);
          setError("");
          setAttempt(n => n + 1);
        }}>Réessayer</button></p> : next ?
        <button className="chip" onClick={() => {
          setLoading(true);
          setCursor(next);
        }}>Charger plus</button> :
        !rows.length && <p>Aucun avis pour le moment.</p>}
    </div>
  );
}

export default function Reviews({ id, onProduct }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [rating, setRating] = useState("");
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [published, setPublished] = useState(null);

  async function submit(event) {
    event.preventDefault();
    setSending(true);
    setError("");
    try {
      const { review } = await publishReview(id, { rating: Number(rating), comment: comment.trim() });
      setPublished({ user, id: review._id });
      setComment("");
      setRating("");
      try {
        onProduct(await getProductById(id));
      } catch {
        setError("Actualisez la page pour mettre à jour la note moyenne.");
      }
    } catch (err) {
      if (err.status === 401) navigate("/login", { state: { from: location }, replace: true });
      else setError(err.status === 409 ? "Vous avez déjà noté ce produit" : err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="reviews">
      <h2>Avis clients</h2>
      <div className="review-layout">
        <ReviewList key={published?.id || "initial"} id={id} />
        <div>
          {!user ? <Link to="/login" state={{ from: location }}>Connectez-vous pour donner votre avis</Link> :
            published?.user === user ? <p role="status">Votre avis a été publié.</p> :
            <form onSubmit={submit} className="review-form">
              <label>Votre note
                <select required value={rating} onChange={e => setRating(e.target.value)}>
                  <option value="">Choisir une note</option>
                  {[5,4,3,2,1].map(n => <option key={n} value={n}>{n} / 5</option>)}
                </select>
              </label>
              <label>Commentaire (facultatif)
                <textarea rows={4} maxLength={500} value={comment} onChange={e => setComment(e.target.value)} />
              </label>
              <button className="btn" disabled={sending}>{sending ? "Envoi…" : "Publier mon avis"}</button>
            </form>}
          {error && <p className="error" role="alert">{error}</p>}
        </div>
      </div>
    </section>
  );
}
