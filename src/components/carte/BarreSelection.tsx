'use client'

import Link from 'next/link'
import { Icon } from '@/components/ui/Icon'
import { SELECTION_MAX } from '@/hooks/useSelection'
import { useLanguage } from '@/hooks/useLanguage'
import { lienAvecRetour, ROUTES } from '@/lib/constants'

interface Props {
  nombre: number
  commune: string
  /** anonyme : il faut un compte ; non_confirme : l'e-mail reste à confirmer. */
  acces: 'pret' | 'anonyme' | 'non_confirme'
  enCours: boolean
  onVider: () => void
  onTelecharger: () => void
}

/** Toujours visible sous la liste tant qu'une borne est cochée. */
export function BarreSelection({ nombre, commune, acces, enCours, onVider, onTelecharger }: Props) {
  const { t } = useLanguage()
  const pleine = nombre >= SELECTION_MAX
  return (
    <section className="selection" aria-label={t('selection.nom')}>
      <div className="selection-tete">
        <b aria-live="polite">{t('selection.compte', { n: nombre, max: SELECTION_MAX })}</b>
        <span>{commune}</span>
      </div>
      <div className="selection-jauge" aria-hidden="true">
        <span style={{ width: `${Math.round((nombre / SELECTION_MAX) * 100)}%` }} />
      </div>
      {pleine && <p className="selection-note">{t('selection.max', { max: SELECTION_MAX })}</p>}
      {acces === 'non_confirme' && <p className="selection-note">{t('selection.confirmer')}</p>}
      <div className="selection-actions">
        <button type="button" className="bouton bouton-sombre" onClick={onVider}>{t('selection.vider')}</button>
        {acces === 'anonyme' ? (
          <Link className="bouton bouton-blanc" href={lienAvecRetour(ROUTES.LOGIN, ROUTES.MAP)}>
            {t('selection.connexion')}
          </Link>
        ) : (
          <button type="button" className="bouton bouton-blanc" onClick={onTelecharger}
            disabled={enCours || acces !== 'pret'}>
            <Icon name="download" size={18} />
            {t(enCours ? 'selection.preparation' : 'selection.telecharger')}
          </button>
        )}
      </div>
    </section>
  )
}
