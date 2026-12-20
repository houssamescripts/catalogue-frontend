import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { FavoritesContext } from "./FavoritesContext";
import { getFavorites, changeFavorite } from "../services/api";

export function FavoritesProvider({ children }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [list, setList] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState([]);
  const [failure, setFailure] = useState(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    getFavorites().then(items => {
      if (active) setList({ user, items, attempt });
    }).catch(err => {
      if (active) setList({ user, error: err.message, attempt });
    });
    return () => { active = false; };
  }, [user, attempt]);

  const current = user && list?.user === user && list.attempt === attempt ? list : null;
  const items = current?.items ?? [];

  async function toggle(product) {
    if (!user) return navigate("/login", { state: { from: location } });
    const id = product.id;
    if (!current?.items || busy.includes(id)) return;
    const remove = items.some(p => p.id === id);
    setBusy(old => [...old, id]);
    setFailure(null);
    try {
      await changeFavorite(id, remove);
      setList(old => old?.user !== user ? old : {
        ...old, items: remove ? old.items.filter(p => p.id !== id) : [...old.items, product],
      });
    } catch (err) {
      if (err.status === 401) navigate("/login", { state: { from: location } });
      else setFailure({ user, id, message: err.message });
    } finally {
      setBusy(old => old.filter(key => key !== id));
    }
  }

  const value = {
    items, busy, toggle, error: current?.error, loading: !!user && !current,
    retry: () => setAttempt(n => n + 1),
    failure: failure?.user === user ? failure : null,
  };
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}
