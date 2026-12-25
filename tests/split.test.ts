import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DARK, frameOf, MAX_SINGLES, paint, pattern, piecesOf, ready, repeat, rowsOf, shares, single, splitIn, splitOut, type Pieces, type Split } from '../src/split.ts'
import { checkTile, type Tile } from '../src/tiles.ts'

const tile = (id: string, w: number, h: number, more: Partial<Tile> = {}): Tile => ({ id, ref: id, name: id, image: '', w, h, use: 'mur', finish: 'brillant', motif: 'varie', price: null, ...more })
const tiles = [tile('C', 40, 25), tile('F', 40, 25, { of: 'C', role: 'f' }), tile('D', 40, 25, { of: 'C', role: 'd' }), tile('L', 40, 8, { of: 'C', role: 'l' }), tile('seul', 20, 20), tile('perdu', 20, 20, { of: 'parti', role: 'd' })]
const all = piecesOf(tiles, tiles[0]) as Pieces, s = (part: number, deco: number, listel: number): Split => ({ part, deco, listel, rows: null }), J = .002
const kinds = (x: Split, p = all, from = 0, to = 2.5) => ready(p, x, from, to, J).join('')

test('any piece finds its model, and a tile sold alone has none', () => {
  assert.deepEqual([all.c.id, all.f?.id, all.d?.id, all.l?.id], ['C', 'F', 'D', 'L'])
  assert.equal(piecesOf(tiles, tiles[2])?.c.id, 'C'); assert.equal(piecesOf(tiles, tiles[4]), null); assert.equal(piecesOf(tiles, tiles[5]), null)
})

test('the ready layouts are the ones laid in the shop', () => {
  assert.equal(kinds(s(1, 1, 1)), 'ffflccdcccc')          // foncé, listel, clair, a row of décor at eye level, clair
  assert.equal(kinds(s(5, 1, 1)), 'ffflccdcccf')                                         // the same with foncé at the top too
  assert.equal(kinds(s(0, 0, 0)), 'c'.repeat(10)); assert.equal(kinds(s(4, 0, 0)), 'f'.repeat(10))
  assert.equal(kinds(s(1, 1, 1), { c: all.c, d: all.d! }), kinds(s(0, 1, 0)), 'pieces the model lacks are left out')
})

test('every layout fills every wall, low or high, with any size of tile', () => {
  for (const [w, h] of [[10, 10], [20, 20], [40, 25], [25, 40], [50, 20], [20, 50], [60, 120]] as const) for (const [from, to] of [[0, .7], [.9, 1.45], [0, 1.2], [.56, 2.55], [0, 3.1]] as const) {
    const p: Pieces = { c: tile('C', w, h), f: tile('F', w, h), d: tile('D', w, h), l: tile('L', w, 5) }
    for (let a = 0; a < DARK.length; a++) for (let b = 0; b < 3; b++) for (let c = 0; c < 4; c++) {
      const x = s(a, b, c), rows = rowsOf(p, x, from, to, J), last = rows.at(-1)!, name = JSON.stringify([w, h, from, to, x])
      assert.ok(last.y + last.h >= to - from - 1e-9 || rows.length === 64, name)
      rows.forEach((r, i) => assert.ok(!i || Math.abs(r.y - rows[i - 1]!.y - rows[i - 1]!.h) < 1e-9, name))
      const q = shares(p, x, from, to, J, 3), sum = q.c + q.f + q.d + q.l; assert.ok(Math.abs(sum - 1) < 1e-9 && Math.min(q.c, q.f, q.d, q.l) >= 0, name)
      if (b) assert.ok(rows.some(r => r.cells === 'd'), name)
    }
  }
})

test('shares follow the wall', () => {
  const q = shares(all, s(2, 0, 0), 0, 2.52, J, 3); assert.ok(Math.abs(q.f - .5) < .001 && Math.abs(q.c - .5) < .001)
  const line = shares(all, s(0, 0, 1), 0, 2.52, J, 3).l, ring = shares(all, s(0, 0, 3), 0, 2.52, J, 3).l
  assert.ok(Math.abs(line - .082 / 2.52) < .001); assert.ok(Math.abs(ring - (2 * 3 * .082 + 2 * (2.52 - 2 * .082) * .082) / (3 * 2.52)) < .001, 'a contour is counted on its four sides')
  const x = s(5, 0, 3), rows = rowsOf(all, x, 0, 2.5, J), f = frameOf(all, x, rows, 2.5)!; assert.ok(f[0] > .7 && f[1] < 2.4, 'it stays between the two bands of foncé')
})

test('a tile, a row and a listel can be changed on the mesh', () => {
  const rows = ['f', 'c', 'c']
  assert.deepEqual(paint(rows, 1, 6, 'd', 4), ['f', 'ccdc', 'c']); assert.deepEqual(paint(rows, 1, -1, 'd', 4), ['f', 'cccd', 'c']); assert.deepEqual(paint(['cd'], 0, null, 'c', 4), ['c'])
  const l = paint(rows, 0, 2, 'l', 4); assert.deepEqual(l, ['f', 'l', 'c', 'c']); assert.deepEqual(paint(l, 0, null, 'l', 4), l); assert.deepEqual(paint(l, 1, 0, 'c', 4), rows)
  assert.deepEqual(repeat(['ccdc', 'l'], 2), ['c', 'l']); assert.deepEqual(rows, ['f', 'c', 'c'])
})

test('a layout survives the trip through a link, and a damaged one is ignored', () => {
  for (const rows of [null, ['f', 'f', 'l', 'ccdc', 'd', 'c', 'c', 'c'], Array<string>(30).fill('c')]) { const x = { ...s(5, 2, 3), rows }, [a, b, c] = splitOut(x).split('~'); assert.deepEqual(splitIn(a, b, c), x) }
  assert.equal(splitIn('931', undefined, undefined), undefined); assert.equal(splitIn('111', '3x.<b>', undefined)?.rows, null); assert.equal(splitIn('111', '99c', undefined)?.rows?.length, 64); assert.equal(splitIn('111', 'ccccc', undefined)?.rows, null)
})

test('a piece says what it is and which model it belongs to', () => {
  const l = { ref: 'L', name: 'L', w: 40, h: 8, use: 'mur', finish: 'mat', motif: 'identique', price: null, of: 'abc', role: 'l' }
  assert.deepEqual(checkTile(l), l); assert.equal(typeof checkTile({ ...l, w: 8, h: 40 }), 'string')
  const { of: _, role: __, ...alone } = l; assert.deepEqual(checkTile({ ...l, of: '<b>' }), alone); assert.deepEqual(checkTile({ ...l, role: 'x' }), alone)
})

test('one tile changes alone, and can be put back', () => {
  const rows = ready(all, s(0, 0, 0), 0, 2.5, J), at = { wall: 2, row: 3, cell: -4 }
  const a = single(s(0, 0, 0), rows, { ...at, kind: 'd' }); assert.deepEqual([a.rows, a.singles], [null, [{ ...at, kind: 'd' }]], 'the pattern is left alone')
  assert.deepEqual(single(a, rows, { ...at, kind: 'f' }).singles, [{ ...at, kind: 'f' }]); assert.deepEqual(single(a, rows, { ...at, kind: 'c' }).singles, [])
  let many = s(0, 0, 0); for (let i = 0; i < MAX_SINGLES + 5; i++) many = single(many, rows, { wall: 0, row: 0, cell: i, kind: 'd' })
  assert.equal(many.singles!.length, MAX_SINGLES)
  const [x, y, z] = splitOut(a).split('~'); assert.deepEqual(splitIn(x, y, z), a); assert.equal(splitIn('000', '', '1.2.3l_x_1.2.9999d')?.singles, undefined)
})

test('a single tile keeps its place when a listel goes under it, and gives way to a whole row', () => {
  const x: Split = { ...s(0, 0, 0), singles: [{ wall: 0, row: 2, cell: 5, kind: 'd' }] }, rows = ['c', 'c', 'c', 'c']
  const up = pattern(x, rows, 0, null, 'l', 1); assert.equal(up.singles![0]!.row, 3); assert.equal(pattern(up, up.rows!, 1, null, 'c', 1).singles![0]!.row, 2)
  assert.deepEqual(pattern(x, rows, 2, null, 'f', 1).singles, []); assert.equal(pattern(x, rows, 2, 4, 'f', 4).singles!.length, 1); assert.equal(pattern(x, rows, 2, 1, 'f', 4).singles!.length, 0)
})

test('a single tile is counted once, not along the wall', () => {
  const plain = shares(all, s(0, 0, 0), 0, 2.52, J, 3, 6), one = shares(all, { ...s(0, 0, 0), singles: [{ wall: 0, row: 1, cell: 2, kind: 'd' }] }, 0, 2.52, J, 3, 6)
  assert.equal(plain.d, 0); assert.ok(Math.abs(one.d - .402 * .252 / (6 * 2.52)) < 1e-6); assert.ok(Math.abs(one.c + one.d - 1) < 1e-9)
})

test('a crafted link cannot keep the browser busy', () => {
  const start = performance.now(); assert.equal(splitIn('111', `${'c'.repeat(60)}!`, undefined)?.rows, null); assert.equal(splitIn('111', 'cc'.repeat(400) + '!', undefined)?.rows, null)
  assert.ok(performance.now() - start < 100)
})
