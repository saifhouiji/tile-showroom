// The owner's side: sign in, photograph a tile, describe it, publish it.
import { useEffect, useRef, useState } from 'preact/hooks'
import { deleteTile, isSignedIn, saveShop, saveTile, signIn, signOut, type Catalog } from './catalog.ts'
import { covering, roomData, Thumb } from './customer.tsx'
import { colours, defaultChoice, modelOf, size } from './design.ts'
import { findTile, ordered, readLight, readPhoto, shrink, straighten, type Quad } from './photo.ts'
import type { Tile, TileData, Use } from './tiles.ts'
import { Icon, Pills } from './ui.tsx'
import { Viewer, type Finish, type Motif } from './viewer.ts'

const SIZES: [number, number][] = [[10, 10], [15, 15], [20, 20], [30, 30], [60, 60], [80, 80], [10, 20], [10, 30], [20, 50], [25, 75], [30, 60], [30, 90], [60, 120], [20, 120]]

export function Owner({ catalog, reload }: { catalog: Catalog; reload: () => Promise<void> }) {
  const [inside, setInside] = useState<boolean | null>(null), [error, setError] = useState(''), [edit, setEdit] = useState<Tile | 'new' | null>(null)
  useEffect(() => { isSignedIn().then(setInside, e => { setError(e.message); setInside(false) }) }, [])
  if (inside === null) return <main class="center"><p>Chargement…</p></main>
  if (!inside) return <Login error={error} onDone={() => { setInside(true); reload() }} />
  if (edit) return <Edit tile={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={async () => { await reload(); setEdit(null) }} />
  return <main class="owner">
    <header class="top"><a class="round" href="#" aria-label="Voir le showroom"><Icon name="back" /></a><h1>Mes carreaux</h1><a class="button" href="#affiche"><Icon name="qr" />Affiche et étiquettes</a></header>
    {catalog.local && <p class="warn">Mode essai : sans serveur, vos carreaux restent sur cet appareil et les clients ne les voient pas.</p>}
    <button class="primary big" onClick={() => setEdit('new')}><Icon name="camera" />Ajouter un carreau</button>
    {catalog.examples ? <p class="lead">Aucun carreau pour l’instant. Les clients voient des carreaux d’exemple, qui disparaîtront dès votre premier carreau.</p>
      : <ul class="owned">{catalog.tiles.map(t => <li key={t.id}><button onClick={() => setEdit(t)}><Thumb tile={t} /><span><b>{t.name}</b><small>Réf. {t.ref} · {size(t)}</small></span></button></li>)}</ul>}
    <ShopForm catalog={catalog} reload={reload} />
    {!catalog.local && <button class="quiet" onClick={() => signOut().then(() => location.reload(), e => setError(e.message))}>Se déconnecter</button>}
  </main>
}

function Login({ error: first, onDone }: { error: string; onDone: () => void }) {
  const [password, setPassword] = useState(''), [error, setError] = useState(first), [busy, setBusy] = useState(false)
  const send = async (e: Event) => { e.preventDefault(); setBusy(true); try { await signIn(password); onDone() } catch (x) { setError((x as Error).message) } setBusy(false) }
  return <main class="center"><form class="card" onSubmit={send}><h1>Espace gérant</h1>
    <label class="field">Mot de passe<input type="password" autocomplete="current-password" value={password} onInput={e => setPassword(e.currentTarget.value)} required /></label>
    {error && <p class="error" role="alert">{error}</p>}<button class="primary big" disabled={busy}>Entrer</button><a href="#">Voir le showroom</a></form></main>
}

function ShopForm({ catalog, reload }: { catalog: Catalog; reload: () => Promise<void> }) {
  const [shop, setShop] = useState(catalog.shop), [note, setNote] = useState('')
  const send = async (e: Event) => { e.preventDefault(); try { await saveShop(shop); await reload(); setNote('Enregistré.') } catch (x) { setNote((x as Error).message) } }
  return <form class="card" onSubmit={send}><h2>Le magasin</h2>
    <label class="field">Nom affiché<input value={shop.name} maxLength={60} onInput={e => setShop({ ...shop, name: e.currentTarget.value })} /></label>
    <label class="field">WhatsApp du vendeur<input inputMode="tel" placeholder="8 chiffres" value={shop.whatsapp} onInput={e => setShop({ ...shop, whatsapp: e.currentTarget.value })} /></label>
    <p class="hint">Sans numéro, le client choisit lui-même à qui envoyer.</p><button>Enregistrer</button> <span role="status">{note}</span></form>
}

const num = (s: string) => Number(s.replace(',', '.'))
const EMPTY = { ref: '', name: '', w: '', h: '', use: 'mur' as Use, finish: 'brillant' as Finish, motif: 'identique' as Motif, price: '' }

function Edit({ tile, onClose, onSaved }: { tile: Tile | null; onClose: () => void; onSaved: () => Promise<void> }) {
  const [f, setF] = useState(tile ? { ...tile, w: String(tile.w), h: String(tile.h), price: tile.price === null ? '' : String(tile.price) } : EMPTY)
  const [photo, setPhoto] = useState<HTMLCanvasElement | null>(null), [cut, setCut] = useState<{ url: string; blob: Blob; ratio: number } | null>(null)
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), [sure, setSure] = useState(false)
  const set = (v: Partial<typeof f>) => setF(o => ({ ...o, ...v }))
  const pick = async (file: File | undefined) => { if (!file) return; setError(''); setCut(null); try { setPhoto(await readPhoto(file, 3000)) } catch (e) { setError((e as Error).message) } }
  const w = num(f.w), h = num(f.h), ready = (cut || tile) && w > 0 && h > 0
  const sideways = cut && w > 0 && h > 0 && Math.abs(Math.log(w / h / cut.ratio)) > Math.abs(Math.log(h / w / cut.ratio)) + .05
  const data = (): TileData => ({ ref: f.ref, name: f.name, w, h, use: f.use, finish: f.finish, motif: w === h || f.motif !== 'rosace' ? f.motif : 'identique', price: f.price.trim() ? num(f.price) : null })
  const send = async (e: Event) => {
    e.preventDefault(); if (!cut && !tile) return setError('Prenez d’abord la photo du carreau.')
    setBusy(true); setError('')
    try { await saveTile(tile?.id ?? null, data(), cut?.blob ?? null); await onSaved() } catch (x) { setError((x as Error).message); setBusy(false) }
  }
  const sizes = cut ? [...SIZES].map(([a, b]) => a !== b && cut.ratio > 1 ? [b, a] as [number, number] : [a, b] as [number, number]).sort((a, b) => Math.round((Math.abs(Math.log(a[0] / a[1] / cut.ratio)) - Math.abs(Math.log(b[0] / b[1] / cut.ratio))) * 8)).slice(0, 7) : []
  return <main class="owner"><form onSubmit={send}>
    <header class="top"><button type="button" class="round" aria-label="Retour" onClick={onClose}><Icon name="back" /></button><h1>{tile ? tile.name : 'Nouveau carreau'}</h1></header>
    <section class="card"><h2>1. La photo</h2>
      {!photo && <p class="hint">Posez un seul carreau sur une feuille blanche, loin du soleil direct et des reflets. Prenez la photo bien au-dessus, avec un peu de blanc tout autour.</p>}
      <div class="actions">
        <label class="button primary"><Icon name="camera" />{photo ? 'Reprendre' : 'Prendre la photo'}<input type="file" accept="image/*" capture="environment" onChange={e => pick(e.currentTarget.files?.[0])} /></label>
        <label class="button">Choisir une image<input type="file" accept="image/*" onChange={e => pick(e.currentTarget.files?.[0])} /></label></div>
      {photo ? <Corners photo={photo} onCut={setCut} /> : tile && <img class="result" src={tile.image} alt="Photo actuelle" />}</section>
    <section class="card"><h2>2. Le carreau</h2>
      <div class="two"><label class="field">Référence<input value={f.ref} maxLength={40} required onInput={e => set({ ref: e.currentTarget.value })} /></label>
        <label class="field">Nom<input value={f.name} maxLength={80} required onInput={e => set({ name: e.currentTarget.value })} /></label></div>
      <div class="two"><label class="field">Largeur (cm)<input inputMode="decimal" value={f.w} required onInput={e => set({ w: e.currentTarget.value })} /></label>
        <label class="field">Hauteur (cm)<input inputMode="decimal" value={f.h} required onInput={e => set({ h: e.currentTarget.value })} /></label></div>
      {sizes.length > 0 && <div class="pills quick" aria-label="Tailles courantes">{sizes.map(([a, b]) => <button type="button" key={`${a}x${b}`} aria-pressed={w === a && h === b} onClick={() => set({ w: String(a), h: String(b) })}>{a} × {b}</button>)}</div>}
      {sideways && <p class="warn">La photo semble tournée par rapport à ces dimensions. <button type="button" onClick={() => set({ w: f.h, h: f.w })}>Inverser les dimensions</button></p>}
      <Pills label="Où se pose-t-il ?" value={f.use} options={[{ id: 'mur', name: 'Mur (faïence)' }, { id: 'sol', name: 'Sol (parterre)' }, { id: 'partout', name: 'Les deux' }]} onChange={use => set({ use })} />
      <Pills label="Aspect" value={f.finish} options={[{ id: 'brillant', name: 'Brillant' }, { id: 'satine', name: 'Satiné' }, { id: 'mat', name: 'Mat' }]} onChange={finish => set({ finish })} />
      <Pills label="Motif" value={f.motif} options={[{ id: 'identique' as Motif, name: 'Tous pareils' }, ...(w === h ? [{ id: 'rosace' as Motif, name: 'Dessin à 4 carreaux' }] : []), { id: 'varie' as Motif, name: 'Marbre, bois, uni' }]} onChange={motif => set({ motif })} />
      <label class="field">Prix au m² en dinars (facultatif, visible par les clients)<input inputMode="decimal" value={f.price} onInput={e => set({ price: e.currentTarget.value })} /></label></section>
    {ready && <section class="card"><h2>3. Vérifiez la pose</h2><Preview tile={{ ...data(), id: 'x', image: cut?.url ?? tile!.image }} /></section>}
    {error && <p class="error" role="alert">{error}</p>}
    <button class="primary big" disabled={busy}>{busy ? 'Envoi…' : tile ? 'Enregistrer' : 'Publier le carreau'}</button>
    {tile && (sure ? <p class="warn">Supprimer « {tile.name} » pour tous les clients ? <button type="button" onClick={async () => { try { await deleteTile(tile.id); await onSaved() } catch (x) { setError((x as Error).message) } }}>Oui, supprimer</button> <button type="button" onClick={() => setSure(false)}>Non</button></p>
      : <button type="button" class="quiet" onClick={() => setSure(true)}><Icon name="trash" />Supprimer ce carreau</button>)}
  </form></main>
}

/** The photo with its four corners to check, and the straightened tile under it. */
function Corners({ photo, onCut }: { photo: HTMLCanvasElement; onCut: (c: { url: string; blob: Blob; ratio: number }) => void }) {
  const box = useRef<HTMLDivElement>(null), view = useRef<HTMLCanvasElement>(null), loupe = useRef<HTMLCanvasElement>(null)
  const [quad, setQuad] = useState<Quad | null>(null), [sure, setSure] = useState(true), [even, setEven] = useState(true), [white, setWhite] = useState(false), [turns, setTurns] = useState(0), [url, setUrl] = useState(''), [held, setHeld] = useState(-1)
  const W = photo.width, H = photo.height
  useEffect(() => {
    const s = shrink(photo, 420), r = findTile(s), k = W / s.width
    setQuad(r.quad.map(([x, y]) => [Math.min(W, x * k), Math.min(H, y * k)]) as Quad); setSure(r.sure); setTurns(0)
    const c = view.current!; c.width = Math.min(1200, W); c.height = Math.round(c.width * H / W); c.getContext('2d')!.drawImage(photo, 0, 0, c.width, c.height)
  }, [photo])
  useEffect(() => {
    if (!quad || held >= 0) return
    let live = true
    const t = setTimeout(() => {
      const o = ordered(quad), q = o.map((_, i) => o[(i - turns + 4) % 4]!) as Quad, d = (a: number, b: number) => Math.hypot(q[a]![0] - q[b]![0], q[a]![1] - q[b]![1])
      const ratio = (d(0, 1) + d(3, 2)) / (d(1, 2) + d(0, 3)), w = ratio >= 1 ? 1024 : Math.round(1024 * ratio), h = ratio >= 1 ? Math.round(1024 / ratio) : 1024
      const small = shrink(photo, 420), k = small.width / W, light = readLight(small, o.map(([x, y]) => [x * k, y * k]) as Quad)
      setWhite(!!light)
      const full = photo.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, W, H)
      const r = straighten(full, q, w, h, light && even ? light : null)
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.putImageData(new ImageData(r.data as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0)
      c.toBlob(b => { if (b && live) { const u = URL.createObjectURL(b); setUrl(u); onCut({ url: u, blob: b, ratio }) } }, 'image/jpeg', .88)
    }, 60)
    return () => { live = false; clearTimeout(t) }
  }, [quad, held, even, turns, photo])
  const move = (i: number, x: number, y: number) => {
    const b = box.current!.getBoundingClientRect(), p: [number, number] = [Math.max(0, Math.min(W, (x - b.left) / b.width * W)), Math.max(0, Math.min(H, (y - b.top) / b.height * H))]
    setQuad(q => q!.map((o, k) => k === i ? p : o) as Quad)
    const c = loupe.current; if (!c) return
    const g = c.getContext('2d')!, r = W * .035; g.fillStyle = '#000'; g.fillRect(0, 0, 220, 220); g.drawImage(photo, p[0] - r, p[1] - r, 2 * r, 2 * r, 0, 0, 220, 220)
    g.strokeStyle = '#d9992b'; g.lineWidth = 3; g.beginPath(); g.moveTo(110, 70); g.lineTo(110, 150); g.moveTo(70, 110); g.lineTo(150, 110); g.stroke()
  }
  return <>
    <p class={sure ? 'hint' : 'warn'}>{sure ? 'Vérifiez que les quatre points sont bien sur les coins du carreau.' : 'Les coins ne sont pas sûrs. Faites glisser les quatre points sur les coins du carreau.'}</p>
    <div class="corners" ref={box}><canvas ref={view} />
      {quad && <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none"><polygon points={ordered(quad).map(p => p.join()).join(' ')} /></svg>}
      {quad?.map((p, i) => <button type="button" key={i} class="corner" aria-label={`Coin ${i + 1}`} style={{ left: `${p[0] / W * 100}%`, top: `${p[1] / H * 100}%` }}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setHeld(i) }} onPointerMove={e => { if (held === i) move(i, e.clientX, e.clientY) }} onPointerUp={() => setHeld(-1)} onPointerCancel={() => setHeld(-1)}
        onKeyDown={e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); setQuad(q => q!.map((o, k) => k === i ? [o[0] + d[0]! * W / 400, o[1] + d[1]! * W / 400] : o) as Quad) } }} />)}
      <canvas ref={loupe} class="loupe" width={220} height={220} hidden={held < 0} style={quad && held >= 0 && quad[held]![0] < W / 2 ? { right: 8 } : { left: 8 }} /></div>
    {url && <div class="cut"><img class="result" src={url} alt="Le carreau redressé" /><div><button type="button" onClick={() => setTurns(t => (t + 1) % 4)}><Icon name="turn" />Tourner</button>
      <label class="check"><input type="checkbox" checked={even && white} disabled={!white} onChange={e => setEven(e.currentTarget.checked)} />Corriger la lumière</label>
      {!white && <p class="hint">La correction demande un fond blanc autour du carreau.</p>}</div></div>}
  </>
}

const PREVIEW = 'salle-de-bain-compacte'
function Preview({ tile }: { tile: Tile }) {
  const canvas = useRef<HTMLCanvasElement>(null), v = useRef<Viewer | null>(null), [error, setError] = useState('')
  useEffect(() => {
    try { v.current = new Viewer(canvas.current!) } catch { setError('L’aperçu 3D ne marche pas sur cet appareil.'); return }
    roomData(PREVIEW).then(async r => { v.current?.setWalls(9, '#f2ede2'); v.current?.setFittings(colours(modelOf(PREVIEW).meubles!)).catch(() => {}); await v.current?.setRoom(r, 'rooms') }).catch(() => setError('La pièce ne s’est pas chargée.'))
    return () => v.current?.destroy()
  }, [])
  useEffect(() => {
    const c = covering(tile, defaultChoice(tile)), on = tile.use !== 'sol', under = tile.use !== 'mur'
    for (const z of ['mur', 'mur2'] as const) v.current?.setCover(z, on ? c : undefined).catch(() => {})
    v.current?.setCover('sol', under ? c : undefined).catch(() => {})
  }, [tile.image, tile.w, tile.h, tile.use, tile.finish, tile.motif])
  return <div class="preview">{error ? <p>{error}</p> : <canvas ref={canvas} aria-label="Aperçu du carreau posé" />}</div>
}
