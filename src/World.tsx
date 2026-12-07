import { SpawnPoint } from '@xrift/world-components'
import { CardSoldiers } from './components/CardSoldiers'
import { CheshireCat } from './components/CheshireCat'
import { GiantMushrooms } from './components/GiantMushrooms'
import { Ground } from './components/Ground'
import { HeartArch } from './components/HeartArch'
import { Hedges } from './components/Hedges'
import { Pond } from './components/Pond'
import { Skybox } from './components/Skybox'
import { TeaParty } from './components/TeaParty'
import { SPAWN } from './constants'

export interface WorldProps {
  position?: [number, number, number]
  scale?: number
}

export const World: React.FC<WorldProps> = ({ position = [0, 0, 0], scale = 1 }) => {
  return (
    <group position={position} scale={scale}>
      {/* ========== 環境・照明 ========== */}
      <Skybox radius={500} />
      <ambientLight intensity={0.35} />
      <hemisphereLight color="#bfe9ff" groundColor="#6fbf5a" intensity={0.8} />
      <directionalLight
        position={[5, 10, 5]}
        color="#fff2d9"
        intensity={1.6}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-far={80}
        shadow-camera-left={-25}
        shadow-camera-right={25}
        shadow-camera-top={25}
        shadow-camera-bottom={-25}
      />

      {/* ========== 地面・生け垣 ========== */}
      <Ground />
      <Hedges />

      {/* ========== 庭の飾り ========== */}
      <TeaParty />
      <GiantMushrooms />
      <Pond />
      <CardSoldiers />
      <HeartArch />
      <CheshireCat />

      {/* ========== スポーン ========== */}
      <SpawnPoint position={SPAWN.position} yaw={SPAWN.yaw} />
    </group>
  )
}
