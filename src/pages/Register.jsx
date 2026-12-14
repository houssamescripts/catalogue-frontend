import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Register() {
  const { register, login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ nom: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [details, setDetails] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) return <Navigate to="/" replace />;

  const handleChange = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setDetails([]);
    setSubmitting(true);
    try {
      await register(form.nom, form.email, form.password); // 201
      await login(form.email, form.password); // connexion automatique
      navigate("/", { replace: true });
    } catch (err) {
      if (err.status === 409) {
        setError("Cet email est déjà utilisé");
      } else if (err.status === 400) {
        setError("Données invalides :");
        const list = err.details?.errors;
        if (Array.isArray(list)) setDetails(list.map((x) => x.msg || x.message));
      } else {
        setError(err.message || "Une erreur est survenue");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-box">
      <h1>Créer un compte</h1>
      <form onSubmit={handleSubmit}>
        <label>
          Nom
          <input
            name="nom"
            value={form.nom}
            onChange={handleChange}
            autoComplete="name"
            required
          />
        </label>
        <label>
          Email
          <input
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            autoComplete="email"
            required
          />
        </label>
        <label>
          Mot de passe (8 caractères minimum)
          <input
            name="password"
            type="password"
            minLength={8}
            value={form.password}
            onChange={handleChange}
            autoComplete="new-password"
            required
          />
        </label>
        {error && <p className="error">{error}</p>}
        {details.length > 0 && (
          <ul className="error">
            {details.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        )}
        <button className="btn" type="submit" disabled={submitting}>
          {submitting ? "Création..." : "S'inscrire"}
        </button>
      </form>
      <p className="hint">
        Déjà un compte ? <Link to="/login">Se connecter</Link>
      </p>
    </div>
  );
}