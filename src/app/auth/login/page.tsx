'use client'

import { Suspense } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Champ, ChampMotDePasse, Message, PageCompte } from '@/components/compte/PageCompte'
import { useAuth } from '@/hooks/useAuth'
import { useEnvoi } from '@/hooks/useEnvoi'
import { useLanguage } from '@/hooks/useLanguage'
import { lienAvecRetour, retourSur, ROUTES } from '@/lib/constants'

function Connexion() {
  const { t } = useLanguage()
  const router = useRouter()
  const params = useSearchParams()
  const connecter = useAuth((s) => s.connecter)
  const { attente, erreur, envoyer } = useEnvoi(t('app.erreur'))
  const retour = retourSur(params.get('next'))

  return (
    <PageCompte titre={t('compte.connexion')} intro={t('connexion.intro')}>
      {params.has('expiree') && <Message>{t('connexion.expiree')}</Message>}
      <form onSubmit={envoyer(async (d) => {
        await connecter({ username: d.username.trim(), password: d.password })
        router.replace(retour)
      })}>
        <Champ name="username" libelle={t('compte.email_ou_id')} autoComplete="username" autoCapitalize="none"
          spellCheck={false} autoFocus />
        <div className="connexion-mdp">
          <ChampMotDePasse name="password" />
          <Link href={ROUTES.FORGOT}>{t('connexion.oublie')}</Link>
        </div>
        <Message>{erreur}</Message>
        <button className="bouton bouton-large" disabled={attente}>{t('compte.connexion')}</button>
      </form>
      <p className="connexion-pied">
        {t('connexion.pas_de_compte')} <Link href={lienAvecRetour(ROUTES.REGISTER, retour)}>{t('compte.creer')}</Link>
      </p>
    </PageCompte>
  )
}

// useSearchParams exige une limite Suspense, sans quoi la compilation échoue.
export default function Page() {
  return <Suspense fallback={null}><Connexion /></Suspense>
}
