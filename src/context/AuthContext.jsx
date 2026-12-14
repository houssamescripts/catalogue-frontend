import { createContext, useCallback, useContext, useEffect, useState } from "react";
import * as api from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // true tant qu'on vérifie le jeton au chargement de la page
  const [loading, setLoading] = useState(!!api.getToken());
  const [sessionExpired, setSessionExpired] = useState(false);

  // Au chargement : si un jeton existe, récupérer l'utilisateur avec /auth/me
  useEffect(() => {
    if (!api.getToken()) return;
    let cancelled = false;
    api
      .getMe()
      .then((u) => {
        if (!cancelled) setUser(u);
      })
      .catch(() => {
        // 401 : api.js a déjà supprimé le jeton ; autre erreur : on ne garde pas de session douteuse
        api.clearToken();
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Déconnexion automatique quand l'API répond 401 (jeton expiré ou invalide)
  useEffect(() => {
    const onForcedLogout = () => {
      setUser(null);
      setSessionExpired(true);
    };
    window.addEventListener("auth:logout", onForcedLogout);
    return () => window.removeEventListener("auth:logout", onForcedLogout);
  }, []);

  // Lance une ApiError en cas d'échec (401 identifiants incorrects, 400, 429...)
  const login = useCallback(async (email, password) => {
    const u = await api.login(email, password);
    setUser(u);
    setSessionExpired(false);
    return u;
  }, []);

  // Lance une ApiError en cas d'échec (400 données invalides, 409 email déjà utilisé)
  const register = useCallback((nom, email, password) => {
    return api.register(nom, email, password);
  }, []);

  const logout = useCallback(() => {
    api.logout();
    setUser(null);
    setSessionExpired(false);
  }, []);

  const value = {
    user,
    loading,
    sessionExpired,
    isAuthenticated: !!user,
    isAdmin: user?.role === "admin",
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth doit être utilisé dans un AuthProvider");
  }
  return context;
}