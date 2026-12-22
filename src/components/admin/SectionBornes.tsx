'use client'

import { useDeferredValue, useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { Symbole } from '@/components/carte/Symbole'
import { Injoignable, Squelette } from '@/components/ui/Attente'
import { Icon } from '@/components/ui/Icon'
import { useAdminBornes, useChangerEtat, useDeleteBornes } from '@/hooks/useAdmin'
import { useStats } from '@/hooks/useBornes'
import { useLanguage } from '@/hooks/useLanguage'
import { messageErreur, pointApi, regionApi } from '@/lib/api'
import { nomProjet } from '@/lib/bornes'
import { ROUTES } from '@/lib/constants'
import type { OrdreBorne, PointGeodesiqueLight, StatutBorne } from '@/lib/types'
import { EnTete, EtatBorne, Pagination } from './AdminUI'
import { useNavAdmin } from './adminUtils'
import { FormulaireBorne } from './FormulaireBorne'

const PAR_PAGE = 25
const ETATS: StatutBorne[] = ['inconnu', 'actif', 'degrade', 'detruit']
/** Limite du fichier KML côté serveur : une commune, 20 bornes. */
const KML_MAX = 20

export function SectionBornes({ nouvelle = false }: { nouvelle?: boolean }) {
  const { t, lang } = useLanguage()
  const { aller, dire } = useNavAdmin()
  const [saisie, setSaisie] = useState('')
  const recherche = useDeferredValue(saisie.trim())
  const [regionId, setRegionId] = useState<number | null>(null)
  const [ordre, setOrdre] = useState<OrdreBorne | ''>('')
  const [statut, setStatut] = useState<StatutBorne | ''>('')
  const [page, setPage] = useState(1)
  const [choix, setChoix] = useState<Map<number, PointGeodesiqueLight>>(new Map())
  const [edition, setEdition] = useState<number | 'nouvelle' | null>(nouvelle ? 'nouvelle' : null)

  const filtres = {
    recherche,
    regionId,
    ...(ordre ? { ordres: [ordre] } : {}),
    ...(statut ? { statuts: [statut] } : {}),
  }
  const { data, isPending, isError, refetch, isPlaceholderData } = useAdminBornes(filtres, page, PAR_PAGE)
  const { data: stats } = useStats()
  const { data: regions = [] } = useQuery({ queryKey: ['regions'], queryFn: regionApi.list, staleTime: Infinity })
  const supprimer = useDeleteBornes()
  const changerEtat = useChangerEtat()

  const bornes = data?.results ?? []
  const total = data?.count ?? 0
  const n = (v: number) => v.toLocaleString(lang)
  const filtrer = <T,>(f: (v: T) => void) => (v: T) => { f(v); setPage(1) }

  const cocher = (b: PointGeodesiqueLight) => setChoix((c) => {
    const s = new Map(c)
    if (!s.delete(b.id)) s.set(b.id, b)
    return s
  })
  const toutesCochees = bornes.length > 0 && bornes.every((b) => choix.has(b.id))
  const toutCocher = () => setChoix((c) => {
    const s = new Map(c)
    bornes.forEach((b) => (toutesCochees ? s.delete(b.id) : s.set(b.id, b)))
    return s
  })
  const ids = [...choix.keys()]
  const communes = new Set([...choix.values()].map((b) => b.commune_id))
  const kmlPossible = ids.length <= KML_MAX && communes.size === 1 && !communes.has(null)

  const appliquerEtat = async (s: StatutBorne) => {
    try {
      await changerEtat.mutateAsync({ ids, statut: s })
      dire(t('admin.bornes.etat_change', { n: ids.length, etat: t(`admin.statut.${s}`) }), 'success')
      setChoix(new Map())
    } catch (e) {
      dire(messageErreur(e, t('app.erreur')), 'danger')
    }
  }
  const effacer = async () => {
    if (!confirm(t('admin.bornes.confirmer_suppression', { n: ids.length }))) return
    try {
      await supprimer.mutateAsync(ids)
      dire(t('admin.bornes.supprimees', { n: ids.length }), 'success')
      setChoix(new Map())
    } catch (e) {
      dire(messageErreur(e, t('app.erreur')), 'danger')
    }
  }
  const kml = async () => {
    const commune = [...choix.values()][0]?.commune_nom ?? 'selection'
    try { await pointApi.kml(ids, `Bornes_${commune}.kml`) } catch (e) { dire(messageErreur(e, t('app.erreur')), 'danger') }
  }

  const lieu = (b: PointGeodesiqueLight) => [b.region_nom, b.commune_nom].filter(Boolean).join(' · ') || '—'
  const surLaCarte = (b: PointGeodesiqueLight) => `${ROUTES.MAP}?point=${b.id}`

  return (
    <>
      <EnTete titre={t('admin.nav.bornes')} sousTitre={stats ? t('admin.bornes.publiees', { n: n(stats.total_points) }) : undefined}>
        <button type="button" className="bouton bouton-clair admin-secondaire" onClick={() => aller({ section: 'import' })}>
          <Icon name="upload" size={18} />{t('admin.bornes.importer')}
        </button>
        <button type="button" className="bouton" onClick={() => setEdition('nouvelle')}>
          <Icon name="plus" size={18} />{t('admin.bornes.ajouter')}
        </button>
      </EnTete>

      <div className="admin-contenu">
        <div className="admin-outils" role="search">
          <label className="admin-recherche">
            <span className="hors-ecran">{t('admin.bornes.chercher')}</span>
            <Icon name="search" size={18} />
            <input type="search" value={saisie} placeholder={t('admin.bornes.chercher')}
              onChange={(e) => { setSaisie(e.target.value); setPage(1) }} />
          </label>
          <select aria-label={t('filtre.region')} value={regionId ?? ''} onChange={(e) => filtrer(setRegionId)(e.target.value ? Number(e.target.value) : null)}>
            <option value="">{t('admin.bornes.toutes_regions')}</option>
            {regions.map((r) => <option key={r.id} value={r.id}>{r.nom}</option>)}
          </select>
          <select aria-label={t('filtre.ordre')} value={ordre} onChange={(e) => filtrer(setOrdre)(e.target.value ? Number(e.target.value) as OrdreBorne : '')}>
            <option value="">{t('admin.bornes.tous_ordres')}</option>
            {([1, 2, 3] as const).map((o) => <option key={o} value={o}>{t(`admin.ordre.${o}`)}</option>)}
          </select>
          <select aria-label={t('filtre.etat')} value={statut} onChange={(e) => filtrer(setStatut)(e.target.value as StatutBorne | '')}>
            <option value="">{t('admin.bornes.tous_etats')}</option>
            {ETATS.map((s) => <option key={s} value={s}>{t(`admin.statut.${s}`)}</option>)}
          </select>
          {data && <p className="admin-total" aria-live="polite">{t('admin.bornes.resultats', { n: n(total) })}</p>}
        </div>

        {ids.length > 0 && (
          <div className="admin-selection" role="region" aria-label={t('admin.bornes.selection', { n: ids.length })}>
            <b>{t('admin.bornes.selection', { n: ids.length })}</b>
            <select aria-label={t('admin.bornes.changer_etat')} value="" disabled={changerEtat.isPending}
              onChange={(e) => e.target.value && appliquerEtat(e.target.value as StatutBorne)}>
              <option value="">{t(changerEtat.isPending ? 'admin.bornes.en_cours' : 'admin.bornes.changer_etat')}</option>
              {ETATS.map((s) => <option key={s} value={s}>{t(`admin.statut.${s}`)}</option>)}
            </select>
            {kmlPossible && <button type="button" className="bouton bouton-sombre" onClick={kml}><Icon name="download" size={18} />{t('admin.bornes.kml')}</button>}
            <button type="button" className="bouton bouton-sombre admin-danger" onClick={effacer} disabled={supprimer.isPending}>
              <Icon name="trash-2" size={18} />{t('admin.bornes.supprimer')}
            </button>
            <button type="button" className="lien" onClick={() => setChoix(new Map())}>{t('admin.bornes.deselectionner')}</button>
          </div>
        )}

        {isError && !data ? (
          <Injoignable titre={t('admin.bornes.erreur')} onReessayer={() => refetch()} />
        ) : (
          <div className="admin-carte admin-carte-tableau" aria-busy={isPending || isPlaceholderData}>
            {isPending ? <Squelette forme="tableau" lignes={10} /> : bornes.length === 0 ? (
              <p className="admin-vide">{t('admin.bornes.aucune')}</p>
            ) : (
              <>
                <table className="admin-tableau tableau-bornes">
                  <thead>
                    <tr>
                      <th><input type="checkbox" checked={toutesCochees} onChange={toutCocher} aria-label={t('admin.bornes.tout')} /></th>
                      <th>{t('admin.bornes.col.matricule')}</th>
                      <th>{t('admin.bornes.col.lieu')}</th>
                      <th>{t('admin.bornes.col.region')}</th>
                      <th>{t('admin.bornes.col.ordre')}</th>
                      <th>{t('admin.bornes.col.etat')}</th>
                      <th><span className="hors-ecran">{t('admin.actions')}</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {bornes.map((b) => (
                      <tr key={b.id} data-cochee={choix.has(b.id)}>
                        <td><input type="checkbox" checked={choix.has(b.id)} onChange={() => cocher(b)} aria-label={b.matricule} /></td>
                        <td>
                          <button type="button" className="admin-lien-ligne" onClick={() => setEdition(b.id)}>{b.matricule}</button>
                          <small>{nomProjet(b.code_projet)}</small>
                        </td>
                        <td className="tronque">{b.nom}</td>
                        <td className="tronque">{lieu(b)}</td>
                        <td><span className="admin-ordre"><Symbole ordre={b.ordre} etat={b.statut} taille={16} />{t(`admin.ordre.${b.ordre}`)}</span></td>
                        <td><EtatBorne statut={b.statut} /></td>
                        <td>
                          <span className="admin-icones">
                            <button type="button" className="admin-icone" onClick={() => setEdition(b.id)} aria-label={t('admin.borne.modifier', { m: b.matricule })}>
                              <Icon name="pencil" size={18} />
                            </button>
                            <Link href={surLaCarte(b)} className="admin-icone" aria-label={t('admin.bornes.voir', { m: b.matricule })}>
                              <Icon name="map" size={18} />
                            </Link>
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Téléphone : une fiche par borne, plutôt qu'un tableau trop large. */}
                <ul className="admin-fiches">
                  {bornes.map((b) => (
                    <li key={b.id}>
                      <button type="button" onClick={() => setEdition(b.id)}>
                        <Symbole ordre={b.ordre} etat={b.statut} taille={22} />
                        <span>
                          <span className="admin-fiche-titre"><b>{b.matricule}</b><small>{t(`admin.ordre.${b.ordre}`)}</small></span>
                          <span className="tronque">{b.nom}</span>
                          <span className="admin-fiche-bas"><span className="tronque">{b.commune_nom ?? b.region_nom ?? '—'}</span><EtatBorne statut={b.statut} /></span>
                        </span>
                        <Icon name="chevron-right" size={18} />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <Pagination libelle={t('admin.nav.bornes')} page={page} parPage={PAR_PAGE} total={total} onPage={setPage} />
          </div>
        )}
      </div>

      {edition !== null && (
        <FormulaireBorne key={edition} id={edition === 'nouvelle' ? null : edition} onFermer={() => setEdition(null)} />
      )}
    </>
  )
}
