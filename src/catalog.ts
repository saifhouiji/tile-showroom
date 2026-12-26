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
  // A page of the host or of a Wi-Fi portal instead of an answer: the showroom is away, which says nothing about the shop's tiles.
  const v = r.headers.get('content-type')?.includes('json') ? await r.json().catch(() => null) as T & { error?: string } | null : null
  if (!v) throw new ApiError(502, 'Le showroom ne répond pas. Réessayez dans un instant.')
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
  if (import.meta.env.MODE === 'essai' || import.meta.env.DEV) return demo   // built or served without a server, on purpose
  // Only the server can say that no shop is joined yet. A failure never turns into invented tiles.
  const c = await call<Catalog>('catalogue'); return c.connected ? c : demo
}

/** The areas a customer typed, by room and surface. They stay on the phone, for a month after the last change. */
export type Areas = Record<string, string>
export function readAreas(): Areas {
  try { const v = JSON.parse(kept('surfaces') || 'null') as { at: number; m2: Areas } | null; return v && Date.now() - v.at < 30 * 24 * 3600_000 ? v.m2 : {} } catch { return {} }
}
export const keepAreas = (m2: Areas) => keep('surfaces', JSON.stringify({ at: Date.now(), m2 }))

/** For the next customer on a shared phone: nothing of the previous one is changed, on the site or at the counter. */
export const forgetProjects = () => keep('projet', '')
export const hasProjects = () => !!kept('projet')

/** Saves the project and returns its code. The same phone keeps one code for each room (`place`), so a kitchen never replaces the bathroom that a seller already quoted. */
export async function saveProject(project: Project, place: string): Promise<string> {
  let codes: Record<string, { code: string; secret: string }> = {}
  try { const v = JSON.parse(kept('projet') || '{}'); if (v && typeof v === 'object' && !('code' in v)) codes = v } catch { /* a damaged note only means a new code */ }
  const old = codes[place]
  if (old) try { return (await call<{ code: string }>(`projects/${old.code}`, 'PUT', { ...project, secret: old.secret })).code } catch (e) { if (!(e instanceof ApiError && e.status === 404)) throw e }
  const made = await call<{ code: string; secret: string }>('projects', 'POST', project)
  keep('projet', JSON.stringify({ ...codes, [place]: made })); return made.code
}
