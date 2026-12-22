import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'À propos et confidentialité · RGNC WebMap',
  alternates: { canonical: '/confidentialite' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
