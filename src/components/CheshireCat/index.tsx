import { useTexture } from '@react-three/drei'
import { CylinderCollider, RigidBody } from '@react-three/rapier'
import { BillboardY, Interactable, useInstanceState, useXRift } from '@xrift/world-components'
import { DoubleSide } from 'three'
import { SCENE, STATE_KEYS, TEXTURES } from '../../constants'

/**
 * チェシャ猫。
 * 木の上に浮かぶ目と三日月の笑みを置き、話しかけるとティーパーティへの案内札が現れる。
 */
export const CheshireCat: React.FC = () => {
  const { baseUrl } = useXRift()
  const sign = useTexture(`${baseUrl}${TEXTURES.teaPartySign}`)
  const [hint, setHint] = useInstanceState(STATE_KEYS.cheshireHint, false)

  const { x, z, height } = SCENE.catTree
  const faceY = height * 0.85
  // 木の葉の手前に猫の顔を出す。
  const faceZ = z + 2

  return (
    <group>
      {/* 木の幹 */}
      <mesh position={[x, height / 2, z]} castShadow receiveShadow>
        <cylinderGeometry args={[0.35, 0.35, height, 12]} />
        <meshStandardMaterial color="#7a5230" roughness={0.9} />
      </mesh>
      <RigidBody type="fixed" colliders={false}>
        <CylinderCollider args={[height / 2, 0.35]} position={[x, height / 2, z]} />
      </RigidBody>

      {/* 木の葉（3 つの球を重ねる） */}
      <mesh position={[x, height + 0.2, z]} castShadow>
        <sphereGeometry args={[1.8, 16, 12]} />
        <meshStandardMaterial color="#3f8f4f" roughness={1} />
      </mesh>
      <mesh position={[x - 1.1, height + 0.5, z + 0.3]} castShadow>
        <sphereGeometry args={[1.5, 16, 12]} />
        <meshStandardMaterial color="#4c9e57" roughness={1} />
      </mesh>
      <mesh position={[x + 1.1, height + 0.9, z - 0.3]} castShadow>
        <sphereGeometry args={[1.4, 16, 12]} />
        <meshStandardMaterial color="#3f8f4f" roughness={1} />
      </mesh>

      <Interactable
        id="alice-cheshire"
        interactionText="チェシャ猫に話しかける"
        onInteract={() => setHint((visible) => !visible)}
      >
        {/* 目と三日月の笑み。小さな目と口だけではモバイルで押しにくいので、
            透明な 2m 四方の当たり判定を顔の周りに置く。 */}
        <mesh position={[x, faceY, faceZ]}>
          <boxGeometry args={[2, 2, 0.6]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
        <group position={[x, faceY, faceZ]}>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.28, 0, 0]}>
              <sphereGeometry args={[0.12, 16, 12]} />
              <meshStandardMaterial
                color="#ffe066"
                emissive="#ffd23f"
                emissiveIntensity={1}
                toneMapped={false}
              />
            </mesh>
          ))}
          <mesh position={[0, -0.33, 0]} rotation={[0, 0, Math.PI]}>
            <torusGeometry args={[0.35, 0.05, 8, 24, Math.PI]} />
            <meshStandardMaterial
              color="#f7c6d9"
              emissive="#ff9ed2"
              emissiveIntensity={0.8}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* 話しかけると現れる案内札 */}
        {hint && (
          <BillboardY position={[x, faceY + 0.9, faceZ]}>
            <mesh>
              <planeGeometry args={[3, 0.75]} />
              <meshBasicMaterial
                map={sign}
                transparent
                side={DoubleSide}
                toneMapped={false}
              />
            </mesh>
          </BillboardY>
        )}
      </Interactable>
    </group>
  )
}
