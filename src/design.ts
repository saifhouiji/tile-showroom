// A customer's choices, how they travel in the address, and the quantities they imply.
import type { Tile } from './tiles.ts'
import { splitIn, splitOut, type Split } from './split.ts'
import type { Laying, Room, Zone } from './viewer.ts'

/** `id` is the article in HouijiStore. It finds the tile again after its reference changed; links made before it existed have the reference alone. */
export interface Choice { ref: string; id?: string; laying: Laying; joint: number; split?: Split }
/** Fittings of the kitchens and bathrooms, as indexes into FRONTS (lower and upper cupboards) and WORKTOPS. */
export interface Fittings { bas: number; haut: number; plan: number }
export interface Design { room: string; sol: Choice | null; mur: Choice | null; mur2: Choice | null; height: number; paint: number; meubles: Fittings | null }

export const FRONTS = [
  { name: 'Vert sauge', color: '#84937e' }, { name: 'Argile', color: '#c49579' }, { name: 'Sable', color: '#cbb695' }, { name: 'Bleu gris', color: '#738b9b' }, { name: 'Crème', color: '#ddd4c4' },
  { name: 'Blanc', color: '#edebe5' }, { name: 'Gris perle', color: '#b9b8b3' }, { name: 'Taupe', color: '#8f8072' }, { name: 'Vert olive', color: '#686b45' }, { name: 'Bleu nuit', color: '#46526a' }, { name: 'Bordeaux', color: '#6e3035' }, { name: 'Anthracite', color: '#3d3f42' },
]
/** Worktops are laid from a picture; `w` and `h` are its size in metres. */
export const WORKTOPS = [
  { name: 'Bois chêne', image: 'carreaux/chene.webp', w: 1.2, h: 0.2 }, { name: 'Travertin', image: 'carreaux/travertin.webp', w: 1, h: 1 }, { name: 'Marbre blanc', image: 'carreaux/marbre-blanc.webp', w: 0.9, h: 1.8 },
  { name: 'Granito', image: 'carreaux/granito.webp', w: 0.8, h: 0.8 }, { name: 'Béton', image: 'carreaux/beton.webp', w: 1.2, h: 1.2 }, { name: 'Ardoise', image: 'carreaux/ardoise.webp', w: 1, h: 1 },
]

/** A model of a room. `start` holds the example tiles it opens with: walls, second surface, floor.
 * `seen` is the height, in metres, where the second surface shows: above the worktop or the bath, and under the upper cupboards. */
export interface Model { id: string; name: string; start: [string | null, string | null, string | null]; meubles?: Fittings; noUppers?: true; seen?: [number, number?] }
export const SECTIONS: { id: string; name: string; models: Model[] }[] = [
  { id: 'salle-de-bain', name: 'Salle de bain', models: [
    { id: 'salle-de-bain-compacte', name: 'Compacte', seen: [0.56], start: [null, 'EX-07', 'EX-14'], meubles: { bas: 0, haut: 0, plan: 2 }, noUppers: true },
    { id: 'salle-de-bain-douche', name: 'Douche', start: [null, 'EX-18', 'EX-11'], meubles: { bas: 1, haut: 1, plan: 0 }, noUppers: true },
    { id: 'salle-de-bain-familiale', name: 'Familiale', seen: [0.56], start: [null, 'EX-10', 'EX-14'], meubles: { bas: 3, haut: 3, plan: 0 }, noUppers: true } ] },
  { id: 'cuisine', name: 'Cuisine', models: [
    { id: 'cuisine-en-l', name: 'En L', seen: [0.9, 1.45], start: [null, 'EX-07', 'EX-14'], meubles: { bas: 0, haut: 0, plan: 0 } },
    { id: 'cuisine-jardin', name: 'Sur jardin', seen: [0.9], start: [null, 'EX-05', 'EX-11'], meubles: { bas: 1, haut: 1, plan: 1 }, noUppers: true },
    { id: 'cuisine-en-u', name: 'En U', seen: [0.9, 1.45], start: [null, 'EX-07', 'EX-12'], meubles: { bas: 2, haut: 2, plan: 0 } },
    { id: 'cuisine-bleue', name: 'Bleue', seen: [0.9, 1.45], start: [null, 'EX-03', 'EX-11'], meubles: { bas: 3, haut: 3, plan: 0 } },
    { id: 'cuisine-banquette', name: 'Banquette', seen: [0.9], start: [null, 'EX-08', 'EX-14'], meubles: { bas: 4, haut: 4, plan: 1 }, noUppers: true } ] },
  { id: 'salon', name: 'Salon', models: [
    { id: 'salon-villa', name: 'Villa', start: [null, 'EX-10', 'EX-11'] },
    { id: 'salon-claire', name: 'Clair', start: [null, 'EX-11', 'EX-14'] } ] },
  { id: 'hall', name: 'Hall', models: [
    { id: 'hall-couloir', name: 'Couloir', start: [null, 'EX-10', 'EX-15'] } ] },
  { id: 'jardin', name: 'Jardin', models: [
    { id: 'jardin-simple', name: 'Petit jardin', start: [null, 'EX-07', 'EX-12'] } ] },
  { id: 'balcon', name: 'Balcon', models: [
    { id: 'balcon-simple', name: 'Appartement', start: [null, 'EX-05', 'EX-14'] } ] },
]
export const sectionOf = (room: string) => SECTIONS.find(s => s.models.some(m => m.id === room)) ?? SECTIONS[0]!
export const modelOf = (room: string) => sectionOf(room).models.find(m => m.id === room) ?? SECTIONS[0]!.models[0]!
export const colours = (f: Fittings) => ({ bas: FRONTS[f.bas]!.color, haut: FRONTS[f.haut]!.color, plan: WORKTOPS[f.plan]! })
/** The fittings of a model that take a colour, known before its pictures are loaded. */
export const partsOf = (room: string): (keyof Fittings)[] => { const m = modelOf(room); return !m.meubles ? [] : m.noUppers ? ['bas', 'plan'] : ['bas', 'haut', 'plan'] }
/** Where the tiles of a wall start and end, in metres above the floor. */
export function span(room: Room, zone: Zone, height: number): [number, number] {
  const top = Math.max(...room.surfaces.filter(s => s.group === zone && s.axis !== 'z').map(s => s.z[1]))
  if (zone === 'mur') return [0, Math.min(top, room.heights[height] ?? top)]
  const seen = modelOf(room.id).seen; return [seen?.[0] ?? 0, seen?.[1] ?? top]
}
export const roomName = (room: string) => { const s = sectionOf(room); return s.models.length > 1 ? `${s.name}, modèle ${modelOf(room).name}` : s.name }
export const JOINTS = [
  { name: 'Blanc', color: '#e9e5dc' }, { name: 'Beige', color: '#c9b899' }, { name: 'Gris', color: '#94928d' }, { name: 'Anthracite', color: '#45464a' },
]
export const PAINTS = [
  { name: 'Blanc de chaux', color: '#f2ede2' }, { name: 'Sable', color: '#e2d0ae' }, { name: 'Bleu pâle', color: '#c5d6e2' }, { name: 'Vert d’eau', color: '#c6d6c6' }, { name: 'Terre rose', color: '#dcb5a0' },
]
export const LAYINGS: { id: Laying; name: string }[] = [{ id: 'droite', name: 'Droite' }, { id: 'decalee', name: 'Décalée' }, { id: 'diagonale', name: 'Diagonale' }]

// "~" separates the parts of a choice, and encodeURIComponent leaves it as it is.
const choiceOut = (c: Choice) => [encodeURIComponent(c.ref).replaceAll('~', '%7E'), LAYINGS.findIndex(l => l.id === c.laying), c.joint, ...(c.split ? [splitOut(c.split)] : [])].join('~')
function choiceIn(s: string | undefined): Choice | null {
  if (!s) return null
  const [ref, lay, joint, layout, rows, singles] = s.split('~'), split = splitIn(layout, rows, singles)
  let name: string
  try { name = decodeURIComponent(ref!) } catch { return null }
  return name ? { ref: name, laying: LAYINGS[Number(lay)]?.id ?? 'droite', joint: JOINTS[Number(joint)] ? Number(joint) : 0, ...(split ? { split } : {}) } : null
}

/** The tile of a choice, or nothing when the shop no longer shows it. The id wins: its reference may have been given to another tile since. */
export const tileOf = (tiles: Tile[], c: { ref: string; id?: string | undefined } | null | undefined): Tile | undefined =>
  !c ? undefined : c.id ? tiles.find(t => t.id === c.id) : tiles.find(t => t.ref.toLowerCase() === c.ref.toLowerCase())

const PLACES: Zone[] = ['sol', 'mur', 'mur2'], ID = /^[\w-]{1,40}$/
export function toHash(d: Design): string {
  const z = (['sol', 'mur', 'mur2'] as Zone[]).flatMap(k => { const c = d[k]; return c ? [`${k}=${choiceOut(c)}`] : [] })
  const ids = PLACES.map(k => { const c = d[k]; return c?.id && c.id !== c.ref ? c.id : '' })
  return `#${[`p=${d.room}`, ...z, ...(ids.some(Boolean) ? [`i=${ids.join('~')}`] : []), `h=${d.height}`, `c=${d.paint}`, ...(d.meubles ? [`m=${d.meubles.bas}.${d.meubles.haut}.${d.meubles.plan}`] : [])].join('&')}`
}

/** `tile` and `tileId` come from the label of one tile. */
export function fromHash(hash: string): Partial<Design> & { tile?: string; tileId?: string } {
  const q = new Map(hash.replace(/^#/, '').split('&').map(p => { const i = p.indexOf('='); return [p.slice(0, i), p.slice(i + 1)] as [string, string] }))
  const out: Partial<Design> & { tile?: string; tileId?: string } = {}, ids = (q.get('i') ?? '').split('~')
  const p = q.get('p'); if (p && SECTIONS.some(s => s.models.some(m => m.id === p))) out.room = p
  PLACES.forEach((z, i) => { const c = choiceIn(q.get(z)); if (c) out[z] = ID.test(ids[i] ?? '') ? { ...c, id: ids[i]! } : c })
  const h = Number(q.get('h')); if (q.has('h') && [0, 1, 2].includes(h)) out.height = h
  const c = Number(q.get('c')); if (q.has('c') && PAINTS[c]) out.paint = c
  const [bas, haut, plan] = (q.get('m') ?? '').split('.').map(Number)
  if (FRONTS[bas!] && FRONTS[haut!] && WORKTOPS[plan!]) out.meubles = { bas: bas!, haut: haut!, plan: plan! }
  const t = q.get('carreau'); if (t) try { out.tile = decodeURIComponent(t) } catch { /* a damaged link opens the plain room */ }
  const a = q.get('article'); if (a && ID.test(a)) out.tileId = a
  return out
}

export const jointMm = (t: Pick<Tile, 'w' | 'h'>) => Math.max(t.w, t.h) >= 45 ? 2 : 3
export const defaultChoice = (t: Tile): Choice => ({ ref: t.ref, id: t.id, laying: 'droite', joint: 0 })

/** The usual allowance for cuts. */
export const wasteOf = (laying: Laying) => laying === 'diagonale' ? 0.15 : 0.1
/** Tiles needed for a surface: the bare area, plus the allowance for cuts. HouijiStore counts in the same way (shared/showroom.ts there). */
export function quantity(area: number, t: Pick<Tile, 'w' | 'h'>, laying: Laying) {
  const waste = wasteOf(laying)
  const pieces = Math.ceil(area * (1 + waste) / (t.w * t.h / 10000) - 1e-9)
  return { pieces, m2: pieces * t.w * t.h / 10000, waste }
}
/** What the shop sells for a number of tiles, or null when it did not say how. Whole boxes when there is a box. The same rule as `saleOf` in HouijiStore, in thousandths and millimes. */
export function order(pieces: number, t: Pick<Tile, 'w' | 'h' | 'pack'>) {
  const p = t.pack; if (!p) return null
  const w = Math.round(t.w * 10), h = Math.round(t.h * 10), milli = p.price === null ? null : Math.round(p.price * 1000)
  if (p.pieces === null) { const qty = Math.ceil(pieces * w * h / 1000); return { count: qty / 1000, pieces, m2: qty / 1000, price: milli === null ? null : Math.round(qty * milli / 1000) / 1000 } }
  const count = Math.ceil(pieces / p.pieces), given = count * p.pieces
  return { count, pieces: given, m2: given * w * h / 1e6, price: milli === null ? null : count * milli / 1000 }
}

/** An area as typed. `m2` is null when nothing usable is written, and 0 is a real answer: nothing to lay there. */
export function readArea(text: string): { m2: number | null; bad: boolean } {
  const s = text.replace(/\s|m[²2]?\s*$/gi, '').replace(',', '.'); if (!s) return { m2: null, bad: false }
  const v = /^\d*\.?\d*$/.test(s) ? Math.round(Number(s) * 1000) / 1000 : NaN
  return v === 0 || (v >= .01 && v <= 10000) ? { m2: v, bad: false } : { m2: null, bad: true }
}

export const size = (t: Pick<Tile, 'w' | 'h'>) => `${String(t.w).replace('.', ',')} × ${String(t.h).replace('.', ',')} cm`
const flat = (s: string) => s.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase().replace(/(\d)\s*[x×*]\s*(?=\d)/g, '$1x').replaceAll(',', '.')
/** Tiles whose name, reference or size holds every word, without regard to accents. */
export function findTiles(list: Tile[], text: string): Tile[] {
  const words = flat(text).split(/\s+/).filter(Boolean); if (!words.length) return list
  return list.filter(t => { const all = flat(`${t.name} ${t.ref} ${t.w}x${t.h}`); return words.every(w => all.includes(w)) })
}
export const money = (v: number) => `${v.toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} DT`
export const metres = (v: number) => `${v.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} m²`
