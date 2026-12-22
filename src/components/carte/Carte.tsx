'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import type OlMap from 'ol/Map'
import type { MapController, GroupedClusterLayer } from '@websig-app/geo-core'
import { Icon } from '@/components/ui/Icon'
import { useLanguage } from '@/hooks/useLanguage'
import { CAMEROON_CENTER, COULEURS_ETAT, DEFAULT_ZOOM, MAX_ZOOM, MIN_ZOOM } from '@/lib/constants'
import type { Borne } from '@/lib/bornes'
import type { PositionGeo } from '@/lib/coordonnees'
import type { Itineraire } from '@/lib/routage'
import type { ZoneInteret } from '@/lib/types'
import { imageBorne } from './marqueurs'
import { Symbole } from './Symbole'

export interface PositionGps extends PositionGeo { precision: number }

interface CarteProps {
  bornes: Borne[]
  /** Change quand la carte doit se recadrer sur les bornes affichées. */
  cadrage: string
  selection: Borne | null
  onChoisir: (id: number) => void
  /** Position de l'utilisateur. */
  gps: PositionGps | null
  /** Coordonnées tapées dans la recherche. */
  repere: PositionGeo | null
  contour: ZoneInteret | null
  /** Région, département ou commune filtrés : l'extérieur est assombri. */
  zone: ZoneInteret | null
  /** Bornes cochées pour le KML, entourées sur la carte. */
  cochees: ReadonlySet<number>
  /** Borne vers laquelle on guide : un trait la relie à la position. */
  guide: PositionGeo | null
  /** Itinéraire routier du guidage, tracé jusqu'au bout de la route. */
  trajet: Itineraire | null
  /** Boutons de la page, posés au bas de la colonne d'outils (les filtres sur téléphone). */
  outils?: ReactNode
}

const TUILES = { preload: 2, useInterimTilesOnError: true }
const SATELLITE = {
  url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  attributions: 'Images © Esri, Maxar, Earthstar Geographics',
  maxZoom: 19,
}

type Outils = Awaited<ReturnType<typeof chargerOutils>>

/** OpenLayers n'est chargé que dans le navigateur, une fois la page affichée. */
async function chargerOutils() {
  const [coeur, { default: VectorLayer }, { default: VectorSource }, style, proj, { default: Feature },
    { default: Point }, { default: Cercle }, { default: Attribution }, { default: Ligne }] = await Promise.all([
    import('@websig-app/geo-core'), import('ol/layer/Vector'), import('ol/source/Vector'), import('ol/style'),
    import('ol/proj'), import('ol/Feature'), import('ol/geom/Point'), import('ol/geom/Circle'),
    import('ol/control/Attribution'), import('ol/geom/LineString'),
  ])
  return { coeur, VectorLayer, VectorSource, style, proj, Feature, Point, Cercle, Attribution, Ligne }
}

const surTelephone = () => window.matchMedia('(max-width: 859px)').matches

/** Place laissée libre autour des bornes : sur téléphone, le volet couvre le bas. */
function marges(): [number, number, number, number] {
  if (!surTelephone()) return [60, 90, 60, 60]
  const volet = document.querySelector<HTMLElement>('.volet')?.offsetHeight ?? 60
  // La carte commence sous la barre ; le bouton « Près de moi » occupe le coin haut droit.
  return [30, 64, Math.min(volet, window.innerHeight - 260) + 24, 24]
}

export function Carte({ bornes, cadrage, selection, onChoisir, gps, repere, contour, zone, cochees, guide, trajet, outils }: CarteProps) {
  const { t } = useLanguage()
  const cocheesRef = useRef(cochees)
  const conteneur = useRef<HTMLDivElement>(null)
  const ol = useRef<Outils | null>(null)
  const controleur = useRef<MapController | null>(null)
  const amas = useRef<GroupedClusterLayer | null>(null)
  const reperes = useRef<any>(null)
  const masque = useRef<any>(null)
  const idChoisi = useRef<number | null>(null)
  const choisir = useRef(onChoisir)
  const [prete, setPrete] = useState(false)
  const [satellite, setSatellite] = useState(false)

  useEffect(() => { choisir.current = onChoisir }, [onChoisir])

  // ── Création ──────────────────────────────────────────────────
  useEffect(() => {
    let vivant = true
    const abonnements: { unsubscribe: () => void }[] = []

    chargerOutils().then((outils) => {
      if (!vivant || !conteneur.current) return
      const { coeur, VectorLayer, VectorSource, style, proj, Attribution } = outils
      ol.current = outils

      const fond = coeur.createOsmBaseLayer(TUILES)
      fond.setZIndex(0)
      const ctrl = new coeur.MapController({ roleProvider: { hasCapability: () => true } })
      const map: OlMap = ctrl.init({
        target: conteneur.current,
        center: proj.fromLonLat(CAMEROON_CENTER),
        zoom: DEFAULT_ZOOM, minZoom: MIN_ZOOM, maxZoom: MAX_ZOOM,
        baseLayer: fond,
        // Mention des fournisseurs de cartes : exigée par leurs licences.
        controls: [new Attribution({ collapsible: false })],
        pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
      })
      controleur.current = ctrl

      const { Style, Icon: Image, Circle, RegularShape, Fill, Stroke, Text } = style
      const blanc = new Fill({ color: '#fff' })
      const halo = new Stroke({ color: '#fff', width: 3.5 })
      const encre = new Fill({ color: '#0E1B22' })

      // Amas par ordre : un amas ne mêle jamais 1er, 2e et 3e ordre, et prend la
      // forme de la légende. Trois amas au même endroit se superposeraient : ils
      // sont décalés de quelques pixels, chacun dans sa direction.
      const contour = new Stroke({ color: '#fff', width: 2.5 })
      const vert = new Fill({ color: '#14532F' })
      const formeAmas = (ordre: number, rayon: number) => {
        if (ordre === 1) {
          // Triangle : un peu plus grand, son centre visuel est plus bas.
          return new RegularShape({ points: 3, radius: rayon * 1.32, fill: vert, stroke: contour, displacement: [0, 13] })
        }
        if (ordre === 2) {
          return new RegularShape({ points: 4, radius: rayon * 1.22, fill: vert, stroke: contour, displacement: [-14, -9] })
        }
        return new Circle({ radius: rayon, fill: vert, stroke: contour, displacement: [14, -9] })
      }
      // Le nombre suit sa forme (décalage d'OpenLayers : y vers le haut ; texte : y vers le bas).
      const DECALAGE_TEXTE: Record<number, [number, number]> = { 1: [0, -10], 2: [-14, 9], 3: [14, 9] }
      const couche = ctrl.createGroupedClusterLayer({
        getGroupKey: (f: any) => String((f.get('borne') as Borne).ordre),
        pixelDistance: 46,
        zIndex: 10,
        updateWhileAnimating: false,
        updateWhileInteracting: false,
        style: (feature: any) => {
          const nombre = coeur.getClusterSize(feature)
          if (nombre > 1) {
            const ordre = (coeur.getClusterMembers(feature)[0].get('borne') as Borne).ordre
            const rayon = nombre < 10 ? 13 : nombre < 100 ? 16 : 20
            const [dx, dy] = DECALAGE_TEXTE[ordre] ?? DECALAGE_TEXTE[3]
            return new Style({
              image: formeAmas(ordre, rayon),
              text: new Text({
                text: String(nombre), fill: blanc, offsetX: dx, offsetY: dy,
                font: '600 13px "Public Sans", system-ui, sans-serif',
              }),
              // Le 1er ordre, le plus rare et le plus précis, passe devant.
              zIndex: 10 - ordre,
            })
          }
          const b = coeur.getClusterMembers(feature)[0].get('borne') as Borne
          const choisie = b.id === idChoisi.current
          const zoom = map.getView().getZoom() ?? DEFAULT_ZOOM
          return new Style({
            image: new Image({ src: imageBorne(b.ordre, b.etat, choisie, cocheesRef.current.has(b.id)) }),
            text: choisie || zoom >= 12
              ? new Text({
                text: b.matricule, offsetY: choisie ? -27 : -21, fill: encre, stroke: halo,
                font: `${choisie ? '700 15px' : '600 13px'} "Public Sans", system-ui, sans-serif`,
              })
              : undefined,
            zIndex: choisie ? 2 : 1,
          })
        },
      })
      amas.current = couche

      const source = new VectorSource()
      reperes.current = source
      map.addLayer(new VectorLayer({ source, zIndex: 40 }))

      abonnements.push(
        ctrl.click$.subscribe(({ pixel }: any) => {
          const options = { layerFilter: (l: any) => l === couche.layer, hitTolerance: 10 }
          const touche: any = map.forEachFeatureAtPixel(pixel, (f: any) => f, options)
          if (!touche) return
          const membres = coeur.getClusterMembers(touche)
          if (membres.length === 1) { choisir.current((membres[0].get('borne') as Borne).id); return }
          const etendue = new VectorSource({ features: membres }).getExtent()!
          const cote = Math.max(etendue[2] - etendue[0], etendue[3] - etendue[1])
          const vue = map.getView()
          if (cote < 5 || (vue.getZoom() ?? 0) >= MAX_ZOOM - 1) {
            // Bornes superposées : zoomer ne les séparerait jamais.
            choisir.current((membres[0].get('borne') as Borne).id)
          } else {
            ctrl.fitExtent(etendue as any, marges(), { maxZoom: 18, duration: 400 })
          }
        }),
        ctrl.pointerMove$.subscribe(({ pixel, dragging }: any) => {
          if (dragging) return
          map.getViewport().style.cursor = map.hasFeatureAtPixel(pixel, {
            layerFilter: (l: any) => l === couche.layer, hitTolerance: 6,
          }) ? 'pointer' : ''
        }),
      )
      setPrete(true)
    })

    return () => {
      vivant = false
      abonnements.forEach((a) => a.unsubscribe())
      amas.current?.destroy()
      controleur.current?.destroy()
      amas.current = controleur.current = reperes.current = masque.current = null
      setPrete(false)
    }
  }, [])

  // ── Bornes affichées ──────────────────────────────────────────
  useEffect(() => {
    if (!prete) return
    const { Feature, Point, proj } = ol.current!
    amas.current!.setFeatures(bornes.map((b) => {
      const f = new Feature({ geometry: new Point(proj.fromLonLat([b.lon, b.lat])), borne: b })
      f.setId(b.id)
      return f
    }))
  }, [bornes, prete])

  // ── Bornes cochées : l'anneau suit la liste ───────────────────
  useEffect(() => {
    cocheesRef.current = cochees
    if (prete) amas.current!.layer.changed()
  }, [cochees, prete])

  // ── Recadrage quand la recherche ou les filtres changent ──────
  const aDesBornes = bornes.length > 0
  useEffect(() => {
    if (!prete || !cadrage || !aDesBornes) return
    const etendue = amas.current!.source.getExtent()
    if (etendue && Number.isFinite(etendue[0])) {
      controleur.current!.fitExtent(etendue, marges(), { maxZoom: 15, duration: 500 })
    }
    // Seul un changement de critère recadre, jamais l'arrivée de données.
     
  }, [cadrage, prete, aDesBornes])

  // ── Contour du pays : cadrage initial, extérieur estompé ──────
  const voirPays = () => {
    if (!contour || !controleur.current) return
    const [o, s, e, n] = contour.bbox
    const { proj } = ol.current!
    controleur.current.fitExtent(
      [...proj.fromLonLat([o, s]), ...proj.fromLonLat([e, n])] as any, marges(), { duration: 500 })
  }
  // ── Masque : le pays estompé, ou la zone filtrée mise en évidence ──
  // Reconstruit à chaque changement : il dépend de la géométrie entière.
  const visee = zone ?? contour
  const premierMasque = useRef(true)
  useEffect(() => {
    if (!prete || !visee) return
    const { coeur, proj } = ol.current!
    const map = controleur.current!.getMap()
    if (masque.current) { map.removeLayer(masque.current); masque.current = null }
    const [f] = coeur.geoJsonToFeatures({ type: 'Feature', properties: {}, geometry: visee.geometry } as any)
    const geometrie = f?.getGeometry()
    if (!geometrie) return
    const filtree = visee.niveau !== 'pays'
    // Zone filtrée : l'extérieur s'assombrit nettement, mais la route qui y
    // mène reste lisible. Les bornes restent au-dessus, à pleine luminosité.
    masque.current = coeur.createMaskLayer(geometrie as any, filtree
      ? { fillColor: 'rgba(14, 27, 34, 0.42)', strokeColor: 'rgba(31, 93, 58, 0.95)', strokeWidth: 2.5, zIndex: 1 }
      : { fillColor: 'rgba(255, 255, 255, 0.55)', strokeColor: 'rgba(20, 83, 47, 0.8)', strokeWidth: 1.5, zIndex: 1 })
    map.addLayer(masque.current)

    const debut = premierMasque.current
    premierMasque.current = false
    if (filtree) {
      // Une borne ouverte depuis un lien garde la vue sur elle.
      if (debut && selection) return
      const [o, s, e, n] = visee.bbox
      controleur.current!.fitExtent(
        [...proj.fromLonLat([o, s]), ...proj.fromLonLat([e, n])] as any, marges(), { duration: debut ? 0 : 600 })
    } else if (debut && !selection && !cadrage) {
      voirPays()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visee, prete])

  // ── Borne choisie ─────────────────────────────────────────────
  // Dépend de `prete` : depuis un lien partagé, la borne est connue avant que
  // la carte existe, et la vue restait sur le pays entier.
  const choixId = selection?.id ?? null
  useEffect(() => {
    if (!prete) return
    idChoisi.current = choixId
    amas.current!.layer.changed()
    if (!selection) return
    const map = controleur.current!.getMap()
    const vue = map.getView()
    const centre = ol.current!.proj.fromLonLat([selection.lon, selection.lat])
    const zoom = Math.max(vue.getZoom() ?? 0, 16)
    // Sur téléphone, la fiche couvre le bas de l'écran : on remonte la borne.
    const decalage = surTelephone() ? vue.getResolutionForZoom(zoom) * window.innerHeight * 0.2 : 0
    vue.animate({ center: [centre[0], centre[1] - decalage], zoom, duration: 500 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choixId, prete])

  // ── Position de l'utilisateur et coordonnées cherchées ────────
  useEffect(() => {
    if (!prete) return
    const { Feature, Point, Cercle, Ligne, proj, style: { Style, Circle, Fill, Stroke } } = ol.current!
    reperes.current.clear()
    if (gps && guide) {
      const pointille = (de: PositionGeo) => {
        const trait = new Feature(new Ligne([proj.fromLonLat([de.lon, de.lat]), proj.fromLonLat([guide.lon, guide.lat])]))
        trait.setStyle([
          new Style({ stroke: new Stroke({ color: '#fff', width: 6 }) }),
          new Style({ stroke: new Stroke({ color: '#1862B2', width: 3, lineDash: [8, 8] }) }),
        ])
        reperes.current.addFeature(trait)
      }
      if (trajet) {
        // La route en trait plein, puis la fin hors route en pointillé.
        const route = new Feature(new Ligne(trajet.trace.map((c) => proj.fromLonLat(c))))
        route.setStyle([
          new Style({ stroke: new Stroke({ color: '#fff', width: 9, lineCap: 'round', lineJoin: 'round' }) }),
          new Style({ stroke: new Stroke({ color: '#1862B2', width: 5, lineCap: 'round', lineJoin: 'round' }) }),
        ])
        reperes.current.addFeature(route)
        if (trajet.horsRoute > 5) pointille(trajet.fin)
      } else {
        // Sans itinéraire, un trait à vol d'oiseau : la direction se lit sur la carte.
        pointille(gps)
      }
    }
    if (gps) {
      const centre = proj.fromLonLat([gps.lon, gps.lat])
      // Le cercle montre l'incertitude : sans lui, un point faux de 2 km a la
      // même allure qu'un point juste.
      const zone = new Feature(new Cercle(centre, gps.precision))
      zone.setStyle(new Style({ fill: new Fill({ color: 'rgba(24, 98, 178, .14)' }), stroke: new Stroke({ color: 'rgba(24, 98, 178, .5)', width: 1 }) }))
      const point = new Feature(new Point(centre))
      point.setStyle(new Style({ image: new Circle({ radius: 8, fill: new Fill({ color: '#1862B2' }), stroke: new Stroke({ color: '#fff', width: 3 }) }) }))
      reperes.current.addFeatures([zone, point])
    }
    if (repere) {
      const point = new Feature(new Point(proj.fromLonLat([repere.lon, repere.lat])))
      point.setStyle([
        new Style({ image: new Circle({ radius: 11, stroke: new Stroke({ color: '#fff', width: 6 }) }) }),
        new Style({ image: new Circle({ radius: 11, stroke: new Stroke({ color: '#B0451A', width: 3 }) }) }),
        new Style({ image: new Circle({ radius: 3, fill: new Fill({ color: '#B0451A' }) }) }),
      ])
      reperes.current.addFeature(point)
    }
  }, [gps, repere, guide, trajet, prete])

  // ── Guidage : un cadrage sur la position et la borne, à la première mesure ──
  const guideRef = useRef(guide)
  useEffect(() => { guideRef.current = guide })
  const aGps = gps !== null
  const legende = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    // La légende, ouverte en bas à gauche, cacherait la position de l'utilisateur.
    if (guide && legende.current) legende.current.open = false
  }, [guide])
  // Recadrage à la première mesure, à l'arrivée de l'itinéraire et au changement de mode,
  // jamais à un simple recalcul en route.
  const modeTrajet = trajet?.mode ?? ''
  useEffect(() => {
    if (!prete || !guide || !gps) return
    const { proj } = ol.current!
    const points = [[gps.lon, gps.lat], [guide.lon, guide.lat], ...(trajet?.trace ?? [])].map((c) => proj.fromLonLat(c))
    const xs = points.map((p) => p[0])
    const ys = points.map((p) => p[1])
    controleur.current!.fitExtent(
      [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as any,
      // En bas, la place de la légende repliée : la position ne doit pas passer dessous.
      surTelephone() ? marges() : [70, 100, 130, 80], { maxZoom: 18, duration: 600 })
    // Ensuite, la vue reste où l'utilisateur la met : elle ne suit pas chaque mesure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guide, aGps, modeTrajet, prete])

  // ── Aller à la position trouvée ───────────────────────────────
  const cible = repere ?? gps
  useEffect(() => {
    // Pendant le guidage, la position bouge sans cesse : pas de zoom à chaque mesure.
    if (!prete || !cible || guideRef.current) return
    controleur.current!.zoomTo(ol.current!.proj.fromLonLat([cible.lon, cible.lat]), 13, 600)
  }, [cible, prete])

  // ── Fond de carte ─────────────────────────────────────────────
  const premierFond = useRef(true)
  useEffect(() => {
    if (!prete) { premierFond.current = true; return }
    if (premierFond.current) { premierFond.current = false; return }
    const { coeur } = ol.current!
    controleur.current!.setBaseLayer(satellite
      ? coeur.createXyzBaseLayer({ ...SATELLITE, ...TUILES }) : coeur.createOsmBaseLayer(TUILES))
  }, [satellite, prete])

  const zoomer = (pas: number) => {
    const vue = controleur.current?.getMap().getView()
    vue?.animate({ zoom: (vue.getZoom() ?? DEFAULT_ZOOM) + pas, duration: 200 })
  }

  return (
    <div className="carte">
      <div ref={conteneur} className="carte-toile" role="region" aria-label={t('carte.nom')} tabIndex={0} />
      <details ref={legende} className="legende" open>
        <summary>{t('legende.titre')}</summary>
        <ul aria-label={t('filtre.ordre')}>
          {[1, 2, 3].map((o) => <li key={o}><Symbole ordre={o} etat="inconnu" taille={14} />{t(`ordre.${o}` as 'ordre.1')}</li>)}
        </ul>
        <ul aria-label={t('filtre.etat')}>
          {(['inconnu', 'actif', 'degrade', 'detruit'] as const).map((e) => (
            <li key={e}><i style={{ background: COULEURS_ETAT[e] }} />{t(`etat.${e}`)}</li>
          ))}
        </ul>
      </details>
      <div className="carte-outils">
        <button type="button" onClick={() => setSatellite((s) => !s)} className="outil outil-fond" aria-pressed={satellite}>
          <Icon name="layers" size={20} />
          <span>{t(satellite ? 'carte.plan' : 'carte.satellite')}</span>
        </button>
        <button type="button" onClick={voirPays} className="outil" aria-label={t('carte.pays')} title={t('carte.pays')}>
          <Icon name="maximize-2" size={20} />
        </button>
        <div className="outil-zoom">
          <button type="button" onClick={() => zoomer(1)} className="outil" aria-label={t('carte.zoom_avant')}><Icon name="plus" size={20} /></button>
          <button type="button" onClick={() => zoomer(-1)} className="outil" aria-label={t('carte.zoom_arriere')}><Icon name="minus" size={20} /></button>
        </div>
        {outils}
      </div>
    </div>
  )
}
