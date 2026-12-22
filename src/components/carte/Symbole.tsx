import { COULEURS_ETAT } from '@/lib/constants'
import type { EtatBorne } from '@/lib/bornes'
import { formeOrdre } from './marqueurs'

export function Symbole({ ordre, etat, taille = 18 }: { ordre: number; etat: EtatBorne; taille?: number }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" fill={COULEURS_ETAT[etat]} aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: formeOrdre(ordre) }} />
  )
}
