'use client'

import { createContext, useCallback, useContext, useRef, useState } from 'react'

export type AdminSection = 'ensemble' | 'bornes' | 'signalements' | 'import' | 'utilisateurs'
export const SECTIONS: AdminSection[] = ['ensemble', 'bornes', 'signalements', 'import', 'utilisateurs']

export type FiltreComptes = 'tous' | 'attente' | 'admin'

/** Où aller, et ce qu'il faut y ouvrir. */
export interface Cible {
  section: AdminSection
  /** Signalement à afficher. */
  signalement?: number
  /** Comptes à lister d'emblée. */
  comptes?: FiltreComptes
  /** Ouvre le formulaire d'une nouvelle borne. */
  nouvelle?: boolean
}

export type ToastType = 'success' | 'info' | 'warning' | 'danger'
export interface Toast { id: number; msg: string; type: ToastType }
export type Dire = (msg: string, type?: ToastType) => void

export function useToast() {
  const [toasts, setToasts] = useState<Toast[]>([])
  const compteur = useRef(0)
  const push = useCallback<Dire>((msg, type = 'info') => {
    const id = ++compteur.current
    setToasts((t) => [...t, { id, msg, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), type === 'danger' ? 9000 : 4500)
  }, [])
  return { toasts, push }
}

interface NavAdmin {
  aller: (c: Cible) => void
  ouvrirMenu: () => void
  initiales: string
  dire: Dire
}

export const NavAdminContexte = createContext<NavAdmin | null>(null)

/** Navigation entre sections, menu du téléphone et messages : fournis par la page. */
export function useNavAdmin(): NavAdmin {
  const nav = useContext(NavAdminContexte)
  if (!nav) throw new Error('useNavAdmin hors de la page d\'administration')
  return nav
}
