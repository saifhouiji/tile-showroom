// What the customer sees after scanning the sign.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { forgetCustomer, keepAreas, readAreas, saveProject, signCode, type Areas, type Catalog } from './catalog.ts'
import { Composer, ONCE, splitOf, touch, WHOLE_ROW, type Wall } from './compose.tsx'
import { colours, defaultChoice, findTiles, fromHash, FRONTS, JOINTS, jointMm, LAYINGS, metres, modelOf, money, order, PAINTS, partsOf, quantity, readArea, roomName, SECTIONS, sectionOf, size, span, tileOf, toHash, wasteOf, WORKTOPS, type Choice, type Design } from './design.ts'
import { Logo } from './logo.tsx'
import { PICTURE_MAX, type ProjectSurface } from './project.ts'
import { Qr } from './qr.tsx'
import { FIRST, frameOf, KINDS, lost, only, periodOf, piecesOf, rowsOf, shares, type Kind } from './split.ts'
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
  const pieces = piecesOf(tiles, tileOf(tiles, c)); if (!pieces) return null
  const [from, to] = span(room, zone, height); return { pieces, from, to }
}
/** Why a choice cannot be ordered any more, or nothing. A link or a label may be older than the catalogue: the customer is told, and never gets another tile instead. */
function goneOf(tiles: Tile[], c: Choice | null): string {
  if (!c) return ''
  const t = tileOf(tiles, c); if (!t) return `La référence ${c.ref} n’est plus disponible.`
  const without = c.split ? lost(piecesOf(tiles, t), c.split) : []
  return without.length ? `${t.name} : ${without.map(k => KINDS.find(x => x.id === k)!.name.toLowerCase()).join(' et ')} plus disponible.` : ''
}
/** The choice that can still be drawn: rows made with a piece that is gone go back to the ready layout. */
const drawn = (tiles: Tile[], c: Choice | null): Choice | null => {
  if (!c?.split || !goneOf(tiles, c)) return c
  const { split, ...rest } = c, p = piecesOf(tiles, tileOf(tiles, c)); return p ? { ...rest, split: only(p, { ...split, rows: null, singles: [] }) } : rest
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
  // A tile that is gone stays in the design, so that the page can say it.
  const h = fromHash(location.hash), known = (c: Choice | null | undefined): Choice | null => { const t = tileOf(tiles, c); return c ? t ? { ...c, ref: t.ref, id: t.id } : c : null }
  const label = h.tile || h.tileId ? { ref: h.tile ?? `n° ${h.tileId}`, id: h.tileId } : null, asked = tileOf(tiles, label)
  const room = h.room ?? SECTIONS[0]!.models[0]!.id, s = start(tiles, room)
  if (asked) {
    // The code on a foncé, décor or listel opens its whole model.
    const c = piecesOf(tiles, asked)?.c ?? asked, split = asked.role === 'f' ? { ...FIRST, part: 4, deco: 0, listel: 0 } : undefined
    return { room, ...s, ...(goesOn(asked, 'sol') && !asked.role ? { sol: defaultChoice(asked) } : { mur2: { ...defaultChoice(c), ...(split ? { split } : {}) } }) }
  }
  if (label) return { room, ...s, mur2: { ref: label.ref, ...(label.id ? { id: label.id } : {}), laying: 'droite', joint: 0 } }
  if (h.room) return { room, sol: known(h.sol), mur: known(h.mur), mur2: known(h.mur2), height: h.height ?? 1, paint: h.paint ?? 0, meubles: h.meubles ?? null }
  return { room, ...s }
}

export function Customer({ catalog }: { catalog: Catalog }) {
  const { tiles, shop } = catalog
  const { design, setDesign, undo, redo } = useDesign(() => open(tiles)), [zone, setZone] = useState<Zone>(() => { const h = fromHash(location.hash), f = tileOf(tiles, h.tile || h.tileId ? { ref: h.tile ?? '', id: h.tileId } : null); return f ? goesOn(f, 'sol') ? 'sol' : 'mur2' : (['mur2', 'mur', 'sol'] as Zone[]).find(z => goneOf(tiles, design[z])) ?? 'mur2' })
  const [part, setPart] = useState<Part | null>(null)          // the kitchen fitting being coloured, instead of a tiled surface
  const [room, setRoom] = useState<Room | null>(null), [busy, setBusy] = useState(true), [sheet, setSheet] = useState<'' | 'tune' | 'send' | 'all'>(''), [hint, setHint] = useState(true), [broken, setBroken] = useState(''), [flat, setFlat] = useState(false)   // flat: this phone has no 3D
  const [areas, setAreas] = useState(readAreas)
  const canvas = useRef<HTMLCanvasElement>(null), viewer = useRef<Viewer | null>(null), kept = useRef(new Map<string, Design>()), last = useRef(new Map<string, string>()), chosen = useRef(false), strip = useRef<HTMLDivElement>(null), tabs = useRef<HTMLElement>(null), models = useRef<HTMLElement>(null)
  const [composing, setComposing] = useState(false), [mesh, setMesh] = useState(false), [brush, setBrush] = useState<Kind>('d'), [reach, setReach] = useState(ONCE), [bare, setBare] = useState(false)
  const section = sectionOf(design.room), fittings = design.meubles ?? modelOf(design.room).meubles, parts = partsOf(design.room)
  const tile = (c: Choice | null) => tileOf(tiles, c)

  useEffect(() => {
    try {
      const v = viewer.current = new Viewer(canvas.current!)
      v.onTap = (z, at) => tapped.current(z, at)
      return () => v.destroy()
    } catch { setFlat(true); setReach(WHOLE_ROW) }
  }, [])
  const load = () => {
    let live = true; setBusy(true); setBroken('')
    roomData(design.room).then(async r => { await viewer.current?.setRoom(r, 'rooms'); if (live) { setRoom(r); setBusy(false) } })
      .catch(() => { if (live) { setBusy(false); setBroken('La pièce ne s’est pas chargée. Vérifiez la connexion.') } })
    return () => { live = false }
  }
  useEffect(load, [design.room])
  useEffect(() => {
    for (const z of ZONES) { const c = drawn(tiles, design[z]), t = tile(c); viewer.current?.setCover(z, t && covering(t, c!, wallOf(tiles, room, z, c, design.height), room ? wallWidths(room, z) : undefined)).catch(() => setBroken('L’image du carreau ne s’est pas chargée.')) }
    viewer.current?.setWalls(room?.heights[design.height] ?? 9, PAINTS[design.paint]!.color)
    if (fittings) viewer.current?.setFittings(colours(fittings)).catch(() => setBroken('L’image du plan ne s’est pas chargée.'))
    history.replaceState(null, '', toHash(design)); kept.current.set(design.room, design); last.current.set(section.id, design.room)
  }, [design, room, tiles])
  useEffect(() => { for (const r of [strip, tabs, models]) r.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [zone, design.room])
  useEffect(() => { const t = setTimeout(() => setHint(false), 9000); return () => clearTimeout(t) }, [])

  const names: Record<Zone, string> = { sol: 'Sol', mur: 'Murs', mur2: room?.second ?? '…' }
  const gone = goneOf(tiles, design[zone]), choice = drawn(tiles, design[zone]), current = tile(choice)
  const list = useMemo(() => tiles.filter(t => goesOn(t, zone) && (zone === 'sol' || !t.role || !piecesOf(tiles, t))), [tiles, zone])
  const change = (c: Choice | null) => { chosen.current = true; setDesign(d => ({ ...d, [zone]: c })) }
  const wall = part ? null : wallOf(tiles, room, zone, choice, design.height), pieces = wall && KINDS.filter(k => wall.pieces[k.id]), piece = (['d', 'f', 'l'] as Kind[]).find(k => wall?.pieces[k] && (k === brush || !wall.pieces[brush])) ?? 'c'
  const pickTile = (t: Tile) => {
    const same = t.id === current?.id, { split: _, ...plain } = choice ?? defaultChoice(t), p = zone === 'sol' ? null : piecesOf(tiles, t)
    if (!same || gone) change({ ...plain, ref: t.ref, id: t.id, ...(choice?.split && p ? { split: only(p, { ...choice.split, rows: null, singles: [] }) } : {}) })
    if (p) { setComposing(true); setMesh(false) }
  }
  useEffect(() => { if (zone === 'sol' || part) { setComposing(false); setMesh(false) } }, [zone, part])
  const tapped = useRef<Viewer['onTap']>(() => {})
  tapped.current = (z, at) => {
    setHint(false)
    if (bare) return setBare(false)
    if (composing && mesh && wall && choice && at && z === zone) return change({ ...choice, split: only(wall.pieces, touch(wall, choice, piece, reach, at)) })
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
      {flat ? <Flat design={design} tiles={tiles} names={names} /> : <canvas ref={canvas} tabIndex={0} aria-label={`Vue à 360° : ${roomName(design.room)}. Glissez pour regarder autour, touchez un mur, le sol ou un meuble pour le choisir.`} />}
      {!bare && !(composing && wall) && <div class="over">
        <nav class="rooms" aria-label="Pièces" ref={tabs}>{SECTIONS.map(s => <button key={s.id} aria-pressed={s === section} onClick={() => { if (s !== section) go(last.current.get(s.id) ?? s.models[0]!.id) }}>{s.name}</button>)}</nav>
        {section.models.length > 1 && <nav class="rooms models" aria-label="Modèles" ref={models}>{section.models.map(m => <button key={m.id} aria-pressed={m.id === design.room} onClick={() => { if (m.id !== design.room) go(m.id) }}>
          <img src={`rooms/${m.id}-mini.webp`} alt="" width="72" height="48" /><span>{m.name}</span></button>)}</nav>}
        <div class="brand"><div class="sign">{shop.logo ? <img src={shop.logo} alt={shop.name || 'Logo du magasin'} /> : <Logo />}<p><b>Houiji Showroom</b><small>© Houiji</small></p></div>
          {!catalog.connected && <p class="tag">Carreaux d’exemple</p>}</div>
      </div>}
      <div class="tools">
        {!bare && undo && <button class="round" aria-label="Annuler le dernier changement" onClick={undo}><Icon name="undo" /></button>}
        {!bare && redo && <button class="round" aria-label="Rétablir" onClick={redo}><Icon name="redo" /></button>}
        {!flat && <button class="round last" aria-label={bare ? 'Afficher les carreaux' : 'Voir la pièce en entier'} aria-pressed={bare} onClick={() => { setBare(!bare); setHint(false) }}><Icon name={bare ? 'shrink' : 'grow'} /></button>}
      </div>
      {busy && <p class="note" role="status">Chargement de la pièce…</p>}
      {broken && <p class="note bad" role="alert">{broken} <button onClick={load}>Réessayer</button></p>}
      {!broken && gone && !part && !composing && !bare && <p class="note bad" role="alert">{gone} Choisissez un autre carreau.</p>}
      {!busy && !broken && !gone && !flat && hint && !composing && <p class="note">Glissez pour tourner. {parts.length ? "Touchez un mur, le sol ou un meuble." : "Touchez un mur ou le sol."}</p>}
    </div>
    {!bare && <section class="panel" aria-label="Carreaux">
      {!meshing && <><div class="zones" role="group" aria-label="Que changer">{(['mur', 'mur2', 'sol'] as Zone[]).map(z => <button key={z} aria-pressed={!part && z === zone} onClick={() => { setPart(null); setZone(z) }}>{names[z]}</button>)}
        {parts.length > 0 && <button aria-pressed={!!part} onClick={() => setPart(part ?? parts[0]!)}>Meubles</button>}</div>
      <div class="bar">
        <p class="current" aria-live="polite">{part && fittings ? <><b>{(part === 'plan' ? WORKTOPS : FRONTS)[fittings[part]]!.name}</b> <span>{partNames(design.room)[part]}</span></>
          : current ? <><b>{current.name}</b> <span>{pieces ? `${pieces.length} pièces : ${pieces.map(k => k.name.toLowerCase()).join(', ')}` : `${current.ref} · ${size(current)}${current.price !== null ? ` · ${money(current.price)}/m²` : ''}`}</span>
            {!pieces && current.available !== undefined && <span class={current.available ? 'stock yes' : 'stock'}>{current.available ? 'En stock' : 'Stock à vérifier'}</span>}</> : gone ? <><b>Réf. {choice!.ref}</b> <span class="stock">Plus disponible</span></> : <><b>Sans carreaux</b> <span>{zone === 'sol' ? 'sol nu' : 'mur peint'}</span></>}</p>
        {wall && !composing && <button class="round" aria-label="Composer le mur" onClick={() => setComposing(true)}><Icon name="grid" /></button>}
        <button class="round" aria-label="Pose, joints et couleur" onClick={() => setSheet('tune')}><Icon name="tune" /></button>
        <button class="primary" onClick={() => setSheet('send')}>Voir mon choix</button>
      </div></>}
      {part && fittings ? <div class="fittings">
        <div class="tabs" role="group" aria-label="Élément">{parts.map(p => <button key={p} aria-pressed={p === part} onClick={() => setPart(p)}>{partNames(design.room)[p]}</button>)}</div>
        <div class="strip" key={part}>{(part === 'plan' ? WORKTOPS : FRONTS).map((o, i) => <button key={o.name} class="tile swatch" aria-pressed={fittings[part] === i} onClick={() => { chosen.current = true; setDesign(d => ({ ...d, meubles: { ...fittings, [part]: i } })) }}>
          {'image' in o ? <img class="thumb" src={o.image} alt="" /> : <i class="thumb" style={{ background: o.color }} />}<span>{o.name}</span></button>)}</div>
      </div> : wall && choice && composing ? <Composer key={choice.ref} wall={wall} split={splitOf(choice)} onChange={split => change({ ...choice, split: only(wall.pieces, split) })} flat={flat} mesh={mesh} setMesh={setMesh} brush={piece} setBrush={setBrush} reach={reach} setReach={setReach} onBack={() => setComposing(false)} />
        : <div class="pick">
        {list.length > MANY && <button class="every" aria-label={`Chercher parmi ${list.length} carreaux`} onClick={() => setSheet('all')}><Icon name="search" /><span>Chercher</span></button>}
        <div class="strip" ref={strip}>
        {list.map(t => <TileButton key={t.id} tile={t} pressed={t.id === current?.id} composed={zone !== 'sol' && !!piecesOf(tiles, t)} onPick={() => pickTile(t)} />)}
        <button class="tile" aria-pressed={!choice} onClick={() => change(null)}><i class="thumb none" /><span>Sans</span><small>{zone === 'sol' ? 'sol nu' : 'peinture'}</small></button>
        {!list.length && <p class="empty">Aucun carreau pour cette surface.</p>}
      </div></div>}
    </section>}
    {sheet === 'tune' && <Sheet title={`Pose : ${names[zone].toLowerCase()}`} onClose={() => setSheet('')}>
      {choice && <><Pills label="Pose" value={choice.laying} options={wall ? LAYINGS.filter(l => l.id !== 'diagonale') : LAYINGS} onChange={laying => change({ ...choice, laying })} />
        <Pills label="Joints" value={choice.joint} options={JOINTS.map((j, id) => ({ id, ...j }))} onChange={joint => change({ ...choice, joint })} /></>}
      {zone === 'mur' && room && <Pills label="Hauteur des carreaux" value={design.height} options={room.heights.map((h, id) => ({ id, name: id === 2 ? 'Tout le mur' : `${h.toFixed(2).replace('.', ',')} m` }))} onChange={height => { chosen.current = true; setDesign(d => ({ ...d, height })) }} />}
      <Pills label="Peinture" value={design.paint} options={PAINTS.map((p, id) => ({ id, ...p }))} onChange={paint => { chosen.current = true; setDesign(d => ({ ...d, paint })) }} />
    </Sheet>}
    {sheet === 'all' && <AllTiles title={`Carreaux : ${names[zone].toLowerCase()}`} list={list} chosen={current?.id} composed={t => zone !== 'sol' && !!piecesOf(tiles, t)} onPick={t => { pickTile(t); setSheet('') }} onClose={() => setSheet('')} />}
    {sheet === 'send' && <Send connected={catalog.connected} projects={!!catalog.projects} design={design} tiles={tiles} room={room} names={names} areas={areas} setAreas={a => { setAreas(a); keepAreas(a) }} whatsapp={shop.whatsapp} parts={parts} viewer={viewer.current} onClose={() => setSheet('')} />}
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
    <div class="grid">{found.map(t => <TileButton key={t.id} tile={t} pressed={t.id === chosen} composed={composed(t)} onPick={() => onPick(t)} />)}</div>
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

/** Instead of the room, on a phone without 3D: the chosen tiles side by side, next to a small picture of the room. */
const Flat = ({ design, tiles, names }: { design: Design; tiles: Tile[]; names: Record<Zone, string> }) => <div class="flat">
  <p>Ce téléphone n’affiche pas la 3D. Voici vos carreaux.</p>
  <ul><li><img class="thumb" src={`rooms/${design.room}-mini.webp`} alt="" /><small>La pièce</small></li>
    {(['mur', 'mur2', 'sol'] as Zone[]).map(z => { const t = tileOf(tiles, design[z]); return <li key={z}>{t ? <Thumb tile={t} /> : <i class="thumb none" />}<small>{names[z]}</small></li> })}</ul>
</div>

/** The view as a small picture for the seller, or empty when it cannot be made. */
async function small(viewer: Viewer | null): Promise<string> {
  const b = await viewer?.picture(); if (!b) return ''
  const im = await createImageBitmap(b), k = Math.min(1, 720 / Math.max(im.width, im.height)), c = document.createElement('canvas')
  c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height); im.close()
  const url = c.toDataURL('image/jpeg', .72); return url.length <= PICTURE_MAX ? url : ''
}

/** What to ask for at the counter: whole boxes when the shop sells boxes. */
const pack = (t: Tile, pieces: number, o: NonNullable<ReturnType<typeof order>>) => {
  const n = t.pack!.pieces, more = Math.round(o.pieces - pieces)
  if (n === null) return metres(o.m2)
  return n === 1 ? `${o.count} × ${t.pack!.unit}` : `${o.count} × ${t.pack!.unit} de ${n}, soit ${o.pieces} pièces (${metres(o.m2)})${more ? `, dont ${more} en plus` : ''}`
}

function Send({ connected, projects, design, tiles, room: shape, names, areas, setAreas, whatsapp, parts, viewer, onClose }: { connected: boolean; projects: boolean; design: Design; parts: Part[]; tiles: Tile[]; room: Room | null; names: Record<Zone, string>; areas: Areas; setAreas: (a: Areas) => void; whatsapp: string; viewer: Viewer | null; onClose: () => void }) {
  const [done, setDone] = useState(''), [code, setCode] = useState(''), [saving, setSaving] = useState(false)
  // Kept under the name of the surface, so that a kitchen keeps its measures when the customer compares its models.
  const known = shape?.id === design.room, place = sectionOf(design.room).id, keyOf = (z: Zone) => `${place}/${names[z]}`
  const surfaces = (['mur', 'mur2', 'sol'] as Zone[]).flatMap(z => {
    const chosen = design[z]; if (!chosen) return []
    const gone = goneOf(tiles, chosen), typed = known ? areas[keyOf(z)] ?? '' : '', { m2, bad } = readArea(typed), c = drawn(tiles, chosen)!, t = tileOf(tiles, c), base = { z, ref: chosen.ref, gone, typed, m2, bad }
    if (!t) return [{ ...base, lines: [] }]
    const wall = wallOf(tiles, shape, z, c, design.height), lay = c.laying === 'diagonale' && wall ? 'droite' : c.laying, line = (name: string, x: Tile, share: number) => ({ name, t: x, share, waste: wasteOf(lay), q: m2 && !gone ? quantity(m2 * share, x, lay) : null })
    if (!wall) return [{ ...base, lines: [line(t.name, t, 1)] }]
    const part = shares(wall.pieces, splitOf(c), wall.from, wall.to, jointMm(wall.pieces.c) / 1000, ...wallWidths(shape!, z))
    return [{ ...base, lines: KINDS.filter(k => wall.pieces[k.id] && part[k.id] > .001).map(k => { const x = wall.pieces[k.id]!; return line(x.name.toLowerCase().includes(k.name.toLowerCase()) ? x.name : `${x.name} (${k.name.toLowerCase()})`, x, part[k.id]) }) }]
  })
  // The counter adds up the tiles of an article, then rounds to whole boxes. So does this.
  const needed = new Map<string, { t: Tile; pieces: number }>()
  for (const { lines } of surfaces) for (const { t, q } of lines) if (q) needed.set(t.id, { t, pieces: (needed.get(t.id)?.pieces ?? 0) + q.pieces })
  const orders = [...needed.values()].flatMap(n => { const o = order(n.pieces, n.t); return o ? [{ ...n, o }] : [] }), priced = orders.filter(x => x.o.price !== null), total = priced.reduce((s, x) => s + Math.round(x.o.price! * 1000), 0) / 1000
  /** What the figures leave out. Said beside them, so that a part never looks like the whole. */
  const left = !needed.size ? [] : [...surfaces.flatMap(s => { const why = s.gone ? 'plus disponible' : s.bad ? 'surface illisible' : s.m2 === null ? 'surface à indiquer' : ''; return why ? [`${names[s.z]} (${why})`] : [] }),
    ...(priced.length ? [...needed.values()].filter(n => !priced.some(x => x.t.id === n.t.id)).map(n => `${n.t.name} (prix à demander)`) : [])]
  const sum = priced.length ? `${left.length ? 'Estimation partielle' : 'Total estimé'} : ${money(total)}` : '', without = left.length ? `Non compté (${left.length}) : ${left.join(', ')}` : ''
  const room = roomName(design.room), link = location.href.split('#')[0] + toHash(design) + (connected && signCode() ? `&q=${signCode()}` : '')
  const f = design.meubles ?? modelOf(design.room).meubles, fitted = f ? parts.map(p => `${partNames(design.room)[p]} : ${(p === 'plan' ? WORKTOPS : FRONTS)[f[p]]!.name}`) : []
  const text = [`Mon choix pour : ${room}`, ...surfaces.flatMap(s => s.lines.length ? s.lines.map(({ t, name, q }) => `• ${names[s.z]} : ${name}, réf. ${t.ref}, ${size(t)}${q ? `, ${q.pieces} pièces pour ${metres(s.m2!)}` : ''}`) : [`• ${names[s.z]} : réf. ${s.ref}, plus disponible`]), ...fitted.map(s => `• ${s}`),
    ...orders.map(x => `À commander : ${x.t.name}, ${pack(x.t, x.pieces, x.o)}${x.o.price !== null ? `, ${money(x.o.price)}` : ''}`), ...[sum, without].filter(Boolean), link].join('\n')
  const say = (s: string) => { setDone(s); setTimeout(() => setDone(''), 3000) }
  const picture = async () => {
    const b = await viewer?.picture(); if (!b) return say('L’image n’a pas pu être faite.')
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${design.room}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  /** Leaves the choice with the shop, and shows the code that the seller scans in HouijiStore. */
  const hand = async () => {
    setSaving(true); setDone('')
    try {
      // A surface of 0 m² is one the customer does not want tiled.
      const kept = surfaces.filter(s => s.m2 !== 0).map((s): ProjectSurface => ({ name: names[s.z], m2: s.m2, lines: s.lines.map(l => ({ article: l.t.id, share: l.share, waste: l.waste })) }))
      setCode(await saveProject({ rooms: [{ name: room, design: toHash(design).slice(1), fittings: fitted, picture: await small(viewer).catch(() => ''), surfaces: kept }] }, place))
    } catch (e) { setDone((e as Error).message) }
    setSaving(false)
  }
  const blocked = surfaces.some(s => s.gone)
  if (code) return <Sheet title="Montrez ce code au vendeur" onClose={onClose}>
    <div class="project"><Qr value={code} label={`Code du projet ${code}`} /><b>{code}</b></div>
    <p class="lead">Le vendeur le scanne et retrouve vos carreaux et vos quantités. Si vous changez cette pièce, revenez ici : son code restera le même. Une autre pièce aura le sien.</p>
    <button onClick={() => setCode('')}>Modifier</button>
  </Sheet>
  return <Sheet title="Votre choix" onClose={onClose}>
    <p class="lead">{projects ? 'Notez la surface si vous la connaissez, puis montrez votre choix au vendeur.' : 'Notez la surface pour avoir une quantité, puis envoyez votre choix.'}</p>
    <ul class="lines">{surfaces.flatMap(s => {
      const field = <label>m²<input inputMode="decimal" disabled={!known} aria-invalid={s.bad} value={s.typed} onInput={e => setAreas({ ...areas, [keyOf(s.z)]: e.currentTarget.value })} aria-label={`Surface en m², ${names[s.z]}`} /></label>
      return s.lines.length ? s.lines.map(({ t, name, q }, i) => <li key={s.z + t.id}><Thumb tile={t} /><div><b>{names[s.z]} : {name}</b><small>Réf. {t.ref} · {size(t)}</small>
        {q && <small class="strong">{q.pieces} pièces, soit {metres(q.m2)}</small>}{!i && s.gone && <small class="warn">{s.gone}</small>}{!i && s.bad && <small class="warn">Écrivez un nombre, par exemple 12,5</small>}</div>{!i && field}</li>)
        : [<li key={s.z}><i class="thumb none" /><div><b>{names[s.z]} : réf. {s.ref}</b><small class="warn">Plus disponible. Choisissez un autre carreau.</small></div></li>]
    })}
      {!surfaces.length && <li>Aucun carreau choisi pour cette pièce.</li>}</ul>
    {needed.size > 0 && <div class="total" role="status">
      {orders.map(x => <p key={x.t.id}><span>{x.t.name}<small>{pack(x.t, x.pieces, x.o)}</small></span>{x.o.price !== null && <b>{money(x.o.price)}</b>}</p>)}
      {sum && <p class="sum"><span>{left.length ? 'Estimation partielle' : 'Total estimé'}</span><b>{money(total)}</b></p>}
      {without && <p class="warn">{without}</p>}
      <p class="lead">Quantités avec 10 % de plus pour les coupes (15 % en diagonale). À confirmer par le vendeur.</p></div>}
    {projects && blocked && <p class="warn">Remplacez le carreau qui n’est plus disponible avant de montrer votre choix au vendeur.</p>}
    {projects && surfaces.length > 0 && <button class="primary big" disabled={saving || blocked || surfaces.every(s => s.m2 === 0)} onClick={hand}>{saving ? 'Un instant…' : 'Montrer au vendeur'}</button>}
    <div class="actions">
      <a class={projects ? 'button' : 'primary'} target="_blank" rel="noopener" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}`}><Icon name="send" />WhatsApp</a>
      {viewer && <button onClick={picture}><Icon name="camera" />Garder l’image</button>}
      <button onClick={() => navigator.clipboard.writeText(text).then(() => say('Copié.'), () => say('La copie est bloquée par le navigateur.'))}>Copier</button>
    </div>
    <p role="status" class="lead">{done}</p>
    <button class="quiet" onClick={() => { if (confirm('Nouveau client : effacer les carreaux choisis, les surfaces et les projets de cet appareil ? Les codes déjà montrés au vendeur restent valables.')) newCustomer() }}>Nouveau client, tout effacer</button>
  </Sheet>
}
/** On a phone or a tablet that the shop lends: nothing of the last customer stays, not even behind « Annuler ». The visit itself stays open. */
function newCustomer() {
  forgetCustomer()
  history.replaceState(null, '', location.pathname + location.search); location.reload()
}
