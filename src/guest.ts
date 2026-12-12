import { code, type Config } from './catalog.ts'
export const site = 'https://luxora-atelier-3d.vercel.app/'
export type Page =
  | 'home'
  | 'collection'
  | 'materials'
  | 'room'
  | 'design'
  | 'orders'
  | 'checkout'
  | 'tour'
  | 'makeover'
  | 'invite'
  | 'layers'
export type Guest = { name: string; accent: string; logo: string }
export const blank: Guest = { name: '', accent: '#875b35', logo: '' }
export function cleanGuest(value: Guest): Guest {
  const name = Array.from(
    value.name
      .normalize('NFC')
      .replace(/[^\p{L}\p{N}\p{M} .&’'–-]/gu, '')
      .replace(/\s+/g, ' ')
      .trim(),
  )
    .slice(0, 36)
    .join('')
  const accent = /^#[0-9a-f]{6}$/i.test(value.accent) ? value.accent : blank.accent
  const logo =
    value.logo.length <= 3400 && /^data:image\/webp;base64,UklGR[A-Za-z0-9+/]+={0,2}$/.test(value.logo)
      ? value.logo
      : ''
  return name ? { name, accent, logo } : blank
}
export function guestFrom(hash: string) {
  const fragment = hash.split('?')[1]
  if (!fragment || fragment.length > 5100) return blank
  const p = new URLSearchParams(fragment)
  return cleanGuest({
    name: p.get('for') || '',
    accent: '#' + (p.get('tone') || ''),
    logo: p.get('mark') || '',
  })
}
export function fragment(to: Page, c: Config, value: Guest) {
  const g = cleanGuest(value)
  const query = new URLSearchParams()
  if (g.name) {
    query.set('for', g.name)
    query.set('tone', g.accent.slice(1))
    if (g.logo) query.set('mark', g.logo)
  }
  return (
    '#' +
    to +
    (['design', 'room', 'layers', 'tour', 'makeover'].includes(to) ? '/' + code(c) : '') +
    (g.name ? '?' + query.toString() : '')
  )
}
export function initials(name: string) {
  return name
    .split(' ')
    .filter((s) => s !== '&')
    .slice(0, 2)
    .map((s) => Array.from(s)[0])
    .join('')
    .toUpperCase()
}
export function foreground(hex: string) {
  const channels = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)))
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722 > 0.18
    ? '#100d0b'
    : '#ffffff'
}
