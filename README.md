# Catalogue Produits — Application React

L’application permet de rechercher des produits, de gérer un panier et de consulter ses commandes. Les administrateurs peuvent aussi gérer les produits. Les données et l’authentification proviennent de [l’API Express](https://github.com/houssamescripts/catalogue-api).

## Installation

Utiliser Node.js 24.15 ou une version plus récente de la branche 24, avec npm. Démarrer l’API dans un premier terminal puis ouvrir un second terminal.

```bash
git clone https://github.com/houssamescripts/catalogue-frontend.git frontend
cd frontend
npm ci
```

## Configuration et lancement

Créer un fichier `.env` à la racine du dépôt si nécessaire. Pour utiliser le serveur local, vérifier la valeur suivante.

```dotenv
VITE_API_URL=http://localhost:3000/api/v1
```

Les variables `VITE_*` sont visibles dans le navigateur. Ne jamais y mettre de secret.

Exécuter `npm run dev` puis ouvrir [le catalogue](http://localhost:5173/produits). Relancer Vite après toute modification de `.env`. Si le port change, adapter `CLIENT_URL` dans le fichier `.env` de l’API à l’origine exacte du front-end et redémarrer l’API.

## Pages

| Route | Accès | Description |
|---|---|---|
| `/` | Public | Accueil avec bandeau des catégories |
| `/produits` | Public | Catalogue : recherche, tri, catégories, pagination (12 par page) |
| `/produits/categorie/:category` | Public | Catalogue filtré par catégorie |
| `/produits/:id` | Public | Détails d'un produit |
| `/panier` | Public | Panier accessible à tous, connexion requise pour commander |
| `/login` | Public | Connexion |
| `/register` | Public | Création de compte |
| `/commandes` | Connecté | Mes commandes (toutes les commandes pour un admin) |
| `/favoris` | Connecté | Consulter et retirer les favoris |
| `/admin` | Admin | Créer, modifier, archiver et restaurer les produits |
| `/admin/stats` | Admin | Meilleurs clients et ventes par catégorie ou par mois |

La fiche produit affiche la moyenne et le nombre de notes. Le bouton « Charger plus » demande les cinq avis suivants par curseur. Un même compte ne peut publier qu’un avis par produit.

## Fonctionnement

- `src/services/api.js` centralise tous les appels `fetch` et ajoute aux requêtes protégées l'en-tête `Authorization: Bearer <token>`.
- `AuthContext` appelle `/auth/login`, garde le JWT en mémoire et restaure la session via `/auth/refresh` puis `/auth/me` au rechargement. Seul un indicateur de session est conservé dans `localStorage` pour l’authentification. Le navigateur gère le cookie HttpOnly. Après un 401 sur une requête protégée, le client tente un seul renouvellement. La déconnexion appelle `/auth/logout`.
- `ProtectedRoute` protège les pages selon la connexion et le rôle (`role="admin"`).
- Le panier envoie un tableau `items` contenant uniquement `productId` et `quantity` par article à `POST /orders` : le prix est recalculé côté serveur.
- Gestion des erreurs de l'API : message clair pour 400, déconnexion automatique et redirection vers `/login` pour 401, message « Accès refusé » pour 403.

## Parcours de démonstration

1. Créer un compte sur `/register`, puis se connecter via `/login`.
2. Choisir un produit en stock, l’ajouter au panier et valider la commande. Vérifier le total dans `/commandes`.
3. Vérifier que l’accès à `/admin` est refusé pour ce compte.
4. Se déconnecter puis utiliser le compte administrateur créé lors de l’initialisation de l’API pour accéder à la gestion des produits.

## Tests et compilation

| Commande | Résultat |
|---|---|
| `npm run test:run` | Exécution unique des 42 tests Vitest |
| `npm test` | Tests en mode interactif |
| `npm run build` | Compilation de production dans `dist/` |
| `npm run preview` | Aperçu local après compilation |

Les tests utilisent React Testing Library et simulent les appels à l’API. Ils couvrent le panier, les routes protégées, la pagination, la validation des commandes, les erreurs, les avis, les favoris et les droits d’accès aux statistiques.
