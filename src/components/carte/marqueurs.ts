/**
 * Symboles des bornes : la forme dit l'ordre, la couleur dit l'état.
 * Les mêmes sur la carte, dans la liste et dans la légende.
 */
import { COULEURS_ETAT } from '@/lib/constants'
import type { EtatBorne } from '@/lib/bornes'

/** Contour SVG dans un carré de 24, centré sur 12,12. */
export function formeOrdre(ordre: number): string {
  if (ordre === 1) return '<path d="M12 2.5 21.8 19.5H2.2Z"/>'
  if (ordre === 2) return '<path d="M12 2 22 12 12 22 2 12Z"/>'
  return '<circle cx="12" cy="12" r="8.5"/>'
}

const cache = new Map<string, string>()

/** Mis en cache : OpenLayers rappelle la fonction de style à chaque image. */
export function imageBorne(ordre: number, etat: EtatBorne, choisie: boolean, cochee = false): string {
  const cle = `${ordre}|${etat}|${choisie}|${cochee}`
  let uri = cache.get(cle)
  if (!uri) {
    const taille = choisie ? 34 : cochee ? 32 : 24
    // Cochée pour le KML : un anneau vert, lisible même sur le satellite.
    const anneau = cochee
      ? '<circle cx="12" cy="12" r="14.5" fill="#fff" stroke="#1F5D3A" stroke-width="2.6"/>'
      : ''
    const cadre = cochee ? '-5 -5 34 34' : '-1 -1 26 26'
    uri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${taille}" height="${taille}" viewBox="${cadre}">${anneau}` +
      `<g fill="${COULEURS_ETAT[etat] ?? COULEURS_ETAT.inconnu}" stroke="#fff" stroke-width="2.2" stroke-linejoin="round">` +
      `${formeOrdre(ordre)}</g></svg>`)
    cache.set(cle, uri)
  }
  return uri
}

/**
 * Forme simple (rond, triangle ou losange) en SVG.
 *
 * Ne pas revenir aux `Circle` et `RegularShape` d'OpenLayers : il les dessine
 * une fois puis garde l'image en mémoire graphique. Quand le navigateur perd
 * cette mémoire (veille, pilote relancé, trop d'onglets), la forme gardée est
 * vide et le reste jusqu'au rechargement : les amas n'affichaient plus que
 * leur nombre, en blanc sur la carte. Un SVG est redessiné depuis sa source.
 */
export function imageForme(
  forme: 'rond' | 'triangle' | 'losange',
  rayon: number,
  { fond = 'none', trait = 'none', epaisseur = 0 }: { fond?: string; trait?: string; epaisseur?: number },
): string {
  const cle = `${forme}|${rayon}|${fond}|${trait}|${epaisseur}`
  let uri = cache.get(cle)
  if (!uri) {
    const c = Math.ceil(rayon + epaisseur / 2) + 1
    const sommets = forme === 'triangle' ? 3 : 4
    const points = Array.from({ length: sommets }, (_, i) => {
      const angle = (2 * Math.PI * i) / sommets
      return `${(c + rayon * Math.sin(angle)).toFixed(2)},${(c - rayon * Math.cos(angle)).toFixed(2)}`
    }).join(' ')
    const dessin = forme === 'rond' ? `<circle cx="${c}" cy="${c}" r="${rayon}"/>` : `<polygon points="${points}"/>`
    uri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${2 * c}" height="${2 * c}">` +
      `<g fill="${fond}" stroke="${trait}" stroke-width="${epaisseur}" stroke-linejoin="round">${dessin}</g></svg>`)
    cache.set(cle, uri)
  }
  return uri
}
