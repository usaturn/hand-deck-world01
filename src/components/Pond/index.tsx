import { useTexture } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useXRift } from '@xrift/world-components'
import { RepeatWrapping } from 'three'
import { SCENE, TEXTURES } from '../../constants'

const WATER_DRIFT_PER_SECOND = 0.03
const LILY_PAD_COLOR = '#4f9e45'
const LILY_PETAL_COLOR = '#ff9ec7'
const LILY_CENTER_COLOR = '#ffd85e'
const FLOWER_PETALS = 6

interface LilyPadSpec {
  readonly x: number
  readonly z: number
  readonly withFlower: boolean
}

/** 池の中心からの相対位置。楕円の内側に収める。 */
const LILY_PADS: readonly LilyPadSpec[] = [
  { x: -1.4, z: 0.8, withFlower: true },
  { x: 0.7, z: -0.9, withFlower: true },
  { x: 1.9, z: 0.5, withFlower: false },
  { x: -0.5, z: -0.3, withFlower: false },
]

interface LilyFlowerProps {
  readonly position: [number, number, number]
}

/** 睡蓮の花。円錐の花びら 6 枚を放射状に並べる。 */
const LilyFlower: React.FC<LilyFlowerProps> = ({ position }) => {
  return (
    <group position={position}>
      {Array.from({ length: FLOWER_PETALS }, (_, index) => {
        const angle = (index / FLOWER_PETALS) * Math.PI * 2
        return (
          <group key={index} rotation={[0, angle, 0]}>
            <mesh position={[0.2, 0.03, 0]} rotation={[0, 0, -Math.PI / 2 + 0.35]}>
              <coneGeometry args={[0.11, 0.3, 6]} />
              <meshStandardMaterial color={LILY_PETAL_COLOR} />
            </mesh>
          </group>
        )
      })}
      <mesh position={[0, 0.06, 0]}>
        <sphereGeometry args={[0.06, 12, 8]} />
        <meshStandardMaterial
          color={LILY_CENTER_COLOR}
          emissive={LILY_CENTER_COLOR}
          emissiveIntensity={0.25}
        />
      </mesh>
    </group>
  )
}

/**
 * 池。水面は water.png を貼った楕円で、テクスチャをゆっくり流す。
 * 睡蓮は 4 枚置き、2 枚に花を付ける。
 */
export const Pond: React.FC = () => {
  const { baseUrl } = useXRift()
  const water = useTexture(`${baseUrl}${TEXTURES.water}`)

  water.wrapS = water.wrapT = RepeatWrapping
  water.repeat.set(3, 3)

  useFrame((_, delta) => {
    water.offset.y = (water.offset.y + delta * WATER_DRIFT_PER_SECOND) % 1
  })

  const { x, z, rx, rz } = SCENE.pond

  return (
    <group position={[x, 0, z]}>
      <mesh
        position={[0, 0.03, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[rx, rz, 1]}
      >
        <circleGeometry args={[1, 64]} />
        <meshStandardMaterial map={water} transparent opacity={0.85} />
      </mesh>

      {LILY_PADS.map((pad, index) => (
        <group key={index} position={[pad.x, 0.05, pad.z]}>
          <mesh receiveShadow>
            <cylinderGeometry args={[0.35, 0.35, 0.02, 24]} />
            <meshStandardMaterial color={LILY_PAD_COLOR} />
          </mesh>
          {pad.withFlower && <LilyFlower position={[0, 0.02, 0]} />}
        </group>
      ))}
    </group>
  )
}
