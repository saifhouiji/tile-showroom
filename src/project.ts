// What a customer hands to the seller. It holds choices and surfaces, never a price: HouijiStore works out quantities and prices itself.

/** One article of a surface: its share of the area, and what to add for cuts (0.1 is 10 %). */
export interface ProjectLine { article: string; share: number; waste: number }
/** `m2` is null when the customer does not know the area yet. */
export interface ProjectSurface { name: string; m2: number | null; lines: ProjectLine[] }
/** `design` is the address part that opens the same room again; `picture` a small JPEG written as a data address, or empty. */
export interface ProjectRoom { name: string; design: string; fittings: string[]; picture: string; surfaces: ProjectSurface[] }
/** A list of rooms from the start, although the page sends one for now. */
export interface Project { rooms: ProjectRoom[] }

/** No 0, O, 1 or I, so that it can also be read aloud and typed. */
export const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const CODE = /^PRJ[A-HJ-NP-Z2-9]{8}$/
export const PICTURE_MAX = 200_000

const text = (v: unknown, max: number) => typeof v === 'string' && v.length <= max && !/\p{Cc}/u.test(v)
const within = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && v >= min && v <= max

/** Rebuilds the project from known fields only, or returns null. */
export function checkProject(v: unknown): Project | null {
  const rooms = (v as Project | null)?.rooms
  if (!Array.isArray(rooms) || !rooms.length || rooms.length > 12) return null
  const out: ProjectRoom[] = []
  for (const r of rooms) {
    if (!text(r?.name, 80) || !text(r.design, 2000) || !Array.isArray(r.fittings) || r.fittings.length > 10 || !r.fittings.every(f => text(f, 80)) || !Array.isArray(r.surfaces) || r.surfaces.length > 10) return null
    if (typeof r.picture !== 'string' || r.picture.length > PICTURE_MAX || (r.picture && !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(r.picture))) return null
    const surfaces: ProjectSurface[] = []
    for (const s of r.surfaces) {
      if (!text(s?.name, 80) || !(s.m2 === null || within(s.m2, 0.01, 10000)) || !Array.isArray(s.lines) || !s.lines.length || s.lines.length > 10) return null
      if (!s.lines.every(l => typeof l?.article === 'string' && /^[\w-]{1,40}$/.test(l.article) && within(l.share, 0, 1) && within(l.waste, 0, 0.5))) return null
      surfaces.push({ name: s.name, m2: s.m2, lines: s.lines.map(l => ({ article: l.article, share: l.share, waste: l.waste })) })
    }
    out.push({ name: r.name, design: r.design, fittings: r.fittings, picture: r.picture, surfaces })
  }
  return { rooms: out }
}
