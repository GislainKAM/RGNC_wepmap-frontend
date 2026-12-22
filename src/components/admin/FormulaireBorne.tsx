'use client'

import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Squelette } from '@/components/ui/Attente'
import { Icon } from '@/components/ui/Icon'
import { useAdminBorneDetail, useCreateBorne, useUpdateBorne } from '@/hooks/useAdmin'
import { useFicheSignaletique } from '@/hooks/useBornes'
import { useLanguage } from '@/hooks/useLanguage'
import { communeApi, departementApi, messageErreur, pointApi, regionApi } from '@/lib/api'
import { RESEAU_LABELS } from '@/lib/constants'
import { reduirePhoto } from '@/lib/photo'
import type { OrdreBorne, ReseauBorne, StatutBorne } from '@/lib/types'
import { useNavAdmin } from './adminUtils'

interface Saisie {
  nom: string; matricule: string; code_projet: string
  latitude_dd: string; longitude_dd: string; altitude_ngac: string; zone_utm: string
  ordre: OrdreBorne; reseau: ReseauBorne; statut: StatutBorne
  region: string; departement: string; commune: string; localite: string
  description_acces: string; description_borne: string
}

const VIDE: Saisie = {
  nom: '', matricule: '', code_projet: '', latitude_dd: '', longitude_dd: '', altitude_ngac: '',
  zone_utm: '', ordre: 2, reseau: 'PAMOCCA', statut: 'inconnu',
  region: '', departement: '', commune: '', localite: '',
  description_acces: '', description_borne: '',
}
const PDF_MAX = 20 * 1024 * 1024
const nombre = (v: string) => parseFloat(v.replace(',', '.'))

/** Création ou modification d'une borne, dans un volet à droite (plein écran sur téléphone). */
export function FormulaireBorne({ id, onFermer }: { id: number | null; onFermer: () => void }) {
  const { t } = useLanguage()
  const { dire } = useNavAdmin()
  const nouvelle = id === null
  const { data: detail, isLoading } = useAdminBorneDetail(id)
  const creer = useCreateBorne()
  const maj = useUpdateBorne()
  const enCours = creer.isPending || maj.isPending
  const qc = useQueryClient()
  const [f, setF] = useState<Saisie>(VIDE)
  const set = <K extends keyof Saisie>(k: K, v: Saisie[K]) => setF((x) => ({ ...x, [k]: v }))

  // Le formulaire garde les noms ; les identifiants s'en déduisent. La borne
  // ouverte affiche ainsi d'emblée sa région, son département et sa commune.
  const { data: regions = [] } = useQuery({ queryKey: ['regions'], queryFn: regionApi.list, staleTime: Infinity })
  const regionId = regions.find((r) => r.nom === f.region)?.id ?? null
  const { data: depts = [] } = useQuery({
    queryKey: ['depts', regionId], queryFn: () => departementApi.list(regionId!), enabled: regionId !== null, staleTime: Infinity,
  })
  const deptId = depts.find((d) => d.nom === f.departement)?.id ?? null
  const { data: communes = [] } = useQuery({
    queryKey: ['communes', deptId], queryFn: () => communeApi.list(deptId!), enabled: deptId !== null, staleTime: Infinity,
  })
  const communeId = communes.find((c) => c.nom === f.commune)?.id ?? null
  // Tant que les listes chargent, un nom sans identifiant n'est pas « aucun ».
  const lieuxPrets = (!f.region || regionId !== null) && (!f.departement || deptId !== null) && (!f.commune || communeId !== null)

  // Une seule fois : un rafraîchissement en arrière-plan effaçait la saisie.
  const [rempli, setRempli] = useState(false)
  if (detail && !rempli) {
    setRempli(true)
    setF({
      nom: detail.nom, matricule: detail.matricule, code_projet: detail.code_projet,
      latitude_dd: String(detail.latitude_dd), longitude_dd: String(detail.longitude_dd),
      altitude_ngac: detail.altitude_ngac != null ? String(detail.altitude_ngac) : '',
      zone_utm: detail.zone_utm, ordre: detail.ordre, reseau: detail.reseau, statut: detail.statut,
      region: detail.region_nom ?? '', departement: detail.departement_nom ?? '', commune: detail.commune_nom ?? '',
      localite: detail.localite, description_acces: detail.description_acces, description_borne: detail.description_borne,
    })
  }

  // ── Photo et fiche PDF : envoyées après la borne ──
  const champPhoto = useRef<HTMLInputElement>(null)
  const [photo, setPhoto] = useState<Blob | null>(null)
  const [apercu, setApercu] = useState<string | null>(null)
  const [sansPhoto, setSansPhoto] = useState(false)
  const champFiche = useRef<HTMLInputElement>(null)
  const { data: fiche } = useFicheSignaletique(id)
  const [nouvelleFiche, setNouvelleFiche] = useState<File | null>(null)
  const [sansFiche, setSansFiche] = useState(false)
  useEffect(() => () => { if (apercu) URL.revokeObjectURL(apercu) }, [apercu])

  const choisirPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    if (!fichier) return
    try {
      const reduite = await reduirePhoto(fichier)
      setPhoto(reduite); setApercu(URL.createObjectURL(reduite)); setSansPhoto(false)
    } catch {
      dire(t('sig.photo_erreur'), 'warning')
    }
  }
  const choisirFiche = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    if (!fichier) return
    if (!fichier.name.toLowerCase().endsWith('.pdf') || fichier.size > PDF_MAX) { dire(t('admin.fiche.err_format'), 'warning'); return }
    setNouvelleFiche(fichier); setSansFiche(false)
  }

  // Échap ferme le volet, comme le clic sur le fond.
  useEffect(() => {
    const touche = (e: KeyboardEvent) => { if (e.key === 'Escape' && !enCours) onFermer() }
    document.addEventListener('keydown', touche)
    return () => document.removeEventListener('keydown', touche)
  }, [enCours, onFermer])

  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault()
    const donnees = {
      nom: f.nom.trim() || f.matricule.trim(), matricule: f.matricule.trim(), code_projet: f.code_projet.trim(),
      latitude_dd: nombre(f.latitude_dd), longitude_dd: nombre(f.longitude_dd),
      altitude_ngac: f.altitude_ngac ? nombre(f.altitude_ngac) : null,
      ...(f.zone_utm ? { zone_utm: f.zone_utm } : {}),
      ordre: f.ordre, reseau: f.reseau, statut: f.statut, localite: f.localite,
      description_acces: f.description_acces, description_borne: f.description_borne,
      region: regionId, departement: deptId, commune: communeId,
    }
    let cle = id
    try {
      if (nouvelle) cle = ((await creer.mutateAsync(donnees)) as { id: number }).id
      else await maj.mutateAsync({ id: id!, data: donnees })
    } catch {
      return // le message du serveur s'affiche dans le formulaire
    }
    // La borne est enregistrée : un fichier refusé ne doit pas laisser croire le contraire.
    try {
      if (photo) await pointApi.uploadPhoto(cle!, photo)
      else if (sansPhoto) await pointApi.deletePhoto(cle!)
      if (nouvelleFiche) await pointApi.uploadFiche(cle!, nouvelleFiche)
      else if (sansFiche && fiche) await pointApi.deleteFiche(cle!)
      dire(t(nouvelle ? 'admin.borne.creee' : 'admin.borne.modifiee', { m: f.matricule }), 'success')
    } catch (err) {
      dire(`${t('admin.fichiers.err')} ${messageErreur(err, '')}`, 'danger')
    }
    qc.invalidateQueries({ queryKey: ['admin', 'bornes'] })
    qc.invalidateQueries({ queryKey: ['bornes'] })
    onFermer()
  }

  const erreur = creer.error || maj.error
  const photoAffichee = apercu ?? (!sansPhoto ? detail?.photo_url : null)
  const lieu = (nom: string, valeur: string, options: { id: number; nom: string }[], change: (v: string) => void, actif = true) => (
    <div className="champ">
      <label htmlFor={`b-${nom}`}>{t(`admin.borne.${nom}` as 'admin.borne.region')}</label>
      <select id={`b-${nom}`} value={valeur} disabled={!actif} onChange={(e) => change(e.target.value)}>
        <option value="">{t('admin.borne.choisir')}</option>
        {valeur && !options.some((o) => o.nom === valeur) && <option>{valeur}</option>}
        {options.map((o) => <option key={o.id} value={o.nom}>{o.nom}</option>)}
      </select>
    </div>
  )
  const texte = (nom: keyof Saisie, aide?: string, requis = false) => (
    <div className="champ">
      <label htmlFor={`b-${nom}`}>{t(`admin.borne.${nom}` as 'admin.borne.nom')}{requis && ' *'}</label>
      <input id={`b-${nom}`} value={f[nom] as string} required={requis} placeholder={aide} onChange={(e) => set(nom, e.target.value)} />
    </div>
  )

  return (
    <div className="admin-volet-fond" onClick={() => !enCours && onFermer()}>
      <form className="admin-volet" role="dialog" aria-modal="true" aria-labelledby="titre-borne"
        onClick={(e) => e.stopPropagation()} onSubmit={enregistrer}>
        <header>
          <h2 id="titre-borne">{nouvelle ? t('admin.borne.nouvelle') : t('admin.borne.modifier', { m: detail?.matricule ?? '…' })}</h2>
          <button type="button" className="admin-icone" onClick={onFermer} aria-label={t('app.fermer')}><Icon name="x" size={20} /></button>
        </header>

        {isLoading && !nouvelle ? <div className="admin-volet-corps"><Squelette lignes={6} /></div> : (
          <div className="admin-volet-corps">
            <fieldset>
              <legend>{t('admin.borne.designation')}</legend>
              <div className="admin-deux">{texte('matricule', 'B441', true)}{texte('code_projet', 'PAMOCCA_2011')}</div>
              {texte('nom', 'Repère Etoa-Meki')}
            </fieldset>

            <fieldset>
              <legend>{t('admin.borne.localisation')}</legend>
              <div className="admin-deux">
                {lieu('region', f.region, regions, (v) => setF((x) => ({ ...x, region: v, departement: '', commune: '' })))}
                {lieu('departement', f.departement, depts, (v) => setF((x) => ({ ...x, departement: v, commune: '' })), !!f.region)}
              </div>
              <div className="admin-deux">
                {lieu('commune', f.commune, communes, (v) => set('commune', v), !!f.departement)}
                {texte('localite', 'Etoa-Meki')}
              </div>
            </fieldset>

            <fieldset>
              <legend>{t('admin.borne.coordonnees')}</legend>
              <div className="admin-deux">{texte('latitude_dd', '3.86306', true)}{texte('longitude_dd', '11.52000', true)}</div>
              <div className="admin-deux">
                {texte('altitude_ngac', '758.421')}
                <div className="champ">
                  <label htmlFor="b-utm">{t('admin.borne.zone_utm')}</label>
                  <select id="b-utm" value={f.zone_utm} onChange={(e) => set('zone_utm', e.target.value)}>
                    <option value="">{t('admin.borne.utm_auto')}</option>
                    <option value="32N">32N</option>
                    <option value="33N">33N</option>
                  </select>
                </div>
              </div>
              <p className="discret">{t('admin.borne.aide_coords')}</p>
            </fieldset>

            <fieldset>
              <legend>{t('admin.borne.caracteristiques')}</legend>
              <div className="admin-deux">
                <div className="champ">
                  <label htmlFor="b-ordre">{t('admin.borne.ordre')}</label>
                  <select id="b-ordre" value={f.ordre} onChange={(e) => set('ordre', Number(e.target.value) as OrdreBorne)}>
                    {([1, 2, 3] as const).map((o) => <option key={o} value={o}>{t(`admin.ordre.${o}`)}</option>)}
                  </select>
                </div>
                <div className="champ">
                  <label htmlFor="b-reseau">{t('admin.borne.reseau')}</label>
                  <select id="b-reseau" value={f.reseau} onChange={(e) => set('reseau', e.target.value as ReseauBorne)}>
                    {(Object.entries(RESEAU_LABELS) as [ReseauBorne, string][]).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
              </div>
              <div className="champ">
                <label htmlFor="b-statut">{t('admin.borne.statut')}</label>
                <select id="b-statut" value={f.statut} onChange={(e) => set('statut', e.target.value as StatutBorne)}>
                  {(['inconnu', 'actif', 'degrade', 'detruit'] as const).map((s) => <option key={s} value={s}>{t(`admin.statut.${s}`)}</option>)}
                </select>
              </div>
              <div className="champ">
                <label htmlFor="b-acces">{t('admin.borne.description_acces')}</label>
                <textarea id="b-acces" rows={3} value={f.description_acces} onChange={(e) => set('description_acces', e.target.value)} />
              </div>
              <div className="champ">
                <label htmlFor="b-desc">{t('admin.borne.description_borne')}</label>
                <textarea id="b-desc" rows={3} value={f.description_borne} onChange={(e) => set('description_borne', e.target.value)} />
              </div>
            </fieldset>

            <fieldset>
              <legend>{t('admin.borne.photo')}</legend>
              <input ref={champPhoto} type="file" accept="image/*" hidden onChange={choisirPhoto} />
              {photoAffichee ? (
                <div className="admin-fichier">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photoAffichee} alt={t('admin.borne.photo')} />
                  <div>
                    <button type="button" className="bouton bouton-clair" onClick={() => champPhoto.current?.click()}><Icon name="camera" size={18} />{t('admin.fiche.remplacer')}</button>
                    <button type="button" className="bouton bouton-clair admin-danger" onClick={() => { setPhoto(null); setApercu(null); setSansPhoto(true) }}><Icon name="trash-2" size={18} />{t('admin.fiche.retirer')}</button>
                  </div>
                </div>
              ) : (
                <button type="button" className="admin-depot" onClick={() => champPhoto.current?.click()}><Icon name="camera" size={20} />{t('admin.borne.ajouter_photo')}</button>
              )}
            </fieldset>

            <fieldset>
              <legend>{t('admin.borne.fiche')}</legend>
              <input ref={champFiche} type="file" accept="application/pdf,.pdf" hidden onChange={choisirFiche} />
              {nouvelleFiche || (fiche && !sansFiche) ? (
                <div className="admin-fichier admin-fichier-pdf">
                  <Icon name="file-text" size={22} />
                  <span>
                    <b>{nouvelleFiche ? nouvelleFiche.name : `Fiche_${detail?.matricule ?? ''}.pdf`}</b>
                    <small>{nouvelleFiche ? t('admin.fiche.nouvelle') : `v${fiche!.version} · ${fiche!.taille_ko} Ko`}</small>
                  </span>
                  <button type="button" className="lien" onClick={() => champFiche.current?.click()}>{t('admin.fiche.remplacer')}</button>
                  <button type="button" className="lien admin-danger" onClick={() => { setNouvelleFiche(null); setSansFiche(true) }}>{t('admin.fiche.retirer')}</button>
                </div>
              ) : (
                <button type="button" className="admin-depot" onClick={() => champFiche.current?.click()}>
                  <Icon name="file-text" size={20} />{t('admin.fiche.ajouter')}<small>{t('admin.fiche.hint')}</small>
                </button>
              )}
              {sansFiche && fiche && !nouvelleFiche && <p className="discret">{t('admin.fiche.a_retirer')}</p>}
            </fieldset>

            {erreur && <p className="message message-erreur" role="alert">{messageErreur(erreur, t('admin.borne.err_save'))}</p>}
          </div>
        )}

        <footer>
          <button type="button" className="bouton bouton-clair" onClick={onFermer} disabled={enCours}>{t('app.annuler')}</button>
          <button type="submit" className="bouton" disabled={enCours || !lieuxPrets || !f.matricule || !f.latitude_dd || !f.longitude_dd}>
            {enCours ? t('admin.borne.enregistrement') : t(nouvelle ? 'admin.borne.creer' : 'admin.borne.enregistrer')}
          </button>
        </footer>
      </form>
    </div>
  )
}
