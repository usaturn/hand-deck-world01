import { useTexture } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { RigidBody } from '@react-three/rapier'
import {
  Interactable,
  useInstanceState,
  useXRift,
} from '@xrift/world-components'
import { useRef } from 'react'
import { MathUtils, RepeatWrapping, type Group } from 'three'
import { COLORS, SCENE, STATE_KEYS, TEXTURES } from '../../constants'

const CUP_RADIUS = 0.16
const CUP_HEIGHT = 0.18

/** カップを並べる x 座標（テーブル中央からの相対）。 */
const CUP_XS = [-3.75, -1.25, 1.25, 3.75] as const
/** カップを並べる z 座標。1 列目がスポーン側の手前。 */
const CUP_ROWS_Z = [0.55, -0.55] as const

interface CupPlacement {
  readonly x: number
  readonly z: number
  readonly color: string
}

/** 8 個のカップの位置と色。色は配列の順に割り当てる。 */
const ALL_CUPS: readonly CupPlacement[] = CUP_ROWS_Z.flatMap((z, row) =>
  CUP_XS.map((x, column) => {
    const index = row * CUP_XS.length + column
    return {
      x,
      z,
      color: COLORS.cupColors[index % COLORS.cupColors.length],
    }
  }),
)

/** カップ本体（円柱）と取っ手（トーラス）。中心がカップの高さ中央になる。 */
const Cup: React.FC<{ color: string }> = ({ color }) => (
  <group>
    <mesh receiveShadow>
      <cylinderGeometry args={[CUP_RADIUS, CUP_RADIUS * 0.8, CUP_HEIGHT, 20]} />
      <meshStandardMaterial color={color} />
    </mesh>
    <mesh position={[CUP_RADIUS + 0.06, 0, 0]}>
      <torusGeometry args={[0.075, 0.02, 10, 20]} />
      <meshStandardMaterial color={color} />
    </mesh>
  </group>
)

interface SpinningCupProps {
  readonly color: string
  readonly spin: number
  readonly withSteam: boolean
}

/**
 * 共有の回転数に合わせて 1 回転するカップ。どのカップを押しても同じ回転数が
 * 全員に共有される。湯気を付けるカップだけ、白い小球を上下させる。
 */
const SpinningCup: React.FC<SpinningCupProps> = ({ color, spin, withSteam }) => {
  const cupRef = useRef<Group>(null)
  const steamRef = useRef<Group>(null)

  useFrame((state, delta) => {
    const cup = cupRef.current
    if (cup) {
      cup.rotation.y = MathUtils.damp(
        cup.rotation.y,
        spin * Math.PI * 2,
        6,
        delta,
      )
    }

    const steam = steamRef.current
    if (steam) {
      steam.children.forEach((child, index) => {
        child.position.y =
          0.16 +
          index * 0.09 +
          Math.sin(state.clock.elapsedTime * 1.6 + index) * 0.035
      })
    }
  })

  return (
    <group>
      <group ref={cupRef}>
        <Cup color={color} />
      </group>
      {withSteam && (
        <group ref={steamRef}>
          {[0, 1, 2].map((index) => (
            <mesh key={index} position={[0, 0.16 + index * 0.09, 0]}>
              <sphereGeometry args={[0.035, 10, 10]} />
              <meshBasicMaterial
                color="#ffffff"
                transparent
                opacity={0.45}
                depthWrite={false}
              />
            </mesh>
          ))}
        </group>
      )}
    </group>
  )
}

/**
 * 中央のティーパーティ。長テーブルと色とりどりのティーカップ、ティーポット、
 * ケーキスタンドを置く。どのカップを押しても、共有の回転数で 1 回転する。
 */
export const TeaParty: React.FC = () => {
  const { baseUrl } = useXRift()
  const tablecloth = useTexture(`${baseUrl}${TEXTURES.tablecloth}`)
  tablecloth.wrapS = tablecloth.wrapT = RepeatWrapping
  tablecloth.repeat.set(4, 1)

  const [spin, setSpin] = useInstanceState(STATE_KEYS.cupSpin, 0)

  const { table } = SCENE
  /** テーブルクロスの上面（食器を置く高さ）。 */
  const surfaceY = table.top + 0.09
  const cupY = surfaceY + CUP_HEIGHT / 2

  const legX = table.width / 2 - 0.45
  const legZ = table.depth / 2 - 0.35
  const legs: readonly (readonly [number, number])[] = [
    [-legX, -legZ],
    [legX, -legZ],
    [-legX, legZ],
    [legX, legZ],
  ]

  return (
    <group position={[table.x, 0, table.z]}>
      {/* ========== テーブル（天板・クロス・脚） ========== */}
      <RigidBody type="fixed" colliders="cuboid" restitution={0} friction={0}>
        <mesh position={[0, table.top, 0]} castShadow receiveShadow>
          <boxGeometry args={[table.width, 0.15, table.depth]} />
          <meshStandardMaterial color={COLORS.tableTop} />
        </mesh>
        <mesh position={[0, table.top + 0.08, 0]} receiveShadow>
          <boxGeometry args={[table.width + 0.6, 0.02, table.depth + 0.6]} />
          <meshStandardMaterial map={tablecloth} />
        </mesh>
        {legs.map(([x, z], index) => (
          <mesh key={index} position={[x, table.top / 2, z]}>
            <cylinderGeometry args={[0.08, 0.08, table.top, 12]} />
            <meshStandardMaterial color={COLORS.tableTop} />
          </mesh>
        ))}
      </RigidBody>

      {/* ========== カップ（どれを押しても回る） ========== */}
      {ALL_CUPS.map((cup, index) => (
        <Interactable
          key={index}
          id={`alice-cup-${index}`}
          interactionText="ティーカップを回す"
          onInteract={() => setSpin((value) => value + 1)}
        >
          <group position={[cup.x, cupY, cup.z]}>
            <SpinningCup
              color={cup.color}
              spin={spin}
              withSteam={index === 0 || index === 4}
            />
          </group>
        </Interactable>
      ))}

      {/* ========== ティーポット ========== */}
      <group position={[0, surfaceY, -0.55]}>
        <mesh position={[0, 0.32, 0]}>
          <sphereGeometry args={[0.32, 24, 18]} />
          <meshStandardMaterial color="#ffffff" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.63, 0]}>
          <cylinderGeometry args={[0.1, 0.13, 0.08, 16]} />
          <meshStandardMaterial color="#f3f3f3" />
        </mesh>
        <mesh
          position={[0.34, 0.4, 0]}
          rotation={[0, 0, -Math.PI / 3]}
        >
          <cylinderGeometry args={[0.04, 0.07, 0.3, 12]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[-0.33, 0.36, 0]}>
          <torusGeometry args={[0.11, 0.03, 10, 20]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      </group>

      {/* ========== ケーキスタンド（2 段のケーキ） ========== */}
      <group position={[0, surfaceY, 0.45]}>
        <mesh position={[0, 0.02, 0]} receiveShadow>
          <cylinderGeometry args={[0.28, 0.3, 0.04, 20]} />
          <meshStandardMaterial color="#f0e6d2" />
        </mesh>
        <mesh position={[0, 0.16, 0]}>
          <cylinderGeometry args={[0.07, 0.07, 0.26, 12]} />
          <meshStandardMaterial color="#f0e6d2" />
        </mesh>
        <mesh position={[0, 0.31, 0]} receiveShadow>
          <cylinderGeometry args={[0.5, 0.5, 0.04, 24]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0, 0.48, 0]} castShadow>
          <cylinderGeometry args={[0.42, 0.42, 0.3, 24]} />
          <meshStandardMaterial color={COLORS.cake} />
        </mesh>
        <mesh position={[0, 0.75, 0]} castShadow>
          <cylinderGeometry args={[0.3, 0.3, 0.24, 24]} />
          <meshStandardMaterial color={COLORS.cake} />
        </mesh>
        <mesh position={[0, 0.9, 0]}>
          <sphereGeometry args={[0.05, 10, 10]} />
          <meshStandardMaterial color="#ff8a80" />
        </mesh>
      </group>
    </group>
  )
}
