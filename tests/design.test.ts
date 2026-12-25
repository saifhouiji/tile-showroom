import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import examples from '../src/examples.json' with { type: 'json' }
import { fromHash, quantity, partsOf, roomName, SECTIONS, toHash, type Design } from '../src/design.ts'
import { checkShop, checkTile } from '../src/tiles.ts'

test('a design survives the trip through a link', () => {
  const d: Design = { room: 'jardin-simple', sol: { ref: 'MB 60/60-é', laying: 'diagonale', joint: 2 }, mur: null, mur2: { ref: 'A&h=2', laying: 'decalee', joint: 0 }, height: 2, paint: 3, meubles: { bas: 3, haut: 5, plan: 2 } }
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
  const t = { w: 60, h: 60, price: 45.5 }
  const q = quantity(10, t, 'droite')
  assert.equal(q.pieces, 31); assert.ok(Math.abs(q.m2 - 11.16) < 1e-9); assert.ok(Math.abs(q.price! - 507.78) < 1e-6)
  assert.equal(quantity(10, t, 'diagonale').pieces, 32)
  assert.equal(quantity(3.6, { ...t, price: null }, 'droite').price, null)
})

test('a tile is checked before it is published', () => {
  const ok = { ref: ' R-1 ', name: 'Bleu', w: 20, h: 20, use: 'mur', finish: 'mat', motif: 'rosace', price: '' }
  assert.deepEqual(checkTile(ok), { ...ok, ref: 'R-1', price: null })
  for (const bad of [{ ref: '<b>' }, { ref: 'a~b' }, { name: '' }, { w: 0 }, { h: 'x' }, { use: 'toit' }, { price: -1 }, { h: 30 }]) assert.equal(typeof checkTile({ ...ok, ...bad }), 'string', JSON.stringify(bad))
  assert.equal(typeof checkTile(null), 'string')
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
