/**
 * Applications d'itinéraire proposées pour rejoindre une borne.
 *
 * Un navigateur ne peut pas savoir quelles applications sont installées : la
 * liste dépend donc du système. Sur Android, le lien `geo:` ouvre le
 * sélecteur du téléphone, qui ne montre que les applications présentes
 * (Google Maps, Maps.me, OsmAnd, Waze…). Ailleurs, on propose les liens
 * universels, qui ouvrent l'application si elle est là et le site sinon.
 */
import type { PositionGeo } from './coordonnees.ts'

export type Systeme = 'android' | 'ios' | 'mac' | 'autre'

export interface Application {
  cle: string
  /** Nom propre, identique dans toutes les langues ; vide pour `appareil`. */
  nom: string
  url: string
  /** Lien vers une application : il ne s'ouvre pas dans un nouvel onglet. */
  appli?: boolean
  /** Rien ne permet de savoir si elle est installée. */
  incertaine?: boolean
}

export function systeme(ua: string, tactile = 0): Systeme {
  if (/android/i.test(ua)) return 'android'
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios'
  // iPadOS se présente comme un Mac, mais il est tactile.
  if (/macintosh|mac os x/i.test(ua)) return tactile > 1 ? 'ios' : 'mac'
  return 'autre'
}

export function applications(sys: Systeme, { lat, lon }: PositionGeo, nom: string): Application[] {
  const ll = `${lat},${lon}`
  const google: Application = {
    cle: 'google', nom: 'Google Maps',
    url: `https://www.google.com/maps/dir/?api=1&destination=${ll}`,
  }
  const waze: Application = { cle: 'waze', nom: 'Waze', url: `https://waze.com/ul?ll=${ll}&navigate=yes` }
  const plans: Application = { cle: 'plans', nom: 'Plans', url: `https://maps.apple.com/?daddr=${ll}&dirflg=d` }
  const osm: Application = {
    cle: 'osm', nom: 'OpenStreetMap',
    url: `https://www.openstreetmap.org/directions?route=%3B${lat}%2C${lon}#map=15/${lat}/${lon}`,
  }

  switch (sys) {
    case 'android':
      return [
        { cle: 'appareil', nom: '', url: `geo:${ll}?q=${ll}(${encodeURIComponent(nom)})`, appli: true },
        google, waze,
      ]
    case 'ios':
      return [
        plans, google, waze,
        // Pas de lien universel : sans l'application, Safari affiche une erreur.
        { cle: 'mapsme', nom: 'Maps.me', url: `mapsme://map?ll=${ll}&n=${encodeURIComponent(nom)}`, appli: true, incertaine: true },
      ]
    case 'mac':
      return [plans, google, osm]
    default:
      return [google, osm]
  }
}
