'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Injoignable, Squelette } from '@/components/ui/Attente'
import { Icon } from '@/components/ui/Icon'
import { useSignalements, useUpdateSignalement } from '@/hooks/useAdmin'
import { useLanguage } from '@/hooks/useLanguage'
import { messageErreur } from '@/lib/api'
import { ROUTES } from '@/lib/constants'
import type { Signalement, StatutBorne, StatutTraitement, TypeSignalement } from '@/lib/types'
import { EnTete } from './AdminUI'
import { useNavAdmin } from './adminUtils'

const ONGLETS: StatutTraitement[] = ['en_attente', 'en_verification', 'resolu', 'rejete']

// État de borne proposé à la résolution ; l'administrateur peut le changer.
const ETAT_PROPOSE: Record<TypeSignalement, StatutBorne | ''> = {
  bon_etat: 'actif',
  destruction: 'detruit',
  // Introuvable ne prouve pas la destruction : l'administrateur décide.
  introuvable: '',
  degradation: 'degrade',
  deplacement: 'degrade',
  inaccessible: '',
  autre: '',
}

export function SectionSignalements({ initial }: { initial?: number }) {
  const { t, lang } = useLanguage()
  const { data, isPending, isError, refetch } = useSignalements()
  const tous = data?.results ?? []
  const [onglet, setOnglet] = useState<StatutTraitement>('en_attente')
  // Ouvert explicitement : sur téléphone, c'est lui qui remplace la liste.
  const [ouvert, setOuvert] = useState<number | null>(initial ?? null)

  // Signalement demandé depuis la vue d'ensemble : son onglet s'ouvre.
  const [place, setPlace] = useState(false)
  if (!place && initial != null && data) {
    setPlace(true)
    const s = data.results.find((x) => x.id === initial)
    if (s) setOnglet(s.statut_traitement)
  }

  const liste = tous.filter((s) => s.statut_traitement === onglet)
    .sort((a, b) => (onglet === 'en_attente' ? 1 : -1) * a.date_signalement.localeCompare(b.date_signalement))
  const affiche = liste.find((s) => s.id === ouvert) ?? liste[0] ?? null
  const nb = (s: StatutTraitement) => tous.filter((x) => x.statut_traitement === s).length
  const date = (d: string) => new Date(d).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <>
      <EnTete titre={t('admin.nav.signalements')}
        sousTitre={data ? t('admin.sig.resume', { n: nb('en_attente'), total: data.count }) : undefined} />

      <div className="admin-contenu">
        {isError && !data ? <Injoignable titre={t('admin.sig.erreur')} onReessayer={() => refetch()} /> : (
          <div className="admin-signalements" data-detail={ouvert !== null && affiche?.id === ouvert}>
            <section className="admin-sig-liste" aria-label={t('admin.nav.signalements')}>
              <div className="admin-onglets-statut" role="group" aria-label={t('admin.sig.statut')}>
                {ONGLETS.map((o) => (
                  <button key={o} type="button" aria-pressed={onglet === o} onClick={() => { setOnglet(o); setOuvert(null) }}>
                    {t(`admin.sig.onglet.${o}`)}<span>{data ? nb(o) : '…'}</span>
                  </button>
                ))}
              </div>
              {isPending ? <Squelette lignes={4} /> : liste.length === 0 ? (
                <p className="admin-vide">{t(`admin.sig.vide.${onglet}`)}</p>
              ) : (
                <ul>
                  {liste.map((s) => (
                    <li key={s.id}>
                      <button type="button" className="admin-sig-carte" aria-current={affiche?.id === s.id ? 'true' : undefined}
                        onClick={() => setOuvert(s.id)}>
                        <span className="admin-sig-haut"><b>{s.point_matricule}</b><span className="etiquette" data-type={s.type_signalement}>{s.type_label}</span></span>
                        {s.description && <span className="admin-sig-extrait">{s.description}</span>}
                        <small>{[s.reporter_nom, date(s.date_signalement)].filter(Boolean).join(' · ')}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {affiche ? <Detail key={affiche.id} s={affiche} onRetour={() => setOuvert(null)} /> : (
              !isPending && <div className="admin-sig-detail admin-sig-detail-vide"><p className="discret">{t('admin.sig.choisir')}</p></div>
            )}
          </div>
        )}
      </div>
    </>
  )
}

function Detail({ s, onRetour }: { s: Signalement; onRetour: () => void }) {
  const { t, lang } = useLanguage()
  const { dire } = useNavAdmin()
  const maj = useUpdateSignalement()
  const [etat, setEtat] = useState<StatutBorne | ''>(ETAT_PROPOSE[s.type_signalement] ?? '')
  const date = (d: string) => new Date(d).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' })

  const passer = async (statut: StatutTraitement, statutBorne?: StatutBorne) => {
    try {
      await maj.mutateAsync({ id: s.id, data: { statut_traitement: statut, statut_borne: statutBorne } })
      dire(t(`admin.sig.fait.${statut}` as 'admin.sig.fait.resolu', { n: s.id }), 'success')
    } catch (e) {
      dire(messageErreur(e, t('admin.sig.erreur_maj')), 'danger')
    }
  }

  return (
    <article className="admin-sig-detail" aria-labelledby={`sig-${s.id}`}>
      <button type="button" className="lien admin-retour" onClick={onRetour}><Icon name="arrow-left" size={18} />{t('admin.nav.signalements')}</button>
      <p className="discret">{t('admin.sig.numero', { n: s.id, date: date(s.date_signalement) })}</p>
      <h2 id={`sig-${s.id}`}>{s.point_matricule} · {s.type_label}</h2>
      <Link href={`${ROUTES.MAP}?point=${s.point}`} className="bouton bouton-clair admin-voir"><Icon name="map" size={18} />{t('admin.sig.voir_carte')}</Link>

      <section className="admin-carte">
        <h3>{t('admin.sig.constate')}</h3>
        <p className="admin-sig-texte">{s.description || t('admin.sig.sans_description')}</p>
        <dl>
          <dt>{t('admin.sig.par')}</dt><dd>{s.reporter_nom || t('admin.sig.anonyme')}</dd>
          <dt>{t('admin.sig.statut')}</dt><dd>{s.statut_traitement_label}</dd>
          {s.date_traitement && <><dt>{t('admin.sig.traite_le')}</dt><dd>{date(s.date_traitement)}</dd></>}
        </dl>
      </section>

      {s.photo && (
        <a href={s.photo} target="_blank" rel="noopener noreferrer" className="admin-sig-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={s.photo} alt={t('admin.sig.photo')} />
        </a>
      )}

      <div className="admin-sig-actions">
        {s.statut_traitement === 'en_attente' && (
          <>
            <button type="button" className="bouton" disabled={maj.isPending} onClick={() => passer('en_verification')}>{t('admin.sig.prendre')}</button>
            <button type="button" className="bouton bouton-clair admin-danger" disabled={maj.isPending} onClick={() => passer('rejete')}>{t('admin.sig.rejeter')}</button>
          </>
        )}
        {s.statut_traitement === 'en_verification' && (
          <>
            <div className="champ">
              <label htmlFor={`etat-${s.id}`}>{t('admin.sig.etat_apres')}</label>
              <select id={`etat-${s.id}`} value={etat} onChange={(e) => setEtat(e.target.value as StatutBorne | '')}>
                <option value="">{t('admin.sig.borne_inchangee')}</option>
                {(['actif', 'degrade', 'detruit', 'inconnu'] as const).map((e) => <option key={e} value={e}>{t(`admin.statut.${e}`)}</option>)}
              </select>
            </div>
            <button type="button" className="bouton" disabled={maj.isPending} onClick={() => passer('resolu', etat || undefined)}>{t('admin.sig.resoudre')}</button>
            <button type="button" className="bouton bouton-clair admin-danger" disabled={maj.isPending} onClick={() => passer('rejete')}>{t('admin.sig.rejeter')}</button>
          </>
        )}
        {(s.statut_traitement === 'resolu' || s.statut_traitement === 'rejete') && (
          <p className="discret">{t('admin.sig.clos')}{s.notes_admin && ` — ${s.notes_admin}`}</p>
        )}
      </div>
    </article>
  )
}
