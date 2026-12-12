import { type Config, code, dims } from './catalog'
import { model } from './raster'
import { type Scan, palettes, placement, clamp } from './staging'
const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
export type Photo = {
  image: HTMLImageElement
  scan: Scan
  position: ReturnType<typeof placement>
  source: string
}
function analyze(rgb: Uint8Array, width: number, height: number, signal: AbortSignal): Promise<Scan> {
  return new Promise((resolve, reject) => {
    const data = (globalThis as typeof globalThis & { luxWorker?: string }).luxWorker
    const url = data
      ? URL.createObjectURL(
          new Blob([Uint8Array.from(atob(data), (v) => v.charCodeAt(0))], { type: 'text/javascript' }),
        )
      : '/vision/scan.js'
    const worker = new Worker(url)
    const finish = () => {
      worker.terminate()
      if (data) URL.revokeObjectURL(url)
      clearTimeout(timer)
      signal.removeEventListener('abort', fail)
    }
    function fail() {
      finish()
      reject(Error('Unable to analyse this photo'))
    }
    const timer = setTimeout(fail, 80000)
    signal.addEventListener('abort', fail)
    worker.onmessage = (e) => {
      if (e.data.mask?.length !== width * height) {
        fail()
        return
      }
      finish()
      resolve({ width, height, mask: e.data.mask })
    }
    worker.onerror = fail
    worker.postMessage({ pixels: rgb, width, height }, [rgb.buffer])
  })
}
export async function processRoom(source: string, preset: Scan | null, signal: AbortSignal) {
  const image = new Image()
  image.src = source
  await image.decode()
  if (
    signal.aborted ||
    image.naturalWidth * image.naturalHeight > 40000000 ||
    Math.min(image.naturalWidth, image.naturalHeight) < 100
  )
    throw Error('Invalid image dimensions')
  const ratio = 321 / Math.max(image.naturalWidth, image.naturalHeight)
  const w = preset?.width || Math.round(image.naturalWidth * ratio),
    h = preset?.height || Math.round(image.naturalHeight * ratio)
  const ctx = canvas(w, h).getContext('2d')!
  ctx.drawImage(image, 0, 0, w, h)
  const bytes = ctx.getImageData(0, 0, w, h).data
  const rgb = new Uint8Array(w * h * 3)
  for (let i = 0; i < w * h; i++) {
    rgb[i * 3] = bytes[i * 4]
    rgb[i * 3 + 1] = bytes[i * 4 + 1]
    rgb[i * 3 + 2] = bytes[i * 4 + 2]
  }
  let scan = preset,
    failed = false
  if (!scan) {
    try {
      scan = await analyze(rgb, w, h, signal)
    } catch {
      if (signal.aborted) throw Error('Cancelled')
      scan = { width: w, height: h, mask: new Uint8Array(w * h) }
      failed = true
    }
  }
  return { photo: { image, scan, source, position: placement(scan, bytes) }, failed }
}
const cache = new Map<string, HTMLCanvasElement>()
function cutout(c: Config, yaw: number) {
  const key = code(c) + '/' + yaw
  if (!cache.has(key)) {
    const art = canvas(800, 600),
      ctx = art.getContext('2d')!,
      im = ctx.createImageData(800, 600)
    im.data.set(model(c)(800, 600, yaw, 0.19, 1, c.fabric, c.wood))
    ctx.putImageData(im, 0, 0)
    if (cache.size >= 10) cache.delete(cache.keys().next().value!)
    cache.set(key, art)
  }
  return cache.get(key)!
}
export function stage(
  target: HTMLCanvasElement,
  photo: Photo,
  items: Config[],
  palette: number,
  x: number,
  y: number,
  scale: number,
) {
  const { image, scan, position } = photo
  const ratio = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight))
  const w = (target.width = Math.round(image.naturalWidth * ratio)),
    h = (target.height = Math.round(image.naturalHeight * ratio))
  const ctx = target.getContext('2d')!
  ctx.drawImage(image, 0, 0, w, h)
  const look = palettes[palette]
  const tint = canvas(scan.width, scan.height),
    brush = tint.getContext('2d')!,
    wall = brush.createImageData(scan.width, scan.height)
  for (let i = 0; i < scan.mask.length; i++)
    if (scan.mask[i] === 1) {
      for (let j = 0; j < 3; j++) wall.data[4 * i + j] = look.wall[j]
      wall.data[4 * i + 3] = palette === 2 ? 165 : 94
    }
  brush.putImageData(wall, 0, 0)
  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.drawImage(tint, 0, 0, w, h)
  ctx.restore()
  const cx = w * x,
    cy = h * y
  const multi = items.length > 1
  const unit =
    Math.min((w * position.coverage) / (multi ? 4.7 : 2.85), h * (multi ? 0.42 : 0.56)) * scale
  const rug = canvas(w, h),
    r = rug.getContext('2d')!
  r.beginPath()
  r.ellipse(
    cx,
    cy + unit * 0.18,
    unit * (multi ? 2.02 : 1.32),
    unit * (multi ? 0.49 : 0.34),
    0,
    0,
    Math.PI * 2,
  )
  r.fillStyle = look.rug
  r.fill()
  r.clip()
  r.strokeStyle = 'rgba(68,38,17,.13)'
  for (let i = cy - unit * 0.5; i < cy + unit * 0.76; i += 2) {
    r.beginPath()
    r.moveTo(0, i)
    r.lineTo(w, i)
    r.stroke()
  }
  if (position.confident) {
    for (let i = 0; i < scan.mask.length; i++)
      wall.data[4 * i + 3] = [4, 29].includes(scan.mask[i]) ? 255 : 0
    brush.putImageData(wall, 0, 0)
    r.globalCompositeOperation = 'destination-in'
    r.drawImage(tint, 0, 0, w, h)
  }
  ctx.save()
  ctx.globalAlpha = 0.87
  ctx.drawImage(rug, 0, 0)
  ctx.restore()
  function shadow(X: number, Y: number, rx: number, ry: number, strength: number) {
    ctx.save()
    ctx.translate(X, Y)
    ctx.scale(rx, ry)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, 'rgba(36,19,9,' + strength + ')')
    g.addColorStop(0.55, 'rgba(36,19,8,' + strength * 0.66 + ')')
    g.addColorStop(1, 'rgba(39,20,9,0)')
    ctx.fillStyle = g
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  items.forEach((c, i) => {
    const [a, b, d] = dims(c).map((n) => n / 100)
    const yaw = multi ? [0.04, 0.73, -0.24][i] : -0.29
    const at = cx + (multi ? [0.17, -1.11, 1.21][i] : 0) * unit
    const bottom = cy + (multi ? [-0.05, 0.33, 0.4][i] : 0) * unit
    const size = unit * (1 + 0.065 * i)
    const px = Math.min(800 / (Math.hypot(a, b) * 1.08), (600 / (d + 0.42 * b)) * 0.91)
    const img = cutout(c, yaw)
    shadow(at + size * 0.09, bottom, size * a * 0.92, size * b * 0.24, 0.4)
    shadow(at, bottom, size * a * 0.59, size * b * 0.145, 0.89)
    ctx.save()
    ctx.filter = 'brightness(' + clamp(position.light + 0.03, 0.85, 1.11) + ')'
    ctx.drawImage(
      img,
      at - (400 * size) / px,
      bottom - size * (300 / px + d * 0.47),
      (800 * size) / px,
      (600 * size) / px,
    )
    ctx.restore()
  })
}
