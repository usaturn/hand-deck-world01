import { useTexture } from '@react-three/drei'
import { CylinderCollider, RigidBody } from '@react-three/rapier'
import { useXRift } from '@xrift/world-components'
import { DoubleSide } from 'three'
import { SCENE, TEXTURES } from '../../constants'

const ARCH_RED = '#d92b3a'
const PILLAR_RADIUS = 0.18
const ARCH_HEIGHT = 3.2
const ARCH_RADIUS = 1.6

/** アーチの内側にぶら下げるハートの位置（アーチ中心からの相対座標）。 */
const HEARTS: readonly { readonly x: number; readonly y: number }[] = [
  { x: -1.05, y: 2.55 },
  { x: 0, y: 2.95 },
  { x: 1.05, y: 2.55 },
]

interface HeartProps {
  readonly x: number
  readonly y: number
}

/** 球 2 個と下向きの円錐 1 個で作るハート。アーチから糸で吊るす。 */
const Heart: React.FC<HeartProps> = ({ x, y }) => {
  const archTop = ARCH_HEIGHT + Math.sqrt(ARCH_RADIUS ** 2 - x ** 2)
  const heartTop = y + 0.26
  const cordHeight = Math.max(archTop - heartTop, 0.1)

  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, heartTop + cordHeight / 2, 0]}>
        <cylinderGeometry args={[0.012, 0.012, cordHeight, 6]} />
        <meshStandardMaterial color="#8a1f2b" />
      </mesh>

      <group position={[0, y, 0]}>
        <mesh position={[-0.13, 0.08, 0]}>
          <sphereGeometry args={[0.18, 16, 12]} />
          <meshStandardMaterial color={ARCH_RED} />
        </mesh>
        <mesh position={[0.13, 0.08, 0]}>
          <sphereGeometry args={[0.18, 16, 12]} />
          <meshStandardMaterial color={ARCH_RED} />
        </mesh>
        <mesh position={[0, -0.15, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.28, 0.5, 16]} />
          <meshStandardMaterial color={ARCH_RED} />
        </mesh>
      </group>
    </group>
  )
}

/**
 * ハートのアーチ。赤い柱 2 本と半円のアーチ、内側に吊るした 3 個のハート、
 * 上部の WONDERLAND の看板で構成する。
 */
export const HeartArch: React.FC = () => {
  const { baseUrl } = useXRift()
  const sign = useTexture(`${baseUrl}${TEXTURES.wonderlandSign}`)

  return (
    <group position={[SCENE.arch.x, 0, SCENE.arch.z]}>
      {[-ARCH_RADIUS, ARCH_RADIUS].map((x) => (
        <mesh key={x} position={[x, ARCH_HEIGHT / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[PILLAR_RADIUS, PILLAR_RADIUS, ARCH_HEIGHT, 20]} />
          <meshStandardMaterial color={ARCH_RED} />
        </mesh>
      ))}
      <RigidBody type="fixed" colliders={false}>
        {[-ARCH_RADIUS, ARCH_RADIUS].map((x) => (
          <CylinderCollider
            key={x}
            args={[ARCH_HEIGHT / 2, PILLAR_RADIUS]}
            position={[x, ARCH_HEIGHT / 2, 0]}
          />
        ))}
      </RigidBody>

      <mesh position={[0, ARCH_HEIGHT, 0]} castShadow>
        <torusGeometry args={[ARCH_RADIUS, PILLAR_RADIUS, 16, 64, Math.PI]} />
        <meshStandardMaterial color={ARCH_RED} />
      </mesh>

      {HEARTS.map((heart) => (
        <Heart key={heart.x} x={heart.x} y={heart.y} />
      ))}

      <mesh position={[0, 4.2, 0.4]}>
        <planeGeometry args={[3, 1.5]} />
        <meshStandardMaterial map={sign} side={DoubleSide} />
      </mesh>
    </group>
  )
}
