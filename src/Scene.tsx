import { Canvas, useThree } from '@react-three/fiber'
import {
  Component,
  useLayoutEffect,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { PCFShadowMap, NoToneMapping } from 'three'
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  Move,
  Rotate3D,
  ImagePlus,
  Sun,
  Moon,
  X,
} from 'lucide-react'
import { dims, pieces, type Config } from './catalog'
import { useShop } from './store'
import { Interior, Piece } from './Objects'
import { model } from './raster'
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const start = { yaw: -0.52, pitch: 0.27, zoom: 1, x: 0, z: 0 }
type Pose = typeof start
function Camera({
  design,
  pose,
  room,
  photo,
  spread,
}: {
  design: Config
  pose: Pose
  room: boolean
  photo: boolean
  spread: number
}) {
  const { camera, size, invalidate } = useThree()
  useLayoutEffect(() => {
    const [w, d, h] = dims(design).map((n) => n / 100)
    const aspect = size.width / Math.max(size.height, 1)
    const distance =
      room && !photo
        ? Math.max(3.85, 6.55 / aspect)
        : Math.max(
            (h + d * 0.51 + spread * (design.piece === 2 ? 0.72 : 1.17)) * 2.05,
            (Math.hypot(w, d) * 2.19) / aspect,
          )
    const y = room && !photo ? 0.61 : h * 0.47
    const pitch = room && !photo ? 0.13 : pose.pitch
    const r = distance / pose.zoom
    camera.position.set(0, y + r * Math.sin(pitch), r * Math.cos(pitch))
    camera.lookAt(0, y, 0)
    camera.updateProjectionMatrix()
    invalidate()
  }, [design, pose, size, room, photo, camera, invalidate, spread])
  return null
}
export function Preview({
  design,
  pose = start,
  spread = 0,
  construction = false,
}: {
  design: Config
  pose?: Pose
  spread?: number
  construction?: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const geometry = useMemo(
    () => model(design, construction),
    [design.piece, design.size, construction],
  )
  useEffect(() => {
    const el = ref.current!,
      ctx = el.getContext('2d')
    if (!ctx || !ctx.createImageData) return
    const w = el.clientWidth > 360 ? 768 : 300,
      h = w * 0.75
    el.width = w
    el.height = h
    const img = ctx.createImageData(w, h)
    img.data.set(geometry(w, h, pose.yaw, pose.pitch, pose.zoom, design.fabric, design.wood, spread))
    ctx.putImageData(img, 0, 0)
  }, [geometry, design, pose, spread])
  return (
    <canvas ref={ref} className="rendered" aria-label={pieces[design.piece].title + ' preview'} />
  )
}
export class SafeWebGL extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
export function Scene({
  design,
  room,
  layers = false,
}: {
  design: Config
  room: boolean
  layers?: boolean
}) {
  const [spread, expandParts] = useState(0)
  const animation = useRef(0)
  function animate(goal: number) {
    cancelAnimationFrame(animation.current)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      expandParts(goal)
      return
    }
    const at = performance.now()
    function step(now: number) {
      const t = Math.min(1, Math.max(0, (now - at) / 1100))
      expandParts(spread + (goal - spread) * t * t * (3 - 2 * t))
      if (t < 1) animation.current = requestAnimationFrame(step)
    }
    animation.current = requestAnimationFrame(step)
  }
  useEffect(() => {
    if (layers) animate(1)
    return () => cancelAnimationFrame(animation.current)
  }, [layers])
  const [pose, set] = useState({ ...start, ...(room ? { yaw: -0.21 } : {}) })
  const [mode, modeSet] = useState(room ? 'move' : 'orbit'),
    [dark, nights] = useState(false),
    [full, expand] = useState(false)
  const { roomPhoto, setRoomPhoto: photo } = useShop()
  const src = room ? roomPhoto : ''
  const [error, warn] = useState(''),
    [lite, fallback] = useState(() => typeof WebGL2RenderingContext === 'undefined')
  const uploader = useRef<HTMLInputElement>(null)
  const drag = useRef<{ x: number; y: number; p: Pose } | null>(null)
  const wide = dims(design)[0] / 100
  const setPose = (d: Partial<Pose>) =>
    set((s) => {
      const next = { ...s, ...d }
      next.zoom = clamp(next.zoom, 0.48, room ? 2.1 : 1.95)
      next.pitch = clamp(next.pitch, 0.035, 1.21)
      next.x = clamp(next.x, -1, 1)
      next.z = clamp(next.z, -1, 1)
      return next
    })
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') expand(false)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  function shift(x: number, y: number, base = pose) {
    if (mode === 'move') setPose({ x: base.x + x * 1.9, z: base.z + y * 2.3 })
    else setPose({ yaw: base.yaw + x * 5.6, pitch: base.pitch + y * 1.74 })
  }
  const liteView = (
    <div
      className="lite-view"
      style={{
        transform:
          room && !src ? 'translate(' + pose.x * 30 + '%,' + pose.z * 24 + '%) scale(.67)' : 'none',
      }}
    >
      {' '}
      <Preview design={design} pose={pose} spread={spread} construction={layers} />
    </div>
  )
  return (
    <div
      className={
        'scene' +
        (layers ? ' construction' : '') +
        (full ? ' full' : '') +
        (room ? ' room' : '') +
        (dark ? ' dusk' : '')
      }
    >
      {src && (
        <img
          className="own-room"
          src={src}
          alt="Room selected on this device"
          onError={() => {
            warn('This file could not be opened.')
            photo('')
          }}
        />
      )}
      <div
        className="view-space"
        style={
          src
            ? { transform: 'translate(' + pose.x * 44 + '%,' + pose.z * 38 + '%) scale(.65)' }
            : undefined
        }
      >
        {lite ? (
          liteView
        ) : (
          <SafeWebGL fallback={liteView}>
            <Canvas
              frameloop="demand"
              dpr={[1, 1.7]}
              shadows={{ type: PCFShadowMap }}
              gl={{
                alpha: true,
                antialias: true,
                powerPreference: 'high-performance',
                toneMapping: NoToneMapping,
              }}
              camera={{ fov: 32, near: 0.04, far: 35 }}
              onCreated={({ gl }) =>
                gl.domElement.addEventListener('webglcontextlost', () => fallback(true))
              }
            >
              <Camera design={design} pose={pose} room={room} photo={!!src} spread={spread} />
              <hemisphereLight args={[dark ? '#ffe1b2' : '#fff6ed', '#ae9275', dark ? 0.79 : 1.72]} />
              <directionalLight
                position={[3.5, 4.7, 2]}
                intensity={dark ? 0.66 : 2.12}
                color={dark ? '#ffca8e' : '#fff4eb'}
                castShadow
                shadow-mapSize={[1024, 1024]}
                shadow-camera-left={-2.3}
                shadow-camera-right={2.3}
                shadow-camera-top={2.3}
                shadow-camera-bottom={-2.3}
                shadow-normalBias={0.0028}
                shadow-bias={-0.00015}
                shadow-radius={3}
              />
              <directionalLight
                position={[-2, 2, -3]}
                intensity={dark ? 0.46 : 1.06}
                color="#ffeddb"
              />
              {room && !src && <Interior evening={dark} />}
              <group
                rotation={[0, pose.yaw, 0]}
                position={
                  room && !src
                    ? [pose.x * Math.max(0.07, 1.08 - wide * 0.5), 0, pose.z * 0.47]
                    : [0, 0, 0]
                }
              >
                <Piece design={design} spread={spread} construction={layers} />
              </group>
            </Canvas>
          </SafeWebGL>
        )}
      </div>
      <div
        className="grip"
        tabIndex={0}
        role="group"
        aria-label={
          '3D ' +
          pieces[design.piece].name +
          '. Use arrow keys to ' +
          (mode === 'move' ? 'move' : 'rotate') +
          ', plus or minus to zoom.'
        }
        onPointerDown={(e) => {
          if (e.button === 0) {
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { x: e.clientX, y: e.clientY, p: pose }
          }
        }}
        onPointerMove={(e) => {
          const g = drag.current
          if (!g) return
          shift(
            (e.clientX - g.x) / e.currentTarget.clientWidth,
            (e.clientY - g.y) / e.currentTarget.clientHeight,
            g.p,
          )
        }}
        onLostPointerCapture={() => {
          drag.current = null
        }}
        onKeyDown={(e) => {
          const actions: Record<string, () => void> = {
            ArrowLeft: () => shift(-0.057, 0),
            ArrowRight: () => shift(0.057, 0),
            ArrowDown: () => shift(0, 0.065),
            ArrowUp: () => shift(0, -0.065),
            '+': () => setPose({ zoom: pose.zoom + 0.11 }),
            '=': () => setPose({ zoom: pose.zoom + 0.11 }),
            '-': () => setPose({ zoom: pose.zoom - 0.11 }),
            Home: () => set(start),
          }
          if (actions[e.key]) {
            e.preventDefault()
            actions[e.key]()
          }
        }}
      />
      <div className="scene-top">
        <span>
          {layers
            ? 'Exploded view'
            : src
              ? 'Your room · visual estimate'
              : room && !lite
                ? 'Studio apartment'
                : lite
                  ? '360° · Lite'
                  : '360° Studio'}
        </span>
        <button
          title={full ? 'Exit full view' : 'Full view'}
          aria-label={full ? 'Exit full view' : 'Full view'}
          onClick={() => expand(!full)}
        >
          {full ? <Minimize2 /> : <Maximize2 />}
        </button>
      </div>
      <div className="scene-tools">
        {layers ? (
          <div className="layer-slider">
            <button onClick={() => animate(0)}>Together</button>
            <input
              aria-label="Layer separation"
              type="range"
              min={0}
              max={100}
              value={Math.round(spread * 100)}
              onChange={(e) => {
                cancelAnimationFrame(animation.current)
                expandParts(+e.target.value / 100)
              }}
            />
            <button onClick={() => animate(1)}>Apart</button>
          </div>
        ) : (
          <small>{error || (mode === 'move' ? 'Drag to place' : 'Drag to rotate')}</small>
        )}
        <div className="toolstrip">
          {room && (
            <>
              <button onClick={() => modeSet(mode === 'move' ? 'orbit' : 'move')}>
                {mode === 'move' ? (
                  <>
                    <Rotate3D />
                    Rotate
                  </>
                ) : (
                  <>
                    <Move />
                    Move
                  </>
                )}
              </button>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                ref={uploader}
                hidden
                aria-label="Choose room photo"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (!file) return
                  if (file.size > 12e6 || !/^image\/(jpeg|png|webp)$/.test(file.type)) {
                    warn('Choose a JPG, PNG or WebP under 12 MB.')
                    return
                  }
                  warn('')
                  photo(URL.createObjectURL(file))
                  set(start)
                  modeSet('move')
                }}
              />
              <button
                title={src ? 'Remove photo' : 'Choose room photo'}
                onClick={() => (src ? photo('') : uploader.current?.click())}
              >
                {src ? (
                  <>
                    <X />
                    Photo
                  </>
                ) : (
                  <>
                    <ImagePlus />
                    Photo
                  </>
                )}
              </button>
              {!lite && (
                <button
                  aria-label="Switch lighting"
                  title="Switch lighting"
                  onClick={() => nights(!dark)}
                >
                  {dark ? <Sun /> : <Moon />}
                </button>
              )}
            </>
          )}
          {!room && (
            <>
              <button aria-label="Rotate left" onClick={() => shift(-0.12, 0)}>
                <ChevronLeft />
              </button>
              <button aria-label="Rotate right" onClick={() => shift(0.12, 0)}>
                <ChevronRight />
              </button>
            </>
          )}
          <button aria-label="Zoom out" onClick={() => setPose({ zoom: pose.zoom - 0.14 })}>
            <Minus />
          </button>
          <button aria-label="Zoom in" onClick={() => setPose({ zoom: pose.zoom + 0.14 })}>
            <Plus />
          </button>
          <button aria-label="Reset camera" onClick={() => set(start)}>
            <RotateCcw />
          </button>
        </div>
      </div>
    </div>
  )
}
