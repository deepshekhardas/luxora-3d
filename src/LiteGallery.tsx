import { useEffect, useMemo, useRef } from 'react'
import { model } from './raster'
import { dims, type Config } from './catalog'
import { project, spots, type View, fovFor } from './walk'

// A software perspective view for devices without a usable WebGL context.
export function LiteGallery({
  items,
  view: v,
  evening,
}: {
  items: Config[]
  view: View
  evening: boolean
}) {
  const el = useRef<HTMLCanvasElement>(null)
  const models = useMemo(() => items.map((c) => model(c)), [items])
  const tiles = useRef(new Map<string, HTMLCanvasElement>())
  useEffect(() => {
    const canvas = el.current!,
      ctx = canvas.getContext('2d')
    if (!ctx) return
    function draw() {
      if (!ctx) return
      const w = (canvas.width = Math.min(1500, canvas.clientWidth || 960)),
        h = (canvas.height = Math.round(
          (w * (canvas.clientHeight || 590)) / (canvas.clientWidth || 960),
        ))
      const d = (h * 0.5) / Math.tan((Math.PI * fovFor(w / h)) / 360)
      const horizon = h * 0.5 - d * Math.tan(v.pitch)
      const grad = ctx.createLinearGradient(0, 0, 0, h)
      grad.addColorStop(0, evening ? '#594437' : '#ebdabc')
      grad.addColorStop(0.55, evening ? '#956543' : '#f1dbbc')
      grad.addColorStop(1, evening ? '#48301e' : '#ad7954')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, w, h)
      for (let x = 0; x < w; x += 2) {
        const angle = v.yaw + Math.atan2(x - w / 2, d)
        const a = Math.sin(angle),
          b = -Math.cos(angle)
        const side = ((a > 0 ? 4.13 : -4.13) - v.x) / a
        const back = ((b > 0 ? 7.17 : -3.58) - v.z) / b
        const len = Math.min(Math.abs(side), Math.abs(back))
        const dist = Math.max(0.04, len * Math.cos(angle - v.yaw))
        const bottom = horizon + (d * v.y) / dist,
          height = (3.5 * d) / dist,
          top = bottom - height
        const coord = side < back ? v.z + b * len : v.x + a * len
        ctx.fillStyle =
          side < back
            ? a > 0
              ? '#966644'
              : evening
                ? '#57465b'
                : '#ffedd0'
            : evening
              ? '#99704d'
              : '#e3c39d'
        ctx.fillRect(x, top, 2.1, height)
        if (
          (side < back && Math.abs(coord % 1) < 0.044) ||
          (side >= back && coord < -2 && Math.abs(coord % 0.12) < 0.052)
        ) {
          ctx.fillStyle = '#674529'
          ctx.fillRect(x, top, 2.1, height)
        }
        if (side >= back && b < 0 && Math.abs(coord) < 1.32) {
          ctx.fillStyle = coord > 0.35 ? '#ac6437' : '#704632'
          ctx.fillRect(x, top + 0.24 * height, 2.1, 0.35 * height)
        }
        if (v.z > 3.75 && b < 0 && Math.abs(v.x + ((3.75 - v.z) * a) / b) > 1.42) {
          ctx.fillStyle = '#543c29'
          ctx.fillRect(x, 0, 2.1, h)
        }
      }
      const list = spots
        .map((s, i) => ({ s, i, ...project(v, s.x, 0, s.z, w, h) }))
        .sort((a, b) => b.depth - a.depth)
      for (const p of list) {
        if (p.depth < 0.22 || p.x < -w || p.x > 2 * w) continue
        const { i, s } = p,
          c = items[i],
          yaw = s.rotation - Math.atan2(v.x - s.x, v.z - s.z)
        const n = Math.round(yaw * 13),
          key = i + '-' + n + '-' + c.fabric + '-' + c.wood + '-' + c.size
        let tile = tiles.current.get(key)
        if (!tile) {
          tile = document.createElement('canvas')
          tile.width = 400
          tile.height = 300
          const p = tile.getContext('2d')!,
            data = p.createImageData(400, 300)
          data.data.set(models[i](400, 300, n / 13, 0.26))
          p.putImageData(data, 0, 0)
          if (tiles.current.size > 34) tiles.current.delete(tiles.current.keys().next().value!)
          tiles.current.set(key, tile)
        }
        const [a, b, cH] = dims(c).map((l) => l / 100),
          k = p.unit / Math.min(400 / (Math.hypot(a, b) * 1.08), (300 / (cH + 0.42 * b)) * 0.91)
        ctx.beginPath()
        ctx.ellipse(p.x, p.y, p.unit * a * 0.55, p.unit * b * 0.13, 0, 0, Math.PI * 2)
        ctx.fillStyle = '#3e241743'
        ctx.fill()
        ctx.drawImage(tile, p.x - k * 200, p.y - k * 150 - cH * p.unit * 0.47, k * 400, k * 300)
      }
    }
    draw()
    window.addEventListener('resize', draw)
    return () => window.removeEventListener('resize', draw)
  }, [v, models, items, evening])
  return <canvas className="lite-gallery" ref={el} aria-label="Software-rendered virtual showroom" />
}
