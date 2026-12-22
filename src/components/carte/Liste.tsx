'use client'

import { useState } from 'react'
import { useLanguage } from '@/hooks/useLanguage'
import type { TranslationKey } from '@/lib/i18n/fr'
import { cap, distance, distanceLisible, nomProjet, type Borne } from '@/lib/bornes'
import type { PositionGeo } from '@/lib/coordonnees'
import { Symbole } from './Symbole'

const PAS = 30

export interface Cases {
  cochees: ReadonlySet<number>
  /** La limite est atteinte : les cases vides se bloquent. */
  pleines: boolean
  onBasculer: (id: number) => void
}

interface ListeProps {
  bornes: Borne[]
  depuis: PositionGeo | null
  onChoisir: (id: number) => void
  /** Présentes quand une commune est choisie : sélection pour le KML. */
  cases: Cases | null
}

type T = (cle: TranslationKey, valeurs?: Record<string, string | number>) => string

/** État lisible, et la date quand quelqu'un est allé voir. */
export function libelleEtat(b: Borne, t: T, lang: string) {
  const etat = t(`etat.${b.etat}`)
  if (!b.verifiee || b.etat === 'inconnu') return etat
  return `${etat} · ${t('liste.vue_le', { date: new Date(b.verifiee).toLocaleDateString(lang) })}`
}

/** À monter avec une `key` liée aux critères : une nouvelle recherche repart du début. */
export function Liste({ bornes, depuis, onChoisir, cases }: ListeProps) {
  const { t, lang } = useLanguage()
  const [visibles, setVisibles] = useState(PAS)

  return (
    <>
      <ul className="liste">
        {bornes.slice(0, visibles).map((b) => {
          const cochee = cases?.cochees.has(b.id) ?? false
          return (
            <li key={b.id} className="ligne" data-cochee={cochee}>
              {cases && (
                <label className="ligne-case">
                  <input type="checkbox" checked={cochee} disabled={!cochee && cases.pleines}
                    onChange={() => cases.onBasculer(b.id)}
                    aria-label={t('selection.cocher', { m: b.matricule, p: nomProjet(b.projet) })} />
                </label>
              )}
              <button type="button" className="ligne-bouton" onClick={() => onChoisir(b.id)}>
                <Symbole ordre={b.ordre} etat={b.etat} taille={22} />
                <span className="ligne-texte">
                  <span className="ligne-titre">
                    <b>{b.matricule}</b>
                    {b.projet && <span>{nomProjet(b.projet)}</span>}
                  </span>
                  <span className="ligne-lieu">
                    {[b.nom !== b.matricule && b.nom, b.commune || b.region].filter(Boolean).join(', ')}
                  </span>
                  <span className="ligne-etat" data-etat={b.etat}>{libelleEtat(b, t, lang)}</span>
                </span>
                {depuis && (
                  <span className="ligne-distance">
                    <b>{distanceLisible(distance(depuis, b), lang)}</b>
                    <span>{t(`cap.${cap(depuis, b)}`)}</span>
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
      {bornes.length > visibles && (
        <button type="button" className="bouton bouton-clair bouton-large" onClick={() => setVisibles((n) => n + PAS)}>
          {t('liste.plus')}
        </button>
      )}
    </>
  )
}
