// Where the tiles come from: the shop's server, or, when the page runs without one, this device only.
import examples from './examples.json'
import { checkShop, checkTile, type Shop, type Tile, type TileData } from './tiles.ts'

export interface Catalog { tiles: Tile[]; shop: Shop; examples: boolean; local: boolean }

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

let local = false
// In the examples `of` names a reference, which is also the tile's id.
const EXAMPLES: Tile[] = (examples as TileData[]).map((t, i) => ({ ...t, id: t.ref, image: `carreaux/${(examples as unknown as { file: string }[])[i]!.file}.webp` }))

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let r: Response
  try { r = await fetch(`api/${path}`, init) } catch { throw new ApiError(0, 'Pas de connexion. Réessayez.') }
  if (!r.headers.get('content-type')?.includes('json')) throw new ApiError(404, 'Pas de serveur.')
  const v = await r.json() as T & { error?: string }
  if (!r.ok) throw new ApiError(r.status, v.error ?? 'Erreur')
  return v
}

// ---- without a server: IndexedDB, or memory when the browser refuses it

type Saved = { tiles: { id: string; data: TileData; image: Blob }[]; shop: Shop }
let memory: Saved = { tiles: [], shop: { name: '', whatsapp: '', logo: '' } }
const db = () => new Promise<IDBDatabase>((ok, no) => {
  const q = indexedDB.open('showroom', 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error)
})
async function load(): Promise<Saved> {
  try { const d = await db(); return await new Promise((ok, no) => { const q = d.transaction('s').objectStore('s').get('all'); q.onsuccess = () => ok((q.result as Saved | undefined) ?? memory); q.onerror = () => no(q.error) }) } catch { return memory }
}
async function store(s: Saved) {
  memory = s
  try { const d = await db(); await new Promise<void>((ok, no) => { const t = d.transaction('s', 'readwrite'); t.objectStore('s').put(s, 'all'); t.oncomplete = () => ok(); t.onerror = () => no(t.error) }) } catch { /* kept in memory until the page closes */ }
}

const urls = new Map<Blob, string>()
const urlOf = (b: Blob) => { if (!urls.has(b)) urls.set(b, URL.createObjectURL(b)); return urls.get(b)! }

export async function getCatalog(): Promise<Catalog> {
  let tiles: Tile[], shop: Shop
  try {
    if (import.meta.env.MODE === 'essai') throw new ApiError(404, '')   // a preview build, published without a server
    ;({ tiles, shop } = await call<{ tiles: Tile[]; shop: Shop }>('catalogue')); local = false
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 404) throw e
    local = true
    const s = await load(); shop = s.shop; tiles = s.tiles.map(t => ({ ...t.data, id: t.id, image: urlOf(t.image) }))
  }
  return { tiles: tiles.length ? tiles : EXAMPLES, shop, examples: !tiles.length, local }
}

export const isSignedIn = async () => local || (await call<{ ok: boolean }>('session')).ok
export const signIn = (password: string) => call('session', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password }) })
export const signOut = () => call('session', { method: 'DELETE' })

export async function saveTile(id: string | null, data: TileData, image: Blob | null) {
  const t = checkTile(data); if (typeof t === 'string') throw new ApiError(400, t)
  if (!local) {
    const f = new FormData(); f.set('data', JSON.stringify(t)); if (image) f.set('image', image)
    await call(id ? `tiles/${id}` : 'tiles', { method: id ? 'PUT' : 'POST', body: f }); return
  }
  const s = await load()
  if (s.tiles.some(o => o.id !== id && o.data.ref.toLowerCase() === t.ref.toLowerCase())) throw new ApiError(409, 'Cette référence existe déjà.')
  if (id) await store({ ...s, tiles: s.tiles.map(o => o.id === id ? { id, data: t, image: image ?? o.image } : o) })
  else await store({ ...s, tiles: [{ id: crypto.randomUUID(), data: t, image: image! }, ...s.tiles] })
}

export async function deleteTile(id: string) {
  if (!local) { await call(`tiles/${id}`, { method: 'DELETE' }); return }
  const s = await load(); await store({ ...s, tiles: s.tiles.filter(t => t.id !== id) })
}

export async function saveShop(v: Shop) {
  const shop = checkShop(v); if (typeof shop === 'string') throw new ApiError(400, shop)
  if (!local) { await call('shop', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(shop) }); return }
  await store({ ...await load(), shop })
}
