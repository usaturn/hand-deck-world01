// ワールド全体で共有する寸法・配置・画像名・色・共有状態のキー。

export const WORLD: {
  readonly size: number
  readonly hedgeHeight: number
  readonly hedgeThickness: number
} = {
  size: 40,
  hedgeHeight: 1.2,
  hedgeThickness: 0.6,
}

export const SPAWN: {
  readonly position: [number, number, number]
  readonly yaw: number
} = {
  position: [0, 0, 15],
  // yaw 0 は -Z（庭の中央のティーテーブル）を向く。
  yaw: 0,
}

type TextureName =
  | 'sky'
  | 'lawn'
  | 'checker'
  | 'tablecloth'
  | 'mushroomCap'
  | 'hedge'
  | 'water'
  | 'cardHeart'
  | 'cardSpade'
  | 'cardClub'
  | 'cardDiamond'
  | 'wonderlandSign'
  | 'teaPartySign'

export const TEXTURES: Record<TextureName, string> = {
  sky: 'sky.png',
  lawn: 'lawn.png',
  checker: 'checker.png',
  tablecloth: 'tablecloth.png',
  mushroomCap: 'mushroom-cap.png',
  hedge: 'hedge.png',
  water: 'water.png',
  cardHeart: 'card-heart.png',
  cardSpade: 'card-spade.png',
  cardClub: 'card-club.png',
  cardDiamond: 'card-diamond.png',
  wonderlandSign: 'wonderland-sign.png',
  teaPartySign: 'tea-party-sign.png',
}

export const COLORS: {
  readonly skyTop: string
  readonly lawn: string
  readonly hedge: string
  readonly tableTop: string
  readonly cake: string
  readonly cupColors: readonly string[]
} = {
  skyTop: '#8fd4ff',
  lawn: '#8fdc7a',
  hedge: '#3f8f4f',
  tableTop: '#ffffff',
  cake: '#f7c6d9',
  cupColors: ['#ff8a80', '#80d8ff', '#ffd180', '#b9f6ca', '#ea80fc', '#fff59d'],
}

export interface MushroomSpec {
  readonly x: number
  readonly z: number
  readonly height: number
  readonly capRadius: number
}

export interface CardSoldierSpec {
  readonly suit: 'heart' | 'spade' | 'club' | 'diamond'
  readonly x: number
  readonly z: number
  readonly rotationY: number
}

export const SCENE: {
  readonly table: {
    readonly x: number
    readonly z: number
    readonly width: number
    readonly depth: number
    readonly top: number
  }
  readonly pond: {
    readonly x: number
    readonly z: number
    readonly rx: number
    readonly rz: number
  }
  readonly giantMushrooms: readonly MushroomSpec[]
  readonly smallMushrooms: readonly { readonly x: number; readonly z: number; readonly height: number }[]
  readonly cardSoldiers: readonly CardSoldierSpec[]
  readonly arch: { readonly x: number; readonly z: number }
  readonly catTree: { readonly x: number; readonly z: number; readonly height: number }
  readonly path: { readonly width: number; readonly fromZ: number; readonly toZ: number }
} = {
  table: { x: 0, z: 0, width: 10, depth: 2.2, top: 0.95 },
  pond: { x: 8.5, z: -7, rx: 4, rz: 2.8 },
  giantMushrooms: [
    { x: -8.5, z: -7, height: 5.2, capRadius: 2.4 },
    { x: -10.5, z: 5.5, height: 3.8, capRadius: 1.8 },
    { x: 8.5, z: 6.5, height: 4.4, capRadius: 2.1 },
  ],
  smallMushrooms: [
    { x: -5.5, z: -8.5, height: 0.9 },
    { x: -3.5, z: -9.2, height: 0.7 },
    { x: 5.5, z: -8.8, height: 0.8 },
    { x: 11.5, z: -4.2, height: 0.6 },
    { x: -12.5, z: -3.2, height: 0.75 },
    { x: 6.2, z: 3.6, height: 0.65 },
  ],
  cardSoldiers: [
    { suit: 'heart', x: -4.5, z: 5.5, rotationY: 0.15 },
    { suit: 'spade', x: -1.5, z: 7.2, rotationY: -0.05 },
    { suit: 'club', x: 1.5, z: 7.2, rotationY: 0.05 },
    { suit: 'diamond', x: 4.5, z: 5.5, rotationY: -0.15 },
  ],
  arch: { x: 0, z: 10.5 },
  catTree: { x: -11.5, z: -2.5, height: 5 },
  path: { width: 3, fromZ: 2, toZ: 16 },
}

export const STATE_KEYS: {
  readonly cupSpin: 'alice:cup-spin'
  readonly mushroomGlow: 'alice:mushroom-glow'
  readonly cheshireHint: 'alice:cheshire-hint'
} = {
  cupSpin: 'alice:cup-spin',
  mushroomGlow: 'alice:mushroom-glow',
  cheshireHint: 'alice:cheshire-hint',
}
