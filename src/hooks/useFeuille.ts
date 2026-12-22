'use client'

import { useRef } from 'react'

export type Niveau = 'bas' | 'milieu' | 'haut'

const ORDRE: Niveau[] = ['bas', 'milieu', 'haut']
/** Fenêtre de mesure de la vitesse : la fin du geste, pas son ensemble. */
const FENETRE = 100
/** Au-delà de cette vitesse (px/ms), un geste vif passe au cran suivant, quelle que soit la distance. */
const VITESSE = 0.45

/**
 * Feuille du bas sur téléphone : on la tire au doigt, elle se pose sur l'un
 * des trois crans (en-tête seul, mi-hauteur, pleine hauteur). Un simple appui
 * sur la poignée bascule entre l'en-tête seul et la mi-hauteur.
 */
export function useFeuille(niveau: Niveau, onNiveau: (n: Niveau) => void) {
  const feuille = useRef<HTMLElement | null>(null)
  const geste = useRef<{ y: number; h: number; bouge: boolean; id: number; traces: { y: number; t: number }[] } | null>(null)

  const hauteurs = () => {
    const el = feuille.current!
    const barre = document.querySelector<HTMLElement>('.barre')?.getBoundingClientRect().bottom ?? 0
    const bas = parseFloat(getComputedStyle(el).getPropertyValue('--feuille-bas')) || 76
    return { bas, milieu: window.innerHeight * 0.52, haut: window.innerHeight - barre - 8 }
  }

  const surTelephone = () => window.matchMedia('(max-width: 859px)').matches

  const onPointerDown = (e: React.PointerEvent) => {
    if (!surTelephone() || !feuille.current || e.button !== 0) return
    // Un bouton de l'en-tête (« Masquer la liste ») garde son clic.
    const cible = e.target as HTMLElement
    if (cible.closest('button, a, input') && !cible.closest('.volet-poignee')) return
    geste.current = { y: e.clientY, h: feuille.current.offsetHeight, bouge: false, id: e.pointerId, traces: [{ y: e.clientY, t: e.timeStamp }] }
    // Capturé : le geste continue même si le doigt sort de la poignée.
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch { /* pointeur déjà relâché */ }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const g = geste.current
    const el = feuille.current
    if (!g || !el || e.pointerId !== g.id) return
    const dy = g.y - e.clientY
    g.traces.push({ y: e.clientY, t: e.timeStamp })
    while (g.traces.length > 2 && e.timeStamp - g.traces[0].t > FENETRE) g.traces.shift()
    if (!g.bouge && Math.abs(dy) < 6) return
    if (!g.bouge) { g.bouge = true; el.dataset.glisse = 'true' }
    const { bas, haut } = hauteurs()
    el.style.height = `${Math.min(haut, Math.max(bas, g.h + dy))}px`
  }

  const finir = (e: React.PointerEvent) => {
    const g = geste.current
    const el = feuille.current
    geste.current = null
    if (!g || !el || e.pointerId !== g.id) return
    if (!g.bouge) {
      // Appui sur la poignée : ouvrir ou replier.
      if ((e.target as HTMLElement).closest('.volet-poignee')) onNiveau(niveau === 'bas' ? 'milieu' : 'bas')
      return
    }
    const h = el.offsetHeight
    const premier = g.traces[0]
    const vitesse = (premier.y - e.clientY) / Math.max(1, e.timeStamp - premier.t)
    const crans = hauteurs()
    let cible: Niveau
    // Geste vif : le premier cran au-delà de la hauteur atteinte, dans le sens du geste.
    if (vitesse > VITESSE) cible = ORDRE.find((n) => crans[n] > h + 1) ?? 'haut'
    else if (vitesse < -VITESSE) cible = [...ORDRE].reverse().find((n) => crans[n] < h - 1) ?? 'bas'
    else cible = ORDRE.reduce((a, b) => (Math.abs(crans[b] - h) < Math.abs(crans[a] - h) ? b : a))
    // Le cran est posé par la feuille de style : la hauteur tirée s'efface.
    delete el.dataset.glisse
    el.style.height = ''
    onNiveau(cible)
  }

  return {
    attacher: (el: HTMLElement | null) => { feuille.current = el },
    poignee: { onPointerDown, onPointerMove, onPointerUp: finir, onPointerCancel: finir },
  }
}
