import { useEffect, useState } from "react";
import { getStats } from "../services/api";

const money = new Intl.NumberFormat("fr-MA", { style: "currency", currency: "MAD" });
const month = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });

function SalesTable({ title, metric, column, label, orders = false }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    getStats(metric).then(data => {
      if (active) setRows(data);
    }).catch(err => {
      if (active) setError(err.message);
    });
    return () => { active = false; };
  }, [metric, attempt]);

  return (
    <section className="sales-panel">
      <h2>{title}</h2>
      {error ? <p role="alert">{error} <button className="chip" onClick={() => {
        setError("");
        setAttempt(n => n + 1);
      }}>Réessayer</button></p> : !rows ? <p>Chargement…</p> :
        !rows.length ? <p>Aucune vente enregistrée.</p> :
        <table aria-label={title}>
          <thead><tr><th>{column}</th>{orders && <th>Commandes</th>}<th>CA</th></tr></thead>
          <tbody>{rows.map(row => (
            <tr key={row.userId || row.category || row.month}>
              <th scope="row">{label(row)}</th>
              {orders && <td>{row.orderCount}</td>}
              <td>{money.format(row.revenue)}</td>
            </tr>
          ))}</tbody>
        </table>}
    </section>
  );
}

export default function Stats() {
  return (
    <div>
      <h1>Statistiques des ventes</h1>
      <p>Le chiffre d’affaires (CA) inclut les commandes payées ou expédiées.</p>
      <div className="sales-grid">
        <SalesTable title="Top 5 clients" metric="top-customers" column="Client" label={r => r.nom} orders />
        <SalesTable title="Ventes par catégorie" metric="sales-by-category" column="Catégorie" label={r => r.category} />
        <SalesTable title="Chiffre d’affaires mensuel" metric="monthly-revenue" column="Mois"
          label={r => month.format(new Date(r.month + "-01T00:00:00Z"))} orders />
      </div>
    </div>
  );
}
