'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { Icon } from '@/components/ui/Icon'
import { useLanguage } from '@/hooks/useLanguage'
import { ROUTES } from '@/lib/constants'

/** Réticule de visée, en fond du panneau vert. */
function Reticule() {
  return (
    <svg className="connexion-reticule" viewBox="0 0 400 400" fill="none" aria-hidden="true">
      <g stroke="#92C0A6" strokeWidth="1">
        <circle cx="200" cy="200" r="190" opacity=".35" />
        <circle cx="200" cy="200" r="140" opacity=".25" strokeDasharray="3 4" />
        <circle cx="200" cy="200" r="90" opacity=".25" strokeDasharray="3 4" />
        <circle cx="200" cy="200" r="40" opacity=".4" />
        <path d="M200 0v400M0 200h400" opacity=".2" />
        <path d="m59 59 282 282M341 59 59 341" opacity=".12" />
      </g>
      <circle cx="200" cy="200" r="4" fill="#B85729" />
    </svg>
  )
}

/**
 * Cadre commun aux pages hors carte.
 * Par défaut, celui des pages de compte : panneau vert à gauche, formulaire
 * à droite. `simple` (profil) et `large` (textes longs) gardent une colonne :
 * un panneau fixe sur la moitié de l'écran gênerait la lecture.
 */
export function PageCompte({ titre, intro, large, simple, children }: {
  titre: string; intro?: string; large?: boolean; simple?: boolean; children: React.ReactNode
}) {
  const { t, lang, basculer } = useLanguage()
  const pied = (
    <footer className="pied">
      <Link href={ROUTES.CONFIDENTIALITE}>{t('pied.confidentialite')}</Link>
      <button type="button" className="lien" onClick={basculer} lang={lang === 'fr' ? 'en' : 'fr'}>{t('app.langue')}</button>
    </footer>
  )

  if (!large && !simple) {
    return (
      <div className="connexion">
        <aside className="connexion-illustration">
          <Reticule />
          <div className="connexion-accroche">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/logo/rgnc-webmap-mark.svg" alt="" width={64} height={64} />
            <p className="connexion-titre">{t('connexion.accroche')}</p>
            <p className="connexion-texte">{t('connexion.presentation')}</p>
          </div>
        </aside>
        <main className="connexion-volet">
          <div className="connexion-formulaire">
            <Link href={ROUTES.MAP} className="lien"><Icon name="arrow-left" size={18} />{t('app.retour_carte')}</Link>
            <div>
              <h1>{titre}</h1>
              {intro && <p className="discret">{intro}</p>}
            </div>
            {children}
            {pied}
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="page">
      <header className="page-tete">
        <Link href={ROUTES.MAP} className="marque">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/logo/rgnc-webmap-mark.svg" alt="" width={34} height={34} />
          <span>RGNC WebMap</span>
        </Link>
        <Link href={ROUTES.MAP} className="lien"><Icon name="arrow-left" size={18} />{t('app.retour_carte')}</Link>
      </header>
      <main className={large ? 'page-corps page-corps-large' : 'page-corps'}>
        <h1>{titre}</h1>
        {children}
      </main>
      {pied}
    </div>
  )
}

export function Champ({ libelle, aide, facultatif, ...saisie }: {
  libelle: string; aide?: string; facultatif?: boolean
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const { t } = useLanguage()
  const id = useId()
  return (
    <div className="champ">
      <label htmlFor={id}>{libelle} {facultatif && <span className="discret">({t('sig.facultatif')})</span>}</label>
      <input id={id} required={!facultatif} aria-describedby={aide ? `${id}-aide` : undefined} {...saisie} />
      {aide && <p className="discret" id={`${id}-aide`}>{aide}</p>}
    </div>
  )
}

/** Mot de passe que l'on peut relire : au téléphone, on se trompe une fois sur deux. */
export function ChampMotDePasse({ libelle, nouveau, ...saisie }: {
  libelle?: string; nouveau?: boolean
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const { t } = useLanguage()
  const id = useId()
  const [visible, setVisible] = useState(false)
  return (
    <div className="champ">
      <label htmlFor={id}>{libelle ?? t('compte.mdp')}</label>
      <div className="champ-mdp">
        <input id={id} type={visible ? 'text' : 'password'} required
          autoComplete={nouveau ? 'new-password' : 'current-password'} minLength={nouveau ? 8 : undefined}
          aria-describedby={nouveau ? `${id}-aide` : undefined} autoCapitalize="none" spellCheck={false} {...saisie} />
        <button type="button" onClick={() => setVisible((v) => !v)} aria-pressed={visible}
          aria-label={t(visible ? 'compte.mdp_cacher' : 'compte.mdp_voir')}>
          <Icon name={visible ? 'eye-off' : 'eye'} size={20} />
        </button>
      </div>
      {nouveau && <p className="discret" id={`${id}-aide`}>{t('compte.mdp_aide')}</p>}
    </div>
  )
}

export function Message({ children, ok }: { children: React.ReactNode; ok?: boolean }) {
  if (!children) return null
  return <p className={`message ${ok ? 'message-ok' : 'message-erreur'}`} role={ok ? 'status' : 'alert'}>{children}</p>
}
