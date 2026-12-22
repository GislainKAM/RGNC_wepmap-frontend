'use client'

import { useEffect, useRef, useState } from 'react'
import { Icon } from '@/components/ui/Icon'
import { useSignaler } from '@/hooks/useBornes'
import { useLanguage } from '@/hooks/useLanguage'
import { messageErreur } from '@/lib/api'
import { reduirePhoto } from '@/lib/photo'
import type { TypeSignalement } from '@/lib/types'

const TYPES: TypeSignalement[] = ['bon_etat', 'degradation', 'destruction', 'introuvable', 'deplacement', 'inaccessible', 'autre']

export function Signaler({ borneId, onFini, onAnnuler }: {
  borneId: number; onFini: () => void; onAnnuler: () => void
}) {
  const { t } = useLanguage()
  const envoi = useSignaler(borneId)
  const [type, setType] = useState<TypeSignalement | null>(null)
  const [description, setDescription] = useState('')
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null)
  const [erreurPhoto, setErreurPhoto] = useState(false)
  const titre = useRef<HTMLHeadingElement>(null)

  useEffect(() => { titre.current?.focus() }, [])
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url) }, [photo])

  const descriptionRequise = type !== null && type !== 'bon_etat'

  const choisirPhoto = async (fichier?: File) => {
    if (!fichier) return
    setErreurPhoto(false)
    try {
      const blob = await reduirePhoto(fichier)
      setPhoto({ blob, url: URL.createObjectURL(blob) })
    } catch {
      setErreurPhoto(true)
    }
  }

  const envoyer = (e: React.FormEvent) => {
    e.preventDefault()
    if (!type) return
    envoi.mutate(
      { type_signalement: type, description: description.trim(), photo: photo?.blob },
      { onSuccess: onFini },
    )
  }

  return (
    <form className="signaler" onSubmit={envoyer}>
      <h3 ref={titre} tabIndex={-1} id="sig-titre">{t('sig.titre')}</h3>
      <div role="radiogroup" aria-labelledby="sig-titre" className="choix">
        {TYPES.map((v) => (
          <label key={v} className="choix-option">
            <input type="radio" name="type" value={v} checked={type === v} onChange={() => setType(v)} />
            {t(`sig.${v}` as 'sig.autre')}
          </label>
        ))}
      </div>

      {type && (
        <>
          <div className="champ">
            <label htmlFor="sig-desc">
              {t('sig.description')} {!descriptionRequise && <span className="discret">({t('sig.facultatif')})</span>}
            </label>
            <textarea id="sig-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)}
              required={descriptionRequise} minLength={descriptionRequise ? 10 : undefined} maxLength={2000} />
          </div>

          {photo ? (
            <div className="signaler-photo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt="" />
              <button type="button" className="lien" onClick={() => setPhoto(null)}>{t('sig.photo_retirer')}</button>
            </div>
          ) : (
            <label className="bouton bouton-clair">
              <Icon name="camera" size={18} />{t('sig.photo')}
              <input type="file" accept="image/*" className="hors-ecran" onChange={(e) => choisirPhoto(e.target.files?.[0])} />
            </label>
          )}
          {erreurPhoto && <p className="message message-erreur" role="alert">{t('sig.photo_erreur')}</p>}
        </>
      )}

      {envoi.isError && <p className="message message-erreur" role="alert">{messageErreur(envoi.error, t('sig.erreur'))}</p>}
      <div className="actions">
        <button type="submit" className="bouton" disabled={!type || envoi.isPending}>
          {t(envoi.isPending ? 'sig.envoi' : 'sig.envoyer')}
        </button>
        <button type="button" className="bouton bouton-clair" onClick={onAnnuler}>{t('app.annuler')}</button>
      </div>
    </form>
  )
}
