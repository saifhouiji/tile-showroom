// A faience model sold in several pieces, and how they share a wall: rows of clair, foncé and décor, with thin listels between them.
import type { Tile } from './tiles.ts'

/** c clair, f foncé, d décor (all the size of the tile), l listel (a thin border laid in a full row). */
export type Kind = 'c' | 'f' | 'd' | 'l'
export interface Pieces { c: Tile; f?: Tile; d?: Tile; l?: Tile }
export const KINDS: { id: Kind; name: string }[] = [{ id: 'c', name: 'Clair' }, { id: 'f', name: 'Foncé' }, { id: 'd', name: 'Décor' }, { id: 'l', name: 'Listel' }]

/** One tile changed in one place: the wall (its index in the room), the row from the bottom, the cell along the wall. */
export interface Single { wall: number; row: number; cell: number; kind: Exclude<Kind, 'l'> }
/** The customer's layout: a ready one, as indexes in the lists below, or `rows` once they have changed the pattern.
 * `singles` are tiles changed on their own, over either of them. They belong to one room. */
export interface Split { part: number; deco: number; listel: number; rows: string[] | null; singles?: Single[] }
export const MAX_SINGLES = 24
export const DARK = [{ name: 'Sans', at: 0 }, { name: '1/3', at: 1 / 3 }, { name: '1/2', at: 1 / 2 }, { name: '2/3', at: 2 / 3 }, { name: 'Tout', at: 1 }, { name: 'Bas et haut', at: 1 / 3 }]
export const ENDS = 5, FULL = 4
export const DECOS = ['Sans', '1 ligne', '2 lignes'], LISTELS = ['Sans', '1 ligne', '2 lignes', 'Contour'], CONTOUR = 3
export const FIRST: Split = { part: 1, deco: 1, listel: 1, rows: null }
export const PERIODS = [1, 2, 3, 4, 6], MAX_ROWS = 64

/** One row of the wall, in metres above the start of the tiles. Its cells repeat along the wall. */
export interface Row { y: number; h: number; cells: string }

/** The pieces that go with a tile, whichever of them is given, or null when it is sold alone. */
export function piecesOf(tiles: Tile[], t: Tile | undefined): Pieces | null {
  const c = t?.of ? tiles.find(x => x.id === t.of) : t; if (!c) return null
  const p: Pieces = { c }
  for (const x of tiles) if (x.of === c.id && x.role) p[x.role] ??= x.role === 'l' ? x : { ...x, w: c.w, h: c.h }
  return p.f || p.d || p.l ? p : null
}

/** A layout without the pieces that this model does not have. */
export const only = (p: Pieces, s: Split): Split => ({ ...s, part: p.f ? s.part : 0, deco: p.d ? s.deco : 0, listel: p.l ? s.listel : 0 })
/** The pieces that a layout asks for and that are no longer in the catalogue. */
export function lost(p: Partial<Pieces> | null, s: Split): Kind[] {
  const used = s.rows ? s.rows.join('') : `${s.part ? 'f' : ''}${s.deco ? 'd' : ''}${s.listel ? 'l' : ''}`
  return (['f', 'd', 'l'] as const).filter(k => !p?.[k] && (used.includes(k) || s.singles?.some(x => x.kind === k)))
}

const base = (p: Pieces, joint: number) => p.c.h / 100 + joint, thin = (p: Pieces, joint: number) => (p.l ? p.l.h / 100 : 0) + joint

/** The kinds of the rows of a ready layout, from the bottom. `from` is where the tiles start, `to` where they end. */
export function ready(p: Pieces, s: Split, from: number, to: number, joint: number): string[] {
  const H = to - from, b = base(p, joint), part = p.f ? s.part : 0, deco = p.d ? s.deco : 0, listel = p.l ? s.listel : 0, room = H - (listel === CONTOUR ? part === ENDS ? 2 : 1 : listel) * thin(p, joint)
  const n = Math.max(1, Math.min(MAX_ROWS - 4, Math.ceil(room / b - .05)))
  const mid = part > 0 && part !== FULL && n > 1, dark = part === FULL ? n : mid ? Math.max(1, Math.min(n - 1, Math.round(H * DARK[part]!.at / b))) : 0
  const rows: Kind[] = Array.from({ length: n }, (_, i) => i < dark ? 'f' : 'c'); let lo = mid ? dark : 0, hi = n
  if (part === ENDS && n > 2) { rows[n - 1] = 'f'; hi = n - 1; if (hi - lo > 1 && room - (n - 1) * b < b * .4) { rows[n - 2] = 'f'; hi = n - 2 } }
  let first = -1, last = -1
  if (deco) {
    const free = hi - lo, eye = Math.floor((1.3 - from) / b); first = free > 2 ? Math.max(lo + 1, Math.min(hi - 2, eye)) : free > 1 ? lo + 1 : lo
    rows[first] = 'd'; last = first
    if (deco === 2) { last = first + 2 < hi ? first + 2 : first - 2 >= lo ? first - 2 : first; rows[last] = 'd'; if (last < first) [first, last] = [last, first] }
  }
  const under = new Set<number>()                        // a listel goes under each of these rows
  if (listel === CONTOUR) { under.add(lo); if (hi < n) under.add(hi) }
  else if (listel) {
    const at = mid ? lo : deco ? first : Math.floor(n / 2); under.add(at)
    if (listel === 2) under.add(hi < n ? hi : deco ? (mid || last === n - 1 ? Math.min(last + 1, n) : last + 1) : Math.min(at + 1, n))
  }
  return Array.from({ length: n + 1 }, (_, i) => [...(under.has(i) ? ['l'] : []), ...(i < n ? [rows[i]!] : [])]).flat()
}

/** Rows with their heights. The last one goes on to the top of the wall. */
export function rowsOf(p: Pieces, s: Split, from: number, to: number, joint: number): Row[] {
  const kinds = s.rows ?? ready(p, s, from, to, joint), out: Row[] = []; let y = 0
  for (let i = 0; i < MAX_ROWS && (i < kinds.length || y < to - from); i++) {
    const cells = kinds[Math.min(i, kinds.length - 1)]!, h = cells[0] === 'l' ? thin(p, joint) : base(p, joint)
    if (cells[0] === 'l' && i >= kinds.length) break
    out.push({ y, h, cells }); y += h
  }
  return out
}

/** The part of the wall that a contour surrounds: from its first listel to its last, or to the top. */
export function frameOf(p: Pieces, s: Split, rows: Row[], height: number): [number, number] | null {
  if (!p.l || s.listel !== CONTOUR) return null
  const l = rows.filter(r => r.cells[0] === 'l' && r.y < height), a = l[0], z = l.at(-1)
  return [a?.y ?? 0, a && z && z !== a ? z.y + z.h : height]
}

/** What share of the walls each piece covers. `width` is their average width, `total` their widths together. */
export function shares(p: Pieces, s: Split, from: number, to: number, joint: number, width: number, total = width): Record<Kind, number> {
  const H = to - from, rows = rowsOf(p, s, from, to, joint), f = frameOf(p, s, rows, H), t = thin(p, joint), out = { c: 0, f: 0, d: 0, l: 0 }
  for (const r of rows) {
    const line = r.cells[0] === 'l', a = r.y, b = Math.min(H, r.y + r.h); if (b <= a) continue
    let area = b - a, edge = 0
    if (f && !line) {
      const top = Math.max(0, Math.min(b, f[1]) - Math.max(a, f[1] - t)), side = Math.max(0, Math.min(b, f[1] - t) - Math.max(a, f[0]))
      edge = top + side * Math.min(1, 2 * t / width)
    }
    area -= edge; out.l += edge
    for (const k of r.cells) out[k as Kind] += area / r.cells.length
  }
  for (const x of s.singles ?? []) {
    const r = rows[x.row]; if (!r || r.cells[0] === 'l' || r.y >= H) continue
    const was = r.cells[mod(x.cell, r.cells.length)] as Kind, area = Math.min(out[was], (Math.min(H, r.y + r.h) - r.y) * (p.c.w / 100 + joint) / total)
    out[was] -= area; out[x.kind] += area
  }
  const all = out.c + out.f + out.d + out.l
  for (const k of KINDS) out[k.id] /= all
  return out
}

// ---- changes made on the mesh

const mod = (a: number, n: number) => ((a % n) + n) % n
/** Every cell of the pattern written out, `period` cells to a row. */
const wide = (cells: string, period: number) => Array.from({ length: period }, (_, i) => cells[i % cells.length]).join('')
const short = (cells: string) => { for (const p of PERIODS) if (cells.length % p === 0 && wide(cells.slice(0, p), cells.length) === cells) return cells.slice(0, p); return cells }
export const periodOf = (rows: string[]) => PERIODS.find(p => rows.every(r => p % r.length === 0)) ?? 6

/** Paints one tile (`cell` counted along the wall) or, without it, a whole row. A listel is added above the row, or taken away with any other piece. */
export function paint(rows: string[], row: number, cell: number | null, kind: Kind, period: number): string[] {
  const r = rows[row]; if (r === undefined) return rows
  if (r[0] === 'l') return kind === 'l' || rows.length === 1 ? rows : rows.filter((_, i) => i !== row)
  if (kind === 'l') return rows[row + 1]?.[0] === 'l' || rows.length >= MAX_ROWS ? rows : [...rows.slice(0, row + 1), 'l', ...rows.slice(row + 1)]
  const cells = cell === null ? kind : [...wide(r, period)].map((k, i) => i === mod(cell, period) ? kind : k).join('')
  return rows.map((x, i) => i === row ? short(cells) : x)
}
/** Changes one tile in one place and nothing else. Putting back the piece of the pattern forgets the change. */
export function single(s: Split, rows: string[], x: Single): Split {
  const r = rows[x.row]; if (!r || r[0] === 'l') return s
  const rest = (s.singles ?? []).filter(o => o.wall !== x.wall || o.row !== x.row || o.cell !== x.cell)
  const singles = r[mod(x.cell, r.length)] === x.kind ? rest : [...rest, x]
  return singles.length > MAX_SINGLES ? s : { ...s, singles }
}
/** Changes the pattern of a row, as `paint` does. Single tiles follow their row when a listel comes or goes under it, and give way to a whole new row. */
export function pattern(s: Split, rows: string[], row: number, cell: number | null, kind: Kind, period: number): Split {
  const next = paint(rows, row, cell, kind, period), moved = next.length - rows.length
  const singles = (s.singles ?? []).filter(o => o.row !== row || kind === 'l' || (cell !== null && mod(o.cell, period) !== mod(cell, period))).map(o => o.row > row ? { ...o, row: o.row + moved } : o)
  return { ...s, rows: next, singles }
}
export const repeat = (rows: string[], period: number) => rows.map(r => short(wide(r, period)))

// ---- in the address: ready layout as three digits, then the rows, each repeated row counted once, then the single tiles
export function splitOut(s: Split) {
  const rows = s.rows?.reduce<[string, number][]>((a, r) => { const e = a.at(-1); if (e?.[0] === r) e[1]++; else a.push([r, 1]); return a }, []).map(([r, n]) => (n > 1 ? n : '') + r).join('.') ?? ''
  const singles = s.singles?.map(x => `${x.wall}.${x.row}.${x.cell}${x.kind}`).join('_') ?? ''
  return [`${s.part}${s.deco}${s.listel}`, ...(rows || singles ? [rows] : []), ...(singles ? [singles] : [])].join('~')
}
/** The rows of a link. Each one is read alone, so that a crafted link cannot keep the browser busy. */
function rowsIn(text: string | undefined): string[] | null {
  if (!text || text.length > 1000) return null
  const list = text.split('.').flatMap(r => { const m = r.match(/^(\d{0,2})([cfd]{1,6}|l)$/); return m ? Array<string>(Math.max(1, Number(m[1]) || 1)).fill(m[2]!) : [''] }).slice(0, MAX_ROWS)
  return list.every(r => PERIODS.includes(r.length)) && list.some(r => r !== 'l') ? list : null
}
export function splitIn(digits: string | undefined, rows: string | undefined, singles: string | undefined): Split | undefined {
  const m = digits?.match(/^([0-5])([0-2])([0-3])$/); if (!m) return undefined
  const one = (singles ?? '').split('_').slice(0, MAX_SINGLES).flatMap((x): Single[] => { const k = x.match(/^(\d{1,2})\.(\d{1,2})\.(-?\d{1,3})([cfd])$/); return k ? [{ wall: Number(k[1]), row: Number(k[2]), cell: Number(k[3]), kind: k[4] as Single['kind'] }] : [] })
  return { part: Number(m[1]), deco: Number(m[2]), listel: Number(m[3]), rows: rowsIn(rows), ...(one.length ? { singles: one } : {}) }
}
