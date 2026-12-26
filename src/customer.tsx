// What the customer sees after scanning the sign.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { saveProject, signCode, type Catalog } from './catalog.ts'
import { Composer, ONCE, splitOf, touch, type Wall } from './compose.tsx'
import { colours, defaultChoice, findTiles, fromHash, FRONTS, JOINTS, jointMm, LAYINGS, metres, modelOf, money, PAINTS, partsOf, quantity, roomName, SECTIONS, sectionOf, size, span, toHash, wasteOf, WORKTOPS, type Choice, type Design } from './design.ts'
import { PICTURE_MAX, type ProjectSurface } from './project.ts'
import { Qr } from './qr.tsx'
import { FIRST, frameOf, KINDS, periodOf, piecesOf, rowsOf, shares, type Kind } from './split.ts'
import type { Tile } from './tiles.ts'
import { Icon, Pills, Sheet } from './ui.tsx'
import { Viewer, ZONES, type Covering, type Part, type Room, type Zone } from './viewer.ts'

export function covering(t: Tile, c: Choice, wall?: Wall | null, [width, total] = [3, 3]): Covering {
  const v: Covering = { image: t.image, w: t.w, h: t.h, finish: t.finish, motif: t.motif, laying: c.laying, jointMm: jointMm(t), jointColor: JOINTS[c.joint]!.color }
  if (!wall) return v
  const { pieces: p, from, to } = wall, s = splitOf(c), j = jointMm(p.c) / 1000, rows = rowsOf(p, s, from, to, j)
  const look = (x: Tile | undefined) => x && { image: x.image, w: x.w, h: x.h, finish: x.finish, motif: x.motif }
  return { ...v, split: { pieces: { ...(p.f && { f: look(p.f)! }), ...(p.d && { d: look(p.d)! }), ...(p.l && { l: look(p.l)! }) }, rows, from, period: periodOf(rows.map(r => r.cells)), frame: frameOf(p, s, rows, to - from), shares: shares(p, s, from, to, j, width, total), singles: s.singles ?? [] } }
}
/** Average length of the walls of a zone, to count the listels of a contour, and their length together, to count single tiles. */
const wallWidths = (r: Room, z: Zone): [number, number] => { const w = r.surfaces.filter(s => s.group === z && s.axis !== 'z' && s.z[1] > 1).map(s => s.u[1] - s.u[0]); const all = w.reduce((a, b) => a + b, 0); return all ? [all / w.length, all] : [3, 3] }
/** The pieces to lay on a wall and where, when its tile belongs to a model sold in several pieces. */
const wallOf = (tiles: Tile[], room: Room | null, zone: Zone, c: Choice | null, height: number): Wall | null => {
  if (!c || !room || zone === 'sol') return null
  const pieces = piecesOf(tiles, tiles.find(t => t.ref === c.ref)); if (!pieces) return null
  const [from, to] = span(room, zone, height); return { pieces, from, to }
}
const PARTS: Record<Part, string> = { bas: 'Meubles bas', haut: 'Meubles hauts', plan: 'Plan de travail' }, BATH_PARTS: Record<Part, string> = { ...PARTS, bas: 'Meuble vasque', plan: 'Plan vasque' }
const partNames = (room: string) => sectionOf(room).id === 'salle-de-bain' ? BATH_PARTS : PARTS
export const goesOn = (t: Tile, z: Zone) => t.use === 'partout' || (t.use === 'sol') === (z === 'sol')

const rooms = new Map<string, Promise<Room>>()
export const roomData = (id: string) => {
  if (!rooms.has(id)) rooms.set(id, fetch(`rooms/${id}.json`).then(r => { if (!r.ok) throw new Error('Pièce introuvable.'); return r.json() as Promise<Room> }).catch(e => { rooms.delete(id); throw e }))
  return rooms.get(id)!
}

/** First choice for each model, so that nobody lands on bare walls. A shop's own tiles go on the second surface and the floor. */
function start(tiles: Tile[], room: string): Omit<Design, 'room'> {
  const [mur, mur2, sol] = modelOf(room).start, by = (ref: string | null) => tiles.find(t => t.ref === ref), pick = (t: Tile | undefined) => t ? defaultChoice(t) : null
  return { sol: pick(by(sol) ?? tiles.find(t => goesOn(t, 'sol'))), mur: pick(mur ? by(mur) ?? tiles.find(t => goesOn(t, 'mur')) : undefined), mur2: pick(by(mur2) ?? tiles.find(t => goesOn(t, 'mur'))), height: mur ? 1 : 2, paint: 0, meubles: null }
}

function open(tiles: Tile[]): Design {
  const h = fromHash(location.hash), known = (c: Choice | null | undefined) => c && tiles.some(t => t.ref === c.ref) ? c : null
  const asked = h.tile ? tiles.find(t => t.ref.toLowerCase() === h.tile!.toLowerCase()) : undefined
  const room = h.room ?? SECTIONS[0]!.models[0]!.id, s = start(tiles, room)
  if (asked) {
    // The code on a foncé, décor or listel opens its whole model.
    const c = piecesOf(tiles, asked)?.c ?? asked, split = asked.role === 'f' ? { ...FIRST, part: 4, deco: 0, listel: 0 } : undefined
    return { room, ...s, ...(goesOn(asked, 'sol') && !asked.role ? { sol: defaultChoice(asked) } : { mur2: { ...defaultChoice(c), ...(split ? { split } : {}) } }) }
  }
  if (h.room) return { room, sol: known(h.sol), mur: known(h.mur), mur2: known(h.mur2), height: h.height ?? 1, paint: h.paint ?? 0, meubles: h.meubles ?? null }
  return { room, ...s }
}

export function Customer({ catalog }: { catalog: Catalog }) {
  const { tiles, shop } = catalog
  const { design, setDesign, undo, redo } = useDesign(() => open(tiles)), [zone, setZone] = useState<Zone>(() => { const t = fromHash(location.hash).tile; const f = t && tiles.find(x => x.ref.toLowerCase() === t.toLowerCase()); return f && goesOn(f, 'sol') ? 'sol' : 'mur2' })
  const [part, setPart] = useState<Part | null>(null)          // the kitchen fitting being coloured, instead of a tiled surface
  const [room, setRoom] = useState<Room | null>(null), [busy, setBusy] = useState(true), [sheet, setSheet] = useState<'' | 'tune' | 'send' | 'all'>(''), [hint, setHint] = useState(true), [broken, setBroken] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null), viewer = useRef<Viewer | null>(null), kept = useRef(new Map<string, Design>()), last = useRef(new Map<string, string>()), chosen = useRef(false), strip = useRef<HTMLDivElement>(null), tabs = useRef<HTMLElement>(null), models = useRef<HTMLElement>(null)
  const [composing, setComposing] = useState(false), [mesh, setMesh] = useState(false), [brush, setBrush] = useState<Kind>('d'), [reach, setReach] = useState(ONCE), [bare, setBare] = useState(false)
  const section = sectionOf(design.room), fittings = design.meubles ?? modelOf(design.room).meubles, parts = partsOf(design.room)
  const tile = (c: Choice | null) => c ? tiles.find(t => t.ref === c.ref) : undefined

  useEffect(() => {
    try {
      const v = viewer.current = new Viewer(canvas.current!)
      v.onTap = (z, at) => tapped.current(z, at)
      return () => v.destroy()
    } catch { setBroken('Ce téléphone ne peut pas afficher la 3D. Essayez avec un navigateur à jour.') }
  }, [])
  const load = () => {
    let live = true; setBusy(true); setBroken('')
    roomData(design.room).then(async r => { await viewer.current?.setRoom(r, 'rooms'); if (live) { setRoom(r); setBusy(false) } })
      .catch(() => { if (live) { setBusy(false); setBroken('La pièce ne s’est pas chargée. Vérifiez la connexion.') } })
    return () => { live = false }
  }
  useEffect(load, [design.room])
  useEffect(() => {
    for (const z of ZONES) { const t = tile(design[z]); viewer.current?.setCover(z, t && covering(t, design[z]!, wallOf(tiles, room, z, design[z], design.height), room ? wallWidths(room, z) : undefined)).catch(() => setBroken('L’image du carreau ne s’est pas chargée.')) }
    viewer.current?.setWalls(room?.heights[design.height] ?? 9, PAINTS[design.paint]!.color)
    if (fittings) viewer.current?.setFittings(colours(fittings)).catch(() => setBroken('L’image du plan ne s’est pas chargée.'))
    history.replaceState(null, '', toHash(design)); kept.current.set(design.room, design); last.current.set(section.id, design.room)
  }, [design, room, tiles])
  useEffect(() => { for (const r of [strip, tabs, models]) r.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [zone, design.room])
  useEffect(() => { const t = setTimeout(() => setHint(false), 9000); return () => clearTimeout(t) }, [])

  const names: Record<Zone, string> = { sol: 'Sol', mur: 'Murs', mur2: room?.second ?? '…' }
  const choice = design[zone], current = tile(choice)
  const list = useMemo(() => tiles.filter(t => goesOn(t, zone) && (zone === 'sol' || !t.role || !piecesOf(tiles, t))), [tiles, zone])
  const change = (c: Choice | null) => { chosen.current = true; setDesign(d => ({ ...d, [zone]: c })) }
  const wall = part ? null : wallOf(tiles, room, zone, choice, design.height), pieces = wall && KINDS.filter(k => wall.pieces[k.id]), piece = (['d', 'f', 'l'] as Kind[]).find(k => wall?.pieces[k] && (k === brush || !wall.pieces[brush])) ?? 'c'
  const pickTile = (t: Tile) => {
    const same = t.ref === choice?.ref, { split: _, ...plain } = choice ?? defaultChoice(t)
    if (!same) change({ ...plain, ref: t.ref, ...(choice?.split ? { split: { ...choice.split, rows: null, singles: [] } } : {}) })
    if (zone !== 'sol' && piecesOf(tiles, t)) { setComposing(true); setMesh(false) }
  }
  useEffect(() => { if (zone === 'sol' || part) { setComposing(false); setMesh(false) } }, [zone, part])
  const tapped = useRef<Viewer['onTap']>(() => {})
  tapped.current = (z, at) => {
    setHint(false)
    if (bare) return setBare(false)
    if (composing && mesh && wall && choice && at && z === zone) return change({ ...choice, split: touch(wall, choice, piece, reach, at) })
    if (z in PARTS) setPart(z as Part); else { setPart(null); setZone(z as Zone) }
  }
  // Another model of the same room keeps the tiles the customer has chosen, so that models can be compared.
  const go = (id: string) => {
    const { sol, mur, mur2, height, paint, meubles } = design, own = { sol: plain(sol), mur: plain(mur), mur2: plain(mur2) }, same = sectionOf(id) === section
    if (!same) chosen.current = false
    const next = same && chosen.current ? { room: id, ...own, height, paint, meubles } : kept.current.get(id) ?? { room: id, ...start(tiles, id), ...(!catalog.connected || !(sol || mur || mur2) ? {} : own) }
    setPart(p => p && partsOf(id).includes(p) ? p : null); setDesign(next); if (!next[zone]) setZone((['mur2', 'mur', 'sol'] as Zone[]).find(z => next[z]) ?? zone)
  }

  const meshing = composing && mesh && !!wall
  return <main class={bare ? 'app bare' : 'app'}>
    <div class="view">
      <canvas ref={canvas} tabIndex={0} aria-label={`Vue à 360° : ${roomName(design.room)}. Glissez pour regarder autour, touchez un mur, le sol ou un meuble pour le choisir.`} />
      {!bare && !(composing && wall) && <div class="over">
        <nav class="rooms" aria-label="Pièces" ref={tabs}>{SECTIONS.map(s => <button key={s.id} aria-pressed={s === section} onClick={() => { if (s !== section) go(last.current.get(s.id) ?? s.models[0]!.id) }}>{s.name}</button>)}</nav>
        {section.models.length > 1 && <nav class="rooms models" aria-label="Modèles" ref={models}>{section.models.map(m => <button key={m.id} aria-pressed={m.id === design.room} onClick={() => { if (m.id !== design.room) go(m.id) }}>
          <img src={`rooms/${m.id}-mini.webp`} alt="" width="72" height="48" /><span>{m.name}</span></button>)}</nav>}
        <div class="brand">{shop.logo ? <img src={shop.logo} alt={shop.name || 'Logo du magasin'} /> : shop.name && <b>{shop.name}</b>}
          {!catalog.connected && <p class="tag">Carreaux d’exemple</p>}</div>
      </div>}
      <div class="tools">
        {!bare && undo && <button class="round" aria-label="Annuler le dernier changement" onClick={undo}><Icon name="undo" /></button>}
        {!bare && redo && <button class="round" aria-label="Rétablir" onClick={redo}><Icon name="redo" /></button>}
        <button class="round last" aria-label={bare ? 'Afficher les carreaux' : 'Voir la pièce en entier'} aria-pressed={bare} onClick={() => { setBare(!bare); setHint(false) }}><Icon name={bare ? 'shrink' : 'grow'} /></button>
      </div>
      {busy && <p class="note" role="status">Chargement de la pièce…</p>}
      {broken && <p class="note bad" role="alert">{broken} <button onClick={load}>Réessayer</button></p>}
      {!busy && !broken && hint && !composing && <p class="note">Glissez pour tourner. {parts.length ? "Touchez un mur, le sol ou un meuble." : "Touchez un mur ou le sol."}</p>}
    </div>
    {!bare && <section class="panel" aria-label="Carreaux">
      {!meshing && <><div class="zones" role="group" aria-label="Que changer">{(['mur', 'mur2', 'sol'] as Zone[]).map(z => <button key={z} aria-pressed={!part && z === zone} onClick={() => { setPart(null); setZone(z) }}>{names[z]}</button>)}
        {parts.length > 0 && <button aria-pressed={!!part} onClick={() => setPart(part ?? parts[0]!)}>Meubles</button>}</div>
      <div class="bar">
        <p class="current" aria-live="polite">{part && fittings ? <><b>{(part === 'plan' ? WORKTOPS : FRONTS)[fittings[part]]!.name}</b> <span>{partNames(design.room)[part]}</span></>
          : current ? <><b>{current.name}</b> <span>{pieces ? `${pieces.length} pièces : ${pieces.map(k => k.name.toLowerCase()).join(', ')}` : current.price !== null ? `${money(current.price)}/m²` : `${current.ref} · ${size(current)}`}</span>
            {!pieces && current.available !== undefined && <span class={current.available ? 'stock yes' : 'stock'}>{current.available ? 'En stock' : 'Stock à vérifier'}</span>}</> : <><b>Sans carreaux</b> <span>{zone === 'sol' ? 'sol nu' : 'mur peint'}</span></>}</p>
        {wall && !composing && <button class="round" aria-label="Composer le mur" onClick={() => setComposing(true)}><Icon name="grid" /></button>}
        <button class="round" aria-label="Pose, joints et couleur" onClick={() => setSheet('tune')}><Icon name="tune" /></button>
        <button class="primary" onClick={() => setSheet('send')}>Terminer</button>
      </div></>}
      {part && fittings ? <div class="fittings">
        <div class="tabs" role="group" aria-label="Élément">{parts.map(p => <button key={p} aria-pressed={p === part} onClick={() => setPart(p)}>{partNames(design.room)[p]}</button>)}</div>
        <div class="strip" key={part}>{(part === 'plan' ? WORKTOPS : FRONTS).map((o, i) => <button key={o.name} class="tile swatch" aria-pressed={fittings[part] === i} onClick={() => { chosen.current = true; setDesign(d => ({ ...d, meubles: { ...fittings, [part]: i } })) }}>
          {'image' in o ? <img class="thumb" src={o.image} alt="" /> : <i class="thumb" style={{ background: o.color }} />}<span>{o.name}</span></button>)}</div>
      </div> : wall && choice && composing ? <Composer key={choice.ref} wall={wall} split={splitOf(choice)} onChange={split => change({ ...choice, split })} mesh={mesh} setMesh={setMesh} brush={piece} setBrush={setBrush} reach={reach} setReach={setReach} onBack={() => setComposing(false)} />
        : <div class="strip" ref={strip}>
        {list.length > MANY && <button class="tile every" onClick={() => setSheet('all')}><i class="thumb"><Icon name="search" /></i><span>Chercher</span><small>{list.length} carreaux</small></button>}
        {list.map(t => <TileButton key={t.id} tile={t} pressed={t.ref === choice?.ref} composed={zone !== 'sol' && !!piecesOf(tiles, t)} onPick={() => pickTile(t)} />)}
        <button class="tile" aria-pressed={!choice} onClick={() => change(null)}><i class="thumb none" /><span>Sans</span><small>{zone === 'sol' ? 'sol nu' : 'peinture'}</small></button>
        {!list.length && <p class="empty">Aucun carreau pour cette surface.</p>}
      </div>}
    </section>}
    {sheet === 'tune' && <Sheet title={`Pose : ${names[zone].toLowerCase()}`} onClose={() => setSheet('')}>
      {choice && <><Pills label="Pose" value={choice.laying} options={wall ? LAYINGS.filter(l => l.id !== 'diagonale') : LAYINGS} onChange={laying => change({ ...choice, laying })} />
        <Pills label="Joints" value={choice.joint} options={JOINTS.map((j, id) => ({ id, ...j }))} onChange={joint => change({ ...choice, joint })} /></>}
      {zone === 'mur' && room && <Pills label="Hauteur des carreaux" value={design.height} options={room.heights.map((h, id) => ({ id, name: id === 2 ? 'Tout le mur' : `${h.toFixed(2).replace('.', ',')} m` }))} onChange={height => { chosen.current = true; setDesign(d => ({ ...d, height })) }} />}
      <Pills label="Peinture" value={design.paint} options={PAINTS.map((p, id) => ({ id, ...p }))} onChange={paint => { chosen.current = true; setDesign(d => ({ ...d, paint })) }} />
    </Sheet>}
    {sheet === 'all' && <AllTiles title={`Carreaux : ${names[zone].toLowerCase()}`} list={list} chosen={choice?.ref} composed={t => zone !== 'sol' && !!piecesOf(tiles, t)} onPick={t => { pickTile(t); setSheet('') }} onClose={() => setSheet('')} />}
    {sheet === 'send' && <Send connected={catalog.connected} projects={!!catalog.projects} design={design} tiles={tiles} room={room} names={names} whatsapp={shop.whatsapp} parts={parts} viewer={viewer.current} onClose={() => setSheet('')} />}
  </main>
}

/** Above this many tiles, the strip is too long to look through. */
const MANY = 10
const TileButton = ({ tile: t, pressed, composed, onPick }: { tile: Tile; pressed: boolean; composed: boolean; onPick: () => void }) =>
  <button class="tile" aria-pressed={pressed} onClick={onPick}><Thumb tile={t} /><span>{t.name}</span><small>{composed ? 'à composer' : size(t)}</small></button>

/** Every tile of a surface, found by name, reference or size. */
function AllTiles({ title, list, chosen, composed, onPick, onClose }: { title: string; list: Tile[]; chosen: string | undefined; composed: (t: Tile) => boolean; onPick: (t: Tile) => void; onClose: () => void }) {
  const [q, setQ] = useState(''), [only, setOnly] = useState(''), found = findTiles(list, q).filter(t => !only || size(t) === only)
  const sizes = [...new Set(list.map(size))].sort((a, b) => parseFloat(a) - parseFloat(b))
  return <Sheet title={title} onClose={onClose}>
    <input type="search" placeholder="Nom, référence ou taille" aria-label="Chercher un carreau" value={q} onInput={e => setQ(e.currentTarget.value)} />
    {sizes.length > 1 && <Pills label="Taille" value={only} options={[{ id: '', name: 'Toutes' }, ...sizes.map(s => ({ id: s, name: s }))]} onChange={setOnly} />}
    <div class="grid">{found.map(t => <TileButton key={t.id} tile={t} pressed={t.ref === chosen} composed={composed(t)} onPick={() => onPick(t)} />)}</div>
    {!found.length && <p class="lead" role="status">Aucun carreau trouvé.</p>}
  </Sheet>
}

/** Single tiles belong to the walls of one room. */
const plain = (c: Choice | null) => c?.split?.singles?.length ? { ...c, split: { ...c.split, singles: [] } } : c

/** The design with its last changes, so that each can be taken back. */
function useDesign(first: () => Design) {
  const [all, setAll] = useState(() => ({ list: [first()], at: 0 })), design = all.list[all.at]!, go = (by: number) => setAll(a => ({ ...a, at: a.at + by }))
  return {
    design, undo: all.at > 0 ? () => go(-1) : null, redo: all.at < all.list.length - 1 ? () => go(1) : null,
    setDesign: (next: Design | ((d: Design) => Design)) => setAll(a => {
      const now = a.list[a.at]!, d = typeof next === 'function' ? next(now) : next
      if (toHash(d) === toHash(now)) return a
      const list = [...a.list.slice(0, a.at + 1), d].slice(-UNDO); return { list, at: list.length - 1 }
    }),
  }
}
const UNDO = 50

export const Thumb = ({ tile: t }: { tile: Tile }) => t.motif === 'rosace'
  ? <i class="thumb four" aria-hidden="true">{[0, 90, 270, 180].map(a => <img key={a} src={t.image} alt="" loading="lazy" style={{ transform: `rotate(${a}deg)` }} />)}</i>
  : <img class="thumb" src={t.image} alt="" loading="lazy" />

const area = (s: string) => { const v = Number(s.replace(',', '.')); return v > 0 && v < 10000 ? v : 0 }

/** The view as a small picture for the seller, or empty when it cannot be made. */
async function small(viewer: Viewer | null): Promise<string> {
  const b = await viewer?.picture(); if (!b) return ''
  const im = await createImageBitmap(b), k = Math.min(1, 720 / Math.max(im.width, im.height)), c = document.createElement('canvas')
  c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height); im.close()
  const url = c.toDataURL('image/jpeg', .72); return url.length <= PICTURE_MAX ? url : ''
}

function Send({ connected, projects, design, tiles, room: shape, names, whatsapp, parts, viewer, onClose }: { connected: boolean; projects: boolean; design: Design; parts: Part[]; tiles: Tile[]; room: Room | null; names: Record<Zone, string>; whatsapp: string; viewer: Viewer | null; onClose: () => void }) {
  const [m2, setM2] = useState<Record<Zone, string>>({ sol: '', mur: '', mur2: '' }), [done, setDone] = useState(''), [code, setCode] = useState(''), [saving, setSaving] = useState(false)
  const lines = (['mur', 'mur2', 'sol'] as Zone[]).flatMap(z => { const c = design[z], t = c && tiles.find(x => x.ref === c.ref); if (!t) return []
    const wall = wallOf(tiles, shape, z, c, design.height), m = area(m2[z]), lay = c!.laying === 'diagonale' && wall ? 'droite' : c!.laying
    if (!wall) return [{ z, first: true, name: t.name, t, share: 1, waste: wasteOf(lay), q: m ? quantity(m, t, lay) : null }]
    const part = shares(wall.pieces, splitOf(c!), wall.from, wall.to, jointMm(wall.pieces.c) / 1000, ...wallWidths(shape!, z))
    return KINDS.filter(k => wall.pieces[k.id] && part[k.id] > .001).map((k, i) => { const x = wall.pieces[k.id]!; return { z, first: !i, name: x.name.toLowerCase().includes(k.name.toLowerCase()) ? x.name : `${x.name} (${k.name.toLowerCase()})`, t: x, share: part[k.id], waste: wasteOf(lay), q: m ? quantity(m * part[k.id], x, lay) : null } }) })
  const room = roomName(design.room), link = location.href.split('#')[0] + toHash(design) + (connected && signCode() ? `&q=${signCode()}` : '')
  const f = design.meubles ?? modelOf(design.room).meubles, fitted = f ? parts.map(p => `${partNames(design.room)[p]} : ${(p === 'plan' ? WORKTOPS : FRONTS)[f[p]]!.name}`) : []
  const text = [`Mon choix pour : ${room}`, ...lines.map(({ z, t, name, q }) => `• ${names[z]} : ${name}, réf. ${t.ref}, ${size(t)}${q ? `, ${q.pieces} pièces (${metres(q.m2)})` : ''}`), ...fitted.map(s => `• ${s}`), link].join('\n')
  const total = lines.reduce((s, l) => s + (l.q?.price ?? 0), 0)
  const say = (s: string) => { setDone(s); setTimeout(() => setDone(''), 3000) }
  const picture = async () => {
    const b = await viewer?.picture(); if (!b) return say('L’image n’a pas pu être faite.')
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${design.room}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  /** Leaves the choice with the shop, and shows the code that the seller scans in HouijiStore. */
  const hand = async () => {
    setSaving(true); setDone('')
    try {
      const surfaces = (['mur', 'mur2', 'sol'] as Zone[]).flatMap((z): ProjectSurface[] => { const own = lines.filter(l => l.z === z); return own.length ? [{ name: names[z], m2: area(m2[z]) || null, lines: own.map(l => ({ article: l.t.id, share: l.share, waste: l.waste })) }] : [] })
      setCode(await saveProject({ rooms: [{ name: room, design: toHash(design).slice(1), fittings: fitted, picture: await small(viewer).catch(() => ''), surfaces }] }))
    } catch (e) { setDone((e as Error).message) }
    setSaving(false)
  }
  if (code) return <Sheet title="Montrez ce code au vendeur" onClose={onClose}>
    <div class="project"><Qr value={code} label={`Code du projet ${code}`} /><b>{code}</b></div>
    <p class="lead">Le vendeur le scanne et retrouve vos carreaux et vos quantités. Si vous changez votre choix, revenez ici : le code restera le même.</p>
    <button onClick={() => setCode('')}>Modifier</button>
  </Sheet>
  return <Sheet title="Votre choix" onClose={onClose}>
    <p class="lead">{projects ? 'Notez la surface si vous la connaissez, puis montrez votre choix au vendeur.' : 'Notez la surface pour avoir une quantité, puis envoyez votre choix.'}</p>
    <ul class="lines">{lines.map(({ z, t, first, name, q }) => <li key={z + t.id}><Thumb tile={t} /><div><b>{names[z]} : {name}</b><small>Réf. {t.ref} · {size(t)}</small>
      {q && <small class="strong">{q.pieces} pièces, soit {metres(q.m2)}{q.price !== null && `, ${money(q.price)}`}</small>}</div>
      {first && <label>m²<input inputMode="decimal" value={m2[z]} onInput={e => { const v = e.currentTarget.value; setM2(o => ({ ...o, [z]: v })) }} aria-label={`Surface en m², ${names[z]}`} /></label>}</li>)}
      {!lines.length && <li>Aucun carreau choisi pour cette pièce.</li>}</ul>
    {lines.some(l => l.q) && <p class="lead">Quantités avec 10 % de plus pour les coupes (15 % en diagonale){total > 0 && <>, total estimé <b>{money(total)}</b></>}. À confirmer par le vendeur.</p>}
    {projects && lines.length > 0 && <button class="primary big" disabled={saving} onClick={hand}>{saving ? 'Un instant…' : 'Montrer au vendeur'}</button>}
    <div class="actions">
      <a class={projects ? 'button' : 'primary'} target="_blank" rel="noopener" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}`}><Icon name="send" />WhatsApp</a>
      <button onClick={picture}><Icon name="camera" />Garder l’image</button>
      <button onClick={() => navigator.clipboard.writeText(text).then(() => say('Copié.'), () => say('La copie est bloquée par le navigateur.'))}>Copier</button>
    </div>
    <p role="status" class="lead">{done}</p>
  </Sheet>
}
