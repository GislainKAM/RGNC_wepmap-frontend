'use client'

import { useDeferredValue, useState } from 'react'
import { Injoignable, Squelette } from '@/components/ui/Attente'
import { Icon } from '@/components/ui/Icon'
import { useAdminUsers, useRenvoyerConfirmation, useUpdateUser } from '@/hooks/useAdmin'
import { useAuth } from '@/hooks/useAuth'
import { useLanguage } from '@/hooks/useLanguage'
import { messageErreur, utilisateurApi, type ParamsComptes } from '@/lib/api'
import type { UtilisateurAdmin } from '@/lib/types'
import { EnTete, Pagination } from './AdminUI'
import { useNavAdmin, type FiltreComptes } from './adminUtils'

const PAR_PAGE = 25
const PARAMS: Record<FiltreComptes, ParamsComptes> = {
  tous: {},
  attente: { email_verifie: false },
  admin: { role: 'admin' },
}

type Acces = 'ok' | 'attente' | 'suspendu'
const acces = (u: UtilisateurAdmin): Acces => (!u.actif ? 'suspendu' : u.email_verifie ? 'ok' : 'attente')

/** Qui utilise la plateforme. Rien à valider : l'e-mail confirmé suffit. */
export function SectionUtilisateurs({ initial = 'tous' }: { initial?: FiltreComptes }) {
  const { t, lang } = useLanguage()
  const { dire } = useNavAdmin()
  const moi = useAuth((s) => s.user?.id)
  const [filtre, setFiltre] = useState<FiltreComptes>(initial)
  const [saisie, setSaisie] = useState('')
  const search = useDeferredValue(saisie.trim())
  const [page, setPage] = useState(1)
  const { data, isPending, isError, refetch } = useAdminUsers({ ...PARAMS[filtre], search, page })
  // Compteurs des trois listes : petites requêtes, gardées en cache.
  const tous = useAdminUsers({}).data?.count
  const attente = useAdminUsers(PARAMS.attente).data?.count
  const admins = useAdminUsers(PARAMS.admin).data?.count
  const maj = useUpdateUser()
  const renvoi = useRenvoyerConfirmation()

  const comptes = data?.results ?? []
  const date = (d: string | null) => (d ? new Date(d).toLocaleDateString(lang) : t('admin.users.jamais'))

  const modifier = async (u: UtilisateurAdmin, d: Partial<Pick<UtilisateurAdmin, 'role' | 'actif'>>) => {
    if (d.actif === false && !confirm(t('admin.users.confirmer', { nom: u.nom_complet }))) return
    if (d.role === 'admin' && !confirm(t('admin.users.nommer', { nom: u.nom_complet }))) return
    try {
      await maj.mutateAsync({ id: u.id, data: d })
      dire(t('admin.users.modifie', { nom: u.nom_complet }), 'success')
    } catch (e) {
      dire(messageErreur(e, t('admin.users.maj_erreur')), 'danger')
    }
  }
  const renvoyer = async (u: UtilisateurAdmin) => {
    try { dire(await renvoi.mutateAsync(u.id), 'success') } catch (e) { dire(messageErreur(e, t('app.erreur')), 'danger') }
  }
  const exporter = async () => {
    try { await utilisateurApi.exporter() } catch (e) { dire(messageErreur(e, t('app.erreur')), 'danger') }
  }

  const action = (u: UtilisateurAdmin) => {
    if (u.id === moi) return null
    const a = acces(u)
    if (a === 'suspendu') return <button type="button" className="bouton bouton-clair" disabled={maj.isPending} onClick={() => modifier(u, { actif: true })}>{t('admin.users.retablir')}</button>
    if (a === 'attente') return <button type="button" className="bouton bouton-clair" disabled={renvoi.isPending} onClick={() => renvoyer(u)}>{t('admin.users.renvoyer')}</button>
    return <button type="button" className="bouton bouton-clair admin-danger" disabled={maj.isPending} onClick={() => modifier(u, { actif: false })}>{t('admin.users.suspendre')}</button>
  }
  const role = (u: UtilisateurAdmin) => (
    <select value={u.role === 'admin' ? 'admin' : 'geometre'} disabled={u.id === moi || maj.isPending}
      aria-label={t('admin.users.role_de', { nom: u.nom_complet })}
      onChange={(e) => modifier(u, { role: e.target.value as 'admin' | 'geometre' })}>
      <option value="geometre">{t('admin.users.role.geometre')}</option>
      <option value="admin">{t('admin.users.role.admin')}</option>
    </select>
  )
  const pastille = (u: UtilisateurAdmin) => {
    const a = acces(u)
    return <span className="etiquette" data-acces={a}><i />{t(`admin.users.acces.${a}`)}</span>
  }
  const initiales = (u: UtilisateurAdmin) => (u.nom_complet || u.username).split(/\s+/).map((m) => m[0]).join('').slice(0, 2).toUpperCase()

  const FILTRES: { cle: FiltreComptes; libelle: string; n?: number }[] = [
    { cle: 'tous', libelle: t('admin.users.filtre.tous'), n: tous },
    { cle: 'attente', libelle: t('admin.users.acces.attente'), n: attente },
    { cle: 'admin', libelle: t('admin.users.filtre.admins'), n: admins },
  ]

  return (
    <>
      <EnTete titre={t('admin.nav.utilisateurs')}
        sousTitre={tous !== undefined ? t('admin.users.resume', { n: tous, m: attente ?? 0 }) : undefined}>
        <button type="button" className="bouton bouton-clair" onClick={exporter}><Icon name="download" size={18} />{t('admin.users.exporter')}</button>
      </EnTete>

      <div className="admin-contenu">
        <div className="admin-outils" role="search">
          <label className="admin-recherche">
            <span className="hors-ecran">{t('admin.users.chercher')}</span>
            <Icon name="search" size={18} />
            <input type="search" value={saisie} placeholder={t('admin.users.chercher')}
              onChange={(e) => { setSaisie(e.target.value); setPage(1) }} />
          </label>
          <div className="admin-puces" role="group" aria-label={t('admin.users.filtrer')}>
            {FILTRES.map((f) => (
              <button key={f.cle} type="button" aria-pressed={filtre === f.cle} onClick={() => { setFiltre(f.cle); setPage(1) }}>
                {f.libelle}{f.n !== undefined && <span>{f.n.toLocaleString(lang)}</span>}
              </button>
            ))}
          </div>
        </div>

        {isError && !data ? <Injoignable titre={t('admin.users.erreur')} onReessayer={() => refetch()} /> : (
          <div className="admin-carte admin-carte-tableau">
            {isPending ? <Squelette forme="tableau" lignes={6} /> : comptes.length === 0 ? (
              <p className="admin-vide">{t('admin.users.vide')}</p>
            ) : (
              <>
                <table className="admin-tableau tableau-comptes">
                  <thead>
                    <tr>
                      <th>{t('admin.users.col.compte')}</th>
                      <th>{t('admin.users.col.organisme')}</th>
                      <th>{t('admin.users.col.inscrit')}</th>
                      <th>{t('admin.users.col.vu')}</th>
                      <th className="nombre">{t('admin.users.col.fiches')}</th>
                      <th>{t('admin.users.col.acces')}</th>
                      <th>{t('admin.users.col.role')}</th>
                      <th><span className="hors-ecran">{t('admin.actions')}</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {comptes.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <span className="admin-personne">
                            <span className="admin-avatar admin-avatar-clair" aria-hidden="true">{initiales(u)}</span>
                            <span className="tronque"><b>{u.nom_complet || u.username}</b><a href={`mailto:${u.email}`}>{u.email}</a></span>
                          </span>
                        </td>
                        <td className="tronque">{u.organisation || '—'}</td>
                        <td>{date(u.date_inscription)}</td>
                        <td>{date(u.derniere_connexion)}</td>
                        <td className="nombre">{u.nb_telechargements.toLocaleString(lang)}</td>
                        <td>{pastille(u)}</td>
                        <td>{role(u)}</td>
                        <td>{action(u)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <ul className="admin-fiches admin-fiches-comptes">
                  {comptes.map((u) => (
                    <li key={u.id}>
                      <div>
                        <span className="admin-avatar admin-avatar-clair" aria-hidden="true">{initiales(u)}</span>
                        <span>
                          <span className="admin-fiche-titre"><b>{u.nom_complet || u.username}</b></span>
                          <span className="tronque">{u.email}</span>
                          <span className="admin-fiche-bas">{pastille(u)}<small>{t('admin.users.vu_le', { date: date(u.derniere_connexion) })}</small></span>
                        </span>
                      </div>
                      <div className="admin-fiche-actions">{role(u)}{action(u)}</div>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <Pagination libelle={t('admin.nav.comptes')} page={page} parPage={PAR_PAGE} total={data?.count ?? 0} onPage={setPage} />
          </div>
        )}
        <p className="discret">{t('admin.users.note')}</p>
      </div>
    </>
  )
}
