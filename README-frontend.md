# Catalogue Produits (front-end)

Application React (Vite) connectée à l'API Express du catalogue. Elle remplace DummyJSON et l'authentification simulée de la Partie 1.

## Prérequis

- Node.js 18 ou plus récent
- L'API en cours d'exécution (voir le dépôt `api`), par défaut sur `http://localhost:3000`

## Installation

```bash
git clone <url-du-depot-frontend>
cd frontend
npm install
```

Créer le fichier `.env` à partir du modèle :

```bash
copy .env.example .env      # Windows
# cp .env.example .env       # macOS / Linux
```

| Variable | Rôle |
|---|---|
| `VITE_API_URL` | URL de base de l'API (`http://localhost:3000/api/v1`) |

Vite lit le fichier `.env` au démarrage : relancer `npm run dev` après toute modification.

## Lancement

Démarrer d'abord l'API, puis :

```bash
npm run dev      # http://localhost:5173
npm test         # tests Vitest
npm run build    # version de production
```

Le port 5173 doit être libre : l'API n'autorise que cette origine (CORS).

## Pages

| Route | Accès | Description |
|---|---|---|
| `/` | Public | Accueil avec bandeau des catégories |
| `/produits` | Public | Catalogue : recherche, tri, catégories, pagination (12 par page) |
| `/produits/categorie/:category` | Public | Catalogue filtré par catégorie |
| `/produits/:id` | Public | Détails d'un produit |
| `/panier` | Public | Panier ; la validation envoie la commande à l'API |
| `/login` | Public | Connexion |
| `/register` | Public | Création de compte |
| `/commandes` | Connecté | Mes commandes (toutes les commandes pour un admin) |
| `/admin` | Admin | Gestion des produits : ajout, modification, suppression |

## Fonctionnement

- `src/services/api.js` centralise tous les appels `fetch` et ajoute l'en-tête `Authorization: Bearer <token>`.
- `AuthContext` appelle `/auth/login`, stocke le jeton et récupère l'utilisateur avec `/auth/me` au chargement de la page.
- `ProtectedRoute` protège les pages selon la connexion et le rôle (`role="admin"`).
- Le panier envoie seulement `{ productId, quantity }` à `POST /orders` : le prix est recalculé côté serveur.
- Gestion des erreurs de l'API : message clair pour 400, déconnexion automatique et redirection vers `/login` pour 401, message « Accès refusé » pour 403.

## Compte de démonstration

Après le `npm run seed` de l'API : `admin@catalogue.com` / `Admin1234`. Un compte utilisateur se crée depuis `/register`.

## Tests

`npm test` lance les tests Vitest (28 tests) : carte produit, panier, barre de navigation selon le rôle, routes protégées, connexion, catalogue avec pagination, validation de commande, ErrorBoundary. Les appels à l'API sont simulés.