import { useTexture } from '@react-three/drei'
import { RigidBody } from '@react-three/rapier'
import { useXRift } from '@xrift/world-components'
import { RepeatWrapping } from 'three'
import { SCENE, TEXTURES, WORLD } from '../../constants'

/**
 * ワールドの床と、テーブルへ向かうチェッカーの小道。
 * 床のコライダーは 1 つにまとめ、小道は見た目だけを重ねる。
 */
export const Ground: React.FC = () => {
  const { baseUrl } = useXRift()
  const [lawn, checker] = useTexture([
    `${baseUrl}${TEXTURES.lawn}`,
    `${baseUrl}${TEXTURES.checker}`,
  ])

  lawn.wrapS = lawn.wrapT = RepeatWrapping
  lawn.repeat.set(8, 8)
  checker.wrapS = checker.wrapT = RepeatWrapping
  checker.repeat.set(3, 14)

  const pathLength = SCENE.path.toZ - SCENE.path.fromZ
  const pathCenterZ = (SCENE.path.fromZ + SCENE.path.toZ) / 2

  return (
    <>
      <RigidBody type="fixed" colliders="cuboid" restitution={0} friction={0}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <planeGeometry args={[WORLD.size, WORLD.size]} />
          <meshStandardMaterial map={lawn} />
        </mesh>
      </RigidBody>

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.01, pathCenterZ]}
        receiveShadow
      >
        <planeGeometry args={[SCENE.path.width, pathLength]} />
        <meshStandardMaterial map={checker} />
      </mesh>
    </>
  )
}
