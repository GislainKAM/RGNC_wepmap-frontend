'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ToastStack } from '@/components/admin/AdminUI'
import { NavAdminContexte, SECTIONS, useToast, type AdminSection, type Cible } from '@/components/admin/adminUtils'
import { SectionBornes } from '@/components/admin/SectionBornes'
import { SectionEnsemble } from '@/components/admin/SectionEnsemble'
import { SectionImport } from '@/components/admin/SectionImport'
import { SectionSignalements } from '@/components/admin/SectionSignalements'
import { SectionUtilisateurs } from '@/components/admin/SectionUtilisateurs'
import { Injoignable, Ouverture } from '@/components/ui/Attente'
import { Icon, type IconName } from '@/components/ui/Icon'
import { useAdminUsers, useSignalements } from '@/hooks/useAdmin'
import { useAuth } from '@/hooks/useAuth'
import { useStats } from '@/hooks/useBornes'
import { useLanguage } from '@/hooks/useLanguage'
import { lienAvecRetour, ROUTES } from '@/lib/constants'

const lireSection = (): AdminSection => {
  const s = new URLSearchParams(window.location.search).get('section') as AdminSection | null
  return s && SECTIONS.includes(s) ? s : 'ensemble'
}

export default function PageAdmin() {
  const { t, lang, basculer } = useLanguage()
  const router = useRouter()
  const { etat, user, charger, deconnecter } = useAuth()
  const estAdmin = user?.role === 'admin'
  const [cible, setCible] = useState<Cible>({ section: 'ensemble' })
  const [menu, setMenu] = useState(false)
  const fermerMenu = useCallback(() => setMenu(false), [])
  const { toasts, push: dire } = useToast()

  // Pas encore connecté : vers la connexion. Connecté sans être administrateur :
  // redemander un mot de passe ne servirait à rien, on revient à la carte.
  useEffect(() => {
    if (etat === 'anonyme') router.replace(lienAvecRetour(ROUTES.LOGIN, ROUTES.ADMIN))
    else if (user && !estAdmin) router.replace(ROUTES.MAP)
  }, [etat, user, estAdmin, router])

  // La section suit l'adresse : un rechargement ou « Précédent » y ramène.
  useEffect(() => {
    const lire = () => setCible({ section: lireSection() })
    lire()
    window.addEventListener('popstate', lire)
    return () => window.removeEventListener('popstate', lire)
  }, [])

  const aller = useCallback((c: Cible) => {
    setCible(c)
    setMenu(false)
    const url = c.section === 'ensemble' ? ROUTES.ADMIN : `${ROUTES.ADMIN}?section=${c.section}`
    if (window.location.pathname + window.location.search !== url) window.history.pushState(null, '', url)
  }, [])

  // Changement de section : le titre reçoit le focus, le lecteur d'écran l'annonce.
  const premier = useRef(true)
  useEffect(() => {
    if (premier.current) { premier.current = false; return }
    document.getElementById('titre-section')?.focus()
  }, [cible.section])

  const { data: stats } = useStats()
  const { data: sigs } = useSignalements({}, estAdmin)
  const { data: comptes } = useAdminUsers({}, estAdmin)

  if (etat === 'injoignable') return <Injoignable enPage onReessayer={charger} />
  if (!user || !estAdmin) return <Ouverture />

  const nom = user.nom_complet || user.username
  const initiales = nom.split(/\s+/).map((m) => m[0]).join('').slice(0, 2).toUpperCase()
  const enAttente = sigs?.results.filter((s) => s.statut_traitement === 'en_attente').length ?? 0
  const n = (v?: number) => (v === undefined ? undefined : v.toLocaleString(lang))
  const sortir = async () => { await deconnecter(); router.replace(ROUTES.MAP) }

  const NAV: { cle: AdminSection; icone: IconName; libelle: string; court: string; compte?: string; badge?: number }[] = [
    { cle: 'ensemble', icone: 'grid', libelle: t('admin.nav.ensemble'), court: t('admin.nav.ensemble.court') },
    { cle: 'bornes', icone: 'map-pin', libelle: t('admin.nav.bornes'), court: t('admin.nav.bornes'), compte: n(stats?.total_points) },
    { cle: 'signalements', icone: 'triangle-alert', libelle: t('admin.nav.signalements'), court: t('admin.nav.signalements'), badge: enAttente },
    { cle: 'import', icone: 'upload', libelle: t('admin.nav.import'), court: t('admin.nav.import') },
    { cle: 'utilisateurs', icone: 'user', libelle: t('admin.nav.utilisateurs'), court: t('admin.nav.comptes'), compte: n(comptes?.count) },
  ]
  const repere = (cle: AdminSection) => (cible.section === cle ? 'page' : undefined)

  return (
    <NavAdminContexte.Provider value={{ aller, ouvrirMenu: () => setMenu(true), initiales, dire }}>
      <div className="admin">
        <a href="#contenu" className="evitement">{t('admin.contenu')}</a>

        <aside className="admin-cote">
          <Link href={ROUTES.MAP} className="admin-marque">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/logo/rgnc-webmap-mark-clair.svg" alt="" width={38} height={38} />
            <span><b>RGNC <em>WebMap</em></b><small>{t('admin.titre')}</small></span>
          </Link>
          <nav className="admin-nav" aria-label={t('admin.titre')}>
            {NAV.map((e) => (
              <button key={e.cle} type="button" className="admin-nav-lien" aria-current={repere(e.cle)} onClick={() => aller({ section: e.cle })}>
                <Icon name={e.icone} size={20} />{e.libelle}
                {e.badge ? <span className="admin-badge" aria-label={t('admin.a_traiter', { n: e.badge })}>{e.badge}</span>
                  : e.compte && <span className="admin-nav-compte">{e.compte}</span>}
              </button>
            ))}
          </nav>
          <div className="admin-cote-pied">
            <Link href={ROUTES.MAP} className="admin-nav-lien"><Icon name="map" size={20} />{t('app.retour_carte')}</Link>
            <div className="admin-moi">
              <span className="admin-avatar" aria-hidden="true">{initiales}</span>
              <span>
                <b>{nom}</b>
                <button type="button" className="admin-sortir" onClick={sortir}>{t('admin.deconnexion')}</button>
              </span>
            </div>
          </div>
        </aside>

        <main id="contenu" className="admin-corps" tabIndex={-1}>
          {cible.section === 'ensemble' && <SectionEnsemble />}
          {cible.section === 'bornes' && <SectionBornes nouvelle={cible.nouvelle} />}
          {cible.section === 'signalements' && <SectionSignalements initial={cible.signalement} />}
          {cible.section === 'import' && <SectionImport />}
          {cible.section === 'utilisateurs' && <SectionUtilisateurs initial={cible.comptes} />}
        </main>

        {/* Téléphone : les sections du quotidien sous le pouce ; l'import est dans le menu du compte. */}
        <nav className="admin-onglets" aria-label={t('admin.titre')}>
          {NAV.filter((e) => e.cle !== 'import').map((e) => (
            <button key={e.cle} type="button" aria-current={repere(e.cle)} onClick={() => aller({ section: e.cle })}>
              <span className="admin-onglet-icone">
                <Icon name={e.icone} size={22} />
                {e.badge ? <span className="admin-badge">{e.badge}</span> : null}
              </span>
              {e.court}
            </button>
          ))}
        </nav>

        {menu && (
          <MenuTelephone nom={nom} email={user.email} onFermer={fermerMenu}>
            <button type="button" onClick={() => aller({ section: 'import' })}><Icon name="upload" size={20} />{t('admin.nav.import')}</button>
            <button type="button" onClick={basculer} lang={lang === 'fr' ? 'en' : 'fr'}><Icon name="globe" size={20} />{t('app.langue')}</button>
            <Link href={ROUTES.MAP}><Icon name="map" size={20} />{t('app.retour_carte')}</Link>
            <button type="button" className="admin-sortir" onClick={sortir}><Icon name="log-out" size={20} />{t('admin.deconnexion')}</button>
          </MenuTelephone>
        )}

        <ToastStack toasts={toasts} />
      </div>
    </NavAdminContexte.Provider>
  )
}

function MenuTelephone({ nom, email, onFermer, children }: {
  nom: string; email: string; onFermer: () => void; children: React.ReactNode
}) {
  const { t } = useLanguage()
  const boite = useRef<HTMLDivElement>(null)
  useEffect(() => {
    boite.current?.querySelector<HTMLElement>('button, a')?.focus()
    const touche = (e: KeyboardEvent) => { if (e.key === 'Escape') onFermer() }
    document.addEventListener('keydown', touche)
    return () => document.removeEventListener('keydown', touche)
  }, [onFermer])
  return (
    <div className="admin-menu-fond" onClick={onFermer}>
      <div ref={boite} className="admin-menu" role="dialog" aria-modal="true" aria-label={t('admin.menu')} onClick={(e) => e.stopPropagation()}>
        <p><b>{nom}</b><span className="discret">{email}</span></p>
        {children}
        <button type="button" className="admin-menu-fermer" onClick={onFermer}>{t('app.fermer')}</button>
      </div>
    </div>
  )
}
