/**
 * RGNC WebMap — Données des bornes
 */
'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { pointApi, zoneInteretApi } from '@/lib/api'
import { useAuth } from './useAuth'

export const CLES = {
  toutes:     ['bornes', 'toutes'] as const,
  detail:     (id: number) => ['bornes', id] as const,
  fiche:      (id: number) => ['bornes', id, 'fiche'] as const,
  historique: (id: number) => ['bornes', id, 'historique'] as const,
  stats:      ['bornes', 'stats'] as const,
}

export function useBornes() {
  const etat = useAuth((s) => s.etat)
  return useQuery({
    // Positions exactes une fois connecté, arrondies sinon : deux listes.
    queryKey: [...CLES.toutes, etat === 'connecte'],
    queryFn: pointApi.toutes,
    // Serveur injoignable : la liste publique, qui se rechargera seule ensuite.
    enabled: etat !== 'attente',
    staleTime: 10 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    placeholderData: (precedent) => precedent,
  })
}

export function useContourPays() {
  return useQuery({ queryKey: ['contour'], queryFn: () => zoneInteretApi.get(), staleTime: Infinity, retry: 1 })
}

export interface IdsZone { regionId: number | null; departementId: number | null; communeId: number | null }

/**
 * Contour de la région, du département ou de la commune filtrés.
 * Le précédent reste affiché le temps de charger le suivant : le masque ne
 * clignote pas d'un niveau à l'autre.
 */
export function useZoneFiltree(ids: IdsZone) {
  const actif = ids.communeId ?? ids.departementId ?? ids.regionId
  return useQuery({
    queryKey: ['zone', ids.communeId, ids.departementId, ids.regionId],
    queryFn: () => zoneInteretApi.get(ids),
    enabled: actif != null,
    staleTime: Infinity,
    placeholderData: keepPreviousData,
    retry: 1,
  })
}

/** Détail, réservé aux comptes connectés. */
export function useDetailBorne(id: number | null) {
  const connecte = useAuth((s) => s.etat === 'connecte')
  return useQuery({
    queryKey: CLES.detail(id!),
    queryFn: () => pointApi.detail(id!),
    enabled: id !== null && connecte,
    staleTime: 10 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  })
}

/** Métadonnées du PDF — utilisé par l'administration. */
export function useFicheSignaletique(id: number | null) {
  return useQuery({
    queryKey: CLES.fiche(id!),
    queryFn: () => pointApi.fiche(id!),
    enabled: id !== null,
    staleTime: 10 * 60 * 1000,
    // Pas de fiche : le 404 est une réponse, inutile de réessayer.
    retry: (n, e: any) => e?.response?.status !== 404 && n < 2,
  })
}

export function useHistorique(id: number, ouvert: boolean) {
  return useQuery({ queryKey: CLES.historique(id), queryFn: () => pointApi.historique(id), enabled: ouvert })
}

export function useStats() {
  return useQuery({ queryKey: CLES.stats, queryFn: pointApi.stats, staleTime: 5 * 60 * 1000 })
}

export function useSignaler(id: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (d: Parameters<typeof pointApi.signaler>[1]) => pointApi.signaler(id, d),
    onSuccess: () => qc.invalidateQueries({ queryKey: CLES.detail(id) }),
  })
}
