'use client'

import { useEffect, useMemo, useState } from 'react'
import { Icon } from '@/components/ui/Icon'
import { useLanguage } from '@/hooks/useLanguage'
import { azimut, cap, distance, distanceLisible, type Borne } from '@/lib/bornes'
import type { PositionGeo } from '@/lib/coordonnees'
import { applications, systeme } from '@/lib/itineraire'
import { avancement, consigne, dureeLisible, type Mode } from '@/lib/routage'
import type { Trajet } from '@/hooks/useItineraire'
import type { PositionGps } from './Carte'

type EvenementBoussole = DeviceOrientationEvent & { webkitCompassHeading?: number }
type PermissionBoussole = { requestPermission?: () => Promise<'granted' | 'denied'> }

/**
 * Sur iPhone, la boussole demande une autorisation, et seulement pendant un
 * geste de l'utilisateur : d'où cet appel au clic, avant le guidage.
 */
export async function demanderBoussole() {
  const D = (typeof window !== 'undefined' ? window.DeviceOrientationEvent : undefined) as unknown as PermissionBoussole | undefined
  if (typeof D?.requestPermission !== 'function') return
  try { await D.requestPermission() } catch { /* refusée : la flèche garde le nord en haut */ }
}

/** Cap du téléphone en degrés depuis le nord, ou null sans boussole. */
function useBoussole(actif: boolean): number | null {
  const [cap, setCap] = useState<number | null>(null)
  useEffect(() => {
    if (!actif) return
    let dernier = -1000
    const lire = (e: EvenementBoussole) => {
      let degres: number | null = null
      if (typeof e.webkitCompassHeading === 'number') degres = e.webkitCompassHeading
      else if (e.absolute && e.alpha != null) degres = 360 - e.alpha
      if (degres == null) return
      degres = (degres + (screen.orientation?.angle ?? 0) + 360) % 360
      // Soixante mesures par seconde : on ne redessine qu'au-delà de 2°.
      const ecart = Math.abs(((degres - dernier + 540) % 360) - 180)
      if (ecart < 2) return
      dernier = degres
      setCap(degres)
    }
    window.addEventListener('deviceorientationabsolute', lire as EventListener)
    window.addEventListener('deviceorientation', lire as EventListener)
    return () => {
      window.removeEventListener('deviceorientationabsolute', lire as EventListener)
      window.removeEventListener('deviceorientation', lire as EventListener)
      setCap(null)
    }
  }, [actif])
  return cap
}

/** « Y aller » : le guidage dans l'application d'abord, puis les applications de l'appareil. */
export function ChoixItineraire({ borne, position, onGuider, onAnnuler }: {
  borne: Borne; position: PositionGeo; onGuider: () => void; onAnnuler: () => void
}) {
  const { t } = useLanguage()
  const liste = useMemo(
    () => applications(systeme(navigator.userAgent, navigator.maxTouchPoints), position, borne.matricule),
    [position, borne.matricule])

  return (
    <section className="aller" aria-labelledby="aller-titre">
      <h3 id="aller-titre">{t('aller.titre')}</h3>
      <button type="button" className="aller-guidage" autoFocus
        onClick={async () => { await demanderBoussole(); onGuider() }}>
        <Icon name="crosshair" size={22} />
        <span><b>{t('aller.guidage')}</b><span>{t('aller.guidage_aide')}</span></span>
      </button>

      <div className="aller-route">
        <h4>{t('aller.route')}</h4>
        <p className="discret">{t('aller.route_aide')}</p>
        <ul>
          {liste.map((a) => (
            <li key={a.cle}>
              <a href={a.url} className="aller-appli" {...(a.appli ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>
                <Icon name="navigate" size={18} />
                {a.cle === 'appareil'
                  ? <span><b>{t('aller.appareil')}</b><span>{t('aller.appareil_aide')}</span></span>
                  : <span><b>{a.nom}</b>{a.incertaine && <span>{t('aller.si_installee')}</span>}</span>}
              </a>
            </li>
          ))}
        </ul>
      </div>
      <button type="button" className="bouton bouton-clair" onClick={onAnnuler}>{t('aller.annuler')}</button>
    </section>
  )
}

/** Flèche vers la borne : suit le téléphone s'il a une boussole, sinon la carte (nord en haut). */
function Fleche({ gps, borne }: { gps: PositionGps; borne: PositionGeo }) {
  const { t, lang } = useLanguage()
  const boussole = useBoussole(true)
  const metres = distance(gps, borne)
  const rayon = Math.max(15, Math.round(gps.precision))
  if (metres <= rayon) {
    return (
      <div className="guidage-arrive" role="status">
        <Icon name="check" size={28} />
        <p><b>{t('guidage.arrive')}</b>{t('guidage.arrive_aide', { m: distanceLisible(rayon, lang) })}</p>
      </div>
    )
  }
  return (
    <>
      <div className="guidage-mesure">
        <svg className="guidage-fleche" viewBox="0 0 64 64" role="img" aria-label={t('guidage.fleche')}
          style={{ transform: `rotate(${azimut(gps, borne) - (boussole ?? 0)}deg)` }}>
          <circle cx="32" cy="32" r="30" />
          <path d="M32 9 46 46 32 38 18 46Z" />
        </svg>
        <p aria-live="polite">
          <b>{distanceLisible(metres, lang)}</b>
          <span>{t(`cap.${cap(gps, borne)}`)} · {t('guidage.vol_oiseau')}</span>
        </p>
      </div>
      <p className="discret">{boussole == null ? t('guidage.nord') : t('guidage.boussole')}</p>
    </>
  )
}

/** Fin de trajet à moins de cette distance du bout de la route : la flèche prend le relais. */
const FIN_ROUTE = 40

/**
 * Guidage en direct : l'itinéraire par la route, consigne après consigne, puis
 * la flèche pour la fin, souvent hors route (une borne est rarement au bord du goudron).
 */
export function Guidage({ borne, gps, trajet, mode, onMode, onArreter }: {
  borne: PositionGeo; gps: PositionGps | null; trajet: Trajet; mode: Mode
  onMode: (m: Mode) => void; onArreter: () => void
}) {
  const { t, lang } = useLanguage()
  const it = trajet.itineraire
  // Sur la route tant qu'on n'est ni au bout, ni plus près de la borne que la route ne l'est.
  const surLaRoute = !!(gps && it && !trajet.horsTrace && distance(gps, it.fin) > FIN_ROUTE
    && distance(gps, borne) > it.horsRoute + FIN_ROUTE)

  let corps: React.ReactNode
  if (!gps) {
    corps = <p className="guidage-attente" role="status"><Icon name="loader" size={18} />{t('guidage.recherche')}</p>
  } else if (surLaRoute && it) {
    const { etape, jusqua, restant } = avancement(it, gps)
    const prochaine = it.etapes[etape]
    const duree = it.distance > 0 ? (it.duree * restant) / it.distance : 0
    corps = (
      <>
        <div className="guidage-consigne" aria-live="polite">
          <span>{t('route.dans', { d: distanceLisible(jusqua, lang) })}</span>
          <b>{consigne(prochaine, lang)}</b>
        </div>
        <p className="guidage-reste">
          {t('route.reste', { d: distanceLisible(restant, lang), t: dureeLisible(duree, lang) })}
          {it.horsRoute > 30 && <span>{t('route.puis', { d: distanceLisible(it.horsRoute, lang), cap: t(`cap.${cap(it.fin, borne)}`) })}</span>}
        </p>
        <details className="guidage-etapes">
          <summary>{t('route.etapes', { n: it.etapes.length })}</summary>
          <ol>
            {it.etapes.map((e, i) => (
              <li key={i} data-passee={i < etape || undefined} data-prochaine={i === etape || undefined}>
                <span>{consigne(e, lang)}</span>
                {e.distance > 0 && <span className="discret">{distanceLisible(e.distance, lang)}</span>}
              </li>
            ))}
          </ol>
        </details>
      </>
    )
  } else {
    // Bout de la route atteint, itinéraire en calcul ou introuvable : la flèche guide.
    const recalcul = !!it && trajet.horsTrace && distance(gps, borne) > it.horsRoute + FIN_ROUTE
    const message = (trajet.etat === 'calcul' && !it) || recalcul ? t('route.calcul')
      : trajet.etat === 'echec' && !it ? t('route.echec')
      : it ? t('route.fin') : ''
    corps = (
      <>
        {message && <p className={trajet.etat === 'echec' ? 'guidage-note guidage-note-alerte' : 'guidage-note'} role="status">
          {((trajet.etat === 'calcul' && !it) || recalcul) && <Icon name="loader" size={16} />}{message}</p>}
        <Fleche gps={gps} borne={borne} />
      </>
    )
  }

  return (
    <section className="guidage" aria-labelledby="guidage-titre">
      <div className="guidage-tete">
        <h3 id="guidage-titre">{t('guidage.titre')}</h3>
        <div className="guidage-modes" role="group" aria-label={t('route.mode')}>
          {(['voiture', 'pied'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => onMode(m)}>{t(`route.${m}`)}</button>
          ))}
        </div>
      </div>
      {corps}
      {gps && (
        <p className="discret">
          {gps.precision > 100 ? t('guidage.imprecis') : t('guidage.precision', { m: distanceLisible(gps.precision, lang) })}
        </p>
      )}
      <button type="button" className="bouton bouton-clair" onClick={onArreter}>
        <Icon name="x" size={18} />{t('guidage.arreter')}
      </button>
      {it && <p className="guidage-source">{t('route.source')}</p>}
    </section>
  )
}
