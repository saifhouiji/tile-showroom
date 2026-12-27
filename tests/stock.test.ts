import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ago, find, isLate, quantity, type Item } from '../src/stock/list.ts'

const item = (over: Partial<Item>): Item => ({ ref: 'A', name: 'Vis', search: 'a vis', category: '', unit: 'pièce', qty: 5000, min: 0, at: [5000], ...over })

test('an article is found without accents, and each filter follows the rule of HouijiStore', () => {
  const list = [item({ ref: 'E8', search: 'e8 ecrou d8 inox' }), item({ ref: 'B', qty: 1999, min: 2000 }), item({ ref: 'C', qty: 2000, min: 2000 }), item({ ref: 'D', qty: -500 })], refs = (q: string, f: Parameters<typeof find>[2]) => find(list, q, f).map(i => i.ref)
  assert.deepEqual(refs('Écrou  Ø8', 'tous'), ['E8']); assert.equal(refs('', 'tous').length, 4); assert.deepEqual(refs('', 'bas'), ['B']); assert.deepEqual(refs('', 'vide'), ['D'])
})
test('quantities and ages are written as in the shop', () => {
  assert.deepEqual([quantity(1_250_500, 'm'), quantity(1000, 'pièce'), quantity(3000, 'rouleau'), quantity(-2000, 'boîte'), quantity(0)], ['1\u00a0250,5\u00a0m', '1\u00a0pièce', '3\u00a0rouleaux', '-2\u00a0boîtes', '0'])
  assert.deepEqual([ago(0, 59_000), ago(0, 61_000)], ['à l’instant', 'il y a 1 min']); assert.deepEqual([isLate(0, 30 * 60_000), isLate(0, 31 * 60_000)], [false, true])
})
