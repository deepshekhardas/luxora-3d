import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
const cache = new Map<string, CanvasTexture>()
export function pattern(kind: string) {
  if (cache.has(kind)) return cache.get(kind)!
  const canvas = document.createElement('canvas'),
    s = 512
  canvas.width = canvas.height = s
  const ctx = canvas.getContext('2d')!
  const data = ctx.createImageData(s, s)
  let seed = 4355
  const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      const i = 4 * (s * y + x),
        u = (x / s) * 2 * Math.PI,
        v = (y / s) * 2 * Math.PI
      let c = 198 + rand() * 50
      if (kind === 'wood' || kind === 'floor') {
        const f =
          v * 27 +
          4 * Math.sin(u * 2 + Math.sin(v * 3)) +
          1.6 * Math.sin(u * 3 + v * 5) +
          0.55 * Math.cos(8 * u)
        c =
          211 +
          rand() * 20 +
          13 * Math.cos(f) -
          45 * Math.pow(Math.abs(Math.sin(f * 2 + 0.6 * Math.sin(v * 6))), 12)
        if (kind === 'floor' && (y % 64 < 2 || (x + Math.floor(y / 64) * 156) % 512 <= 2)) c -= 50
      } else if (kind === 'Linen')
        c = 211 + 22 * Math.sin(u * 103) * Math.cos(v * 99) + rand() * 34 + 7 * Math.cos(v * 11)
      else if (kind === 'Velvet')
        c = 220 + 21 * rand() + 7 * Math.sin(u * 4 + Math.cos(v * 2)) * Math.cos(v * 3)
      else if (kind === 'shadow') c = 255
      data.data[i] = data.data[i + 1] = data.data[i + 2] = c
      const dist = Math.hypot(x / s - 0.5, y / s - 0.5) * 2
      data.data[i + 3] =
        kind === 'shadow' ? Math.round(255 * Math.pow(Math.max(0, 1 - Math.pow(dist, 3.1)), 3)) : 255
    }
  ctx.putImageData(data, 0, 0)
  if (kind === 'Bouclé')
    for (let i = 0; i < 18000; i++) {
      const x = rand() * s,
        y = rand() * s,
        rad = 1 + rand() * 2.6
      ctx.beginPath()
      ctx.arc(x, y, rad, 0, 6.29)
      ctx.lineWidth = 1.09
      ctx.strokeStyle = 'rgba(52,42,33,.34)'
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x - 0.35, y - 0.6, rad, Math.PI, 6.28)
      ctx.strokeStyle = '#fff'
      ctx.stroke()
    }
  const t = new CanvasTexture(canvas)
  t.wrapS = t.wrapT = RepeatWrapping
  t.colorSpace = SRGBColorSpace
  if (kind === 'wood') t.repeat.set(3, 0.24)
  else if (kind === 'floor') t.repeat.set(4, 4)
  else if (kind !== 'shadow') t.repeat.set(4.6, 2.8)
  t.anisotropy = 4
  cache.set(kind, t)
  return t
}
