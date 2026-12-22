'use client'

import { Symbole } from '@/components/carte/Symbole'
import { Injoignable } from '@/components/ui/Attente'
import { Icon } from '@/components/ui/Icon'
import { useAdminUsers, useSignalements } from '@/hooks/useAdmin'
import { useStats } from '@/hooks/useBornes'
import { useLanguage } from '@/hooks/useLanguage'
import { COULEURS_ETAT } from '@/lib/constants'
import type { StatutBorne } from '@/lib/types'
import { Chiffre, EnTete } from './AdminUI'
import { useNavAdmin } from './adminUtils'

const ETATS: StatutBorne[] = ['inconnu', 'actif', 'degrade', 'detruit']
const COULEURS_ORDRE = ['var(--rgnc-foret-900)', 'var(--rgnc-foret-500)', 'var(--rgnc-foret-300)']

export function SectionEnsemble() {
  const { t, lang } = useLanguage()
  const { aller } = useNavAdmin()
  const stats = useStats()
  const sigs = useSignalements()
  const attente = useAdminUsers({ email_verifie: false })
  const n = (v: number) => v.toLocaleString(lang)
  const date = (d: string) => new Date(d).toLocaleDateString(lang)

  const s = stats.data
  const parEtat = (e: StatutBorne) => s?.par_statut.find((x) => x.statut === e)?.nb ?? 0
  const regions = [...(s?.par_region ?? [])].sort((a, b) => b.nb - a.nb)
  const max = regions[0]?.nb || 1
  const total = s?.total_points ?? 0
  const ordres = ([1, 2, 3] as const).map((o) => ({ o, nb: s?.par_ordre.find((x) => Number(x.ordre) === o)?.nb ?? 0 }))
  // Le plus ancien d'abord : c'est celui qui attend depuis le plus longtemps.
  const aTraiter = (sigs.data?.results ?? [])
    .filter((x) => x.statut_traitement === 'en_attente')
    .sort((a, b) => a.date_signalement.localeCompare(b.date_signalement))
  const nonConfirmes = attente.data?.count ?? 0

  return (
    <>
      <EnTete titre={t('admin.nav.ensemble')} sousTitre={t('admin.ensemble.sous_titre')}>
        <button type="button" className="bouton" onClick={() => aller({ section: 'bornes', nouvelle: true })}>
          <Icon name="plus" size={18} />{t('admin.bornes.ajouter')}
        </button>
      </EnTete>

      <div className="admin-contenu">
        {stats.isError ? (
          <Injoignable titre={t('admin.ensemble.erreur')} onReessayer={() => stats.refetch()} />
        ) : (
          <>
            <div className="admin-chiffres">
              <Chiffre libelle={t('admin.ensemble.publiees')} valeur={s ? n(total) : null} />
              <Chiffre libelle={t('admin.ensemble.jamais')} valeur={s ? n(parEtat('inconnu')) : null}
                aide={s && total ? t('admin.ensemble.part', { p: Math.round((parEtat('inconnu') / total) * 100) }) : undefined} />
              <Chiffre libelle={t('admin.ensemble.a_traiter')} valeur={sigs.data ? n(aTraiter.length) : null}
                alerte={aTraiter.length > 0} aide={aTraiter.length > 0 ? t('admin.ensemble.voir') : undefined}
                onClick={() => aller({ section: 'signalements' })} />
              <Chiffre libelle={t('admin.ensemble.telechargees')} valeur={s ? n(s.nb_telechargements) : null} />
            </div>

            <div className="admin-grille">
              <section className="admin-carte">
                <h2>{t('admin.ensemble.regions')}</h2>
                {!s ? <div className="os os-bloc" /> : (
                  <ul className="admin-barres">
                    {regions.map((r) => (
                      <li key={r.region__code ?? 'aucune'}>
                        <span>{r.region__nom ?? t('admin.ensemble.sans_region')}</span>
                        <span className="admin-barre"><span style={{ width: `${(r.nb / max) * 100}%` }} /></span>
                        <b>{n(r.nb)}</b>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <div className="admin-colonne">
                <section className="admin-carte">
                  <h2>{t('admin.ensemble.taches')}</h2>
                  {aTraiter.length === 0 && nonConfirmes === 0 && <p className="discret">{t('admin.ensemble.rien')}</p>}
                  <ul className="admin-taches">
                    {aTraiter.slice(0, 3).map((x) => (
                      <li key={x.id}>
                        <button type="button" onClick={() => aller({ section: 'signalements', signalement: x.id })}>
                          <Icon name="triangle-alert" size={18} />
                          <span><b>{x.point_matricule} · {x.type_label}</b><small>{date(x.date_signalement)}</small></span>
                          <Icon name="chevron-right" size={18} />
                        </button>
                      </li>
                    ))}
                    {aTraiter.length > 3 && (
                      <li><button type="button" className="lien" onClick={() => aller({ section: 'signalements' })}>
                        {t('admin.ensemble.autres', { n: aTraiter.length - 3 })}
                      </button></li>
                    )}
                    {nonConfirmes > 0 && (
                      <li>
                        <button type="button" onClick={() => aller({ section: 'utilisateurs', comptes: 'attente' })}>
                          <Icon name="user" size={18} />
                          <span><b>{t('admin.ensemble.non_confirmes', { n: nonConfirmes })}</b><small>{t('admin.ensemble.non_confirmes.aide')}</small></span>
                          <Icon name="chevron-right" size={18} />
                        </button>
                      </li>
                    )}
                  </ul>
                </section>

                <section className="admin-carte">
                  <h2>{t('admin.ensemble.ordres')}</h2>
                  <div className="admin-empile" aria-hidden="true">
                    {ordres.map(({ o, nb }) => <span key={o} style={{ flexGrow: nb, background: COULEURS_ORDRE[o - 1] }} />)}
                  </div>
                  <ul className="admin-legende">
                    {ordres.map(({ o, nb }) => (
                      <li key={o}><Symbole ordre={o} etat="actif" taille={16} />{t(`admin.ordre.${o}`)}<b>{s ? n(nb) : '…'}</b></li>
                    ))}
                  </ul>
                </section>

                <section className="admin-carte">
                  <h2>{t('admin.ensemble.etats')}</h2>
                  <ul className="admin-legende">
                    {ETATS.map((e) => (
                      <li key={e}><i style={{ background: COULEURS_ETAT[e] }} />{t(`admin.statut.${e}`)}<b>{s ? n(parEtat(e)) : '…'}</b></li>
                    ))}
                  </ul>
                </section>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  )
}
