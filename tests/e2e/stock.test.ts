// The private stock page, on Cloudflare's local runtime. The test plays HouijiStore. Needs `npm run build` first.
import assert from 'node:assert/strict'
import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { gzipSync } from 'node:zlib'
import { chromium, devices, type Browser } from 'playwright'

const PORT = 8795, URL = `http://localhost:${PORT}/`, KEY = 'cle-d-essai-0123456789-0123456789-0123'
const state = mkdtempSync(join(tmpdir(), 'stock-')), env = { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }, wrangler = join('node_modules', 'wrangler', 'bin', 'wrangler.js')
let server: ChildProcess, browser: Browser
before(async () => {
  execFileSync(process.execPath, [wrangler, 'd1', 'migrations', 'apply', 'DB', '--local', '--persist-to', state], { env, stdio: 'pipe' })
  server = spawn(process.execPath, [wrangler, 'dev', '--port', String(PORT), '--persist-to', state, '--var', `RACKWELL_KEY:${KEY}`], { env, stdio: 'ignore' })
  for (let i = 0; ; i++) { try { if ((await fetch(`${URL}api/catalogue`)).ok) break } catch { /* not up yet */ } assert.ok(i < 100, 'the server did not start'); await new Promise(r => setTimeout(r, 300)) }
  browser = await chromium.launch()
})
after(async () => { await browser?.close(); server?.kill(); await new Promise(r => setTimeout(r, 500)); rmSync(state, { recursive: true, force: true, maxRetries: 5 }) })

const hash = (v: string) => createHash('sha256').update(v).digest('hex')
const shop = async (path: string, body: object | Buffer, key = KEY) => { const r = await fetch(`${URL}api/rackwell/${path}`, { method: 'PUT', headers: { authorization: `Bearer ${key}` }, body: Buffer.isBuffer(body) ? new Uint8Array(body as Buffer) : JSON.stringify(body) }); return { status: r.status, body: await r.json() as Record<string, any> } }
const phone = (id: string, minutes = 15) => ({ id, invite: hash(`secret-${id}`), minutes })
const join_ = async (code: string, origin = URL.slice(0, -1)) => { const r = await fetch(`${URL}api/stock/join`, { method: 'POST', headers: { origin }, body: JSON.stringify({ code }) }); return { status: r.status, cookie: r.headers.get('set-cookie')?.split(';')[0] ?? '' } }
const look = (cookie = '', q = '') => fetch(`${URL}api/stock${q}`, { headers: { cookie } })
const item = (n: number, over = {}) => ({ ref: `R-${n}`, name: `Vis à bois ${n}`, search: `r-${n} vis a bois ${n}`, category: 'Visserie', unit: 'boîte', qty: 5000, min: 0, at: [2000, 3000], ...over })
const stock = (items: object[]) => gzipSync(JSON.stringify({ shop: 'Magasin Essai', places: ['Magasin', 'Dépôt'], items }))

test('only a phone joined by HouijiStore reads the stock, and a removed one is shut out at once', async () => {
  assert.equal((await shop('stock/phones', { phones: [] }, 'x'.repeat(40))).status, 401); assert.equal((await shop('stock', stock([]), 'x'.repeat(40))).status, 401)
  assert.equal((await shop('stock', stock([item(1)]))).status, 409, 'nothing is kept while nobody may read it')
  assert.equal((await look()).status, 401); assert.equal((await join_('telephone1.secret-telephone1')).status, 401)
  const a = phone('telephone1'), b = phone('telephone2'), late = phone('telephone3', 0)
  assert.equal((await shop('stock/phones', { phones: [a, late] })).status, 400)
  assert.deepEqual((await shop('stock/phones', { phones: [a, b] })).body.phones.map((p: { joined: unknown; open: boolean }) => [p.joined, p.open]), [[null, true], [null, true]])
  assert.equal((await shop('stock', Buffer.from('{}'))).status, 400); assert.equal((await shop('stock', stock([item(1)]))).status, 200)
  assert.equal((await join_('telephone1.secret-telephone2')).status, 401)
  assert.equal((await join_('telephone1.secret-telephone1', 'https://ailleurs.tn')).status, 403)
  const one = await join_('telephone1.secret-telephone1'), two = await join_('telephone2.secret-telephone2'); assert.deepEqual([one.status, two.status], [200, 200])
  assert.equal((await join_('telephone1.secret-telephone1')).status, 401, 'an invitation works once')
  const r = await look(one.cookie), got = await r.json() as { items: { ref: string }[] }; assert.equal(got.items[0]!.ref, 'R-1'); assert.match(r.headers.get('cache-control')!, /no-store/); assert.ok(Date.now() - Number(r.headers.get('x-stock-at')) < 60_000)
  assert.equal((await look(one.cookie, `?have=${r.headers.get('x-stock-hash')}`)).status, 204); assert.equal((await look(one.cookie.slice(0, -1) + '-')).status, 401)
  assert.equal((await look(one.cookie.replace('telephone1', 'telephone2'))).status, 401)
  assert.ok((await shop('stock/phones', { phones: [a, b] })).body.phones.every((p: { joined: number; open: boolean }) => p.joined > 0 && !p.open), 'the same list keeps the sessions')
  await shop('stock/phones', { phones: [b] }); assert.equal((await look(one.cookie)).status, 401); assert.equal((await look(two.cookie)).status, 200)
  await shop('stock/phones', { phones: [] }); assert.equal((await look(two.cookie)).status, 401)
  await shop('stock/phones', { phones: [phone('telephone4')] }); assert.equal((await look((await join_('telephone4.secret-telephone4')).cookie)).status, 503, 'the stock was erased with the last phone')
})

test('an invitation ends by the clock of the site', async () => {
  await shop('stock/phones', { phones: [phone('telephone6')] })
  execFileSync(process.execPath, [wrangler, 'd1', 'execute', 'DB', '--local', '--persist-to', state, '--command', "UPDATE state SET value = json_set(value, '$.until', 1) WHERE key = 'phone/telephone6'"], { env, stdio: 'pipe' })
  assert.equal((await join_('telephone6.secret-telephone6')).status, 401); assert.equal((await shop('stock/phones', { phones: [phone('telephone6')] })).body.phones[0].open, false, 'sending the list again does not open it')
})

test('an administrator joins a phone and looks for an article', async () => {
  await shop('stock/phones', { phones: [phone('telephone5')] })
  await shop('stock', stock([item(1, { qty: -1000, at: [-1000, 0] }), item(2, { qty: 1000, min: 4000, at: [1000, 0] }), ...Array.from({ length: 100 }, (_, i) => item(i + 10))]))
  const context = await browser.newContext({ ...devices['iPhone 13'], ...(process.env.SHOTS ? {} : { deviceScaleFactor: 1 }) }), p = await context.newPage(), errors: string[] = [], shot = async (name: string) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${name}.png` }) }
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (/Content Security Policy/.test(m.text())) errors.push(m.text()) }); p.setDefaultTimeout(10_000)
  await p.goto(`${URL}stock/`); await p.waitForSelector('text=Ce téléphone n’est pas relié')
  await p.goto(`${URL}stock/#lien=telephone5.secret-telephone5`); await shot('stock-relier'); await p.click('text="Relier ce téléphone"'); await p.waitForSelector('text=Magasin Essai'); assert.doesNotMatch(p.url(), /lien/)
  await shot('stock-liste'); assert.equal(await p.locator('li').count(), 60); await p.click('text=Afficher la suite (42)'); assert.equal(await p.locator('li').count(), 102)
  await p.click('.filters >> text=Sous le minimum'); assert.match(await p.innerText('.stock ul'), /Vis à bois 2[\s\S]*1\sboîte[\s\S]*Minimum 4[\s\S]*Magasin 1/); assert.equal(await p.locator('li').count(), 1)
  await p.click('.filters >> text=Épuisés'); assert.match(await p.innerText('.stock ul'), /Vis à bois 1[\s\S]*-1\sboîte/)
  await p.click('.filters >> text=Tous'); await p.getByLabel('Chercher un article').fill('VIS À BOIS 42'); assert.equal(await p.locator('li').count(), 1); assert.match(await p.innerText('.qty'), /5\sboîtes[\s\S]*Magasin 2 · Dépôt 3/)
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0)
  // The link again, on the phone that already used it.
  await p.goto('about:blank'); await p.goto(`${URL}stock/#lien=telephone5.secret-telephone5`); await p.click('text="Relier ce téléphone"'); await p.waitForSelector('text=Magasin Essai')
  // Without internet the last copy stays, and says so. A removed phone keeps nothing on its screen.
  const again = () => p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')) })
  await context.setOffline(true); await again(); await p.waitForSelector('text=Voici la dernière copie reçue'); await context.setOffline(false)
  await shop('stock/phones', { phones: [] }); await again(); await p.waitForSelector('text=Ce téléphone n’est pas relié'); assert.equal(await p.locator('li').count(), 0)
  // The shop's PC is off since yesterday.
  await p.route('**/api/stock', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'x-stock-at': String(Date.now() - 86400_000), 'x-stock-hash': 'x' }, body: JSON.stringify({ shop: 'M', places: ['Magasin'], items: [] }) }))
  await p.reload(); await p.waitForSelector('text=Le magasin n’a rien envoyé depuis'); assert.deepEqual(errors, [])
})
