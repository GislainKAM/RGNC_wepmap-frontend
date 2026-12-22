import type { MetadataRoute } from 'next'

// /sitemap.xml renvoyait 404 et rien ne le déclarait.
//
// Le reste de l'application (/admin, /profil, /auth) porte une balise robots
// noindex. L'accueil n'est qu'une redirection vers /map : on ne le liste pas.
//
// Ni lastModified ni changeFrequency ni priority : Google ignore les deux
// derniers depuis longtemps, et le premier vaudrait la date de la dernière
// image Docker, pas celle du contenu. Un lastmod qui ment coûte plus qu'un
// lastmod absent.
export default function sitemap(): MetadataRoute.Sitemap {
  const base = 'https://rgnc.websig.app'
  return [{ url: `${base}/map` }, { url: `${base}/confidentialite` }]
}
