// The server. Customers read the catalogue after scanning a sign, and leave a project. HouijiStore, and nobody else, fills the
// catalogue and reads the projects, with a key. There is no administration page here. docs/rackwell.md describes the exchange.
import { ALPHABET, checkProject, CODE } from '../src/project.ts'
import { checkAccess, checkShop, checkTile, SIGN, type Access, type TileData } from '../src/tiles.ts'

interface Env { DB: D1Database; RACKWELL_KEY?: string }

const HOUR = 3600_000, DAY = 24 * HOUR
const MAX_IMAGE = 1_500_000, MAX_PROJECT = 1_800_000, MAX_CATALOGUE = 1_900_000
/** Projects are kept this long after their last change. The database of the free plan holds 500 MB. */
const KEEP = 30 * DAY, MAX_PROJECTS = 2500, MAX_WRITES = 120
const json = (v: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers } })
const fail = (status: number, error: string) => json({ error }, status)

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')
const text = new TextEncoder()
async function sign(secret: string, message: string) {
  const key = await crypto.subtle.importKey('raw', text.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return hex(await crypto.subtle.sign('HMAC', key, text.encode(message)))
}
/** Compares two signatures of equal length without leaking where they differ. */
function same(a: string, b: string) {
  if (a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}
const random = (n: number) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => ALPHABET[b % ALPHABET.length]).join('')

/** Reads a body, or null when it is larger than `max`. */
async function body(req: Request, max: number) {
  if (Number(req.headers.get('content-length')) > max) return null
  const b = await req.arrayBuffer()
  return b.byteLength > max ? null : b
}
const parse = (b: ArrayBuffer): Record<string, unknown> | null => { try { const v = JSON.parse(new TextDecoder().decode(b)) as unknown; return v && typeof v === 'object' ? v as Record<string, unknown> : null } catch { return null } }

// ---- customers

/** The visit written in the cookie: which sign was scanned, and until when. Turning a sign off ends its visits. */
async function visit(req: Request, key: string, access: Access) {
  const c = req.headers.get('cookie')?.match(/(?:^|;\s*)visite=([A-Z2-9]{8})\.(\d+)\.([0-9a-f]{64})/)
  return !!c && access.open && access.signs.includes(c[1]!) && Number(c[2]) > Date.now() && same(c[3]!, await sign(key, `visit ${c[1]} ${c[2]}`))
}

async function saveProject(req: Request, env: Env, key: string, code: string | null) {
  const raw = await body(req, MAX_PROJECT); if (!raw) return fail(413, 'Ce projet est trop lourd.')
  const sent = parse(raw), project = checkProject(sent); if (!project) return fail(400, 'Ce projet n’est pas lisible.')
  const now = Date.now(), who = (await sign(key, `writer ${req.headers.get('cf-connecting-ip') ?? ''}`)).slice(0, 24), data = JSON.stringify(project)
  // One shop's Wi-Fi is one address, so the limit is far above what its customers need.
  const [, , writes, all] = await env.DB.batch<{ n: number }>([env.DB.prepare('DELETE FROM project_writes WHERE at < ?').bind(now - HOUR), env.DB.prepare('DELETE FROM projects WHERE updated_at < ?').bind(now - KEEP),
    env.DB.prepare('SELECT count(*) AS n FROM project_writes WHERE who = ?').bind(who), env.DB.prepare('SELECT count(*) AS n FROM projects')])
  if (writes!.results[0]!.n >= MAX_WRITES) return fail(429, 'Trop de projets envoyés. Réessayez dans une heure.')
  const written = env.DB.prepare('INSERT INTO project_writes (who, at) VALUES (?, ?)').bind(who, now)
  if (code) {
    const [r] = await env.DB.batch([env.DB.prepare('UPDATE projects SET data = ?, updated_at = ? WHERE code = ? AND secret = ?').bind(data, now, code, await sign(key, `project ${String(sent!.secret)}`)), written])
    return r!.meta.changes ? json({ code }) : fail(404, 'Projet introuvable.')
  }
  if (all!.results[0]!.n >= MAX_PROJECTS) return fail(503, 'Le magasin a trop de projets en attente. Montrez votre écran au vendeur.')
  const fresh = `PRJ${random(8)}`, secret = random(32)
  await env.DB.batch([env.DB.prepare('INSERT INTO projects (code, secret, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').bind(fresh, await sign(key, `project ${secret}`), data, now, now), written])
  return json({ code: fresh, secret }, 201)
}

// ---- HouijiStore

/** Replaces the whole catalogue. The same content sent twice writes nothing, so HouijiStore can send it whenever in doubt. */
async function putCatalogue(req: Request, env: Env) {
  const raw = await body(req, MAX_CATALOGUE); if (!raw) return fail(413, 'Le catalogue est trop lourd.')
  const sent = parse(raw), shop = checkShop(sent?.shop), access = checkAccess(sent?.access)
  if (typeof shop === 'string') return fail(400, shop)
  if (typeof access === 'string') return fail(400, access)
  if (!Array.isArray(sent!.tiles)) return fail(400, 'Demande illisible.')
  const good: { id: string; data: TileData; image: string }[] = [], refused: { id: string; error: string }[] = []
  for (const t of sent!.tiles as Record<string, unknown>[]) {
    const id = String(t?.id ?? ''), image = String(t?.image ?? ''), data = checkTile(t)
    if (!/^[\w-]{1,40}$/.test(id) || !/^[0-9a-f]{64}$/.test(image)) return fail(400, 'Demande illisible.')
    if (typeof data === 'string') refused.push({ id, error: data }); else good.push({ id, data, image })
  }
  const rows = JSON.stringify(good.map((g, place) => ({ ...g, place, data: JSON.stringify(g.data) }))), set = (key: string, v: unknown) =>
    env.DB.prepare('INSERT INTO state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value WHERE value <> excluded.value').bind(key, JSON.stringify(v))
  const done = await env.DB.batch<{ hash: string }>([set('shop', shop), set('access', access),
    env.DB.prepare('DELETE FROM articles WHERE id NOT IN (SELECT value ->> \'id\' FROM json_each(?))').bind(rows),
    env.DB.prepare(`INSERT INTO articles (id, place, data, image) SELECT value ->> 'id', value ->> 'place', value ->> 'data', value ->> 'image' FROM json_each(?) WHERE true
      ON CONFLICT (id) DO UPDATE SET place = excluded.place, data = excluded.data, image = excluded.image WHERE place <> excluded.place OR data <> excluded.data OR image <> excluded.image`).bind(rows),
    // A picture may arrive a moment before the catalogue that uses it.
    env.DB.prepare('DELETE FROM images WHERE at < ? AND hash NOT IN (SELECT image FROM articles)').bind(Date.now() - HOUR),
    env.DB.prepare('SELECT DISTINCT image AS hash FROM articles WHERE image NOT IN (SELECT hash FROM images)')])
  return json({ published: good.length, refused, missing: done.at(-1)!.results.map(r => r.hash) })
}

async function rackwell(req: Request, env: Env, path: string): Promise<Response> {
  const m = req.method
  if (m === 'GET' && path === 'state') return json({ showroom: 1 })
  if (m === 'PUT' && path === 'catalogue') return putCatalogue(req, env)
  if (m === 'POST' && path === 'images/missing') {
    const raw = await body(req, MAX_CATALOGUE), hashes = raw && parse(raw)?.hashes
    if (!Array.isArray(hashes)) return fail(400, 'Demande illisible.')
    return json({ missing: (await env.DB.prepare('SELECT DISTINCT value AS hash FROM json_each(?) WHERE value NOT IN (SELECT hash FROM images)').bind(JSON.stringify(hashes)).all<{ hash: string }>()).results.map(r => r.hash) })
  }
  const image = path.match(/^images\/([0-9a-f]{64})$/)
  if (m === 'PUT' && image) {
    const raw = await body(req, MAX_IMAGE); if (!raw) return fail(413, 'La photo est trop lourde.')
    const b = new Uint8Array(raw)
    if (!(b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)) return fail(400, 'La photo doit être en JPEG.')
    if (hex(await crypto.subtle.digest('SHA-256', raw)) !== image[1]) return fail(400, 'La photo est arrivée abîmée.')
    await env.DB.prepare('INSERT INTO images (hash, bytes, at) VALUES (?, ?, ?) ON CONFLICT (hash) DO NOTHING').bind(image[1], b, Date.now()).run()
    return json({ ok: true })
  }
  const project = path.match(/^projects\/(\w{1,20})$/)
  if (m === 'GET' && project) {
    const r = CODE.test(project[1]!) && await env.DB.prepare('SELECT data, updated_at AS at FROM projects WHERE code = ? AND updated_at > ?').bind(project[1], Date.now() - KEEP).first<{ data: string; at: number }>()
    return r ? json({ code: project[1], at: new Date(r.at).toISOString(), ...JSON.parse(r.data) }) : fail(404, 'Projet introuvable.')
  }
  return fail(404, 'Adresse inconnue.')
}

const rules = async (env: Env) => env.DB.prepare("SELECT value FROM state WHERE key = 'access'").first<string>('value')

async function api(req: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname.slice(5), m = req.method, key = env.RACKWELL_KEY ?? '', ready = key.length >= 32
  if (path.startsWith('rackwell/')) {
    if (!ready) return fail(503, 'La clé de HouijiStore n’est pas réglée : ajoutez RACKWELL_KEY dans les réglages Cloudflare.')
    const given = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1] ?? ''
    // Signing both makes the comparison take the same time whatever was sent.
    return same(await sign(key, `key ${given}`), await sign(key, `key ${key}`)) ? rackwell(req, env, path.slice(9)) : fail(401, 'Clé refusée.')
  }
  const image = path.match(/^image\/([0-9a-f]{64})$/)
  if (m === 'GET' && image) {
    const r = await env.DB.prepare('SELECT bytes FROM images WHERE hash = ?').bind(image[1]).first<{ bytes: ArrayBuffer | number[] }>()
    return r ? new Response(new Uint8Array(r.bytes), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } }) : fail(404, 'Image introuvable.')
  }

  // Without a key there may be no database either (the preview of a pull request) or no table yet.
  const stored = await (ready ? rules(env) : rules(env).catch(() => null))
  // The shop was joined and its key is gone: a fault to repair, not a reason to show invented tiles as if they were for sale.
  if (stored && !ready) return fail(503, 'Le showroom est indisponible pour le moment. Demandez au vendeur.')
  // Before HouijiStore sent anything, the page shows its invented tiles to whoever opens it.
  if (!stored) return m === 'GET' && path === 'catalogue' ? json({ tiles: [], shop: { name: '', whatsapp: '', logo: '' }, connected: false }) : fail(503, 'Le showroom n’est pas encore relié au magasin.')
  const access = JSON.parse(stored) as Access
  if (m !== 'GET' && req.headers.get('origin') !== url.origin) return fail(403, 'Demande refusée.')

  if (m === 'POST' && path === 'visit') {
    const raw = await body(req, 1000), code = String((raw && parse(raw))?.code ?? '').toUpperCase()
    if (!access.open) return fail(403, 'Le showroom est fermé pour le moment.')
    if (!SIGN.test(code) || !access.signs.includes(code)) return fail(403, 'Ce code n’est plus valable. Scannez l’affiche du magasin.')
    const until = Date.now() + access.hours * HOUR
    return json({ ok: true }, 200, { 'set-cookie': `visite=${code}.${until}.${await sign(key, `visit ${code} ${until}`)}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${access.hours * 3600}${url.protocol === 'https:' ? '; Secure' : ''}` })
  }
  if (!await visit(req, key, access)) return fail(403, access.open ? 'Scannez le code affiché dans le magasin pour entrer.' : 'Le showroom est fermé pour le moment.')
  if (m === 'GET' && path === 'catalogue') {
    const [tiles, shop] = await env.DB.batch<Record<string, unknown>>([env.DB.prepare('SELECT a.id, a.data, a.image FROM articles a JOIN images i ON i.hash = a.image ORDER BY a.place'), env.DB.prepare("SELECT value FROM state WHERE key = 'shop'")])
    return json({ tiles: tiles!.results.map(r => ({ ...JSON.parse(String(r.data)), id: r.id, image: `api/image/${r.image}` })), shop: JSON.parse(String(shop!.results[0]!.value)), connected: true, projects: access.projects })
  }
  if (path.startsWith('projects') && !access.projects) return fail(403, 'Le magasin ne prend pas de projet pour le moment. Montrez votre écran au vendeur.')
  if (m === 'POST' && path === 'projects') return saveProject(req, env, key, null)
  const mine = path.match(/^projects\/(\w{1,20})$/)
  if (m === 'PUT' && mine) return saveProject(req, env, key, mine[1]!)
  return fail(404, 'Adresse inconnue.')
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    if (!url.pathname.startsWith('/api/')) return fail(404, 'Adresse inconnue.')
    try { return await api(req, env, url) } catch (e) { console.error(e); return /no such table/.test(String(e)) ? fail(503, 'La base du site n’est pas prête : lancez « npm run deploy ».') : fail(500, 'Le serveur a rencontré un problème. Réessayez.') }
  },
} satisfies ExportedHandler<Env>
