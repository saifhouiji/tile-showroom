// What a tile is, shared by the page and the server. HouijiStore sends them; docs/rackwell.md describes the exchange.
import type { Finish, Motif } from './viewer.ts'

export type Role = 'f' | 'd' | 'l'
export type Use = 'sol' | 'mur' | 'partout'
export interface TileData {
  ref: string
  name: string
  /** Centimetres. */
  w: number; h: number
  use: Use
  finish: Finish
  motif: Motif
  /** Dinars per m², or null when the shop does not show it. */
  price: number | null
  /** How the shop sells it, so that the phone and the counter reach the same total. Absent when HouijiStore is too old to say it. */
  pack?: Pack
  /** In stock or not, never how much. Absent when the shop does not show it. */
  available?: boolean
  /** A piece of a model sold in several: the id of its clair tile, and what this one is. */
  of?: string; role?: Role
}
/** `pieces` tiles in one `unit` (a box, or 1 when sold singly), or null when it is sold by the exact m². `price` is for one unit, in dinars. */
export interface Pack { unit: string; pieces: number | null; price: number | null }
export interface Tile extends TileData { id: string; image: string }
/** `logo` is a small picture written as a data address, or empty. */
export interface Shop { name: string; whatsapp: string; logo: string }
export const LOGO_MAX = 400_000

const oneOf = <T extends string>(v: unknown, all: readonly T[]): T | null => all.includes(v as T) ? v as T : null

/** A pack that is not valid is dropped alone: the tile stays, without a total. */
function checkPack(v: unknown): Pack | null {
  const p = (v ?? {}) as Record<string, unknown>, unit = String(p.unit ?? '').trim(), pieces = p.pieces === null ? null : Number(p.pieces), price = p.price === null || p.price === undefined ? null : Number(p.price)
  if (!unit || unit.length > 40 || /\p{Cc}/u.test(unit) || (pieces !== null && !(Number.isInteger(pieces) && pieces >= 1 && pieces <= 100000)) || (price !== null && !(price >= 0 && price < 10_000_000))) return null
  return { unit, pieces, price: price === null ? null : Math.round(price * 1000) / 1000 }
}

/** Checks a tile. Returns the clean tile, with nothing else that was sent, or a message in French. */
export function checkTile(v: unknown): TileData | string {
  const t = (v ?? {}) as Record<string, unknown>
  const ref = String(t.ref ?? '').trim(), name = String(t.name ?? '').trim()
  if (!ref || ref.length > 40 || /\p{Cc}/u.test(ref)) return 'La référence doit avoir 1 à 40 caractères.'
  if (!name || name.length > 200) return 'Le nom doit avoir 1 à 200 caractères.'
  const w = Number(t.w), h = Number(t.h)
  if (!(w >= 1 && w <= 320 && h >= 1 && h <= 320)) return 'Les dimensions vont de 1 à 320 cm.'
  const use = oneOf(t.use, ['sol', 'mur', 'partout'] as const), finish = oneOf(t.finish, ['brillant', 'satine', 'mat'] as const), motif = oneOf(t.motif, ['identique', 'rosace', 'varie'] as const)
  if (!use || !finish || !motif) return 'Un choix manque.'
  if (motif === 'rosace' && w !== h) return 'Le motif à quatre carreaux demande un carreau carré.'
  const price = t.price === null || t.price === undefined ? null : Number(t.price)
  if (price !== null && !(price >= 0 && price < 100000)) return 'Le prix n’est pas valable.'
  const role = oneOf(t.role, ['f', 'd', 'l'] as const), pack = checkPack(t.pack), of = role && /^[\w-]{1,40}$/.test(String(t.of ?? '')) ? String(t.of) : null
  if (of && role === 'l' && w < h) return 'Un listel se pose en longueur : sa largeur est plus grande que sa hauteur.'
  return { ref, name, w, h, use, finish, motif, price: price === null ? null : Math.round(price * 1000) / 1000, ...(pack ? { pack } : {}), ...(typeof t.available === 'boolean' ? { available: t.available } : {}), ...(of && role ? { of, role } : {}) }
}

export function checkShop(v: unknown): Shop | string {
  const t = (v ?? {}) as Record<string, unknown>
  const name = String(t.name ?? '').trim(); let whatsapp = String(t.whatsapp ?? '').replace(/[^\d]/g, '').replace(/^00/, '')
  if (name.length > 200) return 'Le nom est trop long.'
  if (whatsapp.length === 8) whatsapp = `216${whatsapp}`
  if (whatsapp && !/^\d{10,15}$/.test(whatsapp)) return 'Le numéro WhatsApp n’est pas valable.'
  const logo = String(t.logo ?? '')
  if (logo && (logo.length > LOGO_MAX || !/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(logo))) return 'Ce logo n’est pas valable. Prenez une image JPEG ou PNG.'
  return { name, whatsapp, logo }
}

/** Who may enter: nobody while closed, otherwise people who scanned a sign that is still active. */
export interface Access { open: boolean; hours: number; signs: string[]; /** Customers may leave a project for the seller. Off unless HouijiStore says so. */ projects: boolean }
export const SIGN = /^[A-Z2-9]{8}$/
export function checkAccess(v: unknown): Access | string {
  const t = (v ?? {}) as Record<string, unknown>, hours = Number(t.hours)
  if (typeof t.open !== 'boolean' || !Number.isInteger(hours) || hours < 1 || hours > 720 || !Array.isArray(t.signs) || t.signs.length > 200 || !t.signs.every(s => typeof s === 'string' && SIGN.test(s))) return 'Les règles d’accès ne sont pas valables.'
  return { open: t.open, hours, signs: t.signs as string[], projects: t.projects === true }
}
