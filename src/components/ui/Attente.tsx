'use client'

/**
 * RGNC WebMap — Ce que l'on voit pendant qu'une donnée arrive.
 *
 * Règle commune : ce qui ne dépend d'aucune donnée (barre, barre latérale,
 * fond de carte) s'affiche tout de suite ; seule la zone qui attend montre
 * des lignes grisées. Au-delà de 8 s, on dit que la connexion est lente ; en
 * échec, un message et « Réessayer », jamais un faux refus d'accès.
 */

import { useEffect, useState } from 'react'
import { Icon } from '@/components/ui/Icon'
import { useLanguage } from '@/hooks/useLanguage'

/** Vrai quand `actif` dure depuis plus de `ms` millisecondes. */
export function useLent(actif: boolean, ms = 8000) {
  const [lent, setLent] = useState(false)
  // Une nouvelle attente repart de zéro.
  const [vu, setVu] = useState(actif)
  if (vu !== actif) { setVu(actif); setLent(false) }
  useEffect(() => {
    if (!actif) return
    const minuteur = setTimeout(() => setLent(true), ms)
    return () => clearTimeout(minuteur)
  }, [actif, ms])
  return lent
}

function Repere({ taille }: { taille: number }) {
  return (
    <svg className="repere" width={taille} height={taille} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="28" stroke="var(--rgnc-foret-700)" strokeWidth="2" />
      <circle className="repere-anneau" cx="32" cy="32" r="19" stroke="var(--rgnc-foret-400)" strokeWidth="1.6" strokeDasharray="3 4" />
      <circle cx="32" cy="32" r="3.5" fill="var(--rgnc-laterite-500)" />
      <path d="M32 1v13M32 50v13M1 32h13M50 32h13" stroke="var(--rgnc-foret-700)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

/** Barre de progression sans fin : quelque chose se passe, sans promettre de durée. */
export function Progression() {
  return <span className="progression" aria-hidden="true"><span /></span>
}

/** Écran d'attente d'une page entière : session à vérifier, page à charger. */
export function Ouverture({ detail }: { detail?: string }) {
  const { t } = useLanguage()
  const lent = useLent(true)
  return (
    <div className="ouverture" aria-busy="true">
      <Repere taille={104} />
      <div role="status" className="ouverture-texte">
        <p className="ouverture-titre">{t('attente.titre')}</p>
        <p>{lent ? t('attente.lent') : detail ?? t('attente.session')}</p>
      </div>
      <Progression />
    </div>
  )
}

/**
 * Le serveur n'a pas répondu, ou la page a échoué. `onReessayer` peut rendre
 * une promesse : le bouton reste occupé jusqu'à sa fin.
 */
export function Injoignable({ titre, texte, onReessayer, enPage = false, children }: {
  titre?: string
  texte?: string
  onReessayer: () => unknown
  /** Centré dans une page vide, plutôt que posé dans une zone. */
  enPage?: boolean
  children?: React.ReactNode
}) {
  const { t } = useLanguage()
  const [enCours, setEnCours] = useState(false)
  const reessayer = async () => {
    setEnCours(true)
    try { await onReessayer() } finally { setEnCours(false) }
  }
  const carte = (
    <div className="injoignable" role="alert">
      <Icon name="wifi-off" size={36} />
      <h2>{enCours ? t('attente.tentative') : titre ?? t('attente.injoignable')}</h2>
      <p>{enCours ? t('attente.lent') : texte ?? t('attente.injoignable.texte')}</p>
      {enCours && <Progression />}
      <button type="button" className="bouton" onClick={reessayer} disabled={enCours}>
        <Icon name="refresh" size={18} />{t(enCours ? 'attente.tentative' : 'app.reessayer')}
      </button>
      {children}
    </div>
  )
  return enPage ? <div className="ouverture">{carte}</div> : carte
}

/** Lignes grisées à la place d'une liste ou d'un tableau. */
export function Squelette({ lignes = 6, forme = 'liste' }: { lignes?: number; forme?: 'liste' | 'tableau' }) {
  const { t } = useLanguage()
  return (
    <div className={`squelette squelette-${forme}`} aria-busy="true">
      <span className="hors-ecran">{t('attente.titre')}</span>
      {Array.from({ length: lignes }, (_, i) => (
        <div key={i} className="squelette-ligne" aria-hidden="true">
          <span className="os os-rond" />
          <span className="squelette-textes">
            <span className="os" style={{ width: `${34 + ((i * 17) % 22)}%` }} />
            <span className="os os-fin" style={{ width: `${56 + ((i * 23) % 24)}%` }} />
          </span>
          {forme === 'tableau' && <span className="os os-pastille" />}
        </div>
      ))}
    </div>
  )
}
