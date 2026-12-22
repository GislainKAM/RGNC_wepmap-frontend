import assert from 'node:assert/strict'
import { test } from 'node:test'
import { adresseItineraire, avancement, consigne, dureeLisible, ecartAuTrace, lireItineraire, type Etape } from './routage.ts'

// Réponse réduite du service OSRM, de la forme qu'il renvoie réellement.
const REPONSE = {
  code: 'Ok',
  waypoints: [{ location: [10.152973, 5.97014] }, { location: [10.15601, 5.97418], distance: 26 }],
  routes: [{
    distance: 640, duration: 95,
    geometry: { coordinates: [[10.152973, 5.97014], [10.153972, 5.970267], [10.15601, 5.97418]] },
    legs: [{
      steps: [
        { name: '', distance: 111.7, geometry: { coordinates: [[10.152973, 5.97014], [10.153972, 5.970267]] },
          maneuver: { type: 'depart', modifier: 'right', location: [10.152973, 5.97014] } },
        { name: 'Mulang Street', distance: 528, maneuver: { type: 'turn', modifier: 'left', location: [10.153972, 5.970267] } },
        { name: '', distance: 0, maneuver: { type: 'arrive', location: [10.15601, 5.97418] } },
      ],
    }],
  }],
}
const BORNE = { lat: 5.9743, lon: 10.1562 }

test('adresse : profil voiture ou piéton, longitude avant latitude', () => {
  const u = adresseItineraire({ lat: 5.97, lon: 10.153 }, BORNE, 'pied')
  assert.ok(u.startsWith('https://routing.openstreetmap.de/routed-foot/route/v1/driving/10.153,5.97;10.1562,5.9743?'))
  assert.ok(adresseItineraire({ lat: 5.97, lon: 10.153 }, BORNE, 'voiture').includes('/routed-car/'))
})

test('lecture : étapes, fin de route et part hors route', () => {
  const it = lireItineraire(REPONSE, 'voiture', BORNE)!
  assert.equal(it.distance, 640)
  assert.equal(it.etapes.length, 3)
  assert.equal(it.etapes[0].cap, 'est')
  assert.deepEqual(it.fin, { lat: 5.97418, lon: 10.15601 })
  assert.ok(it.horsRoute > 20 && it.horsRoute < 30)
  assert.equal(lireItineraire({ code: 'NoRoute' }, 'voiture', BORNE), null)
})

test('consignes en français et en anglais', () => {
  const [depart, virage, arrivee] = lireItineraire(REPONSE, 'voiture', BORNE)!.etapes
  assert.equal(consigne(depart, 'fr'), "Partez vers l'est")
  assert.equal(consigne(virage, 'fr'), 'Tournez à gauche sur Mulang Street')
  assert.equal(consigne(virage, 'en'), 'Turn left onto Mulang Street')
  assert.equal(consigne(arrivee, 'fr'), 'Fin de la route, au plus près de la borne')
  const rond: Etape = { type: 'roundabout', modificateur: 'right', nom: '', distance: 0, lieu: BORNE, sortie: 2 }
  assert.equal(consigne(rond, 'fr'), 'Au rond-point, prenez la 2e sortie')
})

test('avancement le long du tracé, dans les deux sens', () => {
  const it = lireItineraire(REPONSE, 'voiture', BORNE)!
  assert.deepEqual(it.sommets, [0, 1, 2])
  const auDepart = avancement(it, { lat: 5.97014, lon: 10.152973 })
  assert.equal(auDepart.etape, 1)
  assert.ok(Math.abs(auDepart.jusqua - it.cumul[1]) < 1)
  const apresVirage = avancement(it, { lat: 5.9703, lon: 10.1541 })
  assert.equal(apresVirage.etape, 2)
  // Demi-tour : revenu au départ, la prochaine manœuvre redevient le virage.
  assert.equal(avancement(it, { lat: 5.97014, lon: 10.152973 }).etape, 1)
  assert.ok(apresVirage.restant < auDepart.restant)
  // Au milieu du premier segment : le virage reste la prochaine manœuvre, à mi-distance.
  const milieu = avancement(it, { lat: 5.9702035, lon: 10.1534725 })
  assert.equal(milieu.etape, 1)
  assert.ok(Math.abs(milieu.jusqua - it.cumul[1] / 2) < 2)
})

test('écart au tracé et durées', () => {
  const trace: [number, number][] = [[10.15, 5.97], [10.16, 5.97]]
  assert.ok(ecartAuTrace({ lat: 5.97, lon: 10.15 }, trace) < 1)
  assert.ok(ecartAuTrace({ lat: 5.98, lon: 10.15 }, trace) > 1000)
  assert.equal(dureeLisible(95, 'fr'), '2 min')
  assert.equal(dureeLisible(3900, 'fr'), '1 h 05')
  assert.equal(dureeLisible(3600, 'en'), '1 h')
})
