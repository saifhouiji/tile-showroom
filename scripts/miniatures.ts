// Draws the small pictures of the model buttons from the app itself, with each model's starting tiles.
// Run `npm run build:essai` first, then: node scripts/miniatures.ts [public/rooms]
import { createReadStream, existsSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { chromium } from 'playwright'
import { SECTIONS } from '../src/design.ts'

const out = process.argv[2] ?? 'public/rooms', root = 'dist-essai'
const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2' }
const server = createServer((q, r) => {
  const path = join(root, normalize(new URL(q.url!, 'http://x').pathname).replace(/\/$/, '/index.html'))
  if (!existsSync(path)) { r.writeHead(404).end(); return }
  r.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }); createReadStream(path).pipe(r)
}).listen(0)
const port = (server.address() as { port: number }).port
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 480, height: 620 } })
await page.goto(`http://localhost:${port}/`)
await page.addStyleTag({ content: '.over, .note { visibility: hidden }' })
for (const s of SECTIONS) for (const [i, m] of s.models.entries()) {
  if (!existsSync(join(root, 'rooms', `${m.id}.json`))) { console.log('missing', m.id); continue }
  await page.evaluate(([a, b]) => { (document.querySelectorAll('.rooms:not(.models) button')[a!] as HTMLElement).click(); return new Promise<void>(ok => setTimeout(() => { (document.querySelectorAll('.models button')[b!] as HTMLElement | undefined)?.click(); ok() }, 60)) }, [SECTIONS.indexOf(s), i])
  await page.waitForFunction(() => !document.body.innerText.includes('Chargement')); await page.waitForTimeout(900)
  const png = (await page.locator('.view canvas').screenshot()).toString('base64')
  const url = await page.evaluate(async src => {
    const im = new Image(); im.src = `data:image/png;base64,${src}`; await im.decode()
    const c = document.createElement('canvas'); c.width = 216; c.height = 136; const h = im.width * 136 / 216
    const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, (im.height - h) * .5, im.width, h, 0, 0, 216, 136); return c.toDataURL('image/webp', .8)
  }, png)
  writeFileSync(join(out, `${m.id}-mini.webp`), Buffer.from(url.split(',')[1]!, 'base64')); console.log('done', m.id)
}
await browser.close(); server.close()
