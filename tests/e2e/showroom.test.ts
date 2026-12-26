// Runs the built site on Cloudflare's local runtime. The test plays HouijiStore, which sends tiles, then a customer on a phone.
// Needs `npm run build` first.
import assert from 'node:assert/strict'
import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { chromium, devices, type Browser, type Page } from 'playwright'
import { SECTIONS } from '../../src/design.ts'

const PORT = 8791, URL = `http://localhost:${PORT}/`, KEY = 'cle-d-essai-0123456789-0123456789-0123', SIGN = 'ABCD2345'
const state = mkdtempSync(join(tmpdir(), 'showroom-')), env = { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }
const wrangler = join('node_modules', 'wrangler', 'bin', 'wrangler.js')
let server: ChildProcess, browser: Browser
const errors: string[] = []

before(async () => {
  execFileSync(process.execPath, [wrangler, 'd1', 'migrations', 'apply', 'DB', '--local', '--persist-to', state], { env, stdio: 'pipe' })
  server = spawn(process.execPath, [wrangler, 'dev', '--port', String(PORT), '--persist-to', state, '--var', `RACKWELL_KEY:${KEY}`], { env, stdio: 'ignore' })
  for (let i = 0; ; i++) { try { if ((await fetch(`${URL}api/catalogue`)).ok) break } catch { /* not up yet */ } assert.ok(i < 100, 'the server did not start'); await new Promise(r => setTimeout(r, 300)) }
  browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
})
after(async () => { await browser?.close(); server?.kill(); await new Promise(r => setTimeout(r, 500)); rmSync(state, { recursive: true, force: true, maxRetries: 5 }) })

async function phone(): Promise<Page> {
  const p = await (await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 })).newPage()
  p.setDefaultTimeout(15_000); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (/Content Security Policy/.test(m.text())) errors.push(m.text()) }); return p
}
const settled = (p: Page) => p.waitForFunction(() => !document.body.innerText.includes('Chargement'))
/** Average colour of a part of the 3D view, given as shares of its width and height. */
const colour = async (p: Page, x: number, y: number) => {
  await p.waitForTimeout(700)
  const png = (await p.locator('.view canvas').screenshot()).toString('base64')
  return p.evaluate(async ([src, fx, fy]) => {
    const im = new Image(); im.src = `data:image/png;base64,${src}`; await im.decode()
    const c = document.createElement('canvas'); c.width = c.height = 1
    c.getContext('2d')!.drawImage(im, im.width * Number(fx), im.height * Number(fy), 24, 24, 0, 0, 1, 1); return [...c.getContext('2d')!.getImageData(0, 0, 1, 1).data].slice(0, 3)
  }, [png, x, y] as const)
}

/** A call from HouijiStore. */
const rackwell = async (path: string, method = 'GET', body?: unknown, key = KEY) => {
  const r = await fetch(`${URL}api/rackwell/${path}`, { method, headers: { authorization: `Bearer ${key}` }, ...(body === undefined ? {} : { body: body instanceof Uint8Array ? body as Uint8Array<ArrayBuffer> : JSON.stringify(body) }) })
  return { status: r.status, body: await r.json() as Record<string, any> }
}
const hashOf = (b: Uint8Array) => createHash('sha256').update(b).digest('hex')
const shop = { name: 'Magasin Essai', whatsapp: '20000000', logo: '' }, access = { open: true, hours: 24, signs: [SIGN], projects: true }
const red = { id: '7', ref: 'R 1/a', name: 'Rouge', w: 20, h: 20, use: 'mur', finish: 'mat', motif: 'identique', price: 12.5, available: true }
let photo: Uint8Array
const send = (over: Record<string, unknown> = {}) => rackwell('catalogue', 'PUT', { shop, access, tiles: [{ ...red, image: hashOf(photo) }], ...over })
const from = { origin: URL.slice(0, -1) }
/** What a customer's browser does, without the browser. */
const enter = async (code = SIGN) => { const r = await fetch(`${URL}api/visit`, { method: 'POST', headers: from, body: JSON.stringify({ code }) }); return { status: r.status, cookie: r.headers.get('set-cookie')?.split(';')[0] ?? '' } }

test('without HouijiStore, visitors see example tiles and nothing to hand to a seller', async () => {
  const p = await phone(); await p.goto(`${URL}#q=${SIGN}`); await settled(p)
  await p.waitForSelector('text=Carreaux d’exemple'); await p.click('text=Voir mon choix'); await p.waitForSelector('text=Votre choix')
  assert.equal(await p.locator('text=Montrer au vendeur').count(), 0)
  photo = Uint8Array.from(Buffer.from(await p.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; g.fillStyle = '#b02a20'; g.fillRect(0, 0, 256, 256); return c.toDataURL('image/jpeg', .9).split(',')[1]! }), 'base64'))
})

test('only the key of HouijiStore changes the catalogue', async () => {
  for (const [path, method] of [['state', 'GET'], ['catalogue', 'PUT'], ['images/missing', 'POST'], [`images/${'a'.repeat(64)}`, 'PUT'], ['projects/PRJABCDEFGH', 'GET']] as const) assert.equal((await rackwell(path, method, method === 'GET' ? undefined : {}, 'x'.repeat(40))).status, 401, path)
  assert.equal((await fetch(`${URL}api/rackwell/state`)).status, 401)
  assert.equal((await rackwell('state')).body.showroom, 1)
})

test('the catalogue replaces the old one, a picture is checked, and a bad tile does not stop the others', async () => {
  const first = await send({ tiles: [{ ...red, image: hashOf(photo), cost: 4 }, { ...red, id: '8', ref: 'Faux', w: 0, image: hashOf(photo) }] })
  assert.deepEqual([first.body.published, first.body.refused.map((r: { id: string }) => r.id), first.body.missing], [1, ['8'], [hashOf(photo)]])
  assert.deepEqual((await rackwell('images/missing', 'POST', { hashes: [hashOf(photo)] })).body.missing, [hashOf(photo)])
  const { cookie } = await enter(), tiles = async () => (await (await fetch(`${URL}api/catalogue`, { headers: { cookie } })).json() as { tiles: Record<string, unknown>[] }).tiles
  assert.deepEqual(await tiles(), [], 'no tile without its picture')
  assert.equal((await rackwell(`images/${'a'.repeat(64)}`, 'PUT', photo)).status, 400, 'the content does not match the name')
  const script = new TextEncoder().encode('<script>'); assert.equal((await rackwell(`images/${hashOf(script)}`, 'PUT', script)).status, 400)
  assert.equal((await rackwell(`images/${hashOf(photo)}`, 'PUT', photo)).status, 200)
  const [t] = await tiles(); assert.equal(t!.ref, 'R 1/a'); assert.equal('cost' in t!, false)
  assert.equal((await fetch(URL + String(t!.image))).headers.get('content-type'), 'image/jpeg')
  await send({ tiles: [] }); assert.deepEqual(await tiles(), []); await send(); assert.equal((await tiles()).length, 1)
})

test('a customer enters with an active sign only, and turning it off ends the visit', async () => {
  assert.equal((await fetch(`${URL}api/catalogue`)).status, 403)
  assert.equal((await enter('ZZZZ9999')).status, 403)
  const { cookie } = await enter(), look = async (c = cookie) => (await fetch(`${URL}api/catalogue`, { headers: { cookie: c } })).status
  assert.equal(await look(), 200)
  const [, until, mac] = cookie.split('.'); assert.equal(await look(`visite=${SIGN}.${Number(until) + 1}.${mac}`), 403, 'a visit cannot be made longer')
  await send({ access: { ...access, signs: [] } }); assert.equal(await look(), 403)
  await send({ access: { ...access, open: false } }); assert.equal(await look(), 403); assert.equal((await enter()).status, 403)
  await send(); assert.equal(await look(), 200)
  const p = await phone(); await p.goto(URL); await p.waitForSelector('text=Scannez le code affiché dans le magasin')
})

test('a project is changed by its own phone only', async () => {
  const { cookie } = await enter(), project = { rooms: [{ name: 'Cuisine', design: 'p=cuisine-en-l', fittings: [], picture: '', surfaces: [{ name: 'Sol', m2: 10, lines: [{ article: '7', share: 1, waste: .1 }] }] }] }
  const call = async (path: string, method: string, body: unknown, headers: Record<string, string> = { cookie, ...from }) => { const r = await fetch(`${URL}api/${path}`, { method, headers, body: JSON.stringify(body) }); return { status: r.status, body: await r.json() as Record<string, string> } }
  assert.equal((await call('projects', 'POST', project, from)).status, 403, 'not without a visit')
  assert.equal((await call('projects', 'POST', project, { cookie })).status, 403, 'not from another site')
  assert.equal((await call('projects', 'POST', { rooms: [] })).status, 400)
  const { code, secret } = (await call('projects', 'POST', project)).body; assert.match(code!, /^PRJ[A-Z2-9]{8}$/)
  assert.equal((await call(`projects/${code}`, 'PUT', { ...project, secret: 'autre' })).status, 404)
  assert.equal((await call(`projects/${code}`, 'PUT', { rooms: [{ ...project.rooms[0], name: 'Salon' }], secret })).status, 200)
  const got = await rackwell(`projects/${code}`); assert.equal(got.body.rooms[0].name, 'Salon'); assert.equal('secret' in got.body, false)
  assert.equal((await rackwell('projects/PRJZZZZZZZZ')).status, 404)
})

test('without projects, the default, the customer shares the choice but nothing is left with the shop', async () => {
  await send({ access: { open: true, hours: 24, signs: [SIGN] } })
  const { cookie } = await enter(), post = (path: string, method: string) => fetch(`${URL}api/${path}`, { method, headers: { cookie, ...from }, body: '{}' })
  assert.equal((await post('projects', 'POST')).status, 403); assert.equal((await post('projects/PRJABCDEFGH', 'PUT')).status, 403)
  const p = await phone(); await p.goto(`${URL}#q=${SIGN}`); await settled(p); await p.click('.tile:has-text("Rouge")'); await p.click('text=Voir mon choix'); await p.waitForSelector('text=Votre choix')
  assert.equal(await p.locator('text=Montrer au vendeur').count(), 0); assert.equal(await p.locator('a[href*="wa.me"]').count(), 1)
  await send()
})

test('from the code on a tile to the code shown to the seller', async () => {
  const customer = await phone()
  await customer.goto(`${URL}#q=${SIGN}&carreau=${encodeURIComponent('r 1/a')}`); await settled(customer)
  assert.match(await customer.innerText('.current'), /Rouge[\s\S]*En stock/); assert.doesNotMatch(customer.url(), /q=/)
  await customer.waitForSelector('.brand >> text=Houiji Showroom')
  const [r, g, b] = await colour(customer, .5, .5) as [number, number, number]
  assert.ok(r > g * 1.5 && r > b * 1.5, `the wall is red: ${[r, g, b]}`)
  for (const z of ['Murs', 'Baignoire']) { await customer.click(`.zones >> text="${z}"`); await customer.click('.strip >> text="Sans"') }
  const [r2, g2] = await colour(customer, .5, .5) as [number, number, number]
  assert.ok(Math.abs(r2 - g2) < 30, 'without tiles the wall is painted')
  await customer.click('.tile:has-text("Rouge")'); await customer.click('text=Voir mon choix')
  await customer.locator('.lines input').first().fill('10')
  const message = decodeURIComponent((await customer.getAttribute('a[href*="wa.me"]', 'href'))!)
  assert.match(message, /réf\. R 1\/a, 20 × 20 cm, 275 pièces/)
  await customer.click('text=Montrer au vendeur'); const code = await customer.innerText('.project b')
  assert.equal(await customer.locator('.project .qr').count(), 1)
  const { body } = await rackwell(`projects/${code}`), [room] = body.rooms
  assert.deepEqual([room.name, room.surfaces], ['Salle de bain, modèle Compacte', [{ name: 'Baignoire', m2: 10, lines: [{ article: '7', share: 1, waste: .1 }] }]]); assert.match(room.picture, /^data:image\/jpeg/)
  // A change keeps the code.
  await customer.click('text=Modifier'); await customer.locator('.lines input').first().fill('12,5'); await customer.click('text=Montrer au vendeur'); await customer.waitForSelector('.project')
  assert.equal(await customer.innerText('.project b'), code); assert.equal((await rackwell(`projects/${code}`)).body.rooms[0].surfaces[0].m2, 12.5)

  // The message's link opens the same design for the family, who never scanned the sign.
  const family = await phone(); await family.goto(message.split('\n').pop()!); await settled(family)
  assert.match(await family.innerText('.current'), /Rouge/)
})

test('the customer composes a wall from clair and foncé, and the seller gets each piece', async () => {
  const image = hashOf(photo); await send({ tiles: [{ ...red, image }, { ...red, id: '9', ref: 'R 1/b', name: 'Rouge foncé', of: '7', role: 'f', image }] })
  const p = await phone(); await p.goto(`${URL}#q=${SIGN}&p=salle-de-bain-douche&mur2=${encodeURIComponent('R 1/a')}~0~0&h=2`); await settled(p)
  assert.equal(await p.locator('.strip .tile:has-text("Rouge")').count(), 1, 'the model is one choice')
  await p.click('.tile:has-text("Rouge")'); await p.click('.layout:has-text("Moitié")'); await p.waitForURL(/mur2=R%201%2Fa~0~0~200/)
  await p.click('text=Carreau par carreau')
  // One touch changes one tile, and nothing repeats until the customer asks.
  const view = (await p.locator('.view canvas').boundingBox())!; await p.mouse.click(view.x + view.width * .5, view.y + view.height * .25); await p.waitForURL(/~200~~\d+\.\d+\.-?\d+[cf]$|~200~~\d+\.\d+\.-?\d+[cf]&/)
  await p.click('[aria-label="Annuler le dernier changement"]'); await p.waitForFunction(() => !location.href.includes('~200~')); await p.click('[aria-label="Rétablir"]'); await p.waitForURL(/~200~~/)
  await p.click('text="Recommencer"'); await p.click('text="1 sur 4"'); await p.click('.mesh > div:nth-child(2) .cells button:nth-child(3)'); await p.waitForURL(/~200~[^&]*ccfc/)
  const before = p.url(), box = (await p.locator('.view canvas').boundingBox())!; await p.click('[aria-label="Pièce à poser"] >> text="Clair"'); await p.mouse.click(box.x + box.width * .4, box.y + box.height * .5); await p.waitForFunction(u => location.href !== u, before)
  await p.click('text="Terminé"'); await p.click('text="Voir mon choix"'); await p.locator('.lines input').first().fill('10')
  const message = decodeURIComponent((await p.getAttribute('a[href*="wa.me"]', 'href'))!), n = [...message.matchAll(/Douche : Rouge.*?, (\d+) pièces/g)].map(m => Number(m[1]))
  assert.equal(n.length, 2, message); assert.ok(n[0]! + n[1]! >= 275 && n[0]! + n[1]! <= 276, message)
  await p.click('text=Montrer au vendeur'); const { body } = await rackwell(`projects/${await p.innerText('.project b')}`), { m2, lines } = body.rooms[0].surfaces[0] as { m2: number; lines: { article: string; share: number; waste: number }[] }
  assert.deepEqual(lines.map(l => l.article), ['7', '9'])
  assert.deepEqual(lines.map(l => Math.ceil(m2 * l.share * (1 + l.waste) / .04 - 1e-9)), n, 'HouijiStore finds the same quantities')
})

test('chosen tiles stay when the customer compares models of the same room', async () => {
  const p = await phone(); await p.goto(`${URL}#q=${SIGN}&p=cuisine-en-l`); await settled(p)
  await p.click('.zones >> text=Crédence'); await p.click('.strip >> text="Sans"'); await p.click('.models >> text=Bleue'); await settled(p)
  await p.waitForURL(/p=cuisine-bleue/); assert.doesNotMatch(p.url(), /mur2=/)
  await p.click('.rooms >> text="Salon"'); await settled(p); await p.waitForURL(/p=salon-villa&.*mur2=/)
})

test('the customer changes the colours of the kitchen, and they follow to another kitchen and to the seller', async () => {
  const p = await phone(); await p.goto(`${URL}#q=${SIGN}&p=cuisine-en-l`); await settled(p)
  const before = await colour(p, .55, .7) as [number, number, number]
  // A tap on a cupboard opens its colours.
  const box = (await p.locator('.view canvas').boundingBox())!
  await p.touchscreen.tap(box.x + box.width * .55, box.y + box.height * .7); assert.match(await p.innerText('.current'), /Meubles bas/)
  await p.click('.panel >> text="Bordeaux"'); const [r, g, b] = await colour(p, .55, .7) as [number, number, number]
  assert.ok(before[1] > before[0] && r > g * 1.4 && r > b * 1.2, `from green to red: ${before} ${[r, g, b]}`)
  await p.click('text="Plan de travail"'); await p.click('text="Marbre blanc"'); await p.waitForURL(/m=10\.0\.2/)
  await p.click('.models >> text="Sur jardin"'); await settled(p); await p.waitForURL(/p=cuisine-jardin.*m=10\.0\.2/)
  assert.equal(await p.locator('text="Meubles hauts"').count(), 0, 'this kitchen has no upper cupboards')
  await p.click('text=Voir mon choix'); const message = decodeURIComponent((await p.getAttribute('a[href*="wa.me"]', 'href'))!)
  assert.match(message, /Meubles bas : Bordeaux\n• Plan de travail : Marbre blanc/); assert.match(message, /m=10\.0\.2/)
})

test('the controls step aside, and a long catalogue can be searched', async () => {
  const p = await phone(); await p.goto(`${URL}#q=${SIGN}`); await settled(p)
  await p.click('[aria-label="Voir la pièce en entier"]'); assert.equal(await p.locator('.panel, .over').count(), 0)
  const box = (await p.locator('.view canvas').boundingBox())!; assert.ok(box.height > 600, 'the room fills the screen')
  await p.click('[aria-label="Afficher les carreaux"]'); await p.waitForSelector('.panel')
  await send({ tiles: Array.from({ length: 30 }, (_, i) => ({ ...red, id: `t${i}`, ref: `T-${i}`, name: `Carreau ${i}`, w: i < 10 ? 20 : 30, h: i < 10 ? 20 : 30, image: hashOf(photo) })) })
  await p.reload(); await settled(p); await p.click('.every'); await p.getByLabel('Chercher un carreau').fill('t-2'); await p.click('.sheet >> text="30 × 30 cm" >> nth=0')
  assert.equal(await p.locator('.grid .tile').count(), 10); await p.click('.grid .tile:has-text("Carreau 27")'); await p.waitForURL(/T-27/); assert.equal(await p.locator('.sheet').count(), 0)
  await send()
})

test('the phone announces what the counter will charge, and says what it leaves out', async () => {
  const image = hashOf(photo), wall = { ...red, id: '20', ref: 'W1', name: 'Mur A', w: 20, h: 30, price: 32, pack: { unit: 'boîte', pieces: 25, price: 48 }, image }, floor = { ...red, id: '21', ref: 'S1', name: 'Sol B', use: 'sol', w: 60, h: 60, price: null, pack: { unit: 'boîte', pieces: 4, price: null }, image }
  await send({ tiles: [wall, floor] })
  const p = await phone(); p.on('dialog', d => void d.accept()); await p.goto(`${URL}#q=${SIGN}`); await settled(p); await p.click('text=Voir mon choix')
  const input = p.locator('.lines input'), total = p.locator('.total'); await input.nth(0).fill('10')
  assert.match(await p.innerText('.lines'), /184 pièces, soit 11,04 m²/); assert.match(await total.innerText(), /8 × boîte de 25, soit 200 pièces \(12 m²\), dont 16 en plus[\s\S]*Estimation partielle[\s\S]*384,000 DT[\s\S]*Non compté \(1\) : Sol \(surface à indiquer\)/)
  await input.nth(1).fill('6'); assert.match(await total.innerText(), /Estimation partielle[\s\S]*Non compté \(1\) : Sol B \(prix à demander\)/)
  await input.nth(1).fill('six'); assert.match(await total.innerText(), /Sol \(surface illisible\)/)
  await input.nth(1).fill('0'); assert.match(await total.innerText(), /Total estimé/); assert.doesNotMatch(await total.innerText(), /Non compté/)
  assert.match(decodeURIComponent((await p.getAttribute('a[href*="wa.me"]', 'href'))!), /184 pièces pour 10 m²[\s\S]*8 × boîte de 25[\s\S]*Total estimé : 384,000 DT/)
  // The measures survive closing, a change of model and a reload.
  await p.click('[aria-label="Fermer"]'); await p.click('text=Voir mon choix'); assert.equal(await input.nth(0).inputValue(), '10')
  await p.click('[aria-label="Fermer"]'); await p.reload(); await settled(p); await p.click('text=Voir mon choix'); assert.deepEqual([await input.nth(0).inputValue(), await input.nth(1).inputValue()], ['10', '0'])
  // A second room has its own code, so the first one keeps what the seller quoted.
  await p.click('text=Montrer au vendeur'); const bath = await p.innerText('.project b'); await p.click('[aria-label="Fermer"]')
  await p.click('.rooms >> text="Cuisine"'); await settled(p); await p.click('text=Voir mon choix'); assert.equal(await input.nth(0).inputValue(), '', 'another room, other measures')
  await input.nth(0).fill('3'); await p.click('text=Montrer au vendeur'); const kitchen = await p.innerText('.project b'); assert.notEqual(kitchen, bath)
  const names = async (code: string) => (await rackwell(`projects/${code}`)).body.rooms.map((r: { name: string; surfaces: { m2: number }[] }) => `${r.name} ${r.surfaces.map(x => x.m2)}`)
  assert.deepEqual([await names(bath), await names(kitchen)], [['Salle de bain, modèle Compacte 10'], ['Cuisine, modèle En L 3,']])
  await p.click('text=Modifier'); await Promise.all([p.waitForEvent('load'), p.click('text=Nouveau client, tout effacer')]); await settled(p)
  assert.equal(await p.locator('[aria-label="Annuler le dernier changement"]').count(), 0, 'the choices of the last customer cannot be taken back'); assert.deepEqual(await p.evaluate(() => ['surfaces', 'projet'].map(k => localStorage.getItem(k)).filter(Boolean)), [])
  await p.click('text=Voir mon choix'); assert.equal(await input.nth(0).inputValue(), '')
  await p.click('text=Montrer au vendeur'); assert.notEqual(await p.innerText('.project b'), kitchen, 'the next customer has a fresh project')
  // HouijiStore from before the packs: no total rather than one that the counter would not keep.
  const { pack: _, ...old } = wall; await send({ tiles: [old] }); await p.reload(); await settled(p); await p.click('text=Voir mon choix'); await input.nth(0).fill('10'); assert.equal(await p.locator('.total b').count(), 0)
  await send()
})

test('a label or a link of a tile that is gone never shows another one', async () => {
  const image = hashOf(photo), other = { ...red, id: '30', ref: 'ANCIEN', name: 'Autre', image }
  await send({ tiles: [other, { ...red, id: '31', ref: 'NOUVEAU', name: 'Renommé', image }] })
  const p = await phone(), open = async (rest: string) => { await p.goto('about:blank'); await p.goto(`${URL}#q=${SIGN}&${rest}`); await settled(p); return p.innerText('.current') }
  assert.match(await open('carreau=ANCIEN&article=31'), /Renommé/, 'its reference changed, the label still finds it')
  assert.match(await open('carreau=ANCIEN&article=29'), /Réf\. ANCIEN\s*Plus disponible/, 'its reference was given to another tile')
  await p.waitForSelector('[role=alert]:has-text("La référence ANCIEN n’est plus disponible")'); await p.reload(); await settled(p); assert.match(await p.innerText('.current'), /Plus disponible/)
  await p.click('text=Voir mon choix'); assert.match(await p.innerText('.lines'), /réf\. ANCIEN[\s\S]*Plus disponible/); assert.ok(await p.locator('text=Montrer au vendeur').isDisabled()); await p.click('[aria-label="Fermer"]')
  await p.click('.tile:has-text("Autre")'); assert.match(await p.innerText('.current'), /Autre/); assert.equal(await p.locator('.note.bad').count(), 0)
  assert.match(await open('p=salon-villa&mur2=PARTI~0~0'), /Réf\. PARTI/, 'an old link')
  // A piece of a model that is gone: the wall is not counted as if it were whole.
  assert.match(await open('p=salon-villa&mur2=ANCIEN~0~0~200&i=~~30') + await p.innerText('.note.bad'), /Autre : foncé plus disponible/)
  await send()
})

test('a showroom that is away asks to try again and never shows invented tiles', async () => {
  const p = await phone()
  for (const answer of [{ status: 503, contentType: 'text/html', body: '<h1>Maintenance</h1>' }, { status: 200, contentType: 'text/html', body: '<h1>Wi-Fi</h1>' }, { status: 200, contentType: 'application/json', body: '{' }]) {
    await p.route('**/api/catalogue', r => r.fulfill(answer)); await p.goto('about:blank'); await p.goto(`${URL}#q=${SIGN}&p=cuisine-bleue`); await p.waitForSelector('text=Réessayer'); assert.equal(await p.locator('text=Carreaux d’exemple').count(), 0)
    assert.match(p.url(), /q=/, 'a reload still has the code'); await p.unroute('**/api/catalogue'); await p.click('text=Réessayer'); await p.waitForSelector('.tile:has-text("Rouge")'); assert.match(p.url(), /p=cuisine-bleue/)
  }
  // The key of a joined shop is missing: the same database, served without it.
  const port = PORT + 1, bare = spawn(process.execPath, [wrangler, 'dev', '--port', String(port), '--persist-to', state], { env, stdio: 'ignore' })
  try { let r: Response | null = null; for (let i = 0; !r && i < 100; i++) { r = await fetch(`http://localhost:${port}/api/catalogue`).catch(() => null); if (!r) await new Promise(ok => setTimeout(ok, 300)) }; assert.equal(r?.status, 503) } finally { bare.kill() }
})

test('a phone without 3D still chooses, counts and shares', async () => {
  const p = await phone(); await p.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...a: unknown[]) { return /webgl/.test(t) ? null : (get as Function).call(this, t, ...a) } as typeof get })
  await p.goto(`${URL}#q=${SIGN}`); await settled(p); await p.waitForSelector('text=Ce téléphone n’affiche pas la 3D'); assert.equal(await p.locator('text=Glissez pour tourner').count(), 0); assert.equal(await p.locator('.view canvas').count(), 0)
  await p.click('.rooms >> text="Salon"'); await settled(p); await p.waitForSelector('.flat'); await p.click('text=Voir mon choix'); await p.locator('.lines input').first().fill('10'); assert.match(await p.innerText('.lines'), /275 pièces/)
  assert.equal(await p.locator('text=Garder l’image').count(), 0); await p.click('text=Montrer au vendeur'); await p.waitForSelector('.project')
})

test('the files of the page carry their protections', async () => {
  const page = await fetch(URL), script = (await page.text()).match(/assets\/[^"]+\.js/)![0]
  assert.match(page.headers.get('content-security-policy') ?? '', /default-src 'self'.*frame-ancestors 'none'/); assert.equal(page.headers.get('x-content-type-options'), 'nosniff')
  assert.match((await fetch(URL + script)).headers.get('cache-control') ?? '', /immutable/)
})

test('the room stays in sight on a small phone and on one held sideways', async () => {
  await send({ tiles: Array.from({ length: 12 }, (_, i) => ({ ...red, id: String(i + 1), ref: `R-${i}`, name: `Faïence brillante bleu profond ${i}`, image: hashOf(photo) })) })
  for (const [width, height, share] of [[667, 375, 1], [844, 390, 1], [320, 568, .4], [390, 844, .5]] as const) {
    const p = await (await browser.newContext({ ...devices['iPhone 13'], viewport: { width, height }, deviceScaleFactor: process.env.SHOTS ? 2 : 1 })).newPage()
    await p.goto(`${URL}#q=${SIGN}`); await settled(p); await p.locator('.every').waitFor(); await p.waitForTimeout(500)
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/client-${width}.png` })
    const box = async (s: string) => (await p.locator(s).first().boundingBox())!, name = `${width} × ${height}`, view = await box('.view')
    assert.ok(view.height >= height * share, `${name}: the room has ${view.height} px`)
    const note = await box('.note'), over = await box('.over'); assert.ok(note.y >= over.y + over.height, `${name}: the advice covers the rooms`)
    const every = await box('.every'), first = await box('.strip .tile'); assert.ok(every.x + every.width <= first.x || every.y + every.height <= first.y, `${name}: the search covers a tile`)
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, name); assert.ok((await box('.bar .primary')).height >= 44)
    assert.equal(await p.locator('.current b').evaluate(b => b.scrollHeight - b.clientHeight), 0, `${name}: the name of the tile is cut`)
    await p.context().close()
  }
})

test('every model of every room opens and fits the phone', async () => {
  const p = await phone(); await p.goto(`${URL}#q=${SIGN}`); await settled(p)
  for (const s of SECTIONS) {
    await p.click(`.rooms >> text="${s.name}"`); await settled(p)
    for (const m of s.models) {
      if (s.models.length > 1) { await p.click(`.models >> text="${m.name}"`); await settled(p) }
      assert.equal(await p.locator('.bad').count(), 0, m.id)
      const [r, g, b] = await colour(p, .5, .5) as [number, number, number]; assert.ok(r + g + b > 40, `${m.id} is drawn`)
    }
  }
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.deepEqual(errors, [])
})
