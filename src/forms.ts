import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'
import { dims, type Config } from './catalog.ts'
const pi = Math.PI,
  tau = pi * 2
const pow = (n: number, e: number) => Math.sign(n) * Math.pow(Math.abs(n), e)
type Point = [number, number, number, number?]
export type Layer = 'base' | 'core' | 'cushion' | 'back'
export type Part = { geo: BufferGeometry; surface: 'cloth' | 'wood' | 'welt'; layer: Layer }
export function separate(layer: Layer, amount: number, stool: boolean): [number, number, number] {
  const [y, z] = {
    base: [-0.13, 0],
    core: [0.027, 0],
    cushion: [stool ? 0.39 : 0.35, 0.065],
    back: [0.77, -0.15],
  }[layer]
  return [0, (y - (stool ? 0.13 : 0.31)) * amount, z * amount]
}
// All coordinates are in metres. The same meshes feed the interactive shop and film.
function surface(uSteps: number, vSteps: number, fn: (u: number, v: number) => Point) {
  const pos: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    idx: number[] = []
  const g = new BufferGeometry()
  for (let v = 0; v <= vSteps; v++)
    for (let u = 0; u <= uSteps; u++) {
      const [x, y, z, shade = 1] = fn(u / uSteps, v / vSteps)
      pos.push(x, y, z)
      colors.push(shade, shade, shade)
      uv.push(u / uSteps, v / vSteps)
      if (u && v) {
        const d = v * (uSteps + 1) + u,
          a = d - uSteps - 2,
          b = a + 1,
          c = d - 1
        idx.push(a, c, b, b, c, d)
      }
    }
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new Float32BufferAttribute(colors, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  const normals = g.getAttribute('normal')
  for (let j = 0; j <= vSteps; j++) {
    const a = j * (uSteps + 1),
      b = a + uSteps
    const n = new Vector3()
      .fromBufferAttribute(normals, a)
      .add(new Vector3().fromBufferAttribute(normals, b))
      .normalize()
    normals.setXYZ(a, n.x, n.y, n.z)
    normals.setXYZ(b, n.x, n.y, n.z)
  }
  return g
}
export function sculpt(config: Config, low = false, construction = false): Part[] {
  const [w, d, h] = dims(config).map((n) => n / 100)
  const stool = config.piece === 2,
    sofa = config.piece === 1
  const steps = low ? 64 : 128
  const parts: Part[] = []
  const disc = (
    width: number,
    depth: number,
    zoffset: number,
    lo: number,
    hi: number,
    form: number,
    roll: number,
    wood = false,
    core = false,
  ) => {
    const rim = (u: number, v: number): Point => {
      const a = tau * u,
        b = pi * (v - 0.5),
        k = pow(Math.cos(b), roll)
      const y = (lo + hi) / 2 + ((hi - lo) / 2) * pow(Math.sin(b), roll)
      const x = width * 0.5 * pow(Math.cos(a), form) * k
      const z = depth * 0.5 * pow(Math.sin(a), form) * k
      const shade = wood ? 0.53 + 0.42 * Math.sin(pi * v) : 0.64 + 0.36 * Math.min(1, v * 1.45)
      const tuck =
        !stool && !wood
          ? 0.27 * Math.max(0, -z * 3 + 0.35) * k + 0.13 * Math.pow(Math.abs(x / width) * 2, 5)
          : 0
      return [x, y, z + zoffset, Math.max(0.38, shade - tuck)]
    }
    parts.push({
      geo: surface(steps, low ? 24 : 54, rim),
      surface: wood ? 'wood' : 'cloth',
      layer: core ? 'core' : wood ? 'base' : 'cushion',
    })
    if (!wood) {
      const welt = surface(steps, 8, (u, v) => {
        const [x, y, z] = rim(u, 0.66),
          a = u * tau,
          b = v * tau,
          r = 0.0038
        return [
          x + r * Math.cos(a) * Math.cos(b),
          y + r * Math.sin(b),
          z + r * Math.sin(a) * Math.cos(b),
          0.79,
        ]
      })
      parts.push({ geo: welt, surface: 'welt', layer: 'cushion' })
    }
  }
  disc(
    w * (stool ? 0.78 : 0.86),
    d * (stool ? 0.78 : 0.85),
    0,
    0,
    stool ? 0.048 : 0.079,
    sofa ? 0.42 : 0.85,
    0.13,
    true,
  )
  if (construction)
    disc(
      w * (stool ? 0.69 : 0.64),
      d * 0.62,
      stool ? 0 : d * 0.09,
      0.088,
      0.166,
      sofa ? 0.44 : 0.87,
      0.18,
      true,
      true,
    )
  if (stool) disc(w, d, 0, 0.034, h, 0.94, 0.49)
  else {
    const r = sofa ? 0.119 : 0.104
    disc(w - 2 * r * 1.39, d * 0.8, d * 0.1, 0.069, 0.431, sofa ? 0.44 : 0.7, 0.525)
    const spine = (t: number) => {
      const a = (Math.abs(t) - 0.5) * pi
      const side = Math.sign(t) || 1
      const x =
        side *
        (w / 2 - r) *
        (1 -
          Math.pow(Math.max(0, -Math.sin(a)), sofa ? 5 : 3) -
          0.11 * Math.pow(Math.max(0, Math.sin(a)), 2))
      const z = -(d / 2 - r) * Math.cos(t * pi * 0.85)
      return new Vector3(x, 0, z)
    }
    const curve = (u: number, v: number): Point => {
      const raw = (v - 0.5) * 2,
        end = Math.min(1, (1 - Math.abs(raw)) / 0.115)
      const t = Math.min(1, Math.max(-1, raw / 0.885))
      const base = spine(t)
      const along = spine(t + 0.0001)
        .sub(spine(t - 0.0001))
        .normalize()
      const out = new Vector3(along.z, 0, -along.x)
      const fade = Math.pow(Math.sin((end * pi) / 2), 0.69)
      const rise = h - (sofa ? 0.207 : 0.184) * Math.pow(Math.abs(t), 2.65)
      const bottom = 0.074
      const a = -u * tau
      const offset = r * pow(Math.cos(a), 0.875) * fade
      const q = pow(Math.sin(a), 0.607) * fade
      const f = Math.abs(t)
      const forward = Math.sign(t) * 0.093 * Math.cos((end * pi) / 2)
      const inset = Math.exp(-Math.pow((f - 0.42) / 0.005, 2)) * 0.0016
      const pt = base
        .clone()
        .addScaledVector(out, offset * (1 - inset * 8) + 0.014 * q)
        .addScaledVector(along, forward)
      return [
        pt.x,
        (rise + bottom) / 2 + (q * (rise - bottom)) / 2,
        pt.z,
        0.75 + 0.22 * q - 0.17 * Math.max(0, -Math.cos(a)) * (1 - q) - inset * 75,
      ]
    }
    parts.push({ geo: surface(low ? 32 : 72, low ? 80 : 188, curve), surface: 'cloth', layer: 'back' })
  }
  return parts
}
