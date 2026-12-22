import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lireCoordonnees, lireLatLon, lireUtm } from './coordonnees.ts'

const proche = (p: { lat: number; lon: number } | null, lat: number, lon: number, tol = 1e-4) => {
  assert.ok(p, 'position non reconnue')
  assert.ok(Math.abs(p.lat - lat) < tol && Math.abs(p.lon - lon) < tol, JSON.stringify(p))
}

test('degrés décimaux, toutes ponctuations', () => {
  for (const t of ['3.8667, 11.5167', '3.8667 11.5167', '3,8667 ; 11,5167', '3,8667, 11,5167', '3.8667°N 11.5167°E'])
    proche(lireLatLon(t), 3.8667, 11.5167)
})
test('latitude et longitude inversées', () => proche(lireLatLon('11.5167, 3.8667'), 3.8667, 11.5167))
test('degrés minutes secondes', () => {
  proche(lireLatLon('3°52\'00.12"N 11°31\'00.12"E'), 3.8667, 11.5167)
  proche(lireLatLon('3° 52′ 0,12″ N ; 11° 31′ 0,12″ E'), 3.8667, 11.5167)
})
test('UTM, zone avant ou après', async () => {
  assert.deepEqual(lireUtm('32N 779500 427700'), { zone: 32, est: 779500, nord: 427700 })
  assert.deepEqual(lireUtm('779500.5 427700,25 32'), { zone: 32, est: 779500.5, nord: 427700.25 })
  proche(await lireCoordonnees('32N 779500 427700'), 3.8655, 11.5170, 2e-3)
})
test('un matricule ou un lieu ne sont pas des coordonnées', async () => {
  for (const t of ['B100', 'Yaoundé 1', '100', '3.8667', '48.85, 2.35', 'B1 11.5', '12 34', ''])
    assert.equal(await lireCoordonnees(t), null, t)
})
