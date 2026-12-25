// Runs the built site on Cloudflare's local runtime and uses it as the owner, then as a customer on a phone.
// Needs `npm run build` first.
import assert from 'node:assert/strict'
import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { chromium, devices, type Browser, type Page } from 'playwright'
import { SECTIONS } from '../../src/design.ts'

const PORT = 8791, URL = `http://localhost:${PORT}/`, PASSWORD = 'essai-local-123'
const state = mkdtempSync(join(tmpdir(), 'showroom-')), env = { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }
const wrangler = join('node_modules', 'wrangler', 'bin', 'wrangler.js')
let server: ChildProcess, browser: Browser
const errors: string[] = []

before(async () => {
  execFileSync(process.execPath, [wrangler, 'd1', 'migrations', 'apply', 'DB', '--local', '--persist-to', state], { env, stdio: 'pipe' })
  server = spawn(process.execPath, [wrangler, 'dev', '--port', String(PORT), '--persist-to', state, '--var', `ADMIN_PASSWORD:${PASSWORD}`], { env, stdio: 'ignore' })
  for (let i = 0; ; i++) { try { if ((await fetch(`${URL}api/catalogue`)).ok) break } catch { /* not up yet */ } assert.ok(i < 100, 'the server did not start'); await new Promise(r => setTimeout(r, 300)) }
  browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
})
after(async () => { await browser?.close(); server?.kill(); await new Promise(r => setTimeout(r, 500)); rmSync(state, { recursive: true, force: true, maxRetries: 5 }) })

async function phone(): Promise<Page> {
  const p = await (await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 })).newPage()
  p.on('pageerror', e => errors.push(e.message)); return p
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

test('the server protects the catalogue', async () => {
  const body = () => { const f = new FormData(); f.set('data', JSON.stringify({ ref: 'X', name: 'X', w: 1, h: 1, use: 'mur', finish: 'mat', motif: 'varie', price: null })); f.set('image', new Blob(['<script>'])); return f }
  const origin = URL.slice(0, -1)
  assert.equal((await fetch(`${URL}api/tiles`, { method: 'POST', body: body(), headers: { origin } })).status, 401)
  assert.equal((await fetch(`${URL}api/tiles`, { method: 'POST', body: body() })).status, 403)
  assert.equal((await fetch(`${URL}api/tiles`, { method: 'POST', body: body(), headers: { origin, cookie: `gerant=${Date.now() + 1e6}.${'0'.repeat(64)}` } })).status, 401)
  const r = await fetch(`${URL}api/session`, { method: 'POST', headers: { origin }, body: JSON.stringify({ password: PASSWORD }) })
  const cookie = r.headers.get('set-cookie')!; assert.match(cookie, /HttpOnly; SameSite=Strict/)
  const bad = await fetch(`${URL}api/tiles`, { method: 'POST', body: body(), headers: { origin, cookie: cookie.split(';')[0]! } })
  assert.equal(bad.status, 400, 'a file that is not a picture is refused')
})

test('the owner photographs a tile and a customer sees it from its QR code', async () => {
  const owner = await phone()
  await owner.goto(`${URL}#gerant`)
  // A red tile, seen at an angle, on white paper.
  const jpeg = await owner.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 1600; const g = c.getContext('2d')!
    g.fillStyle = '#efeee9'; g.fillRect(0, 0, 1200, 1600); g.fillStyle = '#b02a20'; g.beginPath(); g.moveTo(300, 420); g.lineTo(900, 450); g.lineTo(930, 1080); g.lineTo(270, 1040); g.fill()
    return c.toDataURL('image/jpeg', .9).split(',')[1]!
  })
  const file = join(state, 'carreau.jpg'); writeFileSync(file, Buffer.from(jpeg, 'base64'))
  await owner.fill('input[type=password]', 'faux'); await owner.click('text=Entrer'); await owner.waitForSelector('text=Mot de passe incorrect')
  await owner.fill('input[type=password]', PASSWORD); await owner.click('text=Entrer')
  await owner.click('text=Ajouter un carreau'); await owner.setInputFiles('input[capture]', file); await owner.waitForSelector('.cut img')
  await owner.waitForSelector('text=Vérifiez que les quatre points')
  await owner.fill('label:has-text("Référence") input', 'R 1/a'); await owner.fill('label:has-text("Nom") input', 'Rouge')
  await owner.click('text="20 × 20"'); await owner.click('text=Publier le carreau')
  await owner.waitForSelector('text=Réf. R 1/a')
  await owner.fill('label:has-text("Nom affiché") input', 'Magasin Essai'); await owner.setInputFiles('label:has-text("Logo") input', file); await owner.waitForSelector('.logo-row img')
  await owner.click('text="Enregistrer"'); await owner.waitForSelector('text=Enregistré.')
  await owner.click('text=Affiche et étiquettes'); await owner.waitForSelector('.poster .logo'); assert.match(await owner.innerText('.poster'), /Magasin Essai/)
  assert.equal((await owner.pdf({ preferCSSPageSize: true })).toString('latin1').match(/\/Type\s*\/Page\b/g)!.length, 1, 'the sign fits one A4 page')
  await owner.click('text=Étiquettes'); assert.equal(await owner.locator('.labels .qr').count(), 1)

  const customer = await phone()
  await customer.goto(`${URL}#carreau=${encodeURIComponent('r 1/a')}`); await settled(customer)
  assert.match(await customer.innerText('.current'), /Rouge/); assert.equal(await customer.getAttribute('.brand img', 'alt'), 'Magasin Essai')
  const [r, g, b] = await colour(customer, .5, .5) as [number, number, number]
  assert.ok(r > g * 1.5 && r > b * 1.5, `the wall is red: ${[r, g, b]}`)
  for (const z of ['Murs', 'Baignoire']) { await customer.click(`.zones >> text="${z}"`); await customer.click('.strip >> text="Sans"') }
  const [r2, g2] = await colour(customer, .5, .5) as [number, number, number]
  assert.ok(Math.abs(r2 - g2) < 30, 'without tiles the wall is painted')
  await customer.click('.tile:has-text("Rouge")'); await customer.click('text=Envoyer')
  await customer.locator('.lines input').first().fill('10')
  const message = decodeURIComponent((await customer.getAttribute('dialog a.primary', 'href'))!)
  assert.match(message, /réf\. R 1\/a, 20 × 20 cm, 275 pièces/)

  // The message's link opens the same design for the seller.
  const seller = await phone(); await seller.goto(decodeURI(new globalThis.URL((await customer.getAttribute('dialog a.primary', 'href'))!).searchParams.get('text')!.split('\n').pop()!)); await settled(seller)
  assert.match(await seller.innerText('.current'), /Rouge/)
})

test('the customer composes a wall from clair, foncé, décor and listel, and the seller gets each piece', async () => {
  // The owner adds a foncé to the red tile of the first test.
  const owner = await phone(); await owner.goto(`${URL}#gerant`); await owner.fill('input[type=password]', PASSWORD); await owner.click('text=Entrer')
  await owner.click('.add >> text="Foncé"'); await owner.setInputFiles('input[capture]', join(state, 'carreau.jpg')); await owner.waitForSelector('.cut img'); await owner.waitForSelector('text=Même taille que le clair : 20 × 20 cm')
  await owner.fill('label:has-text("Référence") input', 'R 1/b'); await owner.click('text=Publier le carreau'); await owner.waitForSelector('.piece >> text=Rouge foncé')
  const { tiles } = await (await fetch(`${URL}api/catalogue`)).json() as { tiles: { id: string; ref: string; of?: string; role?: string }[] }, child = tiles.find(t => t.ref === 'R 1/b')!
  assert.equal(child.role, 'f'); assert.equal(child.of, tiles.find(t => t.ref === 'R 1/a')!.id)

  const p = await phone(); await p.goto(`${URL}#p=salle-de-bain-douche&mur2=${encodeURIComponent('R 1/a')}~0~0&h=2`); await settled(p)
  assert.equal(await p.locator('.strip .tile:has-text("Rouge")').count(), 1, 'the model is one choice')
  await p.click('.tile:has-text("Rouge")'); await p.click('.layout:has-text("Moitié")'); await p.waitForURL(/mur2=R%201%2Fa~0~0~200/)
  await p.click('text=Carreau par carreau'); await p.click('.mesh > div:nth-child(2) .cells button:nth-child(3)'); await p.waitForURL(/~200~[^&]*ccfc/)
  const before = p.url(), box = (await p.locator('.view canvas').boundingBox())!; await p.click('[aria-label="Pièce à poser"] >> text="Clair"'); await p.mouse.click(box.x + box.width * .4, box.y + box.height * .5); await p.waitForFunction(u => location.href !== u, before)
  await p.click('text=Terminé'); await p.click('text=Envoyer'); await p.locator('.lines input').first().fill('10')
  const message = decodeURIComponent((await p.getAttribute('dialog a.primary', 'href'))!), n = [...message.matchAll(/Douche : Rouge.*?, (\d+) pièces/g)].map(m => Number(m[1]))
  assert.equal(n.length, 2, message); assert.ok(n[0]! + n[1]! >= 275 && n[0]! + n[1]! <= 276, message)
})

test('chosen tiles stay when the customer compares models of the same room', async () => {
  const p = await phone(); await p.goto(`${URL}#p=cuisine-en-l`); await settled(p)
  await p.click('.zones >> text=Crédence'); await p.click('.strip >> text="Sans"'); await p.click('.models >> text=Bleue'); await settled(p)
  await p.waitForURL(/p=cuisine-bleue/); assert.doesNotMatch(p.url(), /mur2=/)
  await p.click('.rooms >> text="Salon"'); await settled(p); await p.waitForURL(/p=salon-villa&.*mur2=/)
})

test('the customer changes the colours of the kitchen, and they follow to another kitchen and to the seller', async () => {
  const p = await phone(); await p.goto(`${URL}#p=cuisine-en-l`); await settled(p)
  const before = await colour(p, .55, .7) as [number, number, number]
  // A tap on a cupboard opens its colours.
  const box = (await p.locator('.view canvas').boundingBox())!
  await p.touchscreen.tap(box.x + box.width * .55, box.y + box.height * .7); assert.match(await p.innerText('.current'), /Meubles bas/)
  await p.click('.panel >> text="Bordeaux"'); const [r, g, b] = await colour(p, .55, .7) as [number, number, number]
  assert.ok(before[1] > before[0] && r > g * 1.4 && r > b * 1.2, `from green to red: ${before} ${[r, g, b]}`)
  await p.click('text="Plan de travail"'); await p.click('text="Marbre blanc"'); await p.waitForURL(/m=10\.0\.2/)
  await p.click('.models >> text="Sur jardin"'); await settled(p); await p.waitForURL(/p=cuisine-jardin.*m=10\.0\.2/)
  assert.equal(await p.locator('text="Meubles hauts"').count(), 0, 'this kitchen has no upper cupboards')
  await p.click('text=Envoyer'); const message = decodeURIComponent((await p.getAttribute('dialog a.primary', 'href'))!)
  assert.match(message, /Meubles bas : Bordeaux\n• Plan de travail : Marbre blanc/); assert.match(message, /m=10\.0\.2/)
})

test('every model of every room opens and fits the phone', async () => {
  const p = await phone(); await p.goto(URL); await settled(p)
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
