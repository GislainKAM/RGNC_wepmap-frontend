import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applications, systeme } from './itineraire.ts'
import { azimut } from './bornes.ts'

const ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-A146B) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15'
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36'

test('système reconnu, iPad compris', () => {
  assert.equal(systeme(ANDROID), 'android')
  assert.equal(systeme(IPHONE), 'ios')
  assert.equal(systeme(MAC), 'mac')
  assert.equal(systeme(MAC, 5), 'ios')
  assert.equal(systeme(WINDOWS), 'autre')
})

test('applications proposées selon le système', () => {
  const p = { lat: 3.8667, lon: 11.5167 }
  const cles = (s: Parameters<typeof applications>[0]) => applications(s, p, 'ANT1').map((a) => a.cle)
  assert.deepEqual(cles('android'), ['appareil', 'google', 'waze'])
  assert.deepEqual(cles('ios'), ['plans', 'google', 'waze', 'mapsme'])
  assert.deepEqual(cles('mac'), ['plans', 'google', 'osm'])
  assert.deepEqual(cles('autre'), ['google', 'osm'])
  // Le sélecteur d'Android reçoit la position et le nom de la borne.
  assert.equal(applications('android', p, 'ANT 1')[0].url, 'geo:3.8667,11.5167?q=3.8667,11.5167(ANT%201)')
})

test('azimut en degrés depuis le nord', () => {
  const o = { lat: 3.8, lon: 11.5 }
  assert.ok(Math.abs(azimut(o, { lat: 3.9, lon: 11.5 })) < 0.01)
  assert.ok(Math.abs(azimut(o, { lat: 3.8, lon: 11.6 }) - 90) < 0.1)
  assert.ok(Math.abs(azimut(o, { lat: 3.7, lon: 11.5 }) - 180) < 0.01)
})
