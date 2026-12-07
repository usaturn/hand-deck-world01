import { useTexture } from '@react-three/drei'
import { BackSide } from 'three'
import { useXRift } from '@xrift/world-components'
import { TEXTURES } from '../../constants'

export interface SkyboxProps {
  /** skyboxのサイズ（半径） */
  radius?: number
}

/**
 * Skyboxコンポーネント
 * public/sky.png を360度パノラマ背景として表示します
 */
export const Skybox: React.FC<SkyboxProps> = ({ radius = 500 }) => {
  const { baseUrl } = useXRift()
  const texture = useTexture(`${baseUrl}${TEXTURES.sky}`)

  return (
    <mesh>
      <sphereGeometry args={[radius, 60, 40]} />
      <meshBasicMaterial map={texture} side={BackSide} />
    </mesh>
  )
}
