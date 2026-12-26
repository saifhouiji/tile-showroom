// The customer's side of the server: entering with the code of a sign, reading the catalogue, leaving a project.
import examples from './examples.json'
import type { Project } from './project.ts'
import type { Shop, Tile, TileData } from './tiles.ts'

/** `connected`: the tiles are the shop's own, sent by HouijiStore. Otherwise they are invented examples and nothing can be handed to a seller. */
export interface Catalog { tiles: Tile[]; shop: Shop; connected: boolean; /** The shop takes projects: a code that the seller scans. */ projects?: boolean }

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

// In the examples `of` names a reference, which is also the tile's id.
const EXAMPLES: Tile[] = (examples as TileData[]).map((t, i) => ({ ...t, id: t.ref, image: `carreaux/${(examples as unknown as { file: string }[])[i]!.file}.webp` }))

async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let r: Response
  try { r = await fetch(`api/${path}`, { method, ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) }) } catch { throw new ApiError(0, 'Pas de connexion. Réessayez.') }
  if (!r.headers.get('content-type')?.includes('json')) throw new ApiError(404, 'Pas de serveur.')
  const v = await r.json() as T & { error?: string }
  if (!r.ok) throw new ApiError(r.status, v.error ?? 'Erreur')
  return v
}

// A browser that refuses storage only loses the comfort of keeping the same code.
const keep = (key: string, value: string) => { try { localStorage.setItem(key, value) } catch { /* see above */ } }
const kept = (key: string) => { try { return localStorage.getItem(key) } catch { return null } }

/** The code of the sign, given again in the links the customer sends, so that they open for the family and the seller. */
export const signCode = () => kept('entree') ?? ''

/** Scanning a sign opens a visit. The code then leaves the address bar. */
export async function enter(code: string) {
  await call('visit', 'POST', { code })
  if (code !== signCode()) keep('projet', '')
  keep('entree', code)
}

export async function getCatalog(): Promise<Catalog> {
  const shop = { name: '', whatsapp: '', logo: '' }, demo = { tiles: EXAMPLES, shop, connected: false }
  if (import.meta.env.MODE === 'essai') return demo   // a preview build, published without a server
  try { const c = await call<Catalog>('catalogue'); return c.connected ? c : demo } catch (e) { if (e instanceof ApiError && e.status === 404) return demo; throw e }
}

/** Saves the project and returns its code. The same phone keeps the same code when it changes its choice. */
export async function saveProject(project: Project): Promise<string> {
  let old: { code: string; secret: string } | null = null
  try { old = JSON.parse(kept('projet') || 'null') } catch { /* a damaged note only means a new code */ }
  if (old) try { return (await call<{ code: string }>(`projects/${old.code}`, 'PUT', { ...project, secret: old.secret })).code } catch (e) { if (!(e instanceof ApiError && e.status === 404)) throw e }
  const made = await call<{ code: string; secret: string }>('projects', 'POST', project)
  keep('projet', JSON.stringify(made)); return made.code
}
