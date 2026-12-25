// The server: gives everyone the catalogue, and lets the owner change it. One D1 database holds tiles and photos.
import { checkShop, checkTile } from '../src/tiles.ts'

interface Env { DB: D1Database; ADMIN_PASSWORD?: string }

const DAY = 86400_000
const MAX_IMAGE = 1_500_000
const json = (v: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers } })
const fail = (status: number, error: string) => json({ error }, status)

const text = new TextEncoder()
async function sign(secret: string, message: string) {
  const key = await crypto.subtle.importKey('raw', text.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, text.encode(message)))].map(b => b.toString(16).padStart(2, '0')).join('')
}
/** Compares two signatures of equal length without leaking where they differ. */
function same(a: string, b: string) {
  if (a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}

const COOKIE = 'gerant'
const cookie = (value: string, age: number, secure: boolean) => `${COOKIE}=${value}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${age}${secure ? '; Secure' : ''}`

async function signedIn(req: Request, password: string) {
  const c = req.headers.get('cookie')?.match(/(?:^|;\s*)gerant=(\d+)\.([0-9a-f]{64})/)
  return !!c && Number(c[1]) > Date.now() && same(c[2]!, await sign(password, `session ${c[1]}`))
}

function imageType(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  const s = String.fromCharCode(...b.subarray(0, 12))
  return s.startsWith('RIFF') && s.endsWith('WEBP') ? 'image/webp' : null
}

async function login(req: Request, env: Env, password: string, secure: boolean) {
  const now = Date.now(), who = (await sign(password, `visitor ${req.headers.get('cf-connecting-ip') ?? ''}`)).slice(0, 24)
  await env.DB.prepare('DELETE FROM login_failures WHERE at < ?').bind(now - 15 * 60_000).run()
  const n = await env.DB.prepare('SELECT count(*) AS n FROM login_failures WHERE who = ?').bind(who).first<number>('n')
  if ((n ?? 0) >= 8) return fail(429, 'Trop d’essais. Attendez 15 minutes.')
  const given = String((await req.json<{ password?: unknown }>()).password ?? '')
  if (!same(await sign(password, `password ${given}`), await sign(password, `password ${password}`))) {
    await env.DB.prepare('INSERT INTO login_failures (who, at) VALUES (?, ?)').bind(who, now).run()
    return fail(401, 'Mot de passe incorrect.')
  }
  const until = now + 30 * DAY
  return json({ ok: true }, 200, { 'set-cookie': cookie(`${until}.${await sign(password, `session ${until}`)}`, 30 * 86400, secure) })
}

async function readTile(req: Request, needsImage: boolean) {
  const form = await req.formData()
  let data: unknown
  try { data = JSON.parse(String(form.get('data'))) } catch { return 'Demande illisible.' }
  const tile = checkTile(data); if (typeof tile === 'string') return tile
  const file = form.get('image') as unknown
  if (!(file instanceof Blob)) return needsImage ? 'La photo manque.' : { tile, image: null }
  if (file.size > MAX_IMAGE) return 'La photo est trop lourde.'
  const bytes = new Uint8Array(await file.arrayBuffer()), type = imageType(bytes)
  return type ? { tile, image: { bytes, type } } : 'La photo doit être en JPEG ou WebP.'
}

const taken = (e: unknown) => /UNIQUE/i.test(String(e))

async function api(req: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname.slice(5), m = req.method
  if (m === 'GET' && path === 'catalogue') {
    const [tiles, shop] = await env.DB.batch<Record<string, unknown>>([
      env.DB.prepare('SELECT id, data, image_version AS v FROM tiles ORDER BY created_at DESC'), env.DB.prepare("SELECT value FROM settings WHERE key = 'shop'")])
    return json({
      tiles: tiles!.results.map(r => ({ ...JSON.parse(String(r.data)), id: r.id, image: `api/image/${r.id}?v=${r.v}` })),
      shop: shop!.results[0] ? JSON.parse(String(shop!.results[0].value)) : { name: '', whatsapp: '', logo: '' },
    })
  }
  const im = path.match(/^image\/([\w-]{1,40})$/)
  if (m === 'GET' && im) {
    const r = await env.DB.prepare('SELECT image, image_type FROM tiles WHERE id = ?').bind(im[1]).first<{ image: ArrayBuffer | number[]; image_type: string }>()
    if (!r) return fail(404, 'Image introuvable.')
    return new Response(new Uint8Array(r.image), { headers: { 'content-type': r.image_type, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } })
  }

  // Everything below belongs to the owner.
  const password = env.ADMIN_PASSWORD ?? ''
  if (password.length < 10) return fail(503, 'Le mot de passe du gérant n’est pas réglé : ajoutez ADMIN_PASSWORD (10 caractères ou plus) dans les réglages Cloudflare.')
  if (m !== 'GET' && req.headers.get('origin') !== url.origin) return fail(403, 'Demande refusée.')
  if (m === 'GET' && path === 'session') return json({ ok: await signedIn(req, password) })
  if (m === 'POST' && path === 'session') return login(req, env, password, url.protocol === 'https:')
  if (!await signedIn(req, password)) return fail(401, 'Connectez-vous.')
  if (m === 'DELETE' && path === 'session') return json({ ok: true }, 200, { 'set-cookie': cookie('', 0, url.protocol === 'https:') })

  if (m === 'PUT' && path === 'shop') {
    const shop = checkShop(await req.json()); if (typeof shop === 'string') return fail(400, shop)
    await env.DB.prepare("INSERT INTO settings (key, value) VALUES ('shop', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").bind(JSON.stringify(shop)).run()
    return json(shop)
  }
  const one = path.match(/^tiles(?:\/([\w-]{1,40}))?$/)
  if (one && m === 'POST' && !one[1]) {
    const r = await readTile(req, true); if (typeof r === 'string') return fail(400, r)
    const id = crypto.randomUUID(), now = Date.now()
    try {
      await env.DB.prepare('INSERT INTO tiles (id, ref, data, image, image_type, image_version, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(id, r.tile.ref, JSON.stringify(r.tile), r.image!.bytes, r.image!.type, now, now).run()
    } catch (e) { if (taken(e)) return fail(409, 'Cette référence existe déjà.'); throw e }
    return json({ id }, 201)
  }
  if (one?.[1] && m === 'PUT') {
    const r = await readTile(req, false); if (typeof r === 'string') return fail(400, r)
    const set = env.DB.prepare('UPDATE tiles SET ref = ?, data = ? WHERE id = ?').bind(r.tile.ref, JSON.stringify(r.tile), one[1])
    const picture = r.image && env.DB.prepare('UPDATE tiles SET image = ?, image_type = ?, image_version = ? WHERE id = ?').bind(r.image.bytes, r.image.type, Date.now(), one[1])
    try {
      const [done] = await env.DB.batch(picture ? [set, picture] : [set])
      return done!.meta.changes ? json({ id: one[1] }) : fail(404, 'Carreau introuvable.')
    } catch (e) { if (taken(e)) return fail(409, 'Cette référence existe déjà.'); throw e }
  }
  if (one?.[1] && m === 'DELETE') {
    await env.DB.prepare('DELETE FROM tiles WHERE id = ?').bind(one[1]).run()
    return json({ ok: true })
  }
  return fail(404, 'Adresse inconnue.')
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    if (!url.pathname.startsWith('/api/')) return fail(404, 'Adresse inconnue.')
    try { return await api(req, env, url) } catch (e) { console.error(e); return fail(500, 'Le serveur a rencontré un problème. Réessayez.') }
  },
} satisfies ExportedHandler<Env>
