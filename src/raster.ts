import { sculpt, separate } from './forms.ts'
import { type Config, dims, woods, fabrics } from './catalog.ts'
// Orthographic software rasterizer for saved-design previews, video and browsers without WebGL.
export function model(c: Config, construction = false) {
  const parts = sculpt(c, true, construction)
  const [w, d, h] = dims(c).map((v) => v / 100)
  return function draw(
    width: number,
    height: number,
    yaw: number,
    tilt: number,
    zoom = 1,
    f = c.fabric,
    wood = c.wood,
    spread = 0,
  ) {
    const scale =
      Math.min(
        width / (Math.hypot(w, d) * 1.08),
        (height / (h + 0.42 * d + spread * (c.piece === 2 ? 0.56 : 1.03))) * 0.91,
      ) * zoom
    const depth = new Float32Array(width * height).fill(-1e8),
      image = new Uint8ClampedArray(width * height * 4)
    const co = Math.cos(yaw),
      si = Math.sin(yaw),
      cp = Math.cos(tilt),
      sp = Math.sin(tilt)
    let seed = 1099
    for (const { geo, surface, layer } of parts) {
      const [, dy, dz] = separate(layer, spread, c.piece === 2)
      const a = geo.getAttribute('position'),
        n = geo.getAttribute('normal'),
        color = geo.getAttribute('color'),
        id = geo.index!.array
      const isWood = surface === 'wood',
        base = parseInt((isWood ? woods[wood] : fabrics[f]).tone.slice(1), 16)
      const R = base >> 16,
        G = (base >> 8) & 255,
        B = base & 255
      const v = new Float32Array(a.count * 4)
      for (let i = 0; i < a.count; i++) {
        const x = a.getX(i),
          y = a.getY(i) - h * 0.47 + dy,
          z = a.getZ(i) + dz,
          z0 = z * co - x * si
        const nx = n.getX(i),
          ny = n.getY(i),
          nz = n.getZ(i)
        const light = Math.max(
          -0.4,
          (nx * co + nz * si) * 0.61 + ny * 0.74 + (nz * co - nx * si) * 0.23,
        )
        v[i * 4] = width / 2 + scale * (x * co + z * si)
        v[i * 4 + 1] = height / 2 - scale * (y * cp - z0 * sp)
        v[i * 4 + 2] = y * sp + z0 * cp
        v[i * 4 + 3] = Math.pow(color.getX(i), 0.67) * (0.86 + 0.41 * light + 0.05 * ny)
      }
      for (let i = 0; i < id.length; i += 3) {
        const A = id[i] * 4,
          J = id[i + 1] * 4,
          K = id[i + 2] * 4
        const ax = v[A],
          ay = v[A + 1],
          bx = v[J],
          by = v[J + 1],
          cx = v[K],
          cy = v[K + 1]
        const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if (Math.abs(den) < 0.00001) continue
        const x1 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
          x2 = Math.min(width - 1, Math.max(ax, bx, cx))
        const y1 = Math.max(0, Math.ceil(Math.min(ay, by, cy))),
          y2 = Math.min(height - 1, Math.max(ay, by, cy))
        for (let y = y1; y <= y2; y++)
          for (let x = x1; x <= x2; x++) {
            const l = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / den,
              m = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / den,
              k = 1 - l - m
            if (l < -0.00001 || m < -0.00001 || k < -0.00001) continue
            const p = y * width + x,
              z = l * v[A + 2] + m * v[J + 2] + k * v[K + 2]
            if (z < depth[p]) continue
            depth[p] = z
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
            const noise =
              (seed / 4294967296 - 0.5) * (isWood ? 0.09 : fabrics[f].type === 'Bouclé' ? 0.21 : 0.12)
            const shade =
              l * v[A + 3] +
              m * v[J + 3] +
              k * v[K + 3] +
              noise +
              (isWood ? 0.063 * Math.sin(1.3 * y + 3 * Math.sin(x * 0.025)) : 0)
            image[4 * p] = R * shade + 3
            image[4 * p + 1] = G * shade + 2
            image[4 * p + 2] = B * shade
            image[4 * p + 3] = 255
          }
      }
    }
    return image
  }
}
