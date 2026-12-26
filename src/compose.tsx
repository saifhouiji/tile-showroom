// Where the customer composes a wall from the pieces of one model: ready layouts first, then tile by tile on the mesh.
import { useState } from 'preact/hooks'
import { jointMm, type Choice } from './design.ts'
import { CONTOUR, DARK, DECOS, FIRST, KINDS, LISTELS, MAX_SINGLES, pattern, PERIODS, periodOf, repeat, rowsOf, single, type Kind, type Pieces, type Split } from './split.ts'
import { Icon } from './ui.tsx'

export interface Wall { pieces: Pieces; from: number; to: number }
export const splitOf = (c: Choice): Split => c.split ?? FIRST
const joint = (p: Pieces) => jointMm(p.c) / 1000

/** The first `n` ready layouts worth offering for these pieces, the shop's usual ones first. */
export function readyLayouts(p: Pieces): { name: string; split: Split }[] {
  const s = (part: number, deco: number, listel: number): Split => ({ part: p.f ? part : 0, deco: p.d ? deco : 0, listel: p.l ? listel : 0, rows: null })
  const all: [string, Split][] = [['Classique', s(1, 1, 1)], ['Bas et haut', s(5, 1, 1)], ['Moitié', s(2, 1, 1)], ['Deux lignes', s(1, 2, 2)], ['Contour', s(1, 0, CONTOUR)], ['Simple', s(1, 0, 0)], ['Tout clair', s(0, 0, 0)], ['Tout foncé', s(4, 0, 0)]]
  const seen = new Set<string>()
  return all.flatMap(([name, split]) => { const k = `${split.part}${split.deco}${split.listel}`; if (seen.has(k)) return []; seen.add(k); return [{ name, split }] })
}

const picture = (p: Pieces, k: Kind) => ({ backgroundImage: `url("${(p[k] ?? p.c).image}")` })
/** A small drawing of a layout on a whole wall. */
function Mini({ wall: { pieces: p }, split }: { wall: Wall; split: Split }) {
  const H = 2.6, rows = rowsOf(p, split, 0, H, joint(p)), wide = 1.7, contour = p.l && split.listel === CONTOUR
  return <i class="mini" aria-hidden="true">{[...rows].reverse().map((r, i) => <i key={i} style={{ height: `${Math.max(3, Math.min(r.h, H - r.y) / H * 100)}%`, ...picture(p, r.cells[0] as Kind), backgroundSize: `${(p[r.cells[0] as Kind] ?? p.c).w / wide}% ${Math.min(100, r.h / Math.min(r.h, H - r.y) * 100)}%` }} />)}{contour && <i class="ring" />}</i>
}

export function Composer({ wall, split, onChange, mesh, setMesh, brush, setBrush, reach, setReach, flat, onBack }: { /** Without the 3D view there is no wall to touch: the rows are changed in the list. */ flat: boolean; wall: Wall; split: Split; onChange: (s: Split) => void; mesh: boolean; setMesh: (on: boolean) => void; brush: Kind; setBrush: (k: Kind) => void; reach: number; setReach: (n: number) => void; onBack: () => void }) {
  const p = wall.pieces, kinds = KINDS.filter(k => p[k.id]), [tab, setTab] = useState(0)
  if (mesh) return <Mesh wall={wall} split={split} onChange={onChange} kinds={kinds} brush={brush} setBrush={setBrush} reach={reach} setReach={setReach} flat={flat} onDone={() => setMesh(false)} />
  const now = { ...split, part: p.f ? split.part : 0, deco: p.d ? split.deco : 0, listel: p.l ? split.listel : 0, rows: null, singles: [] }
  const by = (names: string[], key: 'part' | 'deco' | 'listel') => names.map((name, i) => ({ name, split: { ...now, [key]: i } }))
  const tabs = [{ name: 'Prêts', list: readyLayouts(p) }, ...(p.f ? [{ name: 'Foncé', list: by(DARK.map(d => d.name), 'part') }] : []), ...(p.d ? [{ name: 'Décor', list: by(DECOS, 'deco') }] : []), ...(p.l ? [{ name: 'Listel', list: by(LISTELS, 'listel') }] : [])]
  const own = !!split.rows || !!split.singles?.length, same = (a: Split) => !own && a.part === now.part && a.deco === now.deco && a.listel === now.listel
  return <div class="composer">
    <div class="tabs" role="group" aria-label="Composer">{tabs.map((t, i) => <button key={t.name} aria-pressed={i === tab} onClick={() => setTab(i)}>{t.name}</button>)}</div>
    <div class="strip" key={tab}>{(tabs[tab] ?? tabs[0]!).list.map(l => <button key={l.name} class="tile layout" aria-pressed={same(l.split)} onClick={() => onChange(l.split)}><Mini wall={wall} split={l.split} /><span>{l.name}</span></button>)}</div>
    <div class="ends"><button onClick={onBack}><Icon name="back" />Modèles</button><button onClick={() => setMesh(true)}><Icon name="grid" />{own ? 'Reprendre mes carreaux' : 'Carreau par carreau'}</button></div>
  </div>
}

/** How far a change goes: one tile only, unless the customer asks to repeat it. */
export const ONCE = 0, WHOLE_ROW = 1
const REACH = [{ id: ONCE, name: 'Ce carreau' }, { id: WHOLE_ROW, name: 'La ligne' }, ...PERIODS.filter(n => n > 1).map(n => ({ id: n, name: `1 sur ${n}` }))]

function Mesh({ wall, split, onChange, kinds, brush, setBrush, reach, setReach, flat, onDone }: { flat: boolean; wall: Wall; split: Split; onChange: (s: Split) => void; kinds: { id: Kind; name: string }[]; brush: Kind; setBrush: (k: Kind) => void; reach: number; setReach: (n: number) => void; onDone: () => void }) {
  const p = wall.pieces, H = wall.to - wall.from, rows = rowsOf(p, split, wall.from, wall.to, joint(p)).filter(r => r.y < H - .01), period = Math.max(reach, periodOf(rows.map(r => r.cells)))
  const cols = Math.ceil((p.c.w > p.c.h * 1.2 ? 4 : 7) / period) * period, alone = split.singles?.length ?? 0
  // The rows drawn above the list continue its last one; they become rows of their own as soon as one is changed.
  const full = rows.map(r => r.cells), put = (i: number, cell: number | null) => onChange(pattern(split, full, i, reach === WHOLE_ROW ? null : cell, brush, period))
  const name = (k: string) => KINDS.find(x => x.id === k)!.name
  const choose = (n: number) => { setReach(n); if (n > 1 && split.rows) onChange({ ...split, rows: repeat(split.rows, n) }) }
  return <div class="composer meshed">
    <div class="brushes" role="group" aria-label="Pièce à poser">{kinds.map(k => <button key={k.id} aria-pressed={k.id === brush} onClick={() => setBrush(k.id)}><i style={picture(p, k.id)} />{k.name}</button>)}</div>
    <div class="choices" role="group" aria-label="Ce qui change">{REACH.filter(n => !flat || n.id !== ONCE).map(n => <button key={n.id} aria-pressed={n.id === reach} onClick={() => choose(n.id)}>{n.name}</button>)}</div>
    <p class="hint" role="status">{brush === 'l' ? 'Touchez le mur : un listel se pose au-dessus de cette ligne.' : reach === ONCE ? alone >= MAX_SINGLES ? `${MAX_SINGLES} carreaux changés : c’est le maximum.` : `Touchez un carreau sur le mur. Lui seul change${alone ? ` (${alone} changé${alone > 1 ? 's' : ''})` : ''}.` : reach === WHOLE_ROW ? 'Touchez une ligne, ici ou sur le mur.' : `Touchez un carreau, ici ou sur le mur. Il se répète tous les ${reach}.`}</p>
    {reach !== ONCE && <div class="mesh">{rows.map((r, i) => ({ r, i })).reverse().map(({ r, i }) => { const line = r.cells[0] === 'l', n = line ? Math.max(1, Math.round(cols * p.c.w / p.l!.w)) : cols
      return <div key={i} class={line ? 'line' : ''}><button class="all" aria-label={`Ligne ${i + 1} entière en ${name(brush)}`} onClick={() => put(i, null)}>›</button>
        <div class="cells" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>{Array.from({ length: n }, (_, c) => { const k = r.cells[c % r.cells.length]!
          return <button key={c} aria-label={`Ligne ${i + 1}, carreau ${c + 1} : ${name(k)}`} style={{ ...picture(p, k as Kind), aspectRatio: line ? `${p.l!.w} / ${p.l!.h}` : `${p.c.w} / ${p.c.h}` }} onClick={() => put(i, line ? null : c)} /> })}</div></div> })}</div>}
    <div class="ends"><button disabled={!split.rows && !alone} onClick={() => onChange({ ...split, rows: null, singles: [] })}>Recommencer</button><button class="primary" onClick={onDone}>Terminé</button></div>
  </div>
}

/** Changes the tile of the wall that was touched in the room. */
export function touch(wall: Wall, choice: Choice, brush: Kind, reach: number, [u, z, surface]: [number, number, number]): Split {
  const p = wall.pieces, s = splitOf(choice), j = joint(p), rows = rowsOf(p, s, wall.from, wall.to, j), y = z - wall.from
  const i = Math.max(0, rows.findLastIndex(r => r.y <= y)), list = rows.map(r => r.cells)
  const cell = Math.floor(u / (p.c.w / 100 + j) + (choice.laying === 'decalee' ? .5 * (i % 2) : 0))
  if (reach === ONCE && brush !== 'l' && list[i] !== 'l') return single(s, list, { wall: surface, row: i, cell, kind: brush })
  return pattern(s, list, i, brush === 'l' || reach < 2 ? null : cell, brush, Math.max(reach, periodOf(list)))
}
