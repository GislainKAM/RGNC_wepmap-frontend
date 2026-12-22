'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Champ, ChampMotDePasse, Message, PageCompte } from '@/components/compte/PageCompte'
import { useEnvoi } from '@/hooks/useEnvoi'
import { useLanguage } from '@/hooks/useLanguage'
import { authApi } from '@/lib/api'
import { lienAvecRetour, retourSur, ROUTES } from '@/lib/constants'

function Inscription() {
  const { t } = useLanguage()
  const retour = retourSur(useSearchParams().get('next'))
  const [email, setEmail] = useState('')
  const [renvoye, setRenvoye] = useState('')
  const { attente, erreur, envoyer } = useEnvoi(t('app.erreur'))

  if (email) {
    return (
      <PageCompte titre={t('inscription.ok.titre')}>
        <p>{t('inscription.ok.texte', { email })}</p>
        <form onSubmit={envoyer(async () => setRenvoye(await authApi.renvoyerConfirmation(email)))}>
          <Message ok>{renvoye}</Message>
          <Message>{erreur}</Message>
          <button className="bouton bouton-clair" disabled={attente || Boolean(renvoye)}>{t('conf.renvoyer')}</button>
        </form>
      </PageCompte>
    )
  }

  return (
    <PageCompte titre={t('compte.creer')}>
      <p>{t('inscription.pourquoi')}</p>
      <form onSubmit={envoyer(async (d) => {
        await authApi.inscription({
          first_name: d.first_name, last_name: d.last_name, email: d.email,
          password: d.password, organisation: d.organisation,
        })
        setEmail(d.email.trim())
      })}>
        <div className="deux-champs">
          <Champ name="first_name" libelle={t('compte.prenom')} autoComplete="given-name" maxLength={150} autoFocus />
          <Champ name="last_name" libelle={t('compte.nom')} autoComplete="family-name" maxLength={150} />
        </div>
        <Champ name="email" type="email" libelle={t('compte.email')} autoComplete="email" />
        <ChampMotDePasse name="password" nouveau />
        <Champ name="organisation" libelle={t('compte.organisation')} autoComplete="organization" facultatif maxLength={200} />
        <Message>{erreur}</Message>
        <button className="bouton bouton-large" disabled={attente}>{t('compte.creer')}</button>
      </form>
      <p>{t('inscription.deja')} <Link href={lienAvecRetour(ROUTES.LOGIN, retour)}>{t('compte.connexion')}</Link></p>
      <p><Link href={ROUTES.CONFIDENTIALITE}>{t('inscription.donnees')}</Link></p>
    </PageCompte>
  )
}

export default function Page() {
  return <Suspense fallback={null}><Inscription /></Suspense>
}
