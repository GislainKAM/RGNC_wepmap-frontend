'use client'

import { Icon } from '@/components/ui/Icon'
import { useLanguage } from '@/hooks/useLanguage'
import type { StatutBorne } from '@/lib/types'
import { useNavAdmin, type Toast } from './adminUtils'

/**
 * En-tête d'une section : titre, chiffre utile, actions. Sur téléphone il
 * devient la barre verte du haut, avec le bouton du compte.
 */
export function EnTete({ titre, sousTitre, children }: {
  titre: string
  sousTitre?: string
  children?: React.ReactNode
}) {
  const { t, lang, basculer } = useLanguage()
  const { ouvrirMenu, initiales } = useNavAdmin()
  return (
    <header className="admin-tete">
      <div className="admin-tete-titres">
        <h1 id="titre-section" tabIndex={-1}>{titre}</h1>
        {sousTitre && <p>{sousTitre}</p>}
      </div>
      <div className="admin-tete-actions">
        <button type="button" className="admin-langue" onClick={basculer} lang={lang === 'fr' ? 'en' : 'fr'}
          aria-label={t('app.langue_aide')}>
          <Icon name="globe" size={18} />{t('app.langue')}
        </button>
        {children}
      </div>
      <button type="button" className="admin-avatar admin-avatar-tete" onClick={ouvrirMenu} aria-label={t('admin.menu')}>
        {initiales}
      </button>
    </header>
  )
}

/** Un chiffre clé ; `onClick` en fait un lien vers la section concernée. */
export function Chiffre({ libelle, valeur, aide, alerte, onClick }: {
  libelle: string
  valeur: string | null
  aide?: string
  alerte?: boolean
  onClick?: () => void
}) {
  const contenu = (
    <>
      <span className="admin-chiffre-libelle">{libelle}</span>
      {valeur === null ? <span className="os os-chiffre" /> : <b>{valeur}</b>}
      {aide && <span className="admin-chiffre-aide">{aide}</span>}
    </>
  )
  return onClick
    ? <button type="button" className="admin-chiffre" data-alerte={alerte} onClick={onClick}>{contenu}</button>
    : <div className="admin-chiffre" data-alerte={alerte}>{contenu}</div>
}

/** État d'une borne : la couleur de la carte, et toujours le mot. */
export function EtatBorne({ statut }: { statut: StatutBorne }) {
  const { t } = useLanguage()
  return <span className="etiquette" data-etat={statut}><i />{t(`admin.statut.${statut}`)}</span>
}

/** « Bornes 1 à 25 sur 1 580 », et les pages voisines. */
export function Pagination({ libelle, page, parPage, total, onPage }: {
  libelle: string
  page: number
  parPage: number
  total: number
  onPage: (p: number) => void
}) {
  const { t, lang } = useLanguage()
  if (total === 0) return null
  const debut = (page - 1) * parPage + 1
  const fin = Math.min(total, page * parPage)
  const n = (v: number) => v.toLocaleString(lang)
  return (
    <nav className="admin-pagination" aria-label={t('admin.pages')}>
      <p>{t('admin.pages.position', { quoi: libelle, debut: n(debut), fin: n(fin), total: n(total) })}</p>
      <div>
        <button type="button" className="bouton bouton-clair" disabled={page === 1} onClick={() => onPage(page - 1)}>
          <Icon name="chevron-left" size={18} />{t('admin.pages.prec')}
        </button>
        <button type="button" className="bouton bouton-clair" disabled={fin >= total} onClick={() => onPage(page + 1)}>
          {t('admin.pages.suiv')}<Icon name="chevron-right" size={18} />
        </button>
      </div>
    </nav>
  )
}

export function ToastStack({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="admin-avis" aria-live="polite">
      {toasts.map((t) => <p key={t.id} data-type={t.type}>{t.msg}</p>)}
    </div>
  )
}
