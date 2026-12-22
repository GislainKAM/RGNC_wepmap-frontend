/**
 * RGNC WebMap — Session de l'utilisateur
 */
'use client'

import { create } from 'zustand'
import type { AxiosError } from 'axios'
import { authApi, profilApi, session } from '@/lib/api'
import type { ProfilUtilisateur, ConnexionFormData } from '@/lib/types'

interface AuthState {
  user: ProfilUtilisateur | null
  /**
   * `attente` tant que la session enregistrée n'a pas été vérifiée ;
   * `injoignable` quand le serveur n'a pas répondu : la session est gardée,
   * mais aucun compte n'est chargé, donc rien ne doit se comporter comme connecté.
   */
  etat: 'attente' | 'anonyme' | 'connecte' | 'injoignable'
  charger:    () => Promise<void>
  connecter:  (d: ConnexionFormData) => Promise<void>
  deconnecter: () => Promise<void>
  modifier:   (d: Partial<ProfilUtilisateur>) => Promise<void>
  oublier:    () => void
}

export const useAuth = create<AuthState>((set) => ({
  // Identique au premier rendu serveur et client : la session se lit après
  // montage, sinon React signale un écart d'hydratation.
  user: null,
  etat: 'attente',

  charger: async () => {
    if (!session.acces()) { set({ user: null, etat: 'anonyme' }); return }
    try {
      set({ user: await profilApi.lire(), etat: 'connecte' })
    } catch (e) {
      // Une coupure de réseau n'est pas une déconnexion : la session est gardée
      // et sera revérifiée au retour du réseau (voir providers.tsx).
      const refuse = [401, 403].includes((e as AxiosError).response?.status ?? 0)
      set({ user: null, etat: refuse || !session.acces() ? 'anonyme' : 'injoignable' })
    }
  },

  connecter: async (d) => {
    await authApi.connexion(d)
    set({ user: await profilApi.lire(), etat: 'connecte' })
  },

  deconnecter: async () => {
    set({ user: null, etat: 'anonyme' })
    await authApi.deconnexion()
  },

  modifier: async (d) => set({ user: await profilApi.modifier(d) }),

  oublier: () => { session.fermer(); set({ user: null, etat: 'anonyme' }) },
}))
