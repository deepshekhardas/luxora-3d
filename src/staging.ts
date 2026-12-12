import { type Config, defaults } from './catalog.ts'
export type Scan = { mask: Uint8Array; width: number; height: number }
export const palettes = [
  {
    name: 'Sunlit linen',
    swatch: '#c9b393',
    fabrics: [1, 0, 2],
    wood: 1,
    wall: [238, 214, 184],
    rug: '#d7bfa3',
  },
  {
    name: 'Olive grove',
    swatch: '#696a46',
    fabrics: [0, 2, 1],
    wood: 0,
    wall: [181, 177, 149],
    rug: '#cab596',
  },
  {
    name: 'Midnight',
    swatch: '#343e4b',
    fabrics: [5, 4, 3],
    wood: 2,
    wall: [113, 123, 127],
    rug: '#b9a595',
  },
]
export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
export function placement({ mask, width: w, height: h }: Scan, pixels: Uint8ClampedArray) {
  const free = (i: number) => mask[i] === 4 || mask[i] === 29
  let best = 0,
    center = 0.5,
    base = 0.76,
    span = 0.7,
    red = 0,
    blue = 0,
    light = 0,
    count = 0
  for (let i = 0; i < mask.length; i++)
    if (mask[i] === 1 || free(i)) {
      red += pixels[i * 4]
      blue += pixels[i * 4 + 2]
      light += pixels[i * 4 + 1]
      count++
    }
  for (let y = Math.floor(h * 0.49); y < Math.floor(h * 0.93); y += 2) {
    let start = -1
    for (let x = 0; x <= w; x++) {
      if (x < w && free(y * w + x)) {
        if (start < 0) start = x
        continue
      }
      if (start < 0) continue
      const len = (x - start) / w,
        mid = (start + x) / (2 * w)
      let support = 0,
        total = 0
      for (let i = start; i < x; i += 3)
        for (let j = -3; j <= 3; j++) {
          if (free((y + Math.round(j * h * 0.022)) * w + i)) support++
          total++
        }
      const score =
        len * (support / total) - 0.48 * Math.abs(mid - 0.5) - 0.54 * Math.abs(y / h - 0.74)
      if (score > best) {
        best = score
        span = len
        center = mid
        base = y / h
      }
      start = -1
    }
  }
  const confident = best > 0.23
  return {
    x: confident ? center : 0.5,
    y: confident ? base : 0.75,
    coverage: confident ? clamp(span, 0.36, 1) : 0.82,
    light: count ? clamp(light / count / 170, 0.76, 1.12) : 1,
    palette: count && light / count < 94 ? 2 : count && (red - blue) / count > 21 ? 1 : 0,
    confident,
  }
}
export function layout(palette: number, single: Config | null) {
  if (single) return [single]
  return [1, 0, 2].map((piece) => ({
    ...defaults(piece),
    wood: palettes[palette].wood,
    fabric: palettes[palette].fabrics[piece],
    size: piece === 1 ? 1 : 0,
  }))
}
export function inflate({
  width,
  height,
  runs,
}: {
  width: number
  height: number
  runs: number[]
}): Scan {
  const mask = new Uint8Array(width * height)
  let offset = 0
  for (let i = 0; i < runs.length; i += 2) {
    mask.fill(runs[i], offset, offset + runs[i + 1])
    offset += runs[i + 1]
  }
  if (offset !== mask.length) throw Error('Invalid sample mask')
  return { mask, width, height }
}
