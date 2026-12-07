import { useTexture } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useXRift } from '@xrift/world-components'
import { useRef } from 'react'
import { DoubleSide, type Group, type Texture } from 'three'
import { SCENE, TEXTURES, type CardSoldierSpec } from '../../constants'

const SUITS: readonly CardSoldierSpec['suit'][] = ['heart', 'spade', 'club', 'diamond']

const CARD_TEXTURES: Record<CardSoldierSpec['suit'], string> = {
  heart: TEXTURES.cardHeart,
  spade: TEXTURES.cardSpade,
  club: TEXTURES.cardClub,
  diamond: TEXTURES.cardDiamond,
}

/**
 * ティーテーブルの手前に並ぶトランプの兵隊。
 * カードの胴体だけをゆっくり揺らし、足は地面に固定する。
 */
export const CardSoldiers: React.FC = () => {
  const { baseUrl } = useXRift()
  const textures = useTexture(SUITS.map((suit) => `${baseUrl}${CARD_TEXTURES[suit]}`))

  const texturesBySuit = SUITS.reduce<Record<CardSoldierSpec['suit'], Texture>>(
    (acc, suit, index) => {
      acc[suit] = textures[index]
      return acc
    },
    {} as Record<CardSoldierSpec['suit'], Texture>,
  )

  const swayRefs = useRef<(Group | null)[]>([])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    swayRefs.current.forEach((ref, index) => {
      if (ref) {
        ref.rotation.z = Math.sin(t + index) * 0.03
      }
    })
  })

  return (
    <>
      {SCENE.cardSoldiers.map((soldier, index) => (
        <group
          key={soldier.suit}
          position={[soldier.x, 0, soldier.z]}
          rotation={[0, soldier.rotationY, 0]}
        >
          <mesh position={[-0.22, 0.35, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 0.7, 8]} />
            <meshStandardMaterial color="#1a1a1a" />
          </mesh>
          <mesh position={[0.22, 0.35, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 0.7, 8]} />
            <meshStandardMaterial color="#1a1a1a" />
          </mesh>

          <group
            ref={(group) => {
              swayRefs.current[index] = group
            }}
          >
            <mesh position={[0, 0.9, 0]} castShadow>
              <boxGeometry args={[0.9, 1.4, 0.05]} />
              <meshStandardMaterial
                map={texturesBySuit[soldier.suit]}
                transparent
                side={DoubleSide}
              />
            </mesh>
          </group>
        </group>
      ))}
    </>
  )
}
