'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { PageCompte } from '@/components/compte/PageCompte'
import { Progression } from '@/components/ui/Attente'
import { useAuth } from '@/hooks/useAuth'
import { useLanguage } from '@/hooks/useLanguage'
import { authApi } from '@/lib/api'
import { ROUTES } from '@/lib/constants'
import { lireLien } from '@/lib/lien'

export default function Page() {
  const { t } = useLanguage()
  const charger = useAuth((s) => s.charger)
  const [etat, setEtat] = useState<'attente' | 'ok' | 'ko'>('attente')
  const [connecte, setConnecte] = useState(false)
  const lance = useRef(false)

  useEffect(() => {
    // Le lien ne sert qu'une fois : ne jamais l'envoyer deux fois.
    if (lance.current) return
    lance.current = true
    authApi.confirmerEmail(lireLien('jeton').jeton)
      .then(async (r) => { if (r.connecte) await charger(); setConnecte(r.connecte); setEtat('ok') })
      .catch(() => setEtat('ko'))
  }, [charger])

  if (etat === 'attente') return <PageCompte titre={t('verifier.attente')}><Progression /></PageCompte>
  if (etat === 'ko') {
    return (
      <PageCompte titre={t('verifier.ko')}>
        <p>{t('verifier.ko.texte')}</p>
        <Link className="bouton" href={ROUTES.LOGIN}>{t('compte.connexion')}</Link>
      </PageCompte>
    )
  }
  return (
    <PageCompte titre={t('verifier.ok')}>
      <p>{t('verifier.ok.texte')}</p>
      <Link className="bouton" href={connecte ? ROUTES.MAP : ROUTES.LOGIN}>
        {t(connecte ? 'verifier.ouvrir' : 'compte.connexion')}
      </Link>
    </PageCompte>
  )
}
