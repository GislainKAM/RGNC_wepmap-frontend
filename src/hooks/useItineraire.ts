'use client'

import { useEffect, useRef, useState } from 'react'
import type { PositionGeo } from '@/lib/coordonnees'
import { calculerItineraire, ecartAuTrace, type Itineraire, type Mode } from '@/lib/routage'

export interface Trajet {
  itineraire: Itineraire | null
  etat: 'repos' | 'calcul' | 'ok' | 'echec'
  /** Position écartée du tracé : l'itinéraire va être recalculé. */
  horsTrace: boolean
}

/** Hors du tracé au-delà de cette distance : l'itinéraire est recalculé. */
const ECART_MAX = 60
/** Au moins cet intervalle entre deux calculs, pour ménager le service gratuit. */
const INTERVALLE = 15000

export function useItineraire(gps: PositionGeo | null, cible: PositionGeo | null, mode: Mode): Trajet {
  const cle = cible ? `${cible.lat},${cible.lon}` : ''
  const [itineraire, setItineraire] = useState<Itineraire | null>(null)
  const [etat, setEtat] = useState<Trajet['etat']>(cle ? 'calcul' : 'repos')
  const [tentative, setTentative] = useState(0)
  const position = useRef(gps)
  useEffect(() => { position.current = gps })
  const dernier = useRef(0)

  // Nouvelle borne ou autre moyen de transport : on repart de zéro.
  const [trajetVu, setTrajetVu] = useState(`${cle}|${mode}`)
  if (trajetVu !== `${cle}|${mode}`) {
    setTrajetVu(`${cle}|${mode}`)
    setItineraire(null)
    setEtat(cle ? 'calcul' : 'repos')
  }
  useEffect(() => { dernier.current = 0 }, [cle, mode])

  const aGps = gps !== null
  const horsTrace = !!(gps && itineraire && ecartAuTrace(gps, itineraire.trace) > ECART_MAX)
  const besoin = !!cible && aGps && (!itineraire || itineraire.mode !== mode || horsTrace)

  useEffect(() => {
    if (!besoin || !cible) return
    const attente = dernier.current + INTERVALLE - Date.now()
    if (dernier.current && attente > 0) {
      const minuteur = setTimeout(() => setTentative((n) => n + 1), attente)
      return () => clearTimeout(minuteur)
    }
    const de = position.current
    if (!de) return
    dernier.current = Date.now()
    const arret = new AbortController()
    let relance: ReturnType<typeof setTimeout> | undefined
    // Sans itinéraire, on réessaie plus tard : le réseau revient parfois.
    const reessayer = () => { relance = setTimeout(() => setTentative((n) => n + 1), INTERVALLE * 2) }
    calculerItineraire(de, cible, mode, arret.signal).then(
      (it) => {
        if (it) { setItineraire(it); setEtat('ok') } else { setEtat('echec'); reessayer() }
      },
      (e) => {
        if (arret.signal.aborted) return
        console.warn('Itinéraire indisponible', e)
        setEtat('echec')
        reessayer()
      },
    )
    return () => { arret.abort(); clearTimeout(relance) }
    // La position est lue au moment du calcul : la suivre relancerait la requête à chaque mesure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [besoin, cle, mode, tentative])


  return { itineraire: cible ? itineraire : null, etat, horsTrace }
}
