/**
 * Réduit une photo avant l'envoi : une image de téléphone pèse 4 à 12 Mo, et
 * le serveur en refuse plus de 5. Ramenée à 1 600 px, elle passe sous 500 Ko,
 * ce qui compte en 3G.
 */
const COTE_MAX = 1600

export async function reduirePhoto(fichier: File): Promise<Blob> {
  const image = await createImageBitmap(fichier, { imageOrientation: 'from-image' })
  const echelle = Math.min(1, COTE_MAX / Math.max(image.width, image.height))
  const toile = document.createElement('canvas')
  toile.width = Math.round(image.width * echelle)
  toile.height = Math.round(image.height * echelle)
  toile.getContext('2d')!.drawImage(image, 0, 0, toile.width, toile.height)
  image.close()
  return new Promise((ok, ko) =>
    toile.toBlob((b) => (b ? ok(b) : ko(new Error('photo illisible'))), 'image/jpeg', 0.82))
}
