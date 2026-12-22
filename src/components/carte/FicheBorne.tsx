'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Squelette } from '@/components/ui/Attente'
import { Icon } from '@/components/ui/Icon'
import { useAuth } from '@/hooks/useAuth'
import { useDetailBorne, useHistorique } from '@/hooks/useBornes'
import { useLanguage } from '@/hooks/useLanguage'
import { authApi, messageErreur, pointApi } from '@/lib/api'
import { cap, distance, distanceLisible, nomProjet, type Borne } from '@/lib/bornes'
import { copierTexte } from '@/lib/clipboard'
import { lienAvecRetour, ROUTES } from '@/lib/constants'
import type { PositionGeo } from '@/lib/coordonnees'
import type { PointGeodesiqueDetail } from '@/lib/types'
import { ChoixItineraire, Guidage } from './AllerVers'
import type { PositionGps } from './Carte'
import type { Trajet } from '@/hooks/useItineraire'
import type { Mode } from '@/lib/routage'
import { Signaler } from './Signaler'
import { Symbole } from './Symbole'

type Dire = (message: string, erreur?: boolean) => void

function Valeur({ nom, children, discrete }: { nom: string; children: React.ReactNode; discrete?: boolean }) {
  return <div className="valeur" data-discrete={discrete || undefined}><dt>{nom}</dt><dd>{children}</dd></div>
}

function BlocCoordonnees({ titre, valeurs, onCopier }: {
  titre: string; valeurs: [string, string, boolean?][]; onCopier: () => void
}) {
  const { t } = useLanguage()
  return (
    <section className="coordonnees">
      <div className="coordonnees-tete">
        <h3>{titre}</h3>
        <button type="button" className="bouton-copier" onClick={onCopier} aria-label={`${t('borne.copier')} : ${titre}`}>
          <Icon name="copy" size={16} />{t('borne.copier')}
        </button>
      </div>
      <dl>{valeurs.map(([n, v, d]) => <Valeur key={n} nom={n} discrete={d}>{v}</Valeur>)}</dl>
    </section>
  )
}

function Historique({ id }: { id: number }) {
  const { t, lang } = useLanguage()
  const { data = [] } = useHistorique(id, true)
  if (data.length === 0) return null
  return (
    <>
      <h4>{t('borne.historique')}</h4>
      <ul className="historique">
        {data.map((h) => (
          <li key={h.id}>
            {new Date(h.date).toLocaleDateString(lang)} : {t(`etat.${h.statut}`)}{h.notes && `. ${h.notes}`}
          </li>
        ))}
      </ul>
    </>
  )
}

function Detail({ d, dire }: { d: PointGeodesiqueDetail; dire: Dire }) {
  const { t, lang } = useLanguage()
  const [plus, setPlus] = useState(false)
  const metres = (v: number | null) =>
    v == null ? t('borne.non_renseigne') : `${v.toLocaleString(lang, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} m`

  // Copie en point décimal, sans espace : prête à coller dans un logiciel.
  const copier = async (titre: string, lignes: string[]) => {
    const ok = await copierTexte([`${d.matricule} (${nomProjet(d.code_projet)})`, ...lignes].join('\n'))
    dire(ok ? t('borne.valeurs_copiees', { quoi: titre }) : t('borne.copie_impossible'), !ok)
  }
  // La zone manque pour la plupart des bornes : « UTM » seul plutôt que « zone » vide.
  const utm = d.zone_utm ? t('borne.utm', { zone: d.zone_utm.replace(/(\d)([NS])$/, '$1 $2') }) : 'UTM'
  const geo = t('borne.geo', { sys: (d.systeme_reference || 'ITRF 2008').replace(/ époque (.+)$/, ' ($1)') })

  return (
    <>
      {d.easting_utm != null && d.northing_utm != null && (
        <BlocCoordonnees titre={utm}
          valeurs={[
            [t('borne.est'), metres(d.easting_utm)], [t('borne.nord'), metres(d.northing_utm)],
            [t('borne.altitude'), metres(d.altitude_ngac), d.altitude_ngac == null],
          ]}
          onCopier={() => copier(utm, [
            `E ${d.easting_utm!.toFixed(3)}`, `N ${d.northing_utm!.toFixed(3)}`, `UTM ${d.zone_utm}`,
            ...(d.altitude_ngac != null ? [`H NGAC ${d.altitude_ngac.toFixed(3)}`] : []),
          ])} />
      )}
      <BlocCoordonnees titre={geo}
        valeurs={[[t('borne.lat'), d.latitude_dms], [t('borne.lon'), d.longitude_dms]]}
        onCopier={() => copier(geo, [
          `${d.latitude_dd.toFixed(8)}, ${d.longitude_dd.toFixed(8)}`, `${d.latitude_dms} ${d.longitude_dms}`,
        ])} />
      {(d.easting_utm == null || d.northing_utm == null) && (
        <dl className="valeurs-seules"><Valeur nom={t('borne.altitude')}>{metres(d.altitude_ngac)}</Valeur></dl>
      )}

      {d.description_acces && <section className="texte-terrain"><h3>{t('borne.acces')}</h3><p>{d.description_acces}</p></section>}
      {d.description_borne && <section className="texte-terrain"><h3>{t('borne.description')}</h3><p>{d.description_borne}</p></section>}
      {d.photo_url && (
        <a href={d.photo_url} target="_blank" rel="noopener noreferrer" className="fiche-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={d.photo_url} alt={t('borne.photo', { m: d.matricule })} loading="lazy" />
        </a>
      )}

      <details className="fiche-plus" onToggle={(e) => setPlus(e.currentTarget.open)}>
        <summary>{t('borne.plus')}</summary>
        <dl className="valeurs-seules">
          <Valeur nom={t('borne.localite')}>{d.localite || t('borne.non_renseigne')}</Valeur>
          <Valeur nom={t('borne.ell')}>{metres(d.altitude_ellipsoidale)}</Valeur>
          <Valeur nom={t('borne.ondulation')}>{metres(d.ondulation_geoidale)}</Valeur>
          <Valeur nom={t('borne.systeme')}>{d.systeme_reference}</Valeur>
          <Valeur nom={t('borne.reseau')}>{d.reseau_label}</Valeur>
        </dl>
        {plus && <Historique id={d.id} />}
      </details>
    </>
  )
}

function ConfirmerEmail({ email, dire }: { email: string; dire: Dire }) {
  const { t } = useLanguage()
  const [envoi, setEnvoi] = useState(false)
  const renvoyer = async () => {
    setEnvoi(true)
    try { dire(await authApi.renvoyerConfirmation()) }
    catch (e) { dire(messageErreur(e, t('app.erreur')), true) }
    finally { setEnvoi(false) }
  }
  return (
    <div className="encart">
      <h3>{t('conf.titre')}</h3>
      <p>{t('conf.texte', { email })}</p>
      <button type="button" className="bouton" onClick={renvoyer} disabled={envoi}>{t('conf.renvoyer')}</button>
    </div>
  )
}

/** Ce que l'on sait vraiment de l'état : jamais « bon état » par défaut. */
function Etat({ borne, d, peutSignaler }: { borne: Borne; d?: PointGeodesiqueDetail; peutSignaler: boolean }) {
  const { t, lang } = useLanguage()
  const date = d?.date_verification ?? borne.verifiee
  const inconnu = borne.etat === 'inconnu'
  return (
    <div className="etat" data-etat={borne.etat}>
      <Symbole ordre={3} etat={borne.etat} taille={18} />
      <div>
        <b>{inconnu ? t('etat.titre_inconnu') : t(`etat.${borne.etat}`)}</b>
        <p>
          {inconnu
            ? t(peutSignaler ? 'etat.aide_inconnu' : 'etat.aide_inconnu_court')
            : date ? t('borne.verifiee_le', { date: new Date(date).toLocaleDateString(lang) }) : t('borne.jamais_vue')}
        </p>
      </div>
    </div>
  )
}

export function FicheBorne({ borne, onFermer, dire, depuis, guidage, gps, onGuider, trajet, mode, onMode }: {
  borne: Borne; onFermer: () => void; dire: Dire; depuis: PositionGeo | null
  /** Guidage en direct vers cette borne, mené par la page (GPS suivi, itinéraire sur la carte). */
  guidage: boolean; gps: PositionGps | null; onGuider: (actif: boolean) => void
  trajet: Trajet; mode: Mode; onMode: (m: Mode) => void
}) {
  const { t, lang } = useLanguage()
  const etatSession = useAuth((s) => s.etat)
  const user = useAuth((s) => s.user)
  const connecte = etatSession === 'connecte'
  const { data: d, isLoading, isError, refetch } = useDetailBorne(borne.id)
  const [telechargement, setTelechargement] = useState(false)
  const [signale, setSignale] = useState(false)
  const [aller, setAller] = useState(false)
  const titre = useRef<HTMLHeadingElement>(null)

  // Le lecteur d'écran et le clavier suivent l'ouverture de la fiche.
  useEffect(() => { titre.current?.focus({ preventScroll: true }) }, [borne.id])

  const peutTelecharger = connecte && !!user?.peut_telecharger
  const retour = `${ROUTES.MAP}?point=${borne.id}`
  const projet = nomProjet(borne.projet)
  const lat = d?.latitude_dd ?? borne.lat
  const lon = d?.longitude_dd ?? borne.lon
  const lieu = [borne.nom !== borne.matricule && borne.nom, borne.commune, borne.departement, borne.region]
    .filter(Boolean).join(' · ')

  const telecharger = async () => {
    setTelechargement(true)
    try {
      const nom = [borne.matricule, borne.projet].filter(Boolean).join('_').replace(/[^\w-]+/g, '_')
      await pointApi.telecharger(borne.id, `Fiche_${nom}.pdf`)
      dire(t('borne.telechargee'))
    } catch (e) {
      dire(messageErreur(e, t('app.erreur')), true)
    } finally {
      setTelechargement(false)
    }
  }

  const partager = async () => {
    const url = `${window.location.origin}${retour}`
    if (navigator.share) {
      try { await navigator.share({ title: `${borne.matricule}, ${projet}`, url }) } catch { /* partage annulé */ }
      return
    }
    const ok = await copierTexte(url)
    dire(t(ok ? 'borne.lien_copie' : 'borne.copie_impossible'), !ok)
  }

  const yAller = (
    <button type="button" className="bouton bouton-clair" aria-pressed={guidage} onClick={() => setAller(true)}>
      <Icon name="navigate" size={18} />{t('borne.y_aller')}
    </button>
  )
  const boutonPartager = (
    <button type="button" className="bouton bouton-clair" onClick={partager}>
      <Icon name="share" size={18} />{t('borne.partager')}
    </button>
  )

  return (
    <article className="fiche">
      <button type="button" className="lien lien-retour" onClick={onFermer}>
        <Icon name="arrow-left" size={18} />{t('borne.retour')}
      </button>

      <header className="fiche-tete">
        <p className="fiche-ordre"><Symbole ordre={borne.ordre} etat="inconnu" taille={14} />{t(`ordre.${borne.ordre}` as 'ordre.1')}</p>
        <div className="fiche-titre">
          <div>
            <h2 ref={titre} tabIndex={-1}>{borne.matricule}</h2>
            {projet && <p className="fiche-projet">{t('borne.projet')} {projet}</p>}
            {lieu && <p className="fiche-lieu">{lieu}</p>}
          </div>
          {depuis && (
            <p className="fiche-distance">
              <b>{distanceLisible(distance(depuis, borne), lang)}</b>
              <span>{t(`cap.${cap(depuis, borne)}`)}</span>
            </p>
          )}
        </div>
      </header>

      {guidage && <Guidage borne={{ lat, lon }} gps={gps} trajet={trajet} mode={mode} onMode={onMode} onArreter={() => onGuider(false)} />}

      {aller ? (
        <ChoixItineraire borne={borne} position={{ lat, lon }} onAnnuler={() => setAller(false)}
          onGuider={() => { setAller(false); onGuider(true) }} />
      ) : signale ? (
        <Signaler borneId={borne.id} onAnnuler={() => setSignale(false)}
          onFini={() => { setSignale(false); dire(t('sig.merci')) }} />
      ) : (
        <>
          <Etat borne={borne} d={d} peutSignaler={peutTelecharger} />

          {etatSession === 'anonyme' && (
            <>
              <div className="position-approchee">
                <span>{t('borne.approx')}</span>
                <b>{borne.lat.toFixed(4)}° · {borne.lon.toFixed(4)}°</b>
              </div>
              <div className="fiche-actions-trio fiche-actions-duo">{yAller}{boutonPartager}</div>
              <div className="encart encart-compte">
                <Icon name="lock" size={20} />
                <h3>{t('borne.compte_titre')}</h3>
                <p>{t('borne.compte')}</p>
                <Link className="bouton bouton-large" href={lienAvecRetour(ROUTES.LOGIN, retour)}>{t('compte.connexion')}</Link>
                <Link className="bouton bouton-clair bouton-large" href={lienAvecRetour(ROUTES.REGISTER, retour)}>{t('compte.creer')}</Link>
              </div>
            </>
          )}

          {connecte && user && !user.peut_telecharger && (
            <>
              <ConfirmerEmail email={user.email} dire={dire} />
              <div className="fiche-actions-trio fiche-actions-duo">{yAller}{boutonPartager}</div>
            </>
          )}

          {peutTelecharger && (
            <div className="fiche-actions">
              <button type="button" className="bouton bouton-large" onClick={telecharger}
                disabled={telechargement || (d && !d.a_fiche_pdf)}>
                <Icon name="download" size={20} />
                {d && !d.a_fiche_pdf ? t('borne.sans_fiche') : t(telechargement ? 'borne.telechargement' : 'borne.telecharger')}
              </button>
              <div className="fiche-actions-trio">
                {yAller}
                {boutonPartager}
                <button type="button" className="bouton bouton-clair" onClick={() => setSignale(true)}>
                  <Icon name="flag" size={18} />{t('borne.signaler')}
                </button>
              </div>
            </div>
          )}

          {connecte && isLoading && <Squelette lignes={3} />}
          {connecte && isError && (
            <p className="message message-erreur" role="alert">
              {t('borne.erreur')} <button type="button" className="lien" onClick={() => refetch()}>{t('app.reessayer')}</button>
            </p>
          )}
          {d && <Detail d={d} dire={dire} />}
        </>
      )}
    </article>
  )
}
