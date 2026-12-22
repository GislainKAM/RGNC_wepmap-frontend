/**
 * RGNC WebMap — Hooks admin (TanStack Query)
 * Données réelles depuis le backend Django — sections admin seulement.
 */
'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  pointApi, signalementApi, utilisateurApi, importApi,
} from '@/lib/api'
import type { ParamsComptes, SignalementMaj } from '@/lib/api'
import type {
  SaisieBorne, StatutBorne, UtilisateurAdmin, FiltresCarteState,
} from '@/lib/types'

// ── Clés de cache ─────────────────────────────────────────────────

export const ADMIN_KEYS = {
  bornes:      (p: Record<string, unknown>) => ['admin', 'bornes', p],
  borneDetail: (id: number)                 => ['admin', 'bornes', id],
  signalements:(p: Record<string, unknown>) => ['admin', 'signalements', p],
  users:       (p: ParamsComptes) => ['admin', 'users', p],
} as const

// ═══════════════════════════════════════════════════════════════
// BORNES — list + detail + mutations
// ═══════════════════════════════════════════════════════════════

/** Liste paginée des bornes pour le tableau admin */
export function useAdminBornes(
  filtres: Partial<FiltresCarteState> = {},
  page = 1,
  pageSize = 25,
) {
  return useQuery({
    queryKey: ADMIN_KEYS.bornes({ ...filtres, page, pageSize }),
    queryFn:  () => pointApi.list(filtres, page, pageSize),  // pageSize transmis à l'API
    staleTime: 60 * 1000,    // 1 min
    gcTime:    5 * 60 * 1000,
    placeholderData: (prev) => prev,
  })
}

/** Détail complet d'une borne pour le formulaire d'édition */
export function useAdminBorneDetail(id: number | null) {
  return useQuery({
    queryKey: ADMIN_KEYS.borneDetail(id!),
    queryFn:  () => pointApi.detail(id!),
    enabled:  id !== null,
    staleTime: 5 * 60 * 1000,
    gcTime:   10 * 60 * 1000,
  })
}

/** Créer une borne */
export function useCreateBorne() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: SaisieBorne) => pointApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'bornes'] })
      qc.invalidateQueries({ queryKey: ['bornes'] })
    },
  })
}

/** Modifier une borne */
export function useUpdateBorne() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<SaisieBorne> }) =>
      pointApi.update(id, data),
    onSuccess: (_result, { id }) => {
      qc.invalidateQueries({ queryKey: ['admin', 'bornes'] })
      qc.invalidateQueries({ queryKey: ADMIN_KEYS.borneDetail(id) })
      qc.invalidateQueries({ queryKey: ['bornes'] })
    },
  })
}

/** Même état pour plusieurs bornes, l'une après l'autre. */
export function useChangerEtat() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ ids, statut }: { ids: number[]; statut: StatutBorne }) => {
      for (const id of ids) await pointApi.update(id, { statut })
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'bornes'] })
      qc.invalidateQueries({ queryKey: ['bornes'] })
    },
  })
}

/** Supprimer une ou plusieurs bornes */
export function useDeleteBornes() {
  const qc = useQueryClient()
  return useMutation({
    // L'une après l'autre : un échec n'efface pas la trace des précédentes.
    mutationFn: async (ids: number[]) => {
      for (const id of ids) await pointApi.delete(id)
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'bornes'] })
      qc.invalidateQueries({ queryKey: ['bornes'] })
    },
  })
}

// ═══════════════════════════════════════════════════════════════
// SIGNALEMENTS — list + mutation statut
// ═══════════════════════════════════════════════════════════════

/** Liste des signalements avec filtre optionnel */
export function useSignalements(params: { statut?: string; page?: number } = {}, actif = true) {
  return useQuery({
    enabled:   actif,
    queryKey:  ADMIN_KEYS.signalements(params),
    // Le kanban répartit tout en colonnes : une page partielle fausserait
    // les compteurs et masquerait des signalements (plafond serveur : 500).
    queryFn:   () => signalementApi.list({ ...params, page_size: 500 }),
    staleTime: 30 * 1000,
    gcTime:    5 * 60 * 1000,
    // Polling uniquement quand la fenêtre est active (évite les requêtes en arrière-plan)
    refetchInterval: (query) =>
      query.state.status === 'success' && document.visibilityState === 'visible'
        ? 60 * 1000
        : false,
    refetchIntervalInBackground: false,
  })
}

/** Changer le statut d'un signalement (kanban) */
export function useUpdateSignalement() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: SignalementMaj }) =>
      signalementApi.update(id, data),
    onSuccess: (_r, { data }) => {
      qc.invalidateQueries({ queryKey: ['admin', 'signalements'] })
      // La résolution peut avoir changé le statut de la borne : carte,
      // fiche, historique et statistiques sont à rafraîchir.
      if (data.statut_borne) {
        qc.invalidateQueries({ queryKey: ['bornes'] })
        qc.invalidateQueries({ queryKey: ['admin', 'bornes'] })
      }
    },
  })
}

// ═══════════════════════════════════════════════════════════════
// UTILISATEURS
// ═══════════════════════════════════════════════════════════════

export function useAdminUsers(params: ParamsComptes = {}, actif = true) {
  return useQuery({
    enabled:   actif,
    queryKey:  ADMIN_KEYS.users(params),
    queryFn:   () => utilisateurApi.lister(params),
    staleTime: 60 * 1000,
    placeholderData: (prev) => prev,
  })
}

/** Changer le rôle ou suspendre l'accès */
export function useUpdateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Pick<UtilisateurAdmin, 'role' | 'actif'>> }) =>
      utilisateurApi.modifier(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'users'] }),
  })
}

export function useRenvoyerConfirmation() {
  return useMutation({ mutationFn: (id: number) => utilisateurApi.renvoyer(id) })
}

// ═══════════════════════════════════════════════════════════════
// IMPORT
// ═══════════════════════════════════════════════════════════════

/** Avec `simulation`, chaque ligne est vérifiée sans rien enregistrer. */
export function useImportBornes() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ fichier, simulation }: { fichier: File; simulation: boolean }) =>
      importApi.envoyer(fichier, simulation),
    onSuccess: (r) => {
      if (r.simulation) return
      qc.invalidateQueries({ queryKey: ['admin', 'bornes'] })
      qc.invalidateQueries({ queryKey: ['bornes'] })
    },
  })
}
