export type LedgeType = 'normal' | 'gate' | 'crumble' | 'spring' | 'heal';

export type GameMode = 'classic' | 'zen';

export type SkinId =
  | 'sun'
  | 'aurora'
  | 'emerald'
  | 'inferno'
  | 'nebula'
  | 'prism'
  | 'frost'
  | 'cyber'
  | 'galaxy';

export interface BallSkin {
  id: SkinId;
  name: string;
  cost: number;
  coreColor: string;
  glowColor: string;
  trailColor: string;
  previewGradient: string;
}

export interface Ledge {
  x: number;
  y: number;
  w: number;
  h: number;
  index: number;
  type: LedgeType;
  moveSpeed: number;
  moveRange: number;
  baseX: number;
  phase: number;
  prevX: number;
  crumbleTime: number;
  crumbleLeft: number;
  crumbling: boolean;
  broken: boolean;
  cleared: boolean;
  bounceAnim: number;
}

export interface Gem {
  x: number;
  y: number;
  r: number;
  collected: boolean;
  pulse: number;
  kind: 'gem' | 'shield';
}

export interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  color: string;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  vy: number;
  scale: number;
}

export interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
}

export interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
  gravity: number;
}

export interface TrailPoint {
  x: number;
  y: number;
  alpha: number;
}

export interface Orb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
  ledgeIndex: number;
  scaleX: number;
  scaleY: number;
}

export interface PersistentProgress {
  bestFloor: number;
  bestScore: number;
  maxCombo: number;
  totalGems: number;
  unlockedSkins: SkinId[];
  selectedSkin: SkinId;
}

export interface HudSnapshot {
  floor: number;
  score: number;
  combo: number;
  runMaxCombo: number;
  runGems: number;
  lives: number;
  maxLives: number;
  bestFloor: number;
  bestScore: number;
  totalGems: number;
  hasShield: boolean;
  fever: boolean;
  mode: GameMode;
  gameOver: boolean;
  newBestFloor: boolean;
  newBestScore: boolean;
  showHint: boolean;
}
