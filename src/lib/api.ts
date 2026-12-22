/**
 * RGNC WebMap — Client API
 * Toutes les requêtes vers le serveur passent par ici.
 */

import axios, { AxiosError, AxiosInstance } from 'axios'
import { API_URL, JWT_ACCESS_KEY, JWT_REFRESH_KEY } from './constants'
import type { Borne } from './bornes'
import type {
  SaisieBorne,
  Region, Departement, Commune,
  PointGeodesiqueLight, PointGeodesiqueDetail, FicheSignaletique,
  Signalement, ProfilUtilisateur, UtilisateurAdmin, StatsRGNC,
  GeoJSONFeatureCollection, GeoJSONFeatureCollectionPaginated,
  PaginatedResponse, ImportResult,
  JWTTokens, FiltresCarteState, InscriptionFormData, ConnexionFormData,
  ZoneInteret, StatutBorne, TypeSignalement, HistoriqueStatut,
} from './types'

export type SignalementMaj = Partial<Signalement> & { statut_borne?: StatutBorne }

// ═══════════════════════════════════════════════════════════════
// SESSION
// ═══════════════════════════════════════════════════════════════

export const session = {
  acces:         () => (typeof window === 'undefined' ? null : localStorage.getItem(JWT_ACCESS_KEY)),
  renouvellement:() => (typeof window === 'undefined' ? null : localStorage.getItem(JWT_REFRESH_KEY)),
  ouvrir: (j: JWTTokens) => {
    localStorage.setItem(JWT_ACCESS_KEY, j.access)
    localStorage.setItem(JWT_REFRESH_KEY, j.refresh)
  },
  fermer: () => {
    localStorage.removeItem(JWT_ACCESS_KEY)
    localStorage.removeItem(JWT_REFRESH_KEY)
  },
}

const apiClient: AxiosInstance = axios.create({
  baseURL: API_URL,
  headers: { Accept: 'application/json' },
  timeout: 20000,
})

apiClient.interceptors.request.use((config) => {
  const jeton = session.acces()
  if (jeton) config.headers.Authorization = `Bearer ${jeton}`
  return config
})

/**
 * Renouvelle la session, une seule fois à la fois.
 *
 * Le serveur remplace le jeton de renouvellement à chaque usage et bannit
 * l'ancien. Il faut donc conserver le nouveau — l'oublier déconnectait tout le
 * monde au bout de deux heures — et faire attendre les requêtes simultanées,
 * sans quoi la deuxième présenterait un jeton déjà banni.
 */
let renouvellementEnCours: Promise<string> | null = null

function renouveler(): Promise<string> {
  renouvellementEnCours ??= axios
    .post<JWTTokens>(`${API_URL}/auth/token/refresh/`, { refresh: session.renouvellement() }, { timeout: 20000 })
    .then(({ data }) => { session.ouvrir(data); return data.access })
    .finally(() => { renouvellementEnCours = null })
  return renouvellementEnCours
}

apiClient.interceptors.response.use(undefined, async (erreur: AxiosError) => {
  const requete = erreur.config as (typeof erreur.config & { _rejouee?: boolean }) | undefined
  if (erreur.response?.status !== 401 || !requete || requete._rejouee
      || requete.url === '/auth/token/' || !session.renouvellement()) {
    return Promise.reject(erreur)
  }
  requete._rejouee = true
  // Un autre onglet a pu renouveler entre-temps : on réessaie avec son jeton.
  const envoye = String(requete.headers.Authorization ?? '').replace('Bearer ', '')
  const actuel = session.acces()
  try {
    const jeton = actuel && actuel !== envoye ? actuel : await renouveler()
    requete.headers.Authorization = `Bearer ${jeton}`
  } catch (e) {
    // Réseau coupé : la session reste valable, on ne déconnecte pas.
    if (!(e as AxiosError).response) return Promise.reject(erreur)
    session.fermer()
    window.dispatchEvent(new Event('session-expiree'))
    // Une page publique (la carte) reste consultable sans session.
    delete requete.headers.Authorization
  }
  return apiClient(requete)
})

/** Message à montrer à l'utilisateur, tiré de la réponse du serveur. */
export function messageErreur(e: unknown, defaut: string): string {
  const donnees = (e as AxiosError<any>)?.response?.data
  if (!donnees || typeof donnees !== 'object') return defaut
  if (typeof donnees.detail === 'string') return donnees.detail
  const premier = (v: any): string | undefined =>
    typeof v === 'string' ? v
      : Array.isArray(v) ? premier(v[0])
      : v && typeof v === 'object' ? premier(Object.values(v)[0]) : undefined
  return premier(donnees.errors) ?? defaut
}

function telechargerBlob(blob: Blob, nom: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nom
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** En téléchargement, le corps d'une erreur arrive lui aussi en Blob : on le relit. */
async function recupererBlob(chemin: string, params?: object): Promise<Blob> {
  try {
    return (await apiClient.get<Blob>(chemin, { params, responseType: 'blob', timeout: 90000 })).data
  } catch (e) {
    const reponse = (e as AxiosError).response
    if (reponse?.data instanceof Blob) {
      reponse.data = await reponse.data.text().then(JSON.parse).catch(() => ({}))
    }
    throw e
  }
}

// ═══════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════

/** Construit les query params depuis les filtres carte */
function buildFiltresParams(filtres: Partial<FiltresCarteState>): Record<string, string> {
  const params: Record<string, string> = {}
  if (filtres.statuts?.length)      params.statut__in  = filtres.statuts.join(',')
  if (filtres.ordres?.length)       params.ordre__in   = filtres.ordres.join(',')
  if (filtres.regionId)             params.region      = String(filtres.regionId)
  if (filtres.departementId)        params.departement = String(filtres.departementId)
  if (filtres.communeId)            params.commune     = String(filtres.communeId)
  if (filtres.reseau)               params.reseau      = filtres.reseau
  if (filtres.recherche?.trim())    params.search      = filtres.recherche.trim()
  return params
}

// ═══════════════════════════════════════════════════════════════
// API — DÉCOUPAGE ADMINISTRATIF
// ═══════════════════════════════════════════════════════════════

export const regionApi = {
  list: (): Promise<Region[]> =>
    apiClient.get('/regions/').then(r => {
      const d = r.data
      // Backend peut retourner un tableau direct ou une réponse paginée { results: [...] }
      return Array.isArray(d) ? d : (d.results ?? [])
    }),
}

export const departementApi = {
  list: (regionId?: number) =>
    apiClient
      .get<PaginatedResponse<Departement>>('/departements/', {
        params: regionId ? { region: regionId } : {},
      })
      .then(r => r.data.results),
}

export const communeApi = {
  list: (departementId?: number) =>
    apiClient
      .get<PaginatedResponse<Commune>>('/communes/', {
        params: departementId ? { departement: departementId } : {},
      })
      .then(r => r.data.results),
}

// ═══════════════════════════════════════════════════════════════
// API — ZONE D'INTÉRÊT
// ═══════════════════════════════════════════════════════════════

export const zoneInteretApi = {
  /**
   * Emprise à mettre en évidence. Seuls les filtres administratifs comptent :
   * restreindre par statut ou par ordre change les bornes affichées, pas le
   * territoire observé — la vue ne doit pas se recadrer parce qu'on a décoché
   * « borne détruite ».
   */
  get: (filtres?: Partial<FiltresCarteState>): Promise<ZoneInteret> => {
    const params: Record<string, string> = {}
    if (filtres?.communeId)     params.commune     = String(filtres.communeId)
    if (filtres?.departementId) params.departement = String(filtres.departementId)
    if (filtres?.regionId)      params.region      = String(filtres.regionId)
    return apiClient.get<ZoneInteret>('/zone-interet/', { params }).then(r => r.data)
  },
}

// ═══════════════════════════════════════════════════════════════
// API — POINTS GÉODÉSIQUES
// ═══════════════════════════════════════════════════════════════

export const pointApi = {
  /** Toutes les bornes, en objets simples. */
  toutes: async (): Promise<Borne[]> => {
    const { data } = await apiClient.get<GeoJSONFeatureCollection>('/points/', { timeout: 60000 })
    return data.features.map(({ id, geometry, properties: p }) => ({
      id, matricule: p.matricule, projet: p.code_projet, nom: p.nom, ordre: p.ordre, etat: p.statut,
      verifiee: p.date_verification ?? null,
      region: p.region_nom ?? '', departement: p.departement_nom ?? '', commune: p.commune_nom ?? '',
      regionId: p.region_id ?? null, departementId: p.departement_id ?? null, communeId: p.commune_id ?? null,
      lon: geometry.coordinates[0], lat: geometry.coordinates[1],
    }))
  },

  /**
   * Liste paginée — retourne { count, results: [...objets plats] }
   * (transforme le GeoJSON FeatureCollection du backend en réponse standard
   *  afin que la table admin puisse lire data.results directement)
   */
  list: (filtres?: Partial<FiltresCarteState>, page = 1, pageSize = 25) =>
    apiClient
      .get<GeoJSONFeatureCollectionPaginated>('/points/', {
        params: { ...buildFiltresParams(filtres ?? {}), page, page_size: pageSize },
      })
      .then(r => {
        const d = r.data
        // Extraire les propriétés de chaque Feature GeoJSON → objet plat
        const results: PointGeodesiqueLight[] = (d.features ?? []).map(
          (f: GeoJSONFeatureCollection['features'][number] & { id?: number }) => {
            const props = (f.properties as unknown as Record<string, unknown>) ?? {}
            return {
              id: (f.id as number | undefined) ?? (props['id'] as number),
              ...props,
            } as unknown as PointGeodesiqueLight
          }
        )
        return {
          count:    d.count    ?? 0,
          next:     d.next     ?? null,
          previous: d.previous ?? null,
          results,
        }
      }),

  /** Détail d'un point par ID */
  detail: (id: number) =>
    apiClient.get<PointGeodesiqueDetail>(`/points/${id}/`).then(r => r.data),

  /** Fiche signalétique (métadonnées PDF) */
  fiche: (id: number) =>
    apiClient.get<FicheSignaletique>(`/points/${id}/fiche/`).then(r => r.data),

  telecharger: async (id: number, nom: string): Promise<void> =>
    telechargerBlob(await recupererBlob(`/points/${id}/telecharger/`), nom),

  /** Export CSV, avec les mêmes filtres que la liste. */
  exporter: async (params: Record<string, string>): Promise<void> =>
    telechargerBlob(await recupererBlob('/points/exporter/', params), 'bornes_rgnc.csv'),

  /** Jusqu'à 20 bornes d'une même commune, en KML. */
  kml: async (ids: number[], nom: string): Promise<void> =>
    telechargerBlob(await recupererBlob('/points/kml/', { ids: ids.join(',') }), nom),

  /** Dépôt ou remplacement du PDF de la fiche (admin) */
  uploadFiche: (id: number, file: File): Promise<FicheSignaletique> => {
    const form = new FormData()
    form.append('fichier_pdf', file)
    return apiClient
      .post<FicheSignaletique>(`/points/${id}/fiche/`, form, { timeout: 60000 })
      .then(r => r.data)
  },

  /** Retrait de la fiche et de son PDF (admin) */
  deleteFiche: (id: number) =>
    apiClient.delete(`/points/${id}/fiche/`),

  /** Historique des statuts */
  historique: (id: number) =>
    apiClient.get<HistoriqueStatut[]>(`/points/${id}/historique/`).then(r => r.data),

  /** Soumettre un signalement (multipart si photo présente) */
  signaler: (id: number, data: { type_signalement: TypeSignalement; description: string; photo?: Blob | null }) => {
    const fd = new FormData()
    fd.append('type_signalement', data.type_signalement)
    fd.append('description',      data.description)
    if (data.photo) fd.append('photo', data.photo, 'terrain.jpg')
    return apiClient
      .post<Signalement>(`/points/${id}/signaler/`, fd, { timeout: 60000 })
      .then(r => r.data)
  },

  /** Statistiques globales */
  stats: () =>
    apiClient.get<StatsRGNC>('/points/stats/').then(r => r.data),

  /** CRUD admin */
  create: (data: SaisieBorne) =>
    apiClient.post('/points/', data).then(r => r.data),
  update: (id: number, data: Partial<SaisieBorne>) =>
    apiClient.patch(`/points/${id}/`, data).then(r => r.data),
  delete: (id: number) =>
    apiClient.delete(`/points/${id}/`),

  /** Upload photo terrain d'une borne (multipart) */
  uploadPhoto: (id: number, photo: Blob): Promise<PointGeodesiqueDetail> => {
    const form = new FormData()
    form.append('photo', photo, 'borne.jpg')
    return apiClient
      .patch<PointGeodesiqueDetail>(`/points/${id}/`, form)
      .then(r => r.data)
  },

  /** Suppression de la photo terrain */
  deletePhoto: (id: number): Promise<PointGeodesiqueDetail> =>
    apiClient.patch<PointGeodesiqueDetail>(`/points/${id}/`, { photo: null }).then(r => r.data),
}

// ═══════════════════════════════════════════════════════════════
// API — COMPTE
// ═══════════════════════════════════════════════════════════════

export const authApi = {
  connexion: async (d: ConnexionFormData) =>
    session.ouvrir((await apiClient.post<JWTTokens>('/auth/token/', d)).data),

  inscription: (d: InscriptionFormData) => apiClient.post('/inscription/', d),

  /** Confirme l'adresse ; ouvre la session si le lien sert pour la première fois. */
  confirmerEmail: async (jeton: string): Promise<{ connecte: boolean }> => {
    const { data } = await apiClient.post<Partial<JWTTokens>>('/verification-email/confirmer/', { jeton })
    if (data.access && data.refresh) session.ouvrir(data as JWTTokens)
    return { connecte: Boolean(data.access) }
  },

  /** Sans adresse : pour le compte connecté. */
  renvoyerConfirmation: (email?: string) =>
    apiClient.post<{ detail: string }>('/verification-email/renvoyer/', { email }).then((r) => r.data.detail),

  motDePasseOublie: (email: string) => apiClient.post('/mot-de-passe/oublie/', { email }),

  reinitialiser: async (d: { uid: string; jeton: string; mot_de_passe: string }) =>
    session.ouvrir((await apiClient.post<JWTTokens>('/mot-de-passe/reinitialiser/', d)).data),

  changerMotDePasse: async (d: { actuel: string; nouveau: string }) =>
    session.ouvrir((await apiClient.post<JWTTokens>('/mot-de-passe/changer/', d)).data),

  /** Ferme aussi la session côté serveur ; sans réseau, au moins ici. */
  deconnexion: async () => {
    const refresh = session.renouvellement()
    session.fermer()
    if (refresh) await apiClient.post('/auth/deconnexion/', { refresh }).catch(() => undefined)
  },
}

export const profilApi = {
  lire:      () => apiClient.get<ProfilUtilisateur>('/profil/').then((r) => r.data),
  modifier:  (d: Partial<ProfilUtilisateur>) => apiClient.patch<ProfilUtilisateur>('/profil/', d).then((r) => r.data),
  supprimer: (mot_de_passe: string) => apiClient.delete('/profil/', { data: { mot_de_passe } }),
}

// ═══════════════════════════════════════════════════════════════
// API — SIGNALEMENTS (admin)
// ═══════════════════════════════════════════════════════════════

export const signalementApi = {
  /** Liste paginée des signalements */
  list: (params?: { statut?: string; search?: string; page?: number; page_size?: number }) =>
    apiClient
      .get<PaginatedResponse<Signalement>>('/signalements/', { params })
      .then(r => r.data),

  /** Modifier le statut / assigner un agent */
  /** statut_borne (à la résolution seulement) met à jour la borne et son historique */
  update: (id: number, data: SignalementMaj) =>
    apiClient.patch<Signalement>(`/signalements/${id}/`, data).then(r => r.data),
}

// ═══════════════════════════════════════════════════════════════
// API — UTILISATEURS (admin)
// ═══════════════════════════════════════════════════════════════

export interface ParamsComptes { search?: string; page?: number; email_verifie?: boolean; role?: 'admin' }

export const utilisateurApi = {
  lister: (params: ParamsComptes) =>
    apiClient.get<PaginatedResponse<UtilisateurAdmin>>('/utilisateurs/', { params }).then((r) => r.data),
  modifier: (id: number, d: Partial<Pick<UtilisateurAdmin, 'role' | 'actif'>>) =>
    apiClient.patch<UtilisateurAdmin>(`/utilisateurs/${id}/`, d).then((r) => r.data),
  /** Nouveau lien de confirmation, envoyé au titulaire du compte. */
  renvoyer: (id: number) =>
    apiClient.post<{ detail: string }>(`/utilisateurs/${id}/renvoyer-confirmation/`).then((r) => r.data.detail),
  exporter: async () => telechargerBlob(await recupererBlob('/utilisateurs/exporter/'), 'utilisateurs_rgnc.csv'),
}

// ═══════════════════════════════════════════════════════════════
// API — IMPORT (admin)
// ═══════════════════════════════════════════════════════════════

export const importApi = {
  /** `simulation` vérifie chaque ligne sans rien enregistrer. */
  envoyer: (fichier: File, simulation: boolean): Promise<ImportResult> => {
    const form = new FormData()
    form.append('fichier', fichier)
    form.append('simulation', simulation ? '1' : '0')
    return apiClient.post<ImportResult>('/points/importer/', form, { timeout: 120000 }).then((r) => r.data)
  },
  modele: async () => telechargerBlob(await recupererBlob('/points/modele-csv/'), 'modele_import_bornes.csv'),
}
