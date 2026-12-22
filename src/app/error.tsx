'use client'

import Link from 'next/link'
import { Injoignable } from '@/components/ui/Attente'
import { useLanguage } from '@/hooks/useLanguage'
import { ROUTES } from '@/lib/constants'

/** Une page a échoué : on le dit, et on propose de réessayer. */
export default function Erreur({ reset }: { error: Error; reset: () => void }) {
  const { t } = useLanguage()
  return (
    <Injoignable enPage titre={t('attente.erreur')} texte={t('attente.erreur.texte')} onReessayer={reset}>
      <Link href={ROUTES.MAP} className="lien">{t('app.retour_carte')}</Link>
    </Injoignable>
  )
}
