// The stock as HouijiStore sends it (docs/rackwell.md), and how it is searched and written. Quantities are thousandths of a unit.

export interface Item { ref: string; name: string; /** Reference, name, brand, category and synonyms, already without capitals and accents. */ search: string; category: string; unit: string; qty: number; /** Reorder below this. 0 = not followed. */ min: number; /** Quantities in the order of `places`. */ at: number[] }
export interface Stock { shop: string; places: string[]; items: Item[] }
export type Filter = 'tous' | 'bas' | 'vide'

/** The same rule as `normalize` in HouijiStore (shared/units.ts), which prepared `search`. */
export const normalize = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0652]/g, '').toLowerCase()
    .replace(/[أإآ]/g, 'ا').replace(/ø/g, 'd').replace(/[×*]/g, 'x').replace(/(\d),(\d)/g, '$1.$2').replace(/(\d) ?x ?(?=\d)/g, '$1x').replace(/\s+/g, ' ').trim()

export const isEmpty = (i: Item) => i.qty <= 0
export const isLow = (i: Item) => i.min > 0 && i.qty < i.min

export function find(items: Item[], query: string, filter: Filter): Item[] {
  const words = normalize(query).split(' ')
  return items.filter(i => (filter === 'tous' || (filter === 'bas' ? isLow(i) : isEmpty(i))) && words.every(w => i.search.includes(w)))
}

const NBSP = '\u00a0'
export function quantity(milli: number, unit = '') {
  const abs = Math.abs(milli), rest = String(abs % 1000).padStart(3, '0').replace(/0+$/, '')
  const plural = abs >= 2000 && /^\p{L}{3,}$/u.test(unit) && !/[sxz]$/.test(unit) ? (unit.endsWith('eau') ? 'x' : 's') : ''
  return `${milli < 0 ? '-' : ''}${String(Math.floor(abs / 1000)).replace(/\B(?=(\d{3})+$)/g, NBSP)}${rest && `,${rest}`}${unit && NBSP + unit + plural}`
}

/** HouijiStore writes at least every 10 minutes. After half an hour of silence, the PC or the shop's internet is off. */
export const isLate = (at: number, now: number) => now - at > 30 * 60_000
export function ago(at: number, now: number) {
  const m = Math.max(0, Math.floor((now - at) / 60_000))
  return m < 1 ? 'à l’instant' : m < 60 ? `il y a ${m} min` : `le ${new Date(at).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}`
}
