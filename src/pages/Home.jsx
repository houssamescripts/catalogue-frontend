import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { getProducts } from "../services/api";

const AUTO_SPEED = -80; // px/s, défilement automatique vers la gauche
const MAX_SPEED = 600; // px/s, vitesse maximale au bord
const DEAD_ZONE = 0.25; // zone centrale où le bandeau s'arrête

export default function Home() {
  const [items, setItems] = useState([]);
  const trackRef = useRef(null);
  const targetSpeed = useRef(AUTO_SPEED);

  useEffect(() => {
    getProducts({ limit: 50 }) // le serveur plafonne à 50 produits par appel
       .then(({ data: all }) => {
        const seen = new Set();
        const onePerCategory = all.filter((p) => {
          if (seen.has(p.category)) return false;
          seen.add(p.category);
          return true;
        });
        setItems(onePerCategory);
      })
      .catch(() => {}); // si l'API échoue, le hero s'affiche sans images
  }, []);

  // Boucle d'animation : la vitesse dépend de la position de la souris
  useEffect(() => {
    if (items.length === 0) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const auto = reduceMotion ? 0 : AUTO_SPEED;
    targetSpeed.current = auto;

    let x = 0;
    let speed = auto;
    let last = performance.now();
    let frame;

    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      // transition douce vers la vitesse voulue
      speed += (targetSpeed.current - speed) * Math.min(dt * 6, 1);
      x += speed * dt;

      const track = trackRef.current;
      if (track) {
        const half = track.scrollWidth / 2; // la liste est dupliquée
        if (half > 0) {
          if (x <= -half) x += half;
          if (x > 0) x -= half;
        }
        track.style.transform = `translate3d(${x}px, 0, 0)`;
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [items]);

  const handlePointerMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    // -1 (bord gauche) ... 0 (centre) ... 1 (bord droit)
    const ratio = ((e.clientX - rect.left) / rect.width) * 2 - 1;

    if (Math.abs(ratio) < DEAD_ZONE) {
      targetSpeed.current = 0;
    } else {
      const strength =
        (Math.abs(ratio) - DEAD_ZONE) / (1 - DEAD_ZONE);
      // souris à droite = le bandeau va à droite, à gauche = à gauche
      targetSpeed.current = Math.sign(ratio) * strength * MAX_SPEED;
    }
  };

  const handlePointerLeave = () => {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    targetSpeed.current = reduceMotion ? 0 : AUTO_SPEED;
  };

  const loop = [...items, ...items];

  return (
    <section className="hero">
      <h1>
        Découvrez le <em>meilleur</em>
      </h1>
      <p>
        Parcourez notre catalogue, consultez les détails de chaque produit et
        gérez votre panier en quelques clics.
      </p>

      <Link to="/produits" className="hero-btn">
        Voir le catalogue
        <span className="hero-btn-icon">
          <ArrowRight size={14} />
        </span>
      </Link>

      {items.length > 0 && (
        <div
          className="marquee"
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
        >
          <div className="marquee-track" ref={trackRef}>
            {loop.map((p, i) => (
              <Link
                key={`${p.id}-${i}`}
                to={`/produits/categorie/${p.category}`}
                className="marquee-card"
                aria-hidden={i >= items.length}
                tabIndex={i >= items.length ? -1 : 0}
                draggable={false}
              >
                <img src={p.thumbnail} alt={p.category} draggable={false} />
                <span className="marquee-label">
                  {p.category.replace(/-/g, " ")}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}