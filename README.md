# RGNC WebMap — Frontend

Carte des bornes du **Réseau Géodésique National du Cameroun** : trouver une
borne, s'y rendre, télécharger sa fiche signalétique, signaler son état.

Site personnel de Gislain KAM FOTSO, sans lien avec une administration.

## Principes

- **Un seul écran** pour l'usager : recherche, carte, liste, fiche.
- **Rien à valider à la main** : un compte dont l'e-mail est confirmé peut
  télécharger. Sans compte, la carte reste consultable, positions arrondies.
- **Utilisable au téléphone, au soleil, au clavier** : cibles de 44 px, texte
  d'au moins 13 px, contrastes de 4,5 minimum.

| Page | Rôle |
|------|------|
| `/map` | Carte, recherche (matricule, lieu, coordonnées), filtres, fiche. `?point=<id>` ouvre une borne |
| `/auth/login`, `/auth/register` | Connexion, création de compte |
| `/auth/verifier`, `/auth/reinitialiser` | Arrivée des liens reçus par e-mail |
| `/auth/mot-de-passe-oublie` | Demande d'un nouveau mot de passe |
| `/profil` | Informations, mot de passe, suppression du compte |
| `/confidentialite` | À propos et données personnelles |
| `/admin` | Bornes, signalements, import CSV, utilisateurs |

## Technique

Next.js 16 (App Router), React 19, TypeScript, OpenLayers via
`@websig-app/geo-core`, TanStack Query, Zustand, Axios. Node.js 22.

```
src/app/                 pages, styles (globals.css), polices
src/components/carte/    carte, liste, filtres, fiche, signalement
src/components/compte/   cadre et champs des pages de compte
src/components/admin/    administration
src/hooks/               données et session
src/lib/                 API, recherche, coordonnées, textes (i18n/)
```

## Installation

### Prérequis : accès à GitHub Packages

La carte s'appuie sur `@websig-app/geo-core`, publié sur **GitHub Packages** et
non sur npmjs.com. GitHub y exige une authentification même pour un paquet
public : sans jeton, `npm ci` échoue sur une erreur 401.

Il faut donc un jeton portant la portée `read:packages`, exposé dans
`NODE_AUTH_TOKEN` — c'est la variable que lit le `.npmrc` du dépôt, lequel ne
contient lui-même aucun secret.

```bash
# Avec GitHub CLI, le plus simple :
gh auth refresh -s read:packages
export NODE_AUTH_TOKEN=$(gh auth token)

# Sinon, un jeton personnel (Settings > Developer settings > Tokens) :
export NODE_AUTH_TOKEN=<jeton read:packages>
```

Sous Windows (PowerShell) : `$env:NODE_AUTH_TOKEN = "<jeton>"`.

En CI, le jeton passe par le secret `PACKAGES_READ_TOKEN` : le SDK vit sous
l'organisation `websig-app` et ce dépôt sous `GislainKAM`, or le `GITHUB_TOKEN`
d'un workflow est limité à son propre dépôt et ne franchit pas cette frontière.

### Étapes

```bash
# 1. Installer les dépendances (voir prérequis ci-dessus)
npm ci

# 2. Configurer l'environnement
cp .env.local.example .env.local
# Éditer .env.local : renseigner NEXT_PUBLIC_API_URL

# 3. Démarrer le serveur de développement
npm run dev
```

L'application est disponible sur `http://localhost:3000`.

### Scripts

```bash
npm run dev         # développement
npm run build       # production
npm run lint        # ESLint
npm run type-check  # TypeScript
npm test            # recherche et lecture des coordonnées
```

## Configuration

Une seule variable, figée à la compilation :

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:8000/api   # sans barre finale
```

`next.config.js` limite ce que la page peut charger (Content-Security-Policy).
Ajouter un fond de carte demande d'y ajouter son domaine dans `img-src`.

## Déploiement

Un envoi sur `main` lance les contrôles, construit l'image, la publie sur GHCR
puis met à jour le serveur (`.github/workflows/`). **Déployer le backend
d'abord** : l'interface dépend de ses nouvelles adresses d'API.

## Auteur

Gislain KAM FOTSO, [gislainkamfotso@gmail.com](mailto:gislainkamfotso@gmail.com)
