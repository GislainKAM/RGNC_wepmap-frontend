'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChampMotDePasse, Message, PageCompte } from '@/components/compte/PageCompte'
import { useAuth } from '@/hooks/useAuth'
import { useEnvoi } from '@/hooks/useEnvoi'
import { useLanguage } from '@/hooks/useLanguage'
import { authApi } from '@/lib/api'
import { ROUTES } from '@/lib/constants'
import { lireLien } from '@/lib/lien'

export default function Page() {
  const { t } = useLanguage()
  const router = useRouter()
  const charger = useAuth((s) => s.charger)
  const { attente, erreur, envoyer } = useEnvoi(t('app.erreur'))
  const lu = useRef(false)
  const [lien, setLien] = useState<Record<string, string> | null>(null)
  const incomplet = lien !== null && (!lien.uid || !lien.jeton)

  useEffect(() => {
    // La lecture efface le lien de l'adresse : une seule fois.
    if (lu.current) return
    lu.current = true
    setLien(lireLien('uid', 'jeton'))
  }, [])

  return (
    <PageCompte titre={t('reinit.titre')}>
      {incomplet ? <Message>{t('reinit.incomplet')}</Message> : (
        <form onSubmit={envoyer(async (d) => {
          await authApi.reinitialiser({ uid: lien!.uid, jeton: lien!.jeton, mot_de_passe: d.mot_de_passe })
          await charger()
          router.replace(ROUTES.MAP)
        })}>
          <ChampMotDePasse name="mot_de_passe" libelle={t('profil.mdp.nouveau')} nouveau autoFocus />
          <Message>{erreur}</Message>
          <button className="bouton bouton-large" disabled={attente || !lien}>{t('reinit.enregistrer')}</button>
        </form>
      )}
      {(incomplet || erreur) && <p><Link href={ROUTES.FORGOT}>{t('oublie.envoyer')}</Link></p>}
    </PageCompte>
  )
}
