export type View = { x: number; z: number; y: number; yaw: number; pitch: number }
export const spots = [
  { x: -1.85, z: -0.18, rotation: 0.87, y: 0.59 },
  { x: 0.16, z: -2.35, rotation: -0.08, y: 0.62 },
  { x: 1.56, z: -0.54, rotation: -0.55, y: 0.32 },
]
export const overview: View = { x: 0.06, y: 1.43, z: 3.18, yaw: 0, pitch: 0.22 }
export const threshold: View = { x: -0.57, y: 1.65, z: 6.6, yaw: 0.11, pitch: 0.105 }
export const bound = (v: number, l: number, h: number) => Math.max(l, Math.min(h, v))
export function aim(index: number, portrait = false): View {
  if (index < 0) return overview
  const p = spots[index],
    x = [-0.83, -0.34, 0.92][index],
    z = [1.36, 0.94, 0.63][index] + (portrait ? 0.24 : 0)
  return {
    x,
    z,
    y: index === 2 ? 0.69 : index === 0 ? 1 : 1.15,
    yaw: Math.atan2(p.x - x, z - p.z),
    pitch: [0.308, 0.192, 0.338][index],
  }
}
export function interpolate(a: View, b: View, n: number): View {
  const u = bound(n, 0, 1),
    t = u * u * (3 - 2 * u)
  const diff = b.yaw - a.yaw
  return {
    x: a.x + (b.x - a.x) * t,
    z: a.z + (b.z - a.z) * t,
    y: a.y + (b.y - a.y) * t,
    pitch: a.pitch + (b.pitch - a.pitch) * t,
    yaw: a.yaw + Math.atan2(Math.sin(diff), Math.cos(diff)) * t,
  }
}
export function arrival(n: number, to: View) {
  const u = bound(n, 0, 1),
    t = u * u * (3 - 2 * u),
    a = interpolate(threshold, to, n)
  return {
    ...a,
    x: a.x + 0.58 * Math.sin(Math.PI * t),
    y: a.y - 0.19 * Math.sin(Math.PI * t),
    yaw: a.yaw - 0.115 * Math.sin(2 * Math.PI * t),
    z: threshold.z + (to.z - threshold.z) * (1 - (1 - u) ** 2.2),
  }
}
export function walk(v: View, forward: number, side: number) {
  const x = bound(v.x + Math.sin(v.yaw) * forward + Math.cos(v.yaw) * side, -3.52, 3.3)
  const z = bound(v.z - Math.cos(v.yaw) * forward + Math.sin(v.yaw) * side, -2.96, 3.25)
  const clear = (X: number, Z: number) =>
    !spots.some(
      (s, i) => Math.hypot((s.x - X) / [0.9, 1.48, 0.64][i], (s.z - Z) / [0.87, 0.9, 0.66][i]) < 1,
    ) && !(X < -2.18 && Z < -1.98)
  const nx = clear(x, v.z) ? x : v.x
  return { ...v, x: nx, z: clear(nx, z) ? z : v.z }
}
export const fovFor = (aspect: number) => bound(55 / Math.min(1, aspect), 49, 70)
export function project(v: View, x: number, y: number, z: number, w: number, h: number) {
  const a = x - v.x,
    b = v.z - z,
    c = y - v.y
  const d = a * Math.sin(v.yaw) + b * Math.cos(v.yaw),
    depth = d * Math.cos(v.pitch) - c * Math.sin(v.pitch)
  const f = (h * 0.5) / Math.tan((fovFor(w / h) * Math.PI) / 360)
  return {
    x: w / 2 + (f * (a * Math.cos(v.yaw) - b * Math.sin(v.yaw))) / Math.max(0.01, depth),
    y: h / 2 - (f * (c * Math.cos(v.pitch) + d * Math.sin(v.pitch))) / Math.max(0.01, depth),
    depth,
    unit: f / Math.max(0.01, depth),
  }
}
