import { useTexture } from '@react-three/drei'
import { RigidBody } from '@react-three/rapier'
import { useXRift } from '@xrift/world-components'
import { RepeatWrapping } from 'three'
import { TEXTURES, WORLD } from '../../constants'

interface HedgeWall {
  readonly position: [number, number, number]
  readonly size: [number, number, number]
}

/** ワールドの四辺を囲む生け垣。各辺に固定のコライダーを付ける。 */
export const Hedges: React.FC = () => {
  const { baseUrl } = useXRift()
  const hedge = useTexture(`${baseUrl}${TEXTURES.hedge}`)

  hedge.wrapS = hedge.wrapT = RepeatWrapping
  hedge.repeat.set(12, 1)

  const half = WORLD.size / 2
  const y = WORLD.hedgeHeight / 2
  const walls: readonly HedgeWall[] = [
    { position: [half, y, 0], size: [WORLD.hedgeThickness, WORLD.hedgeHeight, WORLD.size] },
    { position: [-half, y, 0], size: [WORLD.hedgeThickness, WORLD.hedgeHeight, WORLD.size] },
    { position: [0, y, half], size: [WORLD.size, WORLD.hedgeHeight, WORLD.hedgeThickness] },
    { position: [0, y, -half], size: [WORLD.size, WORLD.hedgeHeight, WORLD.hedgeThickness] },
  ]

  return (
    <>
      {walls.map((wall, index) => (
        <RigidBody key={index} type="fixed" colliders="cuboid" restitution={0} friction={0}>
          <mesh position={wall.position} castShadow receiveShadow>
            <boxGeometry args={wall.size} />
            <meshStandardMaterial map={hedge} />
          </mesh>
        </RigidBody>
      ))}
    </>
  )
}
