/**
 * RGNC WebMap — Constantes & Configuration
 */

// ── API ──────────────────────────────────────────────────────────
export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'

// ── Géographie Cameroun ──────────────────────────────────────────
/** Centre géographique approximatif du Cameroun */
export const CAMEROON_CENTER: [number, number] = [12.35, 5.87]   // [lon, lat]

/** Zoom par défaut pour la carte */
export const DEFAULT_ZOOM     = 6
export const MIN_ZOOM         = 5
export const MAX_ZOOM         = 20

// ── État des bornes : une couleur, partout la même ───────────────
export const COULEURS_ETAT = {
  inconnu: '#46555F',
  actif:   '#1F7A45',
  degrade: '#B86A00',
  detruit: '#B83434',
} as const

// ── Réseaux / Campagnes ──────────────────────────────────────────
export const RESEAU_LABELS = {
  PAMOCCA:     'PAMOCCA 2011',
  DENSIF_2018: 'Densification 2018',
  DENSIF_2019: 'Densification 2019',
  DENSIF_2021: 'Densification 2021',
  DENSIF_2025: 'Densification 2025',
  AUTRE:       'Autre',
} as const

// ── JWT (localStorage keys) ──────────────────────────────────────
export const JWT_ACCESS_KEY     = 'rgnc_access_token'
export const JWT_REFRESH_KEY    = 'rgnc_refresh_token'

// ── Pages ────────────────────────────────────────────────────────
export const ROUTES = {
  MAP:             '/map',
  LOGIN:           '/auth/login',
  REGISTER:        '/auth/register',
  FORGOT:          '/auth/mot-de-passe-oublie',
  PROFILE:         '/profil',
  ADMIN:           '/admin',
  CONFIDENTIALITE: '/confidentialite',
} as const

/** Page de connexion qui ramène ensuite à `retour`. */
export const lienAvecRetour = (page: string, retour: string) => `${page}?next=${encodeURIComponent(retour)}`

/** N'accepte qu'un chemin interne : ni `//autre-site`, ni `/\\autre-site`. */
export const retourSur = (next: string | null): string =>
  next && /^\/(?![/\\])/.test(next) ? next : ROUTES.MAP

export const CONTACT = 'gislainkamfotso@gmail.com'
