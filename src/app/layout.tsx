import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import './globals.css'
import { Providers } from './providers'

// Polices versionnées avec le code : la compilation ne dépend d'aucun service
// extérieur et le visiteur n'en contacte aucun. Licence SIL OFL, voir fonts/.
const bricolage = localFont({
  src: './fonts/bricolage-grotesque-latin-wght-normal.woff2',
  weight: '200 800',
  variable: '--font-bricolage',
  display: 'swap',
})

const publicSans = localFont({
  src: './fonts/public-sans-latin-wght-normal.woff2',
  weight: '100 900',
  variable: '--font-public-sans',
  display: 'swap',
})

const TITRE = 'RGNC WebMap'
const DESCRIPTION =
  "Retrouvez les 1 845 bornes du Réseau Géodésique National du Cameroun sur une carte et téléchargez leurs fiches signalétiques. Site personnel et gratuit."

// Open Graph : sans ces balises, un lien partagé sur WhatsApp ou LinkedIn
// n'affiche que le titre et la description, sans image. `metadataBase` est
// indispensable — og:image doit être une URL absolue, ces plateformes ne
// résolvent pas les chemins relatifs.
//
// L'image est une capture de /map plutôt que de l'accueil : c'est la carte
// qui montre ce que fait l'application. Format 1200x630 (ratio 1.91:1
// attendu, sinon recadrage) et 111 Ko — au-delà d'environ 300 Ko, WhatsApp
// ignore l'image sans rien signaler.
export const metadata: Metadata = {
  metadataBase: new URL('https://rgnc.websig.app'),
  title: TITRE,
  description: DESCRIPTION,
  keywords: ['géodésie', 'Cameroun', 'RGNC', 'WebGIS', 'bornes géodésiques'],
  authors: [{ name: 'Gislain KAM FOTSO' }],
  openGraph: {
    type: 'website',
    siteName: 'RGNC WebMap',
    locale: 'fr_FR',
    url: '/',
    title: TITRE,
    description: DESCRIPTION,
    images: [
      {
        url: '/og/apercu.jpg',
        width: 1200,
        height: 630,
        alt: 'Carte des bornes géodésiques du Réseau Géodésique National du Cameroun',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITRE,
    description: DESCRIPTION,
    images: ['/og/apercu.jpg'],
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',      // laisse gérer l'encoche et la barre de gestes
  themeColor: '#14532F',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html
      lang="fr"
      suppressHydrationWarning
      className={`${bricolage.variable} ${publicSans.variable}`}
    >
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
