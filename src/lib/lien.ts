/**
 * Lit un secret reçu par e-mail puis l'efface de l'adresse.
 *
 * Il est placé après « # », que le navigateur n'envoie à aucun serveur. Les
 * liens des versions précédentes le portaient après « ? » : on accepte les deux.
 */
export function lireLien(...cles: string[]): Record<string, string> {
  const { hash, search, pathname } = window.location
  const fragment = new URLSearchParams(hash.slice(1))
  const requete = new URLSearchParams(search)
  const valeurs = Object.fromEntries(cles.map((c) => [c, fragment.get(c) ?? requete.get(c) ?? '']))
  if (Object.values(valeurs).some(Boolean)) window.history.replaceState(null, '', pathname)
  return valeurs
}
