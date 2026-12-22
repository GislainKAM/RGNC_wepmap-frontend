'use client'

import { useState } from 'react'
import { Champ, Message, PageCompte } from '@/components/compte/PageCompte'
import { useEnvoi } from '@/hooks/useEnvoi'
import { useLanguage } from '@/hooks/useLanguage'
import { authApi } from '@/lib/api'

export default function Page() {
  const { t } = useLanguage()
  const [email, setEmail] = useState('')
  const { attente, erreur, envoyer } = useEnvoi(t('app.erreur'))

  if (email) return <PageCompte titre={t('inscription.ok.titre')}><p>{t('oublie.ok', { email })}</p></PageCompte>
  return (
    <PageCompte titre={t('oublie.titre')}>
      <p>{t('oublie.texte')}</p>
      <form onSubmit={envoyer(async (d) => { await authApi.motDePasseOublie(d.email); setEmail(d.email.trim()) })}>
        <Champ name="email" type="email" libelle={t('compte.email')} autoComplete="email" autoFocus />
        <Message>{erreur}</Message>
        <button className="bouton bouton-large" disabled={attente}>{t('oublie.envoyer')}</button>
      </form>
    </PageCompte>
  )
}
