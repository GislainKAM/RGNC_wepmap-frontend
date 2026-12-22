'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Champ, ChampMotDePasse, Message, PageCompte } from '@/components/compte/PageCompte'
import { Injoignable, Squelette } from '@/components/ui/Attente'
import { useAuth } from '@/hooks/useAuth'
import { useEnvoi } from '@/hooks/useEnvoi'
import { useLanguage } from '@/hooks/useLanguage'
import { authApi, profilApi } from '@/lib/api'
import { lienAvecRetour, ROUTES } from '@/lib/constants'

export default function PageProfil() {
  const { t } = useLanguage()
  const router = useRouter()
  const { etat, user, charger, modifier, oublier } = useAuth()
  const infos = useEnvoi(t('app.erreur'))
  const mdp = useEnvoi(t('app.erreur'))
  const suppression = useEnvoi(t('app.erreur'))
  const confirmation = useEnvoi(t('app.erreur'))
  const [okInfos, setOkInfos] = useState(false)
  const [okMdp, setOkMdp] = useState(false)
  const [renvoye, setRenvoye] = useState('')
  const [supprime, setSupprime] = useState(false)

  useEffect(() => {
    if (etat === 'anonyme' && !supprime) router.replace(lienAvecRetour(ROUTES.LOGIN, ROUTES.PROFILE))
  }, [etat, supprime, router])

  if (supprime) return <PageCompte titre={t('profil.supprime')} simple>{null}</PageCompte>
  if (etat === 'injoignable') return <PageCompte titre={t('compte.menu')} simple><Injoignable onReessayer={charger} /></PageCompte>
  if (!user) return <PageCompte titre={t('compte.menu')} simple><Squelette lignes={4} /></PageCompte>

  return (
    <PageCompte titre={t('compte.menu')} simple>
      <section>
        <h2>{t('compte.email')}</h2>
        <p>{user.email}</p>
        {user.email_verifie ? <p className="discret">{t('profil.email.confirme')}</p> : (
          <form className="encart" onSubmit={confirmation.envoyer(async () => setRenvoye(await authApi.renvoyerConfirmation()))}>
            <p><b>{t('conf.titre')}</b></p>
            <Message ok>{renvoye}</Message>
            <Message>{confirmation.erreur}</Message>
            <button className="bouton" disabled={confirmation.attente}>{t('conf.renvoyer')}</button>
          </form>
        )}
      </section>

      <section>
        <h2>{t('profil.infos')}</h2>
        <form onChange={() => setOkInfos(false)} onSubmit={infos.envoyer(async (d) => { await modifier(d); setOkInfos(true) })}>
          <div className="deux-champs">
            <Champ name="first_name" libelle={t('compte.prenom')} defaultValue={user.first_name} autoComplete="given-name" />
            <Champ name="last_name" libelle={t('compte.nom')} defaultValue={user.last_name} autoComplete="family-name" />
          </div>
          <Champ name="organisation" libelle={t('compte.organisation')} defaultValue={user.organisation} facultatif autoComplete="organization" />
          <Message>{infos.erreur}</Message>
          {okInfos && <Message ok>{t('profil.enregistre')}</Message>}
          <button className="bouton" disabled={infos.attente}>{t('profil.enregistrer')}</button>
        </form>
      </section>

      <details>
        <summary>{t('profil.mdp')}</summary>
        <form onSubmit={mdp.envoyer(async (d) => {
          setOkMdp(false)
          await authApi.changerMotDePasse({ actuel: d.actuel, nouveau: d.nouveau })
          setOkMdp(true)
        })}>
          <ChampMotDePasse name="actuel" libelle={t('profil.mdp.actuel')} />
          <ChampMotDePasse name="nouveau" libelle={t('profil.mdp.nouveau')} nouveau />
          <Message>{mdp.erreur}</Message>
          {okMdp && <Message ok>{t('profil.mdp.ok')}</Message>}
          <button className="bouton" disabled={mdp.attente}>{t('profil.enregistrer')}</button>
        </form>
      </details>

      {user.role !== 'admin' && (
        <details>
          <summary>{t('profil.supprimer')}</summary>
          <form onSubmit={suppression.envoyer(async (d) => {
            await profilApi.supprimer(d.mot_de_passe)
            setSupprime(true)
            oublier()
          })}>
            <p>{t('profil.supprimer.texte')}</p>
            <ChampMotDePasse name="mot_de_passe" />
            <Message>{suppression.erreur}</Message>
            <button className="bouton bouton-danger" disabled={suppression.attente}>{t('profil.supprimer.bouton')}</button>
          </form>
        </details>
      )}
    </PageCompte>
  )
}
