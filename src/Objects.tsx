import { useMemo, useEffect } from 'react'
import { sculpt, separate } from './forms'
import { pattern } from './materials'
import { type Config, dims, woods, fabrics } from './catalog'
import { DoubleSide, Color } from 'three'
function Pool({ width, depth, soft = false }: { width: number; depth: number; soft?: boolean }) {
  return (
    <mesh
      position={[soft ? -0.1 : 0, soft ? 0.002 : 0.004, soft ? -0.08 : 0]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <planeGeometry args={[width * (soft ? 2.4 : 1.44), depth * (soft ? 2.2 : 1.39)]} />
      <meshBasicMaterial
        map={pattern('shadow')}
        color="#361b0a"
        transparent
        opacity={soft ? 0.28 : 0.91}
        depthWrite={false}
      />
    </mesh>
  )
}
export function Piece({
  design: c,
  spread = 0,
  construction = false,
}: {
  design: Config
  spread?: number
  construction?: boolean
}) {
  const parts = useMemo(() => sculpt(c, false, construction), [c.piece, c.size, construction])
  useEffect(
    () => () => {
      for (const part of parts) part.geo.dispose()
    },
    [parts],
  )
  const f = fabrics[c.fabric],
    w = woods[c.wood]
  const size = dims(c)
  return (
    <>
      <group position={separate('base', spread, c.piece === 2)}>
        <Pool width={size[0] / 100} depth={size[1] / 100} soft />
        <Pool width={size[0] / 100} depth={size[1] / 100} />
      </group>
      {parts.map(({ geo, surface, layer }, i) => {
        const wood = surface === 'wood',
          t = pattern(wood ? 'wood' : f.type)
        return (
          <mesh
            key={i}
            position={separate(layer, spread, c.piece === 2)}
            geometry={geo}
            castShadow
            receiveShadow
          >
            <meshPhysicalMaterial
              color={new Color(wood ? w.tone : f.tone).multiplyScalar(1.26)}
              map={t}
              vertexColors
              side={DoubleSide}
              roughness={wood ? 0.44 : 0.91}
              bumpMap={t}
              bumpScale={wood ? 0.0008 : f.type === 'Bouclé' ? 0.0028 : 0.0014}
              sheen={wood ? 0 : f.type === 'Velvet' ? 0.56 : 0.22}
              sheenColor={f.tone}
              sheenRoughness={0.7}
            />
          </mesh>
        )
      })}
    </>
  )
}
export function Box({
  pos,
  dim,
  col,
  tex,
}: {
  pos: [number, number, number]
  dim: [number, number, number]
  col: string
  tex?: string
}) {
  return (
    <mesh receiveShadow castShadow position={pos}>
      <boxGeometry args={dim} />
      <meshStandardMaterial color={col} map={tex ? pattern(tex) : null} />
    </mesh>
  )
}
export function Interior({ evening }: { evening: boolean }) {
  const wall = evening ? '#9b795e' : '#e5d6ba'
  return (
    <group>
      <Box
        pos={[0, -0.055, 0]}
        dim={[10, 0.08, 10]}
        col={evening ? '#aa8259' : '#e5c294'}
        tex="floor"
      />
      <Box
        pos={[0, -0.008, 0]}
        dim={[3.2, 0.016, 2.13]}
        col={evening ? '#dac7b0' : '#f7f0e4'}
        tex="Linen"
      />
      <Box pos={[0, 1.6, -1.39]} dim={[10, 3.24, 0.06]} col={wall} />
      <Box pos={[0, 0.04, -1.35]} dim={[10, 0.08, 0.04]} col={wall} />
      {Array.from({ length: 39 }, (_, i) => (
        <Box
          key={i}
          pos={[-2.48 + 0.033 * i, 1.5, -1.3]}
          dim={[0.024, 3, 0.056]}
          col="#875c3e"
          tex="wood"
        />
      ))}
      <group position={[0.26, 1.42, -1.32]}>
        <Box pos={[0, 0, 0]} dim={[1.04, 1.08, 0.045]} col="#5c402f" />
        <Box pos={[0, 0, 0.026]} dim={[1.015, 1.055, 0.024]} col="#e3ccb1" />
        <mesh position={[-0.09, 0.07, 0.039]}>
          <circleGeometry args={[0.33, 72]} />
          <meshStandardMaterial color="#93452a" />
        </mesh>
        <Box pos={[0.14, -0.19, 0.045]} dim={[0.44, 0.32, 0.009]} col="#524032" />
      </group>
      <group position={[-1.38, 0, -0.5]}>
        <mesh castShadow position={[0, 0.022, 0]}>
          <cylinderGeometry args={[0.16, 0.17, 0.048, 44]} />
          <meshStandardMaterial color="#37291f" />
        </mesh>
        <mesh castShadow position={[0, 0.77, 0]}>
          <cylinderGeometry args={[0.013, 0.013, 1.55, 24]} />
          <meshStandardMaterial color="#866339" metalness={0.55} />
        </mesh>
        <mesh castShadow position={[0, 1.5, 0]}>
          <sphereGeometry args={[0.248, 64, 24, 0, Math.PI * 2, 0, 1.54]} />
          <meshStandardMaterial color="#e6be85" side={DoubleSide} />
        </mesh>
        <mesh position={[0, 1.44, 0]}>
          <sphereGeometry args={[0.079, 24, 16]} />
          <meshBasicMaterial color="#fff2cd" />
        </mesh>
        <pointLight
          position={[0, 1.37, 0.04]}
          intensity={evening ? 2 : 0.32}
          color="#ffcd82"
          distance={3}
        />
      </group>
      <group position={[1.43, 0, -0.14]}>
        <mesh castShadow position={[0, 0.224, 0]}>
          <cylinderGeometry args={[0.113, 0.19, 0.43, 56]} />
          <meshStandardMaterial color="#765338" map={pattern('wood')} />
        </mesh>
        <mesh castShadow position={[0, 0.456, 0]}>
          <cylinderGeometry args={[0.31, 0.31, 0.055, 72]} />
          <meshStandardMaterial color="#544330" />
        </mesh>
        <mesh position={[0, 0.61, 0]} scale={[1, 1.27, 1]} castShadow>
          <sphereGeometry args={[0.117, 48, 36]} />
          <meshStandardMaterial color="#ad8d65" />
        </mesh>
        <mesh position={[0, 0.76, 0]}>
          <cylinderGeometry args={[0.041, 0.064, 0.095, 44]} />
          <meshStandardMaterial color="#967c60" />
        </mesh>
      </group>
    </group>
  )
}
