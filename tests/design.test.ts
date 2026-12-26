import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import examples from '../src/examples.json' with { type: 'json' }
import { findTiles, fromHash, order, quantity, readArea, tileOf, partsOf, roomName, SECTIONS, toHash, type Design } from '../src/design.ts'
import { checkProject, PICTURE_MAX } from '../src/project.ts'
import { checkAccess, checkShop, checkTile, type Tile } from '../src/tiles.ts'

test('a design survives the trip through a link', () => {
  const d: Design = { room: 'jardin-simple', sol: { ref: 'MB 60/60-é', laying: 'diagonale', joint: 2 }, mur: null, mur2: { ref: 'A&h=2~1', laying: 'decalee', joint: 0 }, height: 2, paint: 3, meubles: { bas: 3, haut: 5, plan: 2 } }
  const { mur, ...rest } = d
  assert.equal(mur, null); assert.deepEqual(fromHash(toHash(d)), rest)
})

test('the kitchen has its five models, and every model has its files and known tiles', () => {
  const models = SECTIONS.flatMap(s => s.models), refs = new Set(examples.map(t => t.ref))
  assert.equal(SECTIONS.find(s => s.id === 'cuisine')!.models.length, 5); assert.equal(new Set(models.map(m => m.id)).size, models.length)
  for (const m of models) {
    for (const f of ['.json', '-base.webp', '-refl.webp', '-mask.webp', '-mini.webp', ...(m.meubles ? ['-parts.webp'] : [])]) assert.ok(existsSync(`public/rooms/${m.id}${f}`), m.id + f)
    for (const r of m.start) assert.ok(r === null || refs.has(r), m.id)
    assert.deepEqual(partsOf(m.id), JSON.parse(readFileSync(`public/rooms/${m.id}.json`, 'utf8')).parts ?? [], m.id)
    assert.equal(fromHash(`#p=${m.id}`).room, m.id)
  }
  assert.equal(roomName('cuisine-bleue'), 'Cuisine, modèle Bleue'); assert.equal(roomName('jardin-simple'), 'Jardin')
})

test('a damaged or foreign link is ignored', () => {
  assert.deepEqual(fromHash('#p=cave&sol=%E0%A4%A&h=9&c=77&m=1.99.0&carreau=%'), {})
  assert.deepEqual(fromHash(''), {})
})

test('quantities round up to whole pieces, with the allowance for cuts', () => {
  const t = { w: 60, h: 60 }
  const q = quantity(10, t, 'droite')
  assert.equal(q.pieces, 31); assert.ok(Math.abs(q.m2 - 11.16) < 1e-9)
  assert.equal(quantity(10, t, 'diagonale').pieces, 32)
})

test('the phone sells like the counter: whole boxes, single tiles or exact m²', () => {
  // The same cases are in tests/showroom.test.ts of HouijiStore. Change both.
  const t = { w: 20, h: 30 }, box = { unit: 'boîte', pieces: 25, price: 48 }
  assert.deepEqual(order(quantity(10, t, 'droite').pieces, { ...t, pack: box }), { count: 8, pieces: 200, m2: 12, price: 384 })
  assert.equal(order(184, { ...t, pack: { ...box, price: 45.5 } })!.price, 364, 'a special price of the box')
  assert.deepEqual(order(184, { ...t, pack: { unit: 'pièce', pieces: 1, price: 1.925 } }), { count: 184, pieces: 184, m2: 11.04, price: 354.2 })
  assert.deepEqual(order(184, { ...t, pack: { unit: 'm²', pieces: null, price: 32 } }), { count: 11.04, pieces: 184, m2: 11.04, price: 353.28 })
  assert.equal(order(184, { ...t, pack: { ...box, price: null } })!.price, null)
  assert.equal(order(184, t), null, 'an older HouijiStore does not say how it sells: no total rather than a wrong one')
})

test('an area left empty is not an area of zero', () => {
  assert.deepEqual(['', ' ', '0', '12,5', '10 m²', '10m2', '1,2345'].map(s => readArea(s).m2), [null, null, 0, 12.5, 10, 10, 1.235])
  for (const bad of ['abc', '-3', '1,2,3', '99999', '0,001', '.']) assert.deepEqual(readArea(bad), { m2: null, bad: true }, bad)
})

test('a choice follows its article, never its reference', () => {
  const list = [{ id: '7', ref: 'NOUVEAU' }, { id: '8', ref: 'ANCIEN' }] as Tile[]
  assert.equal(tileOf(list, { ref: 'ANCIEN', id: '7' })!.id, '7', 'renamed')
  assert.equal(tileOf(list, { ref: 'ANCIEN', id: '3' }), undefined, 'retired, and its reference given to another tile')
  assert.equal(tileOf(list, { ref: 'ancien' })!.id, '8', 'a link made before the ids'); assert.equal(tileOf(list, null), undefined)
  const d: Design = { room: 'cuisine-en-l', sol: { ref: 'S 1', id: '12', laying: 'droite', joint: 0 }, mur: null, mur2: { ref: 'W', id: 'W', laying: 'droite', joint: 0 }, height: 1, paint: 0, meubles: null }
  assert.match(toHash(d), /&i=12~~&/); assert.deepEqual([fromHash(toHash(d)).sol, fromHash(toHash(d)).mur2], [d.sol, { ref: 'W', laying: 'droite', joint: 0 }])
  assert.deepEqual(fromHash('#carreau=A%201&article=12'), { tile: 'A 1', tileId: '12' })
})

test('a tile is checked before it is published', () => {
  const ok = { ref: ' R-1 ', name: 'Bleu', w: 20, h: 20, use: 'mur', finish: 'mat', motif: 'rosace', price: null }
  assert.deepEqual(checkTile({ ...ok, cost: 12, stock: 40 }), { ...ok, ref: 'R-1' }, 'nothing else goes through')
  for (const bad of [{ ref: '' }, { ref: 'a\nb' }, { ref: 'x'.repeat(41) }, { name: '' }, { w: 0 }, { h: 'x' }, { use: 'toit' }, { price: -1 }, { h: 30 }]) assert.equal(typeof checkTile({ ...ok, ...bad }), 'string', JSON.stringify(bad))
  assert.equal(typeof checkTile(null), 'string')
  const pack = { unit: 'boîte', pieces: 25, price: 48 }
  assert.deepEqual(checkTile({ ...ok, pack: { ...pack, cost: 3 } }), { ...ok, ref: 'R-1', pack })
  for (const bad of [{ unit: '' }, { pieces: 0 }, { pieces: 2.5 }, { price: -1 }]) assert.deepEqual(checkTile({ ...ok, pack: { ...pack, ...bad } }), { ...ok, ref: 'R-1' }, 'only the pack is dropped')
})

test('a Tunisian number gets its country code', () => {
  assert.deepEqual(checkShop({ name: 'X', whatsapp: '20 000 000' }), { name: 'X', whatsapp: '21620000000', logo: '' })
  assert.equal(typeof checkShop({ name: 'X', whatsapp: '123' }), 'string')
})

test('a logo is a small picture and nothing else', () => {
  const shop = (logo: string) => checkShop({ name: 'X', whatsapp: '', logo })
  assert.deepEqual(shop('data:image/png;base64,AAAA'), { name: 'X', whatsapp: '', logo: 'data:image/png;base64,AAAA' })
  for (const bad of ['https://ailleurs.tn/logo.png', 'data:image/svg+xml;base64,AAAA', 'data:image/png;base64,AA"onerror=', `data:image/png;base64,${'A'.repeat(400_000)}`]) assert.equal(typeof shop(bad), 'string')
})

test('a project keeps its known fields only, and a strange one is refused', () => {
  const line = { article: '12', share: 1, waste: .1 }, surface = { name: 'Sol', m2: 4.5, lines: [line] }, room = { name: 'Cuisine', design: 'p=cuisine-en-l', fittings: ['Plan : Granito'], picture: 'data:image/jpeg;base64,AAAA', surfaces: [surface] }
  assert.deepEqual(checkProject({ rooms: [{ ...room, price: 3 }], secret: 'x' }), { rooms: [room] })
  assert.ok(checkProject({ rooms: [{ ...room, surfaces: [{ ...surface, m2: null }] }] }))
  for (const bad of [null, {}, { rooms: [] }, { rooms: [null] }, { rooms: Array(13).fill(room) }, { rooms: [{ ...room, picture: 'https://ailleurs.tn/x.jpg' }] }, { rooms: [{ ...room, picture: `data:image/jpeg;base64,${'A'.repeat(PICTURE_MAX)}` }] },
    { rooms: [{ ...room, surfaces: [{ ...surface, m2: -1 }] }] }, { rooms: [{ ...room, surfaces: [{ ...surface, m2: NaN }] }] }, { rooms: [{ ...room, surfaces: [{ ...surface, lines: [{ ...line, share: 2 }] }] }] }, { rooms: [{ ...room, surfaces: [{ ...surface, lines: [{ ...line, article: "1' OR 1" }] }] }] }])
    assert.equal(checkProject(bad), null, JSON.stringify(bad)?.slice(0, 200))
})

test('the rules of entry are checked', () => {
  assert.deepEqual(checkAccess({ open: true, hours: 24, signs: ['ABCD2345'] }), { open: true, hours: 24, signs: ['ABCD2345'], projects: false }, 'projects are off when missing')
  for (const bad of [null, { open: 1, hours: 24, signs: [] }, { open: true, hours: 0, signs: [] }, { open: true, hours: 24, signs: ['court'] }]) assert.equal(typeof checkAccess(bad), 'string')
})

test('a tile is found by its name, its reference or its size', () => {
  const t = (ref: string, name: string, w: number, h: number) => ({ ref, name, w, h }) as Tile, list = [t('MB-1', 'Marbre foncé', 60, 60), t('B 20', 'Bleu nuit', 20.5, 20)]
  const found = (q: string) => findTiles(list, q).map(x => x.ref)
  assert.deepEqual(found(''), ['MB-1', 'B 20']); assert.deepEqual(found('FONCE marbre'), ['MB-1']); assert.deepEqual(found('60 × 60'), ['MB-1']); assert.deepEqual(found('20,5x20'), ['B 20']); assert.deepEqual(found('mb-1'), ['MB-1']); assert.deepEqual(found('zzz'), [])
})
