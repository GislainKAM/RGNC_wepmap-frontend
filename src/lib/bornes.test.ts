import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chercher, distance, distanceLisible, filtrer, SANS_FILTRE, type Borne } from './bornes.ts'

const b = (id: number, matricule: string, plus: Partial<Borne> = {}): Borne => ({
  id, matricule, projet: 'Soa_Densif', nom: '', ordre: 3, etat: 'inconnu', verifiee: null, regionId: null, departementId: null, communeId: null,
  region: 'Centre', departement: '', commune: '', lat: 3, lon: 11, ...plus,
})
const ids = (l: Borne[]) => l.map((x) => x.id)

test('sans accents ni casse', () =>
  assert.deepEqual(ids(chercher([b(1, 'A', { commune: 'Ébolowa 1er' }), b(2, 'B')], 'ebolowa')), [1]))
test('matricule exact avant les partiels', () =>
  assert.deepEqual(ids(chercher([b(1, 'B1000'), b(2, 'X', { nom: 'près de B100' }), b(3, 'B100')], 'b100')), [3, 1, 2]))
test('matricule et projet ensemble', () =>
  assert.deepEqual(ids(chercher([b(1, 'B100'), b(2, 'B100', { projet: 'GAROUA' })], 'B100 garoua')), [2]))
test('filtres cumulés', () =>
  assert.deepEqual(ids(filtrer([b(1, 'A'), b(2, 'B', { etat: 'detruit' })], { ...SANS_FILTRE, region: 'Centre', etat: 'detruit' })), [2]))
test('distance Yaoundé – Douala ≈ 200 km', () => {
  const d = distance({ lat: 3.8667, lon: 11.5167 }, { lat: 4.05, lon: 9.7 })
  assert.ok(d > 195_000 && d < 210_000)
  assert.equal(distanceLisible(1234, 'fr'), '1,2 km')
})

test('cap : huit secteurs, vus depuis le départ', async () => {
  const { cap } = await import('./bornes.ts')
  const o = { lat: 3.8, lon: 11.5 }
  assert.equal(cap(o, { lat: 3.9, lon: 11.5 }), 'nord')
  assert.equal(cap(o, { lat: 3.8, lon: 11.6 }), 'est')
  assert.equal(cap(o, { lat: 3.7, lon: 11.4 }), 'sud-ouest')
  assert.equal(cap(o, { lat: 3.9, lon: 11.4 }), 'nord-ouest')
})
