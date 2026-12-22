'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Icon } from '@/components/ui/Icon'
import { useAuth } from '@/hooks/useAuth'
import { useLanguage } from '@/hooks/useLanguage'
import { ROUTES } from '@/lib/constants'

export function MenuCompte() {
  const { t } = useLanguage()
  const { etat, user, deconnecter } = useAuth()
  const [ouvert, setOuvert] = useState(false)
  const boite = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!ouvert) return
    const clic = (e: PointerEvent) => { if (!boite.current?.contains(e.target as Node)) setOuvert(false) }
    const touche = (e: KeyboardEvent) => { if (e.key === 'Escape') setOuvert(false) }
    document.addEventListener('pointerdown', clic)
    document.addEventListener('keydown', touche)
    return () => { document.removeEventListener('pointerdown', clic); document.removeEventListener('keydown', touche) }
  }, [ouvert])

  if (etat === 'attente' || etat === 'injoignable') return <span className="compte-place" />
  if (etat === 'anonyme') return <Link href={ROUTES.LOGIN} className="compte-lien"><Icon name="user" size={20} /><span>{t('compte.connexion')}</span></Link>

  return (
    <div className="compte" ref={boite}>
      <button type="button" className="compte-bouton" aria-expanded={ouvert} aria-label={t('compte.menu')}
        onClick={() => setOuvert((o) => !o)}>
        <Icon name="user" size={22} />
      </button>
      {ouvert && (
        <div className="compte-menu">
          {user && <p>{user.nom_complet || user.username}<span className="discret">{user.email}</span></p>}
          <Link href={ROUTES.PROFILE}>{t('compte.menu')}</Link>
          {user?.role === 'admin' && <Link href={ROUTES.ADMIN}>{t('compte.admin')}</Link>}
          <Link href={ROUTES.CONFIDENTIALITE}>{t('pied.confidentialite')}</Link>
          <button type="button" onClick={() => { setOuvert(false); deconnecter() }}>{t('compte.deconnexion')}</button>
        </div>
      )}
    </div>
  )
}
