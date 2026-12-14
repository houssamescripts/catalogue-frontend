import { Navigate, Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Usage :
//   <ProtectedRoute><Orders /></ProtectedRoute>                 -> connecté
//   <ProtectedRoute role="admin"><Admin /></ProtectedRoute>     -> admin uniquement
export default function ProtectedRoute({ children, role }) {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  // On attend la réponse de /auth/me avant de décider (évite la redirection au rafraîchissement)
  if (loading) {
    return <p style={{ padding: "2rem" }}>Chargement...</p>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Connecté mais rôle insuffisant : accès refusé (équivalent du 403)
  if (role && user?.role !== role) {
    return (
      <div style={{ padding: "2rem" }}>
        <h2>Accès refusé</h2>
        <p>Vous n'avez pas les droits nécessaires pour accéder à cette page.</p>
        <Link to="/">Retour à l'accueil</Link>
      </div>
    );
  }

  return children;
}