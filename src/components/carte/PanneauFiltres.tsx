'use client'

import { useId } from 'react'
import { useLanguage } from '@/hooks/useLanguage'
import { SANS_FILTRE, nbFiltres, valeurs, type Borne, type EtatBorne, type Filtres } from '@/lib/bornes'
import { Symbole } from './Symbole'

const ETATS: EtatBorne[] = ['actif', 'degrade', 'detruit', 'inconnu']

function Choix({ libelle, valeur, options, vide, inactif, onChange }: {
  libelle: string; valeur: string; options: string[]; vide: string; inactif?: boolean; onChange: (v: string) => void
}) {
  const id = useId()
  return (
    <div className="champ">
      <label htmlFor={id}>{libelle}</label>
      <select id={id} value={valeur} disabled={inactif} onChange={(e) => onChange(e.target.value)}>
        <option value="">{vide}</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  )
}

export function PanneauFiltres({ bornes, filtres, onChange }: {
  bornes: Borne[]; filtres: Filtres; onChange: (f: Filtres) => void
}) {
  const { t } = useLanguage()
  // Chaque liste ne propose que des lieux où il y a réellement des bornes.
  const dansRegion = bornes.filter((b) => b.region === filtres.region)
  const dansDepartement = dansRegion.filter((b) => b.departement === filtres.departement)

  return (
    <div className="filtres" id="filtres">
      <Choix libelle={t('filtre.region')} valeur={filtres.region} vide={t('filtre.toutes')}
        options={valeurs(bornes, 'region')}
        onChange={(region) => onChange({ ...filtres, region, departement: '', commune: '' })} />
      {filtres.region && (
        <Choix libelle={t('filtre.departement')} valeur={filtres.departement} vide={t('filtre.tous')}
          options={valeurs(dansRegion, 'departement')}
          onChange={(departement) => onChange({ ...filtres, departement, commune: '' })} />
      )}
      {filtres.departement && (
        <Choix libelle={t('filtre.commune')} valeur={filtres.commune} vide={t('filtre.toutes')}
          options={valeurs(dansDepartement, 'commune')}
          onChange={(commune) => onChange({ ...filtres, commune })} />
      )}

      {/* Les choix portent les symboles de la carte : ils servent de légende. */}
      <fieldset>
        <legend>{t('filtre.etat')}</legend>
        <div className="pastilles">
          {ETATS.map((e) => (
            <button key={e} type="button" className="pastille" aria-pressed={filtres.etat === e}
              onClick={() => onChange({ ...filtres, etat: filtres.etat === e ? '' : e })}>
              <Symbole ordre={3} etat={e} taille={16} />{t(`etat.${e}`)}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>{t('filtre.ordre')}</legend>
        <div className="pastilles">
          {([1, 2, 3] as const).map((o) => (
            <button key={o} type="button" className="pastille" aria-pressed={filtres.ordre === o}
              onClick={() => onChange({ ...filtres, ordre: filtres.ordre === o ? null : o })}>
              <Symbole ordre={o} etat="inconnu" taille={16} />{t(`ordre.${o}`)}
            </button>
          ))}
        </div>
      </fieldset>

      {nbFiltres(filtres) > 0 && (
        <button type="button" className="lien" onClick={() => onChange(SANS_FILTRE)}>{t('filtre.effacer')}</button>
      )}
    </div>
  )
}
