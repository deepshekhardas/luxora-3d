import { memo, useEffect, useLayoutEffect, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { DoubleSide, PCFShadowMap, NoToneMapping } from 'three'
import { Box, Piece } from './Objects'
import { SafeWebGL } from './Scene'
import { spots, fovFor, type View } from './walk'
import { type Config } from './catalog'
import { LiteGallery } from './LiteGallery'
import { pattern } from './materials'
function Lens({ view }: { view: View }) {
  const { camera, size, invalidate } = useThree()
  useLayoutEffect(() => {
    camera.position.set(view.x, view.y, view.z)
    camera.rotation.set(-view.pitch, -view.yaw, 0, 'YXZ')
    if ('fov' in camera) camera.fov = fovFor(size.width / size.height)
    camera.updateProjectionMatrix()
    invalidate()
  }, [view, size, camera, invalidate])
  return null
}
function Pendants() {
  return (
    <group position={[-2.7, 0, -2.38]}>
      {[1.48, 2.12, 1.77].map((y, i) => (
        <group key={i} position={[i * 0.235, 0, i === 1 ? 0.27 : 0]}>
          <mesh position={[0, (3.6 + y) / 2, 0]}>
            <cylinderGeometry args={[0.007, 0.007, 3.6 - y, 12]} />
            <meshStandardMaterial color="#543b21" />
          </mesh>
          <mesh position={[0, y, 0]}>
            <sphereGeometry args={[0.15 + i * 0.022, 36, 24]} />
            <meshBasicMaterial color="#ffedc6" />
          </mesh>
          <mesh position={[0, y + 0.094, 0]}>
            <sphereGeometry args={[0.183 + i * 0.018, 36, 24, 0, Math.PI * 2, 0, 1.45]} />
            <meshStandardMaterial
              side={DoubleSide}
              metalness={0.32}
              roughness={0.44}
              color="#b38e54"
            />
          </mesh>
        </group>
      ))}
      <pointLight color="#ffbc79" position={[0, 1.42, 0]} intensity={3.2} distance={3.9} />
    </group>
  )
}
function Windows({ evening }: { evening: boolean }) {
  return (
    <>
      <mesh position={[-10, 3, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[36, 22]} />
        <meshBasicMaterial color={evening ? '#785455' : '#f6debd'} />
      </mesh>
      {Array.from({ length: 22 }, (_, i) => {
        const h = 1.5 + 1.65 * Math.sin(i * 17.3) + (i % 3) * 0.35
        return (
          <group key={i} position={[-7.6 - (i % 3) * 0.48, h / 2 - 1, (i - 11) * 0.83]}>
            <mesh>
              <boxGeometry args={[0.91, h + 2, 0.8]} />
              <meshBasicMaterial
                color={
                  evening
                    ? ['#3e3941', '#463741', '#554549'][i % 3]
                    : ['#dbc7b1', '#c8b49d', '#e7cdb2'][i % 3]
                }
              />
            </mesh>
            {evening && (
              <mesh position={[0.46, h / 2 + 0.48, 0.1]}>
                <boxGeometry args={[0.01, 0.1, 0.37]} />
                <meshBasicMaterial color="#f9c284" />
              </mesh>
            )}
          </group>
        )
      })}
      {Array.from({ length: 7 }, (_, i) => (
        <Box key={i} pos={[-4.1, 1.75, -3.6 + 1.24 * i]} dim={[0.09, 3.55, 0.055]} col="#493a32" />
      ))}
      <Box pos={[-4.13, 0.09, 0]} dim={[0.16, 0.16, 8.2]} col="#493a32" />
      <Box pos={[-4.13, 3.33, 0]} dim={[0.17, 0.19, 8.2]} col="#493a32" />
      {[-3.04, 3.15].map((z) => (
        <group key={z} position={[-3.83, 1.75, z]}>
          {Array.from({ length: 10 }, (_, i) => (
            <mesh
              key={i}
              position={[0.047 * Math.sin(i), 0, (i - 5) * 0.123]}
              scale={[0.082, 1.76, 0.105]}
            >
              <cylinderGeometry args={[1, 1.24, 2, 12]} />
              <meshStandardMaterial color="#f5ebd8" />
            </mesh>
          ))}
        </group>
      ))}
    </>
  )
}
function Shelves() {
  return (
    <group position={[3.89, 0, -0.58]}>
      <Box pos={[0.28, 1.7, 0]} dim={[0.12, 3.5, 6.4]} tex="wood" col="#885537" />
      {[-2.64, -1.25, 0.22, 1.7, 3.13].map((z) => (
        <Box key={z} pos={[0, 1.65, z]} dim={[0.51, 3.4, 0.06]} tex="wood" col="#86583a" />
      ))}
      {[0.4, 1.05, 1.7, 2.35, 3].map((y, i) => (
        <group key={i} position={[0, y, 0.22]}>
          <Box pos={[0, 0, 0]} dim={[0.53, 0.054, 5.81]} col="#8f6240" tex="wood" />
          <mesh position={[-0.25, -0.03, 0]}>
            <boxGeometry args={[0.02, 0.012, 5.75]} />
            <meshBasicMaterial color="#ffe3ac" />
          </mesh>
          {i < 4 &&
            [-2.18, -0.73, 0.73, 2.18].map((z, k) =>
              (i + k) % 2 ? (
                <group key={z}>
                  {[0, 1, 2].map((j) => (
                    <Box
                      key={j}
                      pos={[-0.04, 0.06 + 0.073 * j, z + j * 0.02]}
                      dim={[0.29, 0.07, 0.46 - j * 0.034]}
                      col={['#b38662', '#f4e0ba', '#56382e'][j]}
                    />
                  ))}
                </group>
              ) : (
                <group key={z}>
                  <mesh position={[-0.02, 0.2, z]} scale={[1, 1.13, 1]}>
                    <sphereGeometry args={[0.153, 24, 20]} />
                    <meshStandardMaterial color={k === 1 ? '#5e4033' : '#c79970'} />
                  </mesh>
                  <mesh position={[-0.02, 0.36, z]}>
                    <cylinderGeometry args={[0.069, 0.06, 0.167, 24]} />
                    <meshStandardMaterial color="#ae8763" />
                  </mesh>
                </group>
              ),
            )}
        </group>
      ))}
      <pointLight position={[-0.88, 2.17, 0.7]} intensity={2.1} color="#ffb763" distance={4} />
    </group>
  )
}
const Apartment = memo(function Apartment({ items, evening }: { items: Config[]; evening: boolean }) {
  const stone = evening ? '#b99476' : '#efdebf'
  return (
    <>
      <color attach="background" args={[evening ? '#65464c' : '#f3dec1']} />
      <hemisphereLight args={[evening ? '#c5a196' : '#fff0dd', '#a2765b', evening ? 0.96 : 1.44]} />
      <directionalLight
        castShadow
        position={[-4.7, 3.5, 1.42]}
        intensity={evening ? 0.38 : 2.55}
        color="#ffe5bc"
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-4.6}
        shadow-camera-right={4.6}
        shadow-camera-top={4.1}
        shadow-camera-bottom={-4.1}
        shadow-bias={-0.00035}
        shadow-normalBias={0.006}
      />
      <directionalLight position={[1, 3, 3.5]} intensity={evening ? 0.31 : 0.62} color="#fff6e8" />
      <pointLight
        position={[0.6, 2.8, -1.95]}
        intensity={evening ? 5 : 1.5}
        color="#ffce94"
        distance={6}
      />
      <Box pos={[0, -0.065, 1.85]} dim={[8.4, 0.09, 11.4]} col="#dfb88a" tex="floor" />
      <mesh scale={[3, 1, 1.98]} position={[0, -0.012, -1.12]} receiveShadow>
        <cylinderGeometry args={[1, 1, 0.018, 100]} />
        <meshStandardMaterial color="#e1cfb1" map={pattern('Linen')} />
      </mesh>
      <Box pos={[0, 1.76, -3.6]} dim={[8.4, 3.6, 0.11]} col={stone} />
      <Box pos={[0, 3.58, 1.65]} dim={[8.5, 0.12, 11.1]} col={stone} />
      <Box pos={[4.24, 1.78, 1.7]} dim={[0.15, 3.62, 11]} col={stone} />
      <Box pos={[0, 1.78, 7.2]} dim={[8.45, 3.64, 0.14]} col="#695040" />
      <Box pos={[-4.2, 1.76, 5.23]} dim={[0.18, 3.6, 3.6]} col="#af8967" />
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box pos={[s * 2.86, 1.73, 3.79]} dim={[2.91, 3.59, 0.21]} col="#885837" tex="wood" />
          <Box pos={[s * 1.49, 1.75, 3.79]} dim={[0.17, 3.52, 0.27]} col="#433124" />
          <Box pos={[s * 1.41, 1.75, 3.77]} dim={[0.017, 3.5, 0.26]} col="#cba260" />
          <Box pos={[s * 3.13, 1.75, 5.69]} dim={[0.12, 3.5, 3.8]} col="#9b6744" tex="wood" />
        </group>
      ))}
      <Box pos={[0, 3.22, 3.78]} dim={[3.35, 0.61, 0.23]} col="#62442c" />
      <Windows evening={evening} />
      <Pendants />
      <Shelves />
      {Array.from({ length: 24 }, (_, i) => (
        <Box
          key={i}
          pos={[-3.93 + i * 0.078, 1.73, -3.48]}
          dim={[0.053, 3.58, 0.124]}
          col="#9f6d46"
          tex="wood"
        />
      ))}
      <group position={[0.16, 1.91, -3.476]}>
        <Box pos={[0, 0, 0]} dim={[2.5, 1.46, 0.06]} col="#65462d" />
        <Box pos={[0, 0, 0.04]} dim={[2.435, 1.395, 0.045]} col="#f3dabc" />
        <mesh position={[0.54, 0.09, 0.068]}>
          <circleGeometry args={[0.43, 72]} />
          <meshStandardMaterial color="#ad542d" />
        </mesh>
        <Box pos={[-0.42, -0.17, 0.07]} dim={[1.26, 0.48, 0.012]} col="#76523a" />
        <Box pos={[0.36, -0.39, 0.086]} dim={[1.4, 0.103, 0.008]} col="#44352b" />
      </group>
      {items.map((c, i) => (
        <group key={i} position={[spots[i].x, 0, spots[i].z]} rotation={[0, spots[i].rotation, 0]}>
          <Piece design={c} />
        </group>
      ))}
    </>
  )
})
export function Gallery({ items, view, evening }: { items: Config[]; view: View; evening: boolean }) {
  const [lite, fallback] = useState(() => typeof WebGL2RenderingContext === 'undefined')
  const low = <LiteGallery items={items} view={view} evening={evening} />
  useEffect(() => {
    try {
      if (!document.createElement('canvas').getContext('webgl2')) fallback(true)
    } catch {
      fallback(true)
    }
  }, [])
  return lite ? (
    low
  ) : (
    <SafeWebGL fallback={low}>
      <Canvas
        frameloop="demand"
        dpr={[1, 1.45]}
        camera={{ near: 0.055, far: 48, fov: 55 }}
        shadows={{ type: PCFShadowMap }}
        gl={{ antialias: true, toneMapping: NoToneMapping }}
        onCreated={({ gl }) =>
          gl.domElement.addEventListener('webglcontextlost', () => fallback(true))
        }
      >
        <Lens view={view} />
        <Apartment items={items} evening={evening} />
      </Canvas>
    </SafeWebGL>
  )
}
