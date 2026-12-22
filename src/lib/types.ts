/**
 * RGNC WebMap — Types TypeScript partagés
 * Miroir des modèles GeoDjango côté frontend
 */

// ═══════════════════════════════════════════════════════════════
// ENTITÉS MÉTIER
// ═══════════════════════════════════════════════════════════════

export type StatutBorne = 'actif' | 'degrade' | 'detruit' | 'inconnu'
export type OrdreBorne  = 1 | 2 | 3
export type ReseauBorne = 'PAMOCCA' | 'DENSIF_2018' | 'DENSIF_2019' | 'DENSIF_2021' | 'DENSIF_2025' | 'AUTRE'
export type RoleUtilisateur = 'visiteur' | 'geometre' | 'admin'

// ─── Région ─────────────────────────────────────────────────────
export interface Region {
  id:   number
  code: string    // ex: "CE", "LT"
  nom:  string    // ex: "Centre", "Littoral"
}

// ─── Département ────────────────────────────────────────────────
export interface Departement {
  id:          number
  nom:         string
  region:      number
  region_nom:  string
}

// ─── Commune ────────────────────────────────────────────────────
export interface Commune {
  id:              number
  nom:             string
  departement:     number
  departement_nom: string
  region_nom:      string
}

// ─── Point Géodésique (version allégée pour carte) ──────────────
// Correspond à PointGeodesiqueLightSerializer (GeoFeatureModelSerializer)
// Les propriétés sont dans feature.properties, pas à la racine.
// Ce type ne liste que ce que l'API renvoie réellement. Les coordonnées
// ne sont PAS ici : elles se lisent dans feature.geometry.coordinates,
// au format GeoJSON [longitude, latitude] — cet ordre est celui de la
// norme, il est inversé par rapport à l'usage courant « lat, lon ».
export interface PointGeodesiqueLight {
  id:          number
  matricule:   string           // ex: "B441"
  nom:         string
  ordre:       OrdreBorne
  statut:      StatutBorne
  date_verification: string | null   // ISO date
  code_projet: string           // distingue deux bornes de même matricule
  region_nom:  string | null
  departement_nom: string | null
  commune_nom: string | null
  region_id:      number | null
  departement_id: number | null
  commune_id:     number | null
}

// ─── Point Géodésique (version détail) ──────────────────────────
export interface PointGeodesiqueDetail {
  id:                 number
  matricule:          string
  code_projet:        string
  nom:                string
  // Coordonnées
  latitude_dd:        number
  longitude_dd:       number
  latitude_dms:       string    // ex: "3°52'14.23"N"
  longitude_dms:      string
  easting_utm:        number | null
  northing_utm:       number | null
  zone_utm:           string    // "32N" ou "33N"
  altitude_ngac:      number | null
  altitude_ellipsoidale: number | null
  ondulation_geoidale:   number | null
  // Référentiel
  systeme_reference:  string
  epsg_code:          number
  // Réseau
  ordre:              OrdreBorne
  ordre_label:        string
  reseau:             ReseauBorne
  reseau_label:       string
  // Localisation administrative (null si non renseignée)
  region_nom:         string | null
  region_code:        string | null
  departement_nom:    string | null
  commune_nom:        string | null
  localite:           string
  // Statut
  statut:             StatutBorne
  statut_label:       string
  date_verification:  string | null    // ISO date
  // Description
  description_acces:  string
  description_borne:  string
  photo_url:          string | null    // URL absolue (jamais chemin disque brut)
  // Calculés
  a_fiche_pdf:        boolean
  nb_telechargements: number
  // Métadonnées
  date_creation:      string           // ISO datetime
  date_modification:  string
}

// ─── Saisie d'une borne (administration) ─────────────────────────
// UTM et DMS sont calculés par le serveur à partir de la position.
export interface SaisieBorne {
  nom: string
  matricule: string
  code_projet: string
  latitude_dd: number
  longitude_dd: number
  altitude_ngac: number | null
  zone_utm?: string
  ordre: OrdreBorne
  reseau: ReseauBorne
  statut: StatutBorne
  localite: string
  description_acces: string
  description_borne: string
  region: number | null
  departement: number | null
  commune: number | null
}

// ─── Fiche Signalétique ──────────────────────────────────────────
// Note : fichier_pdf et url_pdf sont intentionnellement absents.
// Le téléchargement se fait uniquement via GET /api/points/{id}/telecharger/
export interface FicheSignaletique {
  id:              number
  point:           number
  point_matricule: string
  taille_ko:       number
  version:         number
  date_upload:     string
}

// ─── Historique Statut ───────────────────────────────────────────
export interface HistoriqueStatut {
  id:              number
  statut:          StatutBorne
  statut_label:    string
  date:            string
  notes:           string
  verifie_par_nom: string | null
  date_saisie:     string
}

// ─── Signalement ─────────────────────────────────────────────────
// Miroir de Signalement.TypeSignalement / StatutTraitement (backend) : un
// écart de valeur fait rejeter l'envoi ou disparaître la carte du kanban.
export type TypeSignalement   = 'bon_etat' | 'destruction' | 'introuvable' | 'degradation' | 'deplacement' | 'inaccessible' | 'autre'
export type StatutTraitement  = 'en_attente' | 'en_verification' | 'resolu' | 'rejete'

export interface Signalement {
  id:                      number
  point:                   number
  point_matricule:         string
  type_signalement:        TypeSignalement
  type_label:              string
  description:             string
  photo:                   string | null
  reporter_nom:            string | null
  date_signalement:        string
  statut_traitement:       StatutTraitement
  statut_traitement_label: string
  date_traitement:         string | null
  notes_admin:             string
}

// ─── Résultat d'import ────────────────────────────────────────────
export interface ImportResult {
  simulation: boolean
  importees: number
  doublons:  number
  erreurs:   number
  details:   Array<{
    id:       string
    nom:      string
    statut:   'ok' | 'doublon' | 'erreur'
    message?: string
  }>
}

// ─── Compte ──────────────────────────────────────────────────────
export interface ProfilUtilisateur {
  id:                number
  username:          string
  email:             string
  first_name:        string
  last_name:         string
  nom_complet:       string
  role:              RoleUtilisateur
  role_label:        string
  organisation:      string
  telephone:         string
  region_principale: number | null
  region_nom:        string | null
  email_verifie:     boolean
  peut_telecharger:  boolean
  date_inscription:  string
  photo_url:         string | null
}

export interface UtilisateurAdmin {
  id:                 number
  username:           string
  email:              string
  nom_complet:        string
  role:               RoleUtilisateur
  role_label:         string
  organisation:       string
  telephone:          string
  email_verifie:      boolean
  actif:              boolean
  date_inscription:   string
  derniere_connexion: string | null
  nb_telechargements: number
}

// ═══════════════════════════════════════════════════════════════
// API RESPONSES
// ═══════════════════════════════════════════════════════════════

export interface PaginatedResponse<T> {
  count:    number
  next:     string | null
  previous: string | null
  results:  T[]
}

// GeoJSON FeatureCollection simple (sans pagination)
export interface GeoJSONFeatureCollection<P = PointGeodesiqueLight> {
  type:     'FeatureCollection'
  features: GeoJSONFeature<P>[]
}

// GeoJSON FeatureCollection paginée — retournée par GeoJsonPagination de DRF
// (utilisée par GET /points/ avec page/page_size)
export interface GeoJSONFeatureCollectionPaginated<P = PointGeodesiqueLight> {
  type:     'FeatureCollection'
  count:    number
  next:     string | null
  previous: string | null
  features: GeoJSONFeature<P>[]
}

export interface GeoJSONFeature<P = PointGeodesiqueLight> {
  type:       'Feature'
  id:         number
  geometry:   GeoJSONPoint
  properties: P
}

export interface GeoJSONPoint {
  type:        'Point'
  coordinates: [number, number]    // [longitude, latitude]
}

// ─── Statistiques ────────────────────────────────────────────────
export interface StatsRGNC {
  total_points:       number
  par_statut:         Array<{ statut: StatutBorne; nb: number }>
  par_ordre:          Array<{ ordre: OrdreBorne; nb: number }>
  par_region:         Array<{ region__nom: string | null; region__code: string | null; nb: number }>
  par_region_ordre:   Array<{ region__code: string | null; ordre: OrdreBorne; nb: number }>
  nb_fiches_pdf:      number
  nb_telechargements: number
}

// ═══════════════════════════════════════════════════════════════
// FORMS & FILTERS
// ═══════════════════════════════════════════════════════════════

// ─── Zone d'intérêt (emprise mise en évidence sur la carte) ─────
// Correspond à GET /api/zone-interet/. Le niveau suit le filtre le plus fin
// actif ; sans filtre administratif, c'est le Cameroun entier.
export interface ZoneInteret {
  niveau:   'pays' | 'region' | 'departement' | 'commune'
  nom:      string
  /** [ouest, sud, est, nord] en degrés WGS84 — sert au cadrage de la vue. */
  bbox:     [number, number, number, number]
  /** Contour simplifié, en WGS84. Sert à découper le masque. */
  geometry: {
    type:        'Polygon' | 'MultiPolygon'
    coordinates: number[][][] | number[][][][]
  }
}

export interface FiltresCarteState {
  statuts:      StatutBorne[]
  ordres:       OrdreBorne[]
  regionId:     number | null
  departementId: number | null
  communeId:    number | null
  reseau:       ReseauBorne | null
  recherche:    string
}

export interface InscriptionFormData {
  first_name:    string
  last_name:     string
  email:         string
  password:      string
  organisation?: string
}

export interface ConnexionFormData {
  username: string
  password: string
}

// ─── JWT Tokens ──────────────────────────────────────────────────
export interface JWTTokens {
  access:  string
  refresh: string
}
