/**
 * Recherche, filtres et distances sur la liste complète des bornes.
 *
 * Tout se fait sur l'appareil : la liste est chargée une fois, la réponse est
 * immédiate et ne dépend plus du réseau à chaque lettre tapée.
 */
import type { PositionGeo } from './coordonnees.ts'

export type EtatBorne = 'actif' | 'degrade' | 'detruit' | 'inconnu'

export interface Borne {
  id: number
  matricule: string
  projet: string
  nom: string
  ordre: number
  etat: EtatBorne
  /** Date ISO de la dernière visite confirmée, sinon null. */
  verifiee: string | null
  region: string
  departement: string
  commune: string
  /** Identifiants administratifs : le masque de la zone filtrée les demande. */
  regionId: number | null
  departementId: number | null
  communeId: number | null
  lat: number
  lon: number
}

export interface Filtres {
  region: string
  departement: string
  commune: string
  etat: EtatBorne | ''
  ordre: number | null
}

export const SANS_FILTRE: Filtres = { region: '', departement: '', commune: '', etat: '', ordre: null }

export const nbFiltres = (f: Filtres) =>
  [f.region, f.departement, f.commune, f.etat, f.ordre].filter(Boolean).length

/** Minuscules, sans accents ni ponctuation : « Ébolowa-1er » → « ebolowa 1er ». */
export const normaliser = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/** Nom de projet lisible : « Bertoua_Densif_2013 » → « Bertoua Densif 2013 ». */
export const nomProjet = (code: string) => code.replace(/_+/g, ' ').trim()

const index = new WeakMap<Borne, { matricule: string; texte: string }>()
function cles(b: Borne) {
  let c = index.get(b)
  if (!c) {
    c = {
      matricule: normaliser(b.matricule),
      texte: normaliser([b.matricule, b.nom, b.projet, b.commune, b.departement, b.region].join(' ')),
    }
    index.set(b, c)
  }
  return c
}

export function filtrer(bornes: Borne[], filtres: Filtres): Borne[] {
  return bornes.filter((b) =>
    (!filtres.region || b.region === filtres.region) &&
    (!filtres.departement || b.departement === filtres.departement) &&
    (!filtres.commune || b.commune === filtres.commune) &&
    (!filtres.etat || b.etat === filtres.etat) &&
    (!filtres.ordre || b.ordre === filtres.ordre))
}

/** Bornes contenant tous les mots cherchés, matricules exacts en tête. */
export function chercher(bornes: Borne[], recherche: string): Borne[] {
  const requete = normaliser(recherche)
  if (!requete) return bornes
  const mots = requete.split(' ')
  const rang = (b: Borne) => {
    const { matricule } = cles(b)
    return matricule === requete || matricule === mots[0] ? 0 : matricule.startsWith(mots[0]) ? 1 : 2
  }
  return bornes
    .filter((b) => { const { texte } = cles(b); return mots.every((m) => texte.includes(m)) })
    .map((b) => [rang(b), b] as const)
    .sort((x, y) => x[0] - y[0])
    .map(([, b]) => b)
}

/** Distance à vol d'oiseau en mètres (sphère : écart de 0,5 % au plus). */
export function distance(a: PositionGeo, b: PositionGeo): number {
  const rad = Math.PI / 180
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2
  return 2 * 6371000 * Math.asin(Math.sqrt(h))
}

const CAPS = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest'] as const
export type Cap = typeof CAPS[number]

/** Azimut de `b` vu depuis `a`, en degrés depuis le nord, dans le sens horaire. */
export function azimut(a: PositionGeo, b: PositionGeo): number {
  const rad = Math.PI / 180
  const y = Math.sin((b.lon - a.lon) * rad) * Math.cos(b.lat * rad)
  const x = Math.cos(a.lat * rad) * Math.sin(b.lat * rad) -
    Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((b.lon - a.lon) * rad)
  return (Math.atan2(y, x) / rad + 360) % 360
}

/** Direction de `b` vue depuis `a`, en huit secteurs. */
export function cap(a: PositionGeo, b: PositionGeo): Cap {
  return CAPS[Math.round(azimut(a, b) / 45) % 8]
}

export function distanceLisible(metres: number, langue: string): string {
  if (metres < 1000) return `${Math.round(metres / 10) * 10} m`
  const km = metres / 1000
  return `${km.toLocaleString(langue, { maximumFractionDigits: km < 10 ? 1 : 0 })} km`
}

/** Valeurs distinctes d'un champ, triées, pour remplir une liste de choix. */
export function valeurs(bornes: Borne[], champ: 'region' | 'departement' | 'commune'): string[] {
  return [...new Set(bornes.map((b) => b[champ]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'))
}
