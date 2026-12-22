'use client'

import { useCallback, useEffect, useState } from 'react'

/** Bornes cochées pour un fichier KML : une seule commune, 20 au plus. */
export const SELECTION_MAX = 20

export interface Selection {
  commune: string
  ids: number[]
}

const CLE = 'rgnc_selection_kml'
const VIDE: Selection = { commune: '', ids: [] }

function lire(): Selection {
  try {
    const s = JSON.parse(sessionStorage.getItem(CLE) ?? 'null')
    if (s && typeof s.commune === 'string' && Array.isArray(s.ids)) {
      return { commune: s.commune, ids: s.ids.filter(Number.isInteger).slice(0, SELECTION_MAX) }
    }
  } catch { /* stockage indisponible ou valeur abîmée */ }
  return VIDE
}

/**
 * Gardée pour la session de l'onglet : la sélection survit à l'ouverture
 * d'une borne et au détour par la page de connexion.
 */
export function useSelection() {
  const [selection, setSelection] = useState<Selection>(VIDE)
  const [lue, setLue] = useState(false)

  // sessionStorage n'existe qu'au navigateur : lu après l'hydratation, pour que
  // le premier rendu reste identique à celui du serveur.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setSelection(lire()); setLue(true) }, [])
  useEffect(() => {
    if (!lue) return
    try {
      if (selection.ids.length) sessionStorage.setItem(CLE, JSON.stringify(selection))
      else sessionStorage.removeItem(CLE)
    } catch { /* navigation privée : la sélection vit le temps de la page */ }
  }, [selection, lue])

  const basculer = useCallback((commune: string, id: number) => {
    setSelection((s) => {
      const ids = s.commune === commune ? s.ids : []
      if (ids.includes(id)) return { commune, ids: ids.filter((i) => i !== id) }
      if (ids.length >= SELECTION_MAX) return s
      return { commune, ids: [...ids, id] }
    })
  }, [])

  const tout = useCallback((commune: string, ids: number[]) => {
    setSelection({ commune, ids: ids.slice(0, SELECTION_MAX) })
  }, [])

  const vider = useCallback(() => setSelection(VIDE), [])

  return { selection, lue, basculer, tout, vider }
}
