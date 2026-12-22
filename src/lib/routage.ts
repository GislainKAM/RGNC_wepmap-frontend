/**
 * Itinéraire routier vers une borne, calculé par le service d'OpenStreetMap
 * (OSRM, hébergé par FOSSGIS) : gratuit, sans clé, appelé depuis le navigateur.
 *
 * Une borne est souvent hors route : l'itinéraire s'arrête au point de route
 * le plus proche (`fin`), et `horsRoute` dit combien il reste ensuite à pied.
 */
import { cap, distance, type Cap } from './bornes.ts'
import type { PositionGeo } from './coordonnees.ts'

export type Mode = 'voiture' | 'pied'

export interface Etape {
  type: string
  modificateur: string
  nom: string
  /** Longueur du tronçon qui suit la manœuvre, en mètres. */
  distance: number
  lieu: PositionGeo
  sortie?: number
  /** Direction de départ, pour la première étape. */
  cap?: Cap
}

export interface Itineraire {
  mode: Mode
  distance: number
  duree: number
  /** Tracé en [lon, lat]. */
  trace: [number, number][]
  etapes: Etape[]
  fin: PositionGeo
  horsRoute: number
  /** Distance parcourue le long du tracé jusqu'à chaque sommet. */
  cumul: number[]
  /** Sommet du tracé où a lieu chaque manœuvre. */
  sommets: number[]
}

const SERVICE = 'https://routing.openstreetmap.de'

export function adresseItineraire(de: PositionGeo, a: PositionGeo, mode: Mode): string {
  const profil = mode === 'pied' ? 'routed-foot' : 'routed-car'
  return `${SERVICE}/${profil}/route/v1/driving/${de.lon},${de.lat};${a.lon},${a.lat}`
    + '?overview=full&geometries=geojson&steps=true'
}

export function lireItineraire(reponse: any, mode: Mode, borne: PositionGeo): Itineraire | null {
  const route = reponse?.code === 'Ok' ? reponse.routes?.[0] : null
  if (!route) return null
  const etapes: Etape[] = (route.legs ?? []).flatMap((l: any) => l.steps ?? []).map((s: any) => {
    const [lon, lat] = s.maneuver.location
    const lieu = { lat, lon }
    const e: Etape = {
      type: s.maneuver.type, modificateur: s.maneuver.modifier ?? '', nom: s.name ?? '',
      distance: s.distance ?? 0, lieu, sortie: s.maneuver.exit,
    }
    if (s.maneuver.type === 'depart' && s.geometry?.coordinates?.length > 1) {
      const [lon2, lat2] = s.geometry.coordinates[1]
      e.cap = cap(lieu, { lat: lat2, lon: lon2 })
    }
    return e
  })
  const trace: [number, number][] = route.geometry.coordinates
  const [flon, flat] = reponse.waypoints?.[1]?.location ?? trace.at(-1)
  const fin = { lat: flat, lon: flon }
  const point = (i: number) => ({ lon: trace[i][0], lat: trace[i][1] })
  const cumul = [0]
  for (let i = 1; i < trace.length; i++) cumul.push(cumul[i - 1] + distance(point(i - 1), point(i)))
  // Les manœuvres se suivent le long du tracé : chacune est cherchée après la précédente.
  let depuis = 0
  const sommets = etapes.map((e) => {
    let meilleur = depuis
    for (let i = depuis; i < trace.length; i++) {
      if (distance(e.lieu, point(i)) < distance(e.lieu, point(meilleur))) meilleur = i
    }
    depuis = meilleur
    return meilleur
  })
  return {
    mode, distance: route.distance, duree: route.duration,
    trace, etapes, fin, horsRoute: distance(fin, borne), cumul, sommets,
  }
}

export async function calculerItineraire(
  de: PositionGeo, borne: PositionGeo, mode: Mode, signal?: AbortSignal,
): Promise<Itineraire | null> {
  const r = await fetch(adresseItineraire(de, borne, mode), { signal })
  if (!r.ok) return null
  return lireItineraire(await r.json(), mode, borne)
}

/**
 * Où l'on en est sur le tracé : la prochaine manœuvre, la distance qui y mène
 * et ce qui reste, mesurés le long de la route. Juste aussi après un demi-tour.
 */
export function avancement(it: Itineraire, p: PositionGeo): { etape: number; jusqua: number; restant: number } {
  // Projection sur chaque segment, dans un plan local (écart négligeable à ces distances) :
  // un long segment droit n'a de sommets qu'à ses bouts, le plus proche peut être loin devant.
  const kx = 111320 * Math.cos((p.lat * Math.PI) / 180)
  const ky = 110540
  let parcouru = 0
  let min = Infinity
  for (let i = 0; i < it.trace.length - 1; i++) {
    const ax = (it.trace[i][0] - p.lon) * kx, ay = (it.trace[i][1] - p.lat) * ky
    const bx = (it.trace[i + 1][0] - p.lon) * kx, by = (it.trace[i + 1][1] - p.lat) * ky
    const dx = bx - ax, dy = by - ay
    const long2 = dx * dx + dy * dy
    const t = long2 > 0 ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / long2)) : 0
    const ecart = Math.hypot(ax + t * dx, ay + t * dy)
    if (ecart < min) { min = ecart; parcouru = it.cumul[i] + t * (it.cumul[i + 1] - it.cumul[i]) }
  }
  const derniere = it.etapes.length - 1
  // Une manœuvre à moins de 5 m derrière soi est faite : on annonce la suivante.
  let etape = it.sommets.findIndex((s, k) => k > 0 && it.cumul[s] > parcouru + 5)
  if (etape < 0) etape = derniere
  return {
    etape,
    jusqua: Math.max(0, it.cumul[it.sommets[etape]] - parcouru),
    restant: Math.max(0, it.cumul.at(-1)! - parcouru),
  }
}

/** Plus courte distance, en mètres, d'une position au tracé (approchée par ses sommets). */
export function ecartAuTrace(p: PositionGeo, trace: [number, number][]): number {
  let min = Infinity
  for (const [lon, lat] of trace) {
    const d = distance(p, { lat, lon })
    if (d < min) min = d
  }
  return min
}

// ── Consignes ────────────────────────────────────────────────────
const MOTS = {
  fr: {
    cote: {
      left: 'à gauche', right: 'à droite', 'slight left': 'légèrement à gauche', 'slight right': 'légèrement à droite',
      'sharp left': 'franchement à gauche', 'sharp right': 'franchement à droite', straight: 'tout droit', uturn: 'demi-tour',
    } as Record<string, string>,
    cap: {
      nord: 'le nord', 'nord-est': 'le nord-est', est: "l'est", 'sud-est': 'le sud-est',
      sud: 'le sud', 'sud-ouest': 'le sud-ouest', ouest: "l'ouest", 'nord-ouest': 'le nord-ouest',
    } as Record<Cap, string>,
    sur: (n: string) => ` sur ${n}`,
    depart: (c: string) => `Partez vers ${c}`,
    tourner: (c: string) => `Tournez ${c}`,
    demiTour: 'Faites demi-tour',
    continuer: 'Continuez',
    continuerCote: (c: string) => `Continuez ${c}`,
    embranchement: (c: string) => `À l'embranchement, restez ${c}`,
    finRoute: (c: string) => `Au bout de la route, tournez ${c}`,
    rondPoint: (n?: number) => n ? `Au rond-point, prenez la ${n}${n === 1 ? 're' : 'e'} sortie` : 'Prenez le rond-point',
    bretelle: (c: string) => c ? `Prenez la bretelle ${c}` : 'Prenez la bretelle',
    inserer: 'Insérez-vous',
    arrivee: 'Fin de la route, au plus près de la borne',
  },
  en: {
    cote: {
      left: 'left', right: 'right', 'slight left': 'slightly left', 'slight right': 'slightly right',
      'sharp left': 'sharp left', 'sharp right': 'sharp right', straight: 'straight', uturn: 'around',
    } as Record<string, string>,
    cap: {
      nord: 'north', 'nord-est': 'north-east', est: 'east', 'sud-est': 'south-east',
      sud: 'south', 'sud-ouest': 'south-west', ouest: 'west', 'nord-ouest': 'north-west',
    } as Record<Cap, string>,
    sur: (n: string) => ` onto ${n}`,
    depart: (c: string) => `Head ${c}`,
    tourner: (c: string) => `Turn ${c}`,
    demiTour: 'Make a U-turn',
    continuer: 'Continue',
    continuerCote: (c: string) => `Continue ${c}`,
    embranchement: (c: string) => `At the fork, keep ${c}`,
    finRoute: (c: string) => `At the end of the road, turn ${c}`,
    rondPoint: (n?: number) => n ? `At the roundabout, take exit ${n}` : 'Enter the roundabout',
    bretelle: (c: string) => c ? `Take the ramp on the ${c}` : 'Take the ramp',
    inserer: 'Merge',
    arrivee: 'End of the road, closest to the marker',
  },
}

export function consigne(e: Etape, langue: string): string {
  const m = langue === 'en' ? MOTS.en : MOTS.fr
  const cote = m.cote[e.modificateur] ?? ''
  const sur = e.nom ? m.sur(e.nom) : ''
  switch (e.type) {
    case 'depart': return m.depart(e.cap ? m.cap[e.cap] : '') + sur
    case 'arrive': return m.arrivee
    case 'roundabout': case 'rotary': case 'roundabout turn': return m.rondPoint(e.sortie) + sur
    case 'fork': return m.embranchement(cote) + sur
    case 'end of road': return m.finRoute(cote) + sur
    case 'on ramp': case 'off ramp': return m.bretelle(cote) + sur
    case 'merge': return m.inserer + sur
    case 'new name': case 'continue': case 'notification':
      return (e.modificateur && e.modificateur !== 'straight' && e.modificateur !== 'uturn' ? m.continuerCote(cote) : m.continuer) + sur
    default:
      if (e.modificateur === 'uturn') return m.demiTour + sur
      if (e.modificateur === 'straight') return m.continuer + sur
      return m.tourner(cote) + sur
  }
}

export function dureeLisible(secondes: number, langue: string): string {
  const min = Math.max(1, Math.round(secondes / 60))
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const reste = min % 60
  return langue === 'en' ? `${h} h ${reste ? `${reste} min` : ''}`.trim() : `${h} h ${reste ? String(reste).padStart(2, '0') : ''}`.trim()
}
