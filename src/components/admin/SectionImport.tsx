'use client'

import { useRef, useState } from 'react'
import { Progression } from '@/components/ui/Attente'
import { Icon } from '@/components/ui/Icon'
import { useImportBornes } from '@/hooks/useAdmin'
import { useLanguage } from '@/hooks/useLanguage'
import { importApi, messageErreur } from '@/lib/api'
import type { ImportResult } from '@/lib/types'
import { EnTete } from './AdminUI'
import { useNavAdmin } from './adminUtils'

type Etape = 'choix' | 'envoi' | 'verifie' | 'fait' | 'erreur'

/** Import CSV en deux temps : vérifier sans rien enregistrer, puis importer. */
export function SectionImport() {
  const { t, lang } = useLanguage()
  const { dire } = useNavAdmin()
  const [etape, setEtape] = useState<Etape>('choix')
  const [fichier, setFichier] = useState<File | null>(null)
  const [rapport, setRapport] = useState<ImportResult | null>(null)
  const [erreur, setErreur] = useState('')
  const [survol, setSurvol] = useState(false)
  const envoi = useImportBornes()
  const champ = useRef<HTMLInputElement>(null)

  const choisir = (f: File | null | undefined) => {
    if (!f) return
    setFichier(f); setEtape('choix'); setRapport(null); setErreur('')
  }
  const envoyer = async (simulation: boolean) => {
    if (!fichier) return
    setEtape('envoi')
    try {
      const r = await envoi.mutateAsync({ fichier, simulation })
      setRapport(r)
      setEtape(simulation ? 'verifie' : 'fait')
      if (!simulation) dire(t('admin.import.reussi', { n: r.importees }), 'success')
    } catch (e) {
      setErreur(messageErreur(e, t('admin.import.erreur')))
      setEtape('erreur')
    }
  }
  const recommencer = () => { setEtape('choix'); setFichier(null); setRapport(null); setErreur('') }
  const modele = async () => { try { await importApi.modele() } catch { dire(t('admin.import.modele_absent'), 'warning') } }

  const ETAPES = [t('admin.import.etape.choix'), t('admin.import.etape.verifier'), t('admin.import.etape.importer')]
  const rang = etape === 'choix' && !fichier ? 0 : etape === 'fait' ? 2 : 1

  return (
    <>
      <EnTete titre={t('admin.nav.import')} sousTitre={t('admin.import.sous_titre')}>
        <button type="button" className="bouton bouton-clair" onClick={modele}><Icon name="download" size={18} />{t('admin.import.modele')}</button>
      </EnTete>

      <div className="admin-contenu admin-import">
        <ol className="admin-etapes">
          {ETAPES.map((e, i) => <li key={e} data-etat={i < rang ? 'fait' : i === rang ? 'courant' : ''}><span>{i < rang ? <Icon name="check" size={14} /> : i + 1}</span>{e}</li>)}
        </ol>

        {etape === 'choix' && !fichier && (
          <button type="button" className="admin-depot admin-depot-grand" data-survol={survol}
            onClick={() => champ.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setSurvol(true) }}
            onDragLeave={() => setSurvol(false)}
            onDrop={(e) => { e.preventDefault(); setSurvol(false); choisir(e.dataTransfer.files[0]) }}>
            <Icon name="upload" size={32} />
            <b>{t('admin.import.deposer')}</b>
            <small>{t('admin.import.formats')}</small>
          </button>
        )}
        <input ref={champ} type="file" accept=".csv,text/csv" hidden onChange={(e) => { choisir(e.target.files?.[0]); e.target.value = '' }} />

        {etape === 'choix' && fichier && (
          <section className="admin-carte">
            <div className="admin-fichier admin-fichier-pdf">
              <Icon name="file-text" size={22} />
              <span><b>{fichier.name}</b><small>{(fichier.size / 1024).toLocaleString(lang, { maximumFractionDigits: 1 })} Ko</small></span>
            </div>
            <p>{t('admin.import.pret')}</p>
            <div className="admin-boutons">
              <button type="button" className="bouton bouton-clair" onClick={recommencer}>{t('app.annuler')}</button>
              <button type="button" className="bouton" onClick={() => envoyer(true)}><Icon name="check" size={18} />{t('admin.import.verifier')}</button>
            </div>
          </section>
        )}

        {etape === 'envoi' && (
          <section className="admin-carte admin-centre" role="status">
            <Progression />
            <p>{t('admin.import.en_cours')}</p>
          </section>
        )}

        {(etape === 'verifie' || etape === 'fait') && rapport && (
          <section className="admin-carte">
            <h2>{t(rapport.simulation ? 'admin.import.verifie' : 'admin.import.rapport')}</h2>
            <ul className="admin-bilan">
              <li data-type="ok"><b>{rapport.importees}</b>{t(rapport.simulation ? 'admin.import.prets' : 'admin.import.importees')}</li>
              <li data-type="doublon"><b>{rapport.doublons}</b>{t('admin.import.doublons')}</li>
              <li data-type="erreur"><b>{rapport.erreurs}</b>{t('admin.import.lignes_erreur')}</li>
            </ul>
            {rapport.details.length > 0 && (
              <details open={rapport.erreurs > 0}>
                <summary>{t('admin.import.detail')}</summary>
                <table className="admin-tableau">
                  <thead><tr><th>{t('admin.bornes.col.matricule')}</th><th>{t('admin.bornes.col.lieu')}</th><th>{t('admin.import.resultat')}</th></tr></thead>
                  <tbody>
                    {rapport.details.map((d, i) => (
                      <tr key={i} data-type={d.statut}>
                        <td>{d.id}</td>
                        <td>{d.nom}</td>
                        <td><span className="etiquette" data-import={d.statut}><i />{t(`admin.import.statut.${d.statut}`)}</span>{d.message && <small> {d.message}</small>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            )}
            <div className="admin-boutons">
              {etape === 'verifie' ? (
                <>
                  <button type="button" className="bouton bouton-clair" onClick={recommencer}>{t('app.annuler')}</button>
                  <button type="button" className="bouton" disabled={rapport.importees === 0} onClick={() => envoyer(false)}>
                    <Icon name="check" size={18} />{t('admin.import.lancer', { n: rapport.importees })}
                  </button>
                </>
              ) : (
                <button type="button" className="bouton" onClick={recommencer}><Icon name="plus" size={18} />{t('admin.import.nouvel')}</button>
              )}
            </div>
          </section>
        )}

        {etape === 'erreur' && (
          <section className="admin-carte">
            <p className="message message-erreur" role="alert">{erreur}</p>
            <div className="admin-boutons"><button type="button" className="bouton bouton-clair" onClick={recommencer}>{t('app.reessayer')}</button></div>
          </section>
        )}
      </div>
    </>
  )
}
