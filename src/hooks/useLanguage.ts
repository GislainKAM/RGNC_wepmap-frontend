'use client'

/**
 * RGNC WebMap — Langue de l'interface (français / anglais)
 * Usage : const { t, lang, basculer } = useLanguage()
 */

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import fr, { type TranslationKey } from '@/lib/i18n/fr'
import en from '@/lib/i18n/en'

export type Lang = 'fr' | 'en'

const dictionnaires: Record<Lang, Record<TranslationKey, string>> = { fr, en }

interface LanguageStore {
  lang: Lang
  basculer: () => void
  /** Les `{mots}` du texte sont remplacés par `valeurs`. */
  t: (cle: TranslationKey, valeurs?: Record<string, string | number>) => string
}

export const useLanguage = create<LanguageStore>()(
  persist(
    (set, get) => ({
      lang: 'fr',
      basculer: () => set({ lang: get().lang === 'fr' ? 'en' : 'fr' }),
      t: (cle, valeurs) =>
        (dictionnaires[get().lang][cle] ?? fr[cle] ?? cle)
          .replace(/\{(\w+)\}/g, (_, mot) => String(valeurs?.[mot] ?? '')),
    }),
    // skipHydration : la préférence se lit après montage (voir providers.tsx),
    // sinon le rendu serveur et le premier rendu client diffèrent.
    { name: 'rgnc-lang', partialize: (s) => ({ lang: s.lang }), skipHydration: true },
  ),
)
