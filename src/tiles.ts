// What a tile is, shared by the page and the server.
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
  /** A piece of a model sold in several: the id of its clair tile, and what this one is. */
  of?: string; role?: Role
}
export interface Tile extends TileData { id: string; image: string }
/** `logo` is a small picture written as a data address, or empty. */
export interface Shop { name: string; whatsapp: string; logo: string }
export const LOGO_MAX = 400_000

const oneOf = <T extends string>(v: unknown, all: readonly T[]): T | null => all.includes(v as T) ? v as T : null

/** Checks a tile typed by the owner. Returns the clean tile or a message in French. */
export function checkTile(v: unknown): TileData | string {
  const t = (v ?? {}) as Record<string, unknown>
  const ref = String(t.ref ?? '').trim(), name = String(t.name ?? '').trim()
  if (!/^[\p{L}\p{N}][\p{L}\p{N} ./_-]{0,39}$/u.test(ref)) return 'La référence doit avoir 1 à 40 lettres ou chiffres.'
  if (!name || name.length > 80) return 'Donnez un nom au carreau (80 lettres au plus).'
  const w = Number(t.w), h = Number(t.h)
  if (!(w >= 1 && w <= 320 && h >= 1 && h <= 320)) return 'Les dimensions vont de 1 à 320 cm.'
  const use = oneOf(t.use, ['sol', 'mur', 'partout'] as const), finish = oneOf(t.finish, ['brillant', 'satine', 'mat'] as const), motif = oneOf(t.motif, ['identique', 'rosace', 'varie'] as const)
  if (!use || !finish || !motif) return 'Un choix manque.'
  if (motif === 'rosace' && w !== h) return 'Le motif à quatre carreaux demande un carreau carré.'
  const price = t.price === null || t.price === undefined || t.price === '' ? null : Number(t.price)
  if (price !== null && !(price >= 0 && price < 100000)) return 'Le prix n’est pas valable.'
  const role = oneOf(t.role, ['f', 'd', 'l'] as const), of = role && /^[\w-]{1,40}$/.test(String(t.of ?? '')) ? String(t.of) : null
  if (of && role === 'l' && w < h) return 'Un listel se pose en longueur : sa largeur est plus grande que sa hauteur.'
  return { ref, name, w, h, use, finish, motif, price: price === null ? null : Math.round(price * 1000) / 1000, ...(of && role ? { of, role } : {}) }
}

export function checkShop(v: unknown): Shop | string {
  const t = (v ?? {}) as Record<string, unknown>
  const name = String(t.name ?? '').trim(); let whatsapp = String(t.whatsapp ?? '').replace(/[^\d]/g, '').replace(/^00/, '')
  if (name.length > 60) return 'Le nom est trop long.'
  if (whatsapp.length === 8) whatsapp = `216${whatsapp}`
  if (whatsapp && !/^\d{10,15}$/.test(whatsapp)) return 'Le numéro WhatsApp n’est pas valable.'
  const logo = String(t.logo ?? '')
  if (logo && (logo.length > LOGO_MAX || !/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(logo))) return 'Ce logo n’est pas valable. Prenez une image JPEG ou PNG.'
  return { name, whatsapp, logo }
}
