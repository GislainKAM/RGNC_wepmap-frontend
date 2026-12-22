'use client'

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { BarreSelection } from '@/components/carte/BarreSelection'
import { FicheBorne } from '@/components/carte/FicheBorne'
import { Liste } from '@/components/carte/Liste'
import { PanneauFiltres } from '@/components/carte/PanneauFiltres'
import type { PositionGps } from '@/components/carte/Carte'
import { MenuCompte } from '@/components/compte/MenuCompte'
import { Injoignable, Squelette, useLent } from '@/components/ui/Attente'
import { Icon } from '@/components/ui/Icon'
import { useAuth } from '@/hooks/useAuth'
import { useFeuille, type Niveau } from '@/hooks/useFeuille'
import { useItineraire } from '@/hooks/useItineraire'
import { useBornes, useContourPays, useZoneFiltree } from '@/hooks/useBornes'
import { useLanguage } from '@/hooks/useLanguage'
import { SELECTION_MAX, useSelection } from '@/hooks/useSelection'
import { messageErreur, pointApi } from '@/lib/api'
import { chercher, distance, filtrer, nbFiltres, SANS_FILTRE, type Borne, type Filtres } from '@/lib/bornes'
import { ROUTES } from '@/lib/constants'
import { lireCoordonnees, type PositionGeo } from '@/lib/coordonnees'
import type { Mode } from '@/lib/routage'

const Carte = dynamic(() => import('@/components/carte/Carte').then((m) => m.Carte), { ssr: false })

const AUCUNE: Borne[] = []

export default function PageCarte() {
  const { t, lang, basculer } = useLanguage()
  const session = useAuth((s) => s.etat)
  const peutExporter = useAuth((s) => s.user?.peut_telecharger ?? false)
  const { data: bornes = AUCUNE, isPending, isError, refetch } = useBornes()
  const { data: contour = null } = useContourPays()
  const lent = useLent(isPending)
  const { selection, lue, basculer: cocher, tout, vider } = useSelection()

  const [recherche, setRecherche] = useState('')
  const [filtres, setFiltresBruts] = useState(SANS_FILTRE)
  const [filtresOuverts, setFiltresOuverts] = useState(false)
  const [voletOuvert, setVoletOuvert] = useState(false)
  const [niveau, setNiveau] = useState<Niveau>('milieu')
  const [choixId, setChoixId] = useState<number | null>(null)
  const [repere, setRepere] = useState<PositionGeo | null>(null)
  const [gps, setGps] = useState<PositionGps | null>(null)
  const [gpsEtat, setGpsEtat] = useState<'' | 'attente'>('')
  const [guidage, setGuidage] = useState(false)
  const [modeTrajet, setModeTrajet] = useState<Mode>('voiture')
  const [avis, setAvis] = useState<{ texte: string; erreur: boolean; n: number } | null>(null)
  const [horsLigne, setHorsLigne] = useState(false)
  const [kmlEnCours, setKmlEnCours] = useState(false)

  const dire = useCallback((texte: string, erreur = false) => setAvis({ texte, erreur, n: Date.now() }), [])
  useEffect(() => {
    if (!avis) return
    const minuteur = setTimeout(() => setAvis(null), avis.erreur ? 8000 : 4000)
    return () => clearTimeout(minuteur)
  }, [avis])

  useEffect(() => {
    const maj = () => setHorsLigne(!navigator.onLine)
    maj()
    window.addEventListener('online', maj)
    window.addEventListener('offline', maj)
    return () => { window.removeEventListener('online', maj); window.removeEventListener('offline', maj) }
  }, [])

  // ── Borne dans l'adresse : lien partageable, bouton Précédent utilisable ──
  useEffect(() => {
    const lire = () => {
      const id = Number(new URLSearchParams(window.location.search).get('point'))
      setChoixId(Number.isInteger(id) && id > 0 ? id : null)
    }
    lire()
    window.addEventListener('popstate', lire)
    return () => window.removeEventListener('popstate', lire)
  }, [])

  const choisir = useCallback((id: number | null) => {
    setChoixId((precedent) => {
      if (precedent !== id) {
        const url = id ? `${ROUTES.MAP}?point=${id}` : ROUTES.MAP
        // Passer d'une borne à l'autre n'empile pas l'historique.
        if (precedent === null) window.history.pushState(null, '', url)
        else window.history.replaceState(null, '', url)
      }
      return id
    })
  }, [])

  // ── Filtres : changer de commune vide la sélection, après accord ──
  const setFiltres = useCallback((suivants: Filtres) => {
    if (selection.ids.length && suivants.commune && suivants.commune !== selection.commune) {
      if (!window.confirm(t('selection.changer', { commune: selection.commune }))) return
      vider()
    }
    setFiltresBruts(suivants)
  }, [selection, t, vider])

  // Retour de la page de connexion : la commune de la sélection redevient le filtre.
  // Une seule fois, dès que la sélection et les bornes sont là.
  const [restauree, setRestauree] = useState(false)
  if (!restauree && lue && bornes.length > 0) {
    setRestauree(true)
    const premiere = selection.ids.length ? bornes.find((b) => selection.ids.includes(b.id)) : undefined
    if (selection.ids.length && !premiere) vider()
    if (premiere) {
      setFiltresBruts((f) => f.commune ? f : {
        ...f, region: premiere.region, departement: premiere.departement, commune: premiere.commune,
      })
      setVoletOuvert(true)
    }
  }

  // ── Recherche ─────────────────────────────────────────────────
  const requete = useDeferredValue(recherche)
  useEffect(() => {
    let valable = true
    lireCoordonnees(requete).then((p) => { if (valable) setRepere(p) })
    return () => { valable = false }
  }, [requete])

  const depuis: PositionGeo | null = repere ?? gps
  const resultats = useMemo(() => {
    const gardees = filtrer(bornes, filtres)
    // Des coordonnées ne filtrent pas : elles trient par proximité.
    const trouvees = repere ? gardees : chercher(gardees, requete)
    if (!depuis || (requete.trim() && !repere)) return trouvees
    return trouvees
      .map((b) => [distance(depuis, b), b] as const)
      .sort((x, y) => x[0] - y[0])
      .map(([, b]) => b)
  }, [bornes, filtres, requete, repere, depuis])

  const choix = useMemo(() => bornes.find((b) => b.id === choixId) ?? null, [bornes, choixId])
  // La borne ouverte reste sur la carte même si la recherche l'écarte.
  const surLaCarte = useMemo(
    () => (choix && !resultats.includes(choix) ? [...resultats, choix] : resultats), [resultats, choix])

  const cochees = useMemo(() => new Set(selection.ids), [selection.ids])
  const commune = filtres.commune
  const memeCommune = selection.commune === commune
  const cases = commune ? {
    cochees: memeCommune ? cochees : new Set<number>(),
    pleines: memeCommune && selection.ids.length >= SELECTION_MAX,
    onBasculer: (id: number) => {
      if (selection.ids.length && !memeCommune) {
        if (!window.confirm(t('selection.changer', { commune: selection.commune }))) return
      }
      cocher(commune, id)
    },
  } : null

  // Identifiants de la zone filtrée, lus sur une borne qui s'y trouve.
  const ids = useMemo(() => {
    const dans = (b: Borne) => (!filtres.region || b.region === filtres.region)
      && (!filtres.departement || b.departement === filtres.departement)
      && (!filtres.commune || b.commune === filtres.commune)
    const b = filtres.region ? bornes.find(dans) : undefined
    return {
      regionId: b?.regionId ?? null,
      departementId: filtres.departement ? b?.departementId ?? null : null,
      communeId: filtres.commune ? b?.communeId ?? null : null,
    }
  }, [bornes, filtres.region, filtres.departement, filtres.commune])
  const zoneActive = ids.regionId != null
  const { data: zoneLue } = useZoneFiltree(ids)
  // Sans filtre de lieu, la requête est inactive mais garderait l'ancienne zone.
  const zone = zoneActive ? zoneLue ?? null : null

  const nb = nbFiltres(filtres)
  const texteCherche = repere ? '' : requete.trim()
  const cleListe = JSON.stringify([texteCherche, filtres])
  // La zone filtrée cadre la carte elle-même ; une recherche cadre sur ses résultats.
  const cadrage = texteCherche || (nb && !zoneActive) ? cleListe : ''

  const chercherTexte = (texte: string) => {
    setRecherche(texte)
    setVoletOuvert(texte.trim() !== '')
    if (choixId) choisir(null)
  }

  const toutEffacer = () => { setRecherche(''); setFiltres(SANS_FILTRE) }

  const localiser = () => {
    if (!navigator.geolocation) { dire(t('gps.indispo'), true); return }
    setGpsEtat('attente')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setGps({ lat: coords.latitude, lon: coords.longitude, precision: coords.accuracy })
        setGpsEtat('')
        setRecherche('')
        choisir(null)
        setVoletOuvert(true)
      },
      (e) => {
        setGpsEtat('')
        dire(t(e.code === e.PERMISSION_DENIED ? 'gps.refuse' : 'gps.indispo'), true)
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 15000 },
    )
  }

  // Une fiche ou les filtres qui s'ouvrent remontent la feuille repliée, et
  // changer de borne arrête le guidage. Ajusté au rendu, pas dans un effet :
  // seul le changement compte, replier la feuille ne doit pas la rouvrir.
  const remonter = () => setNiveau((n) => (n === 'bas' ? 'milieu' : n))
  const [choixVu, setChoixVu] = useState<number | null>(null)
  if (choixVu !== choixId) {
    setChoixVu(choixId)
    setGuidage(false)
    if (choixId) remonter()
  }
  const [filtresVus, setFiltresVus] = useState(false)
  if (filtresVus !== filtresOuverts) {
    setFiltresVus(filtresOuverts)
    if (filtresOuverts) remonter()
  }

  // ── Guidage vers la borne ouverte : la position est suivie en continu ──
  const guider = (actif: boolean) => {
    if (actif && !navigator.geolocation) { dire(t('gps.indispo'), true); return }
    setGuidage(actif)
  }
  useEffect(() => {
    if (!guidage) return
    let signale = false
    const id = navigator.geolocation.watchPosition(
      ({ coords }) => setGps({ lat: coords.latitude, lon: coords.longitude, precision: coords.accuracy }),
      (e) => {
        if (e.code === e.PERMISSION_DENIED) { dire(t('gps.refuse'), true); setGuidage(false); return }
        // Délai dépassé : le suivi continue, on prévient une seule fois.
        if (!signale) { signale = true; dire(t('gps.indispo'), true) }
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 30000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [guidage, dire, t])

  const cibleGuidage = useMemo(
    () => (guidage && choix ? { lat: choix.lat, lon: choix.lon } : null), [guidage, choix])
  const trajet = useItineraire(guidage ? gps : null, cibleGuidage, modeTrajet)

  const exporter = async () => {
    const params: Record<string, string> = {}
    if (texteCherche) params.search = texteCherche
    if (filtres.region) params.region__nom = filtres.region
    if (filtres.departement) params.departement__nom = filtres.departement
    if (filtres.commune) params.commune__nom = filtres.commune
    if (filtres.etat) params.statut = filtres.etat
    if (filtres.ordre) params.ordre = String(filtres.ordre)
    try { await pointApi.exporter(params) } catch (e) { dire(messageErreur(e, t('app.erreur')), true) }
  }

  const telechargerKml = async () => {
    setKmlEnCours(true)
    try {
      const nom = selection.commune.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '_')
      await pointApi.kml(selection.ids, `Bornes_${nom}.kml`)
      dire(t('selection.telechargee'))
    } catch (e) {
      dire(messageErreur(e, t('app.erreur')), true)
    } finally {
      setKmlEnCours(false)
    }
  }

  // Puces des filtres actifs : chacune se retire d'un geste.
  const puces: { cle: string; nom: string; valeur: string; retirer: Filtres }[] = []
  // Lieu : seul le niveau le plus précis s'affiche ; la croix remonte d'un cran.
  if (filtres.commune) puces.push({ cle: 'l', nom: t('filtre.commune'), valeur: filtres.commune, retirer: { ...filtres, commune: '' } })
  else if (filtres.departement) puces.push({ cle: 'l', nom: t('filtre.departement'), valeur: filtres.departement, retirer: { ...filtres, departement: '' } })
  else if (filtres.region) puces.push({ cle: 'l', nom: t('filtre.region'), valeur: filtres.region, retirer: { ...filtres, region: '' } })
  if (filtres.etat) puces.push({ cle: 'e', nom: t('filtre.etat'), valeur: t(`etat.${filtres.etat}`), retirer: { ...filtres, etat: '' } })
  if (filtres.ordre) puces.push({ cle: 'o', nom: t('filtre.ordre'), valeur: t(`ordre.${filtres.ordre}` as 'ordre.1'), retirer: { ...filtres, ordre: null } })

  const nombre = resultats.length.toLocaleString(lang)
  const resume = isPending ? t('liste.chargement')
    : repere ? t('liste.autour', { coord: `${repere.lat.toFixed(4)}, ${repere.lon.toFixed(4)}` })
    : depuis && !requete.trim() ? t('liste.proches', { n: nombre })
    : resultats.length === 1 ? t('liste.une') : t('liste.nb', { n: nombre })

  const deplie = voletOuvert || filtresOuverts || choix !== null || selection.ids.length > 0
  // Téléphone : la feuille du bas se pose sur trois crans, au doigt ou au bouton.
  const cran: Niveau = deplie ? niveau : 'bas'
  const changerCran = (n: Niveau) => {
    if (n === 'bas') { setVoletOuvert(false); setFiltresOuverts(false) } else setVoletOuvert(true)
    setNiveau(n)
  }
  const { attacher, poignee } = useFeuille(cran, changerCran)
  const acces = session === 'connecte' ? (peutExporter ? 'pret' : 'non_confirme') : 'anonyme'

  return (
    <div className="app">
      <a href="#recherche" className="evitement">{t('app.passer')}</a>

      <header className="barre">
        <div className="barre-haut">
          <Link href={ROUTES.MAP} className="marque" onClick={() => { toutEffacer(); choisir(null); setVoletOuvert(false) }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/logo/rgnc-webmap-mark-clair.svg" alt="" width={32} height={32} />
            <span>RGNC <b>WebMap</b></span>
          </Link>
          <div className="barre-actions">
            {/* Le nom de l'autre langue, écrit dans cette langue : celui qui ne lit
                pas la langue affichée reconnaît quand même le sien. */}
            <button type="button" className="langue" onClick={basculer} lang={lang === 'fr' ? 'en' : 'fr'}
              aria-label={t('app.langue_aide')} title={t('app.langue_aide')}>
              <Icon name="globe" size={18} />
              <span className="langue-nom">{t('app.langue')}</span>
              <span className="langue-code" aria-hidden="true">{t('app.langue_code')}</span>
            </button>
            <MenuCompte />
          </div>
        </div>
        <div className="recherche" role="search">
          <Icon name="search" size={20} />
          <input id="recherche" type="search" value={recherche} aria-label={t('cherche.libelle')}
            placeholder={t('cherche.invite')} autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search"
            onChange={(e) => chercherTexte(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.currentTarget.blur(); if (resultats.length === 1) choisir(resultats[0].id) } }} />
          {recherche && (
            <button type="button" onClick={() => chercherTexte('')} aria-label={t('cherche.effacer')}><Icon name="x" size={20} /></button>
          )}
        </div>
        <div className="raccourcis" data-puces={puces.length > 0}>
          <button type="button" className="raccourci" onClick={localiser} disabled={gpsEtat === 'attente'} data-actif={gps !== null}>
            <Icon name="crosshair" size={18} />{t(gpsEtat === 'attente' ? 'cherche.localisation' : 'cherche.pres')}
          </button>
          <button type="button" className="raccourci" aria-expanded={filtresOuverts} aria-controls="filtres" data-actif={nb > 0}
            onClick={() => { setFiltresOuverts((o) => !o); choisir(null) }}>
            <Icon name="filter" size={18} />{t('cherche.filtres')}{puces.length > 0 && <span className="raccourci-nb">{puces.length}</span>}
          </button>
          {puces.map((p) => (
            <span key={p.cle} className="puce">
              {t('filtre.puce', { nom: p.nom, valeur: p.valeur })}
              <button type="button" aria-label={t('filtre.retirer', { nom: p.nom })} onClick={() => setFiltres(p.retirer)}>
                <Icon name="x" size={14} />
              </button>
            </span>
          ))}
        </div>
      </header>

      <Carte bornes={surLaCarte} cadrage={cadrage} selection={choix} onChoisir={choisir}
        gps={gps} repere={repere} contour={contour} zone={zone} cochees={cochees}
        guide={cibleGuidage} trajet={trajet.itineraire}
        outils={
          // Téléphone : « Filtres » libellé, au bas des outils de la carte (la barre garde le sien sur ordinateur).
          <button type="button" className="outil outil-filtres" aria-expanded={filtresOuverts} aria-controls="filtres"
            data-actif={puces.length > 0} onClick={() => { setFiltresOuverts((o) => !o); choisir(null) }}>
            <Icon name="filter" size={20} /><span>{t('cherche.filtres')}</span>
            {puces.length > 0 && <span className="raccourci-nb">{puces.length}</span>}
          </button>
        } />

      {/* Téléphone : « Près de moi » est une pastille libellée posée sur la carte,
          pas une icône seule que l'on prend pour un réglage de la carte. */}
      <button type="button" className="gps-flottant" onClick={localiser} disabled={gpsEtat === 'attente'} data-actif={gps !== null}>
        <Icon name="crosshair" size={20} />
        <span>{t(gpsEtat === 'attente' ? 'cherche.localisation' : 'cherche.pres')}</span>
      </button>

      <main ref={attacher} className="volet" data-ouvert={cran !== 'bas'} data-niveau={cran} data-fiche={choix !== null}>
        <button type="button" className="volet-poignee" {...poignee}
          aria-label={t(cran === 'bas' ? 'liste.voir' : 'liste.masquer')}
          onClick={(e) => { if (e.detail === 0) changerCran(cran === 'bas' ? 'milieu' : 'bas') }} />
        {choix ? (
          <FicheBorne key={choix.id} borne={choix} dire={dire} depuis={depuis} onFermer={() => choisir(null)}
            guidage={guidage} gps={gps} onGuider={guider} trajet={trajet} mode={modeTrajet} onMode={setModeTrajet} />
        ) : (
          <>
            <div className="volet-tete" {...poignee}>
              <h1 aria-live="polite">{resume}</h1>
              <button type="button" className="lien volet-bascule" aria-expanded={cran !== 'bas'}
                onClick={() => changerCran(cran === 'bas' ? 'milieu' : 'bas')}>
                {t(cran !== 'bas' ? 'liste.masquer' : 'liste.voir')}
              </button>
            </div>
            <div className="volet-corps">
              {choixId && !isPending && !isError && (
                <p className="message message-erreur" role="alert">{t('borne.introuvable')}</p>
              )}
              {filtresOuverts && <PanneauFiltres bornes={bornes} filtres={filtres} onChange={setFiltres} />}
              {cases && resultats.length > 0 && (
                <div className="selection-aide">
                  <Icon name="info" size={16} />
                  <p>{t('selection.aide', { max: SELECTION_MAX, commune })}</p>
                  {cases.cochees.size === 0 && (
                    <button type="button" className="lien" onClick={() => tout(commune, resultats.map((b) => b.id))}>
                      {t('selection.tout', { n: Math.min(SELECTION_MAX, resultats.length) })}
                    </button>
                  )}
                </div>
              )}
              {isError && bornes.length === 0 ? (
                <Injoignable titre={t('liste.erreur')} onReessayer={() => refetch()} />
              ) : isPending ? (
                <Squelette lignes={8} />
              ) : resultats.length === 0 ? (
                <div className="vide">
                  <p><b>{t('liste.vide')}</b></p>
                  <p>{t('liste.vide.aide')}</p>
                  <button type="button" className="bouton bouton-clair" onClick={toutEffacer}>{t('liste.vide.bouton')}</button>
                </div>
              ) : (
                <>
                  <Liste key={cleListe + (depuis ? 'd' : '')} bornes={resultats} depuis={depuis} onChoisir={choisir} cases={cases} />
                  {peutExporter && (
                    <button type="button" className="lien lien-export" onClick={exporter}><Icon name="download" size={16} />{t('liste.exporter')}</button>
                  )}
                </>
              )}
              <footer className="pied">
                <Link href={ROUTES.CONFIDENTIALITE}>{t('pied.confidentialite')}</Link>
              </footer>
            </div>
            {selection.ids.length > 0 && (
              <BarreSelection nombre={selection.ids.length} commune={selection.commune} acces={acces}
                enCours={kmlEnCours} onVider={vider} onTelecharger={telechargerKml} />
            )}
          </>
        )}
      </main>

      {horsLigne && <p className="bandeau" role="status">{t('app.hors_ligne')}</p>}
      {/* Le fond de carte est là ; seules les bornes manquent encore. */}
      {isPending && !horsLigne && (
        <p className="carte-attente" role="status"><span className="repere-mini" aria-hidden="true" />{t(lent ? 'attente.lent' : 'carte.chargement')}</p>
      )}
      {/* Zone toujours présente : un lecteur d'écran n'annonce pas un message
          dont le conteneur apparaît en même temps que lui. */}
      <div className="avis-zone" aria-live="polite">
        {avis && (
          <p key={avis.n} className="avis" data-erreur={avis.erreur}>
            {avis.texte}
            <button type="button" onClick={() => setAvis(null)} aria-label={t('app.fermer')}><Icon name="x" size={18} /></button>
          </p>
        )}
      </div>
    </div>
  )
}
