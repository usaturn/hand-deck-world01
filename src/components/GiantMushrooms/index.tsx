import { useTexture } from '@react-three/drei'
import { CylinderCollider, RigidBody } from '@react-three/rapier'
import { Interactable, useInstanceState, useXRift } from '@xrift/world-components'
import type { Texture } from 'three'
import { SCENE, STATE_KEYS, TEXTURES, type MushroomSpec } from '../../constants'

/** 柄の色。大きなキノコも小さなキノコも同じ淡いクリーム色にする。 */
const STEM_COLOR = '#f4e7cf'
/** 傘の光の色。共有状態が on のときだけ強く光らせる。 */
const CAP_EMISSIVE = '#ffd9a0'

interface GiantMushroomProps {
  readonly spec: MushroomSpec
  readonly cap: Texture
  readonly glowing: boolean
}

const GiantMushroom: React.FC<GiantMushroomProps> = ({ spec, cap, glowing }) => {
  const { x, z, height, capRadius } = spec
  const stemHeight = height * 0.7
  const stemRadius = capRadius * 0.28

  return (
    <group position={[x, 0, z]}>
      <RigidBody type="fixed" colliders={false}>
        <mesh position={[0, stemHeight / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[stemRadius, stemRadius, stemHeight, 16]} />
          <meshStandardMaterial color={STEM_COLOR} roughness={0.85} />
        </mesh>
        <CylinderCollider
          args={[stemHeight / 2, stemRadius]}
          position={[0, stemHeight / 2, 0]}
        />
      </RigidBody>

      <mesh position={[0, height * 0.7, 0]} castShadow receiveShadow>
        <sphereGeometry args={[capRadius, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial
          map={cap}
          emissive={CAP_EMISSIVE}
          emissiveIntensity={glowing ? 0.9 : 0.05}
        />
      </mesh>
    </group>
  )
}

interface SmallMushroomProps {
  readonly spec: { readonly x: number; readonly z: number; readonly height: number }
}

const SmallMushroom: React.FC<SmallMushroomProps> = ({ spec }) => {
  const { x, z, height } = spec
  const stemHeight = height * 0.6
  const capRadius = height * 0.35

  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, stemHeight / 2, 0]} receiveShadow>
        <cylinderGeometry args={[0.06, 0.06, stemHeight, 12]} />
        <meshStandardMaterial color={STEM_COLOR} roughness={0.85} />
      </mesh>

      <mesh position={[0, stemHeight, 0]} receiveShadow>
        <sphereGeometry args={[capRadius, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#ffe8b0" emissive="#ffe8b0" emissiveIntensity={0.6} />
      </mesh>
    </group>
  )
}

/**
 * 庭の巨大キノコと小さなキノコ。
 * 1 本目のキノコを押すと、共有状態で傘の光を切り替える。
 */
export const GiantMushrooms: React.FC = () => {
  const { baseUrl } = useXRift()
  const cap = useTexture(`${baseUrl}${TEXTURES.mushroomCap}`)
  const [glowing, setGlowing] = useInstanceState(STATE_KEYS.mushroomGlow, false)

  return (
    <group>
      {SCENE.giantMushrooms.map((spec, index) =>
        index === 0 ? (
          <Interactable
            key={`giant-${index}`}
            id="alice-mushroom"
            interactionText="キノコを光らせる"
            onInteract={() => setGlowing((value) => !value)}
          >
            <GiantMushroom spec={spec} cap={cap} glowing={glowing} />
          </Interactable>
        ) : (
          <GiantMushroom key={`giant-${index}`} spec={spec} cap={cap} glowing={glowing} />
        ),
      )}

      {SCENE.smallMushrooms.map((spec, index) => (
        <SmallMushroom key={`small-${index}`} spec={spec} />
      ))}
    </group>
  )
}
