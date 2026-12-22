'use client'

import { useState } from 'react'
import { messageErreur } from '@/lib/api'

/** Envoi d'un formulaire : attente, erreur lisible, pas de double envoi. */
export function useEnvoi(defaut: string) {
  const [attente, setAttente] = useState(false)
  const [erreur, setErreur] = useState('')
  const envoyer = (action: (donnees: Record<string, string>) => Promise<unknown>) =>
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault()
      const formulaire = e.currentTarget
      setAttente(true)
      setErreur('')
      try {
        await action(Object.fromEntries(new FormData(formulaire)) as Record<string, string>)
      } catch (err) {
        setErreur(messageErreur(err, defaut))
      } finally {
        setAttente(false)
      }
    }
  return { attente, erreur, envoyer }
}
