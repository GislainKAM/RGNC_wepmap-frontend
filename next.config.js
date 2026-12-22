const production = process.env.NODE_ENV === 'production'

/** Origine de l'API, reprise dans la politique de sécurité ci-dessous. */
const API = new URL(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api').origin

/**
 * Ce que la page a le droit de charger. Un script injecté ne pourrait ni
 * venir d'ailleurs, ni envoyer les données vers un autre site.
 *
 * `unsafe-inline` reste nécessaire aux scripts : Next.js place ses données de
 * démarrage dans la page, et un jeton par requête interdirait les pages
 * statiques. `unsafe-eval` ne sert qu'en développement.
 */
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${production ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  `img-src 'self' data: blob: ${API} https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://server.arcgisonline.com`,
  // Itinéraires du guidage : service d'OpenStreetMap, appelé depuis le navigateur.
  `connect-src 'self' ${API} https://routing.openstreetmap.de${production ? '' : ' ws:'}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Image Docker autonome
  output: 'standalone',
  poweredByHeader: false,
  transpilePackages: ['ol', '@websig-app/geo-core'],
  // Aucune image ne passe par l'optimiseur : autant ne pas l'exposer.
  images: { unoptimized: true },

  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy',   value: CSP },
          { key: 'X-Content-Type-Options',    value: 'nosniff' },
          { key: 'X-Frame-Options',           value: 'DENY' },
          { key: 'Referrer-Policy',           value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy',        value: 'camera=(), microphone=(), geolocation=(self)' },
          // Ignoré par le navigateur en HTTP, donc sans effet en local.
          ...(production ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000' }] : []),
        ],
      },
    ]
  },
}

module.exports = nextConfig
