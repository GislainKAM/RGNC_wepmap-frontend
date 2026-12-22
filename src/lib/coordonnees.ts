/**
 * Reconnaît des coordonnées tapées dans la recherche.
 *
 * Trois écritures, celles des fiches et des récepteurs GPS :
 *   degrés décimaux   3.8667, 11.5167   ou   3,8667 ; 11,5167
 *   degrés min. sec.  3°52'00"N 11°31'00"E
 *   UTM avec zone     32N 779500 427700
 */

export interface PositionGeo { lat: number; lon: number }
export interface PositionUtm { zone: 32 | 33; est: number; nord: number }

const nombre = (s: string) => Number(s.replace(',', '.'))

const auCameroun = ({ lat, lon }: PositionGeo) =>
  lat >= 1.4 && lat <= 13.3 && lon >= 8.2 && lon <= 16.4

/** Remet latitude et longitude dans l'ordre si elles sont inversées. */
function ordonner(a: number, b: number): PositionGeo | null {
  if (auCameroun({ lat: a, lon: b })) return { lat: a, lon: b }
  if (auCameroun({ lat: b, lon: a })) return { lat: b, lon: a }
  return null
}

export function lireUtm(texte: string): PositionUtm | null {
  const t = texte.trim().toUpperCase()
  const avant = t.match(/^(32|33)\s*N?[\s,;:]+(\d{6}(?:[.,]\d+)?)\s*E?[\s,;]+(\d{6,7}(?:[.,]\d+)?)\s*N?$/)
  const apres = t.match(/^(\d{6}(?:[.,]\d+)?)\s*E?[\s,;]+(\d{6,7}(?:[.,]\d+)?)\s*N?[\s,;:]+(32|33)\s*N?$/)
  const [zone, est, nord] = avant ? [avant[1], avant[2], avant[3]] : apres ? [apres[3], apres[1], apres[2]] : []
  if (!zone) return null
  return { zone: Number(zone) as 32 | 33, est: nombre(est!), nord: nombre(nord!) }
}

export function lireLatLon(texte: string): PositionGeo | null {
  const t = texte.trim().toUpperCase().replace(/[’′´]/g, "'").replace(/[”″]|''/g, '"').replace(/O(?=\s*$)/, 'W')

  const dms = [...t.matchAll(/(\d{1,2})\s*°\s*(\d{1,2})\s*'\s*(?:(\d{1,2}(?:[.,]\d+)?)\s*"?)?\s*([NSEW])?/g)]
  if (dms.length === 2) {
    const [a, b] = dms.map((m) => Number(m[1]) + Number(m[2]) / 60 + (m[3] ? nombre(m[3]) / 3600 : 0))
    return ordonner(a, b)
  }

  if (!/^[\d\s.,;°NE+]+$/.test(t)) return null
  const nombres = t.match(/\d+(?:[.,]\d+)?/g) ?? []
  if (nombres.length !== 2 || !nombres.every((n) => /[.,]/.test(n))) return null
  return ordonner(nombre(nombres[0]), nombre(nombres[1]))
}

/** Position WGS84 correspondant au texte, quel que soit le format, sinon null. */
export async function lireCoordonnees(texte: string): Promise<PositionGeo | null> {
  const utm = lireUtm(texte)
  if (!utm) return lireLatLon(texte)
  const { transform } = await import('ol/proj.js')
  const [lon, lat] = transform([utm.est, utm.nord], `EPSG:326${utm.zone}`, 'EPSG:4326')
  return auCameroun({ lat, lon }) ? { lat, lon } : null
}
