import { soundEngine } from './audio';
import { getSkinById, loadProgress, saveProgress } from './storage';
import type {
  FloatingText,
  GameMode,
  Gem,
  HudSnapshot,
  Ledge,
  LedgeType,
  Orb,
  Particle,
  PersistentProgress,
  ShootingStar,
  Shockwave,
  SkinId,
  Star,
  TrailPoint,
} from './types';

const GRAVITY = 0.42;
const MAX_PULL = 145;
const LAUNCH_POWER = 0.145;
const ORB_RADIUS = 13;
const FEVER_COMBO_THRESHOLD = 5;

export interface GameCallbacks {
  onHudChange: (snapshot: HudSnapshot) => void;
  onToast: (message: string) => void;
  onProgressChange: (progress: PersistentProgress) => void;
}

function lerpColor(hexA: string, hexB: string, t: number): string {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  return `rgb(${Math.round(ar + (br - ar) * t)}, ${Math.round(ag + (bg - ag) * t)}, ${Math.round(ab + (bb - ab) * t)})`;
}

export class DriftUpEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: GameCallbacks;
  private rafId: number | null = null;

  private w = 0;
  private h = 0;
  private dpr = 1;
  private camY = 0;
  private targetCamY = 0;

  private floor = 1;
  private score = 0;
  private combo = 0;
  private runMaxCombo = 0;
  private runGems = 0;
  private lives = 3;
  private readonly maxLives = 3;
  private hasShield = false;
  private fever = false;
  private mode: GameMode = 'classic';

  private started = false;
  private paused = false;
  private gameOver = false;
  private showHint = true;
  private newBestFloor = false;
  private newBestScore = false;
  private hitStopFrames = 0;

  private progress: PersistentProgress;

  private ledges: Ledge[] = [];
  private gems: Gem[] = [];
  private shockwaves: Shockwave[] = [];
  private floatingTexts: FloatingText[] = [];
  private stars: Star[] = [];
  private shootingStars: ShootingStar[] = [];
  private particles: Particle[] = [];
  private trail: TrailPoint[] = [];

  private shake = 0;
  private flashAlpha = 0;
  private flashColor = '#fde047';

  private orb: Orb = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    grounded: true,
    ledgeIndex: 0,
    scaleX: 1,
    scaleY: 1,
  };

  private aiming = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragX = 0;
  private dragY = 0;
  private time = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: GameCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.progress = loadProgress();
  }

  public mount(): () => void {
    this.resize();
    this.initStars();
    this.resetGame();

    const handleResize = () => this.resize();
    const handleMouseDown = (e: MouseEvent) => this.onDown(e.clientX, e.clientY);
    const handleMouseMove = (e: MouseEvent) => this.onMove(e.clientX, e.clientY);
    const handleMouseUp = () => this.onUp();
    const handleTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) this.onDown(t.clientX, t.clientY);
    };
    const handleTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) this.onMove(t.clientX, t.clientY);
    };
    const handleTouchEnd = () => this.onUp();

    window.addEventListener('resize', handleResize);
    this.canvas.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    this.canvas.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });

    const loop = () => {
      this.animate();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);

    return () => {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
      }
      window.removeEventListener('resize', handleResize);
      this.canvas.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      this.canvas.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }

  public startGame(mode?: GameMode, playIntroNote = true): void {
    void soundEngine.init();
    if (mode) {
      this.mode = mode;
    }
    this.started = true;
    this.paused = false;
    this.resetGame();
    if (playIntroNote) {
      soundEngine.playNote(1);
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.aiming = false;
    }
  }

  public setSkin(skinId: SkinId): void {
    if (this.progress.unlockedSkins.includes(skinId)) {
      this.progress = { ...this.progress, selectedSkin: skinId };
      saveProgress(this.progress);
      this.callbacks.onProgressChange(this.progress);
    }
  }

  public unlockSkin(skinId: SkinId): boolean {
    const skin = getSkinById(skinId);
    if (this.progress.unlockedSkins.includes(skinId)) {
      this.setSkin(skinId);
      return true;
    }
    if (this.progress.totalGems < skin.cost) {
      return false;
    }
    this.progress = {
      ...this.progress,
      totalGems: this.progress.totalGems - skin.cost,
      unlockedSkins: [...this.progress.unlockedSkins, skinId],
      selectedSkin: skinId,
    };
    saveProgress(this.progress);
    this.callbacks.onProgressChange(this.progress);
    this.emitHud();
    return true;
  }

  public getProgress(): PersistentProgress {
    return this.progress;
  }

  private emitHud(): void {
    this.callbacks.onHudChange({
      floor: this.floor,
      score: this.score,
      combo: this.combo,
      runMaxCombo: this.runMaxCombo,
      runGems: this.runGems,
      lives: this.lives,
      maxLives: this.maxLives,
      bestFloor: this.progress.bestFloor,
      bestScore: this.progress.bestScore,
      totalGems: this.progress.totalGems,
      hasShield: this.hasShield,
      fever: this.fever,
      mode: this.mode,
      gameOver: this.gameOver,
      newBestFloor: this.newBestFloor,
      newBestScore: this.newBestScore,
      showHint: this.showHint,
    });
  }

  private resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = this.w * this.dpr;
    this.canvas.height = this.h * this.dpr;
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private initStars(): void {
    this.stars = [];
    for (let i = 0; i < 100; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random(),
        r: 0.6 + Math.random() * 1.6,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  private createLedge(index: number, prevLedge: Ledge | null): Ledge {
    const safeW = Math.max(300, this.w);
    const margin = 48;
    if (index === 0 || !prevLedge) {
      return {
        x: safeW / 2,
        y: 0,
        w: Math.min(180, safeW * 0.45),
        h: 14,
        index: 0,
        type: 'normal',
        moveSpeed: 0,
        moveRange: 0,
        baseX: safeW / 2,
        phase: 0,
        prevX: safeW / 2,
        crumbleTime: 2.2,
        crumbleLeft: 2.2,
        crumbling: false,
        broken: false,
        cleared: true,
        bounceAnim: 0,
      };
    }

    const gapY = 125 + Math.random() * Math.min(55, 25 + index * 1.1);
    const y = prevLedge.y - gapY;
    const shrink = Math.min(62, index * 2.1);
    const w = Math.max(58, 128 - shrink + Math.random() * 18);
    const maxOffsetX = Math.min(155, safeW * 0.36);
    let x = prevLedge.x + (Math.random() - 0.5) * 2 * maxOffsetX;
    x = Math.max(margin + w / 2, Math.min(safeW - margin - w / 2, x));

    const isGate = index > 2 && index % 5 === 0;
    const moveChance = index < 3 ? 0 : Math.min(0.75, 0.25 + (index - 3) * 0.035);
    const isMoving = !isGate && Math.random() < moveChance;
    const moveSpeed = isMoving
      ? (1.0 + Math.min(2.6, index * 0.08)) * (Math.random() < 0.5 ? 1 : -1)
      : 0;
    const moveRange = isMoving ? Math.min(70, (safeW - margin * 2 - w) * 0.28) : 0;

    const crumbleChance =
      this.mode === 'zen' || index < 2 ? 0 : Math.min(0.38, 0.12 + (index - 2) * 0.018);
    const springChance = index >= 3 ? 0.13 : 0;
    const healChance = this.mode === 'classic' && index >= 4 ? 0.06 : 0;

    let type: LedgeType = 'normal';
    const roll = Math.random();
    if (isGate) {
      type = 'gate';
    } else if (roll < springChance) {
      type = 'spring';
    } else if (roll < springChance + healChance) {
      type = 'heal';
    } else if (roll < springChance + healChance + crumbleChance) {
      type = 'crumble';
    }

    // Spawn gems or occasional shield pickup
    if (Math.random() < 0.68) {
      const isShield = index >= 4 && Math.random() < 0.1;
      this.gems.push({
        x: x + (Math.random() - 0.5) * 44,
        y: y - 42 - Math.random() * 26,
        r: isShield ? 10 : 8,
        collected: false,
        pulse: Math.random() * Math.PI * 2,
        kind: isShield ? 'shield' : 'gem',
      });
    }

    return {
      x,
      y,
      w,
      h: 13,
      index,
      type,
      moveSpeed,
      moveRange,
      baseX: x,
      phase: Math.random() * Math.PI * 2,
      prevX: x,
      crumbleTime: 2.2,
      crumbleLeft: 2.2,
      crumbling: false,
      broken: false,
      cleared: !isGate,
      bounceAnim: 0,
    };
  }

  private ensureLedgesAhead(): void {
    while (this.ledges.length < this.floor + 16) {
      const prev = this.ledges[this.ledges.length - 1];
      this.ledges.push(this.createLedge(this.ledges.length, prev));
    }
  }

  private resetGame(): void {
    this.ledges = [this.createLedge(0, null)];
    this.gems = [];
    this.shockwaves = [];
    this.floatingTexts = [];
    this.shootingStars = [];
    this.floor = 1;
    this.score = 0;
    this.combo = 0;
    this.runMaxCombo = 0;
    this.runGems = 0;
    this.lives = this.maxLives;
    this.hasShield = false;
    this.fever = false;
    this.gameOver = false;
    this.newBestFloor = false;
    this.newBestScore = false;
    this.showHint = true;
    this.shake = 0;
    this.flashAlpha = 0;
    this.hitStopFrames = 0;
    this.particles = [];
    this.trail = [];
    this.orb = {
      x: this.ledges[0].x,
      y: this.ledges[0].y - ORB_RADIUS,
      vx: 0,
      vy: 0,
      grounded: true,
      ledgeIndex: 0,
      scaleX: 1,
      scaleY: 1,
    };
    this.camY = 0;
    this.targetCamY = 0;
    this.ensureLedgesAhead();
    this.emitHud();
  }

  private spawnShockwave(x: number, y: number, color = '#fde047', maxR = 75): void {
    this.shockwaves.push({ x, y, r: 8, maxR, alpha: 0.95, color });
  }

  private spawnBurst(
    x: number,
    y: number,
    count = 16,
    color = '#fde047',
    gravity = 0.12,
  ): void {
    const colors = [color, '#ffffff', '#fef08a', '#fb923c', '#38bdf8', '#c084fc'];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.0 + Math.random() * 6.5;
      const chosen =
        Math.random() < 0.6 ? color : colors[Math.floor(Math.random() * colors.length)];
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 2.2 + Math.random() * 4.4,
        color: chosen,
        life: 1,
        gravity,
      });
    }
  }

  private triggerFlash(color = '#fde047', strength = 0.28): void {
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, strength);
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color = '#fef08a',
    scale = 1,
  ): void {
    this.floatingTexts.push({ x, y, text, color, life: 1, vy: -1.9, scale });
  }

  private addScore(points: number, x: number, y: number, label = '', color = '#fef08a'): void {
    const multiplier = this.fever ? 2 : 1;
    const finalPoints = points * multiplier;
    this.score += finalPoints;

    if (this.score > this.progress.bestScore) {
      this.newBestScore = true;
      this.progress = { ...this.progress, bestScore: this.score };
      saveProgress(this.progress);
      this.callbacks.onProgressChange(this.progress);
    }

    const display = label ? `${label} +${finalPoints}` : `+${finalPoints}`;
    this.spawnFloatingText(x, y, display, color, multiplier > 1 ? 1.15 : 1);
    this.emitHud();
  }

  private onDown(clientX: number, clientY: number): void {
    if (!this.started || this.paused || !this.orb.grounded || this.gameOver) return;
    void soundEngine.init();
    this.aiming = true;
    this.dragStartX = clientX;
    this.dragStartY = clientY;
    this.dragX = clientX;
    this.dragY = clientY;
  }

  private onMove(clientX: number, clientY: number): void {
    if (!this.aiming) return;
    this.dragX = clientX;
    this.dragY = clientY;
  }

  private onUp(): void {
    if (!this.aiming) return;
    this.aiming = false;

    const dx = this.dragStartX - this.dragX;
    const dy = this.dragStartY - this.dragY;
    const dist = Math.hypot(dx, dy);
    if (dist < 16) return;

    const clamped = Math.min(dist, MAX_PULL);
    const nx = dx / dist;
    const ny = dy / dist;

    if (ny > -0.1) return;

    this.orb.vx = nx * clamped * LAUNCH_POWER;
    this.orb.vy = ny * clamped * LAUNCH_POWER;
    this.orb.grounded = false;
    this.orb.scaleX = 0.78;
    this.orb.scaleY = 1.28;

    const skin = getSkinById(this.progress.selectedSkin);
    this.spawnBurst(this.orb.x, this.orb.y, 14, skin.glowColor);
    this.spawnShockwave(this.orb.x, this.orb.y, skin.glowColor, 46);
    this.shake = Math.max(this.shake, 2.5);
    soundEngine.playLaunch();

    if (this.showHint) {
      this.showHint = false;
      this.emitHud();
    }
  }

  private updateCombo(newCombo: number): void {
    const wasFever = this.fever;
    this.combo = newCombo;
    this.fever = this.combo >= FEVER_COMBO_THRESHOLD;

    if (this.combo > this.runMaxCombo) {
      this.runMaxCombo = this.combo;
    }
    if (this.combo > this.progress.maxCombo) {
      this.progress = { ...this.progress, maxCombo: this.combo };
      saveProgress(this.progress);
      this.callbacks.onProgressChange(this.progress);
    }

    if (this.fever && !wasFever) {
      this.callbacks.onToast('🔥 FEVER MODE! ניקוד כפול x2!');
      this.triggerFlash('#f59e0b', 0.32);
      this.shake = Math.max(this.shake, 8);
      soundEngine.playFeverStart();
    }
  }

  private updatePhysics(): void {
    if (this.gameOver) return;

    // Recover orb squash & stretch smoothly
    this.orb.scaleX += (1 - this.orb.scaleX) * 0.16;
    this.orb.scaleY += (1 - this.orb.scaleY) * 0.16;

    // Shooting stars spawn occasionally
    if (Math.random() < 0.008 && this.shootingStars.length < 3) {
      this.shootingStars.push({
        x: Math.random() * this.w,
        y: Math.random() * this.h * 0.45,
        vx: (Math.random() < 0.5 ? 1 : -1) * (6 + Math.random() * 5),
        vy: 2.5 + Math.random() * 2.5,
        life: 1,
      });
    }

    const safeW = Math.max(300, this.w);
    const margin = 36;

    for (const l of this.ledges) {
      l.prevX = l.x;
      if (l.bounceAnim > 0) {
        l.bounceAnim *= 0.84;
        if (l.bounceAnim < 0.05) l.bounceAnim = 0;
      }
      if (l.moveSpeed !== 0) {
        l.phase += Math.abs(l.moveSpeed) * 0.018;
        const newX = l.baseX + Math.sin(l.phase) * l.moveRange;
        l.x = Math.max(margin + l.w / 2, Math.min(safeW - margin - l.w / 2, newX));
      }
    }

    if (this.orb.grounded) {
      const currentLedge = this.ledges[this.orb.ledgeIndex];
      if (currentLedge && currentLedge.moveSpeed !== 0) {
        this.orb.x += currentLedge.x - currentLedge.prevX;
      }
      if (currentLedge && currentLedge.type === 'crumble' && !currentLedge.broken) {
        currentLedge.crumbling = true;
        currentLedge.crumbleLeft -= 0.016;
        if (currentLedge.crumbleLeft <= 0) {
          currentLedge.broken = true;
          this.orb.grounded = false;
          this.orb.vy = 1;
          this.spawnBurst(currentLedge.x, currentLedge.y + 6, 24, '#fb923c');
          this.spawnFloatingText(currentLedge.x, currentLedge.y - 16, 'המדף נעלם!', '#fdba74');
          this.shake = Math.max(this.shake, 5);
        }
      }
      return;
    }

    const prevY = this.orb.y;
    this.orb.vy += GRAVITY;
    this.orb.x += this.orb.vx;
    this.orb.y += this.orb.vy;

    if (this.orb.x < ORB_RADIUS) {
      this.orb.x = ORB_RADIUS;
      this.orb.vx *= -0.78;
      this.spawnBurst(ORB_RADIUS, this.orb.y, 6, '#e2e8f0');
    } else if (this.orb.x > this.w - ORB_RADIUS) {
      this.orb.x = this.w - ORB_RADIUS;
      this.orb.vx *= -0.78;
      this.spawnBurst(this.w - ORB_RADIUS, this.orb.y, 6, '#e2e8f0');
    }

    this.trail.push({ x: this.orb.x, y: this.orb.y, alpha: 0.7 });
    if (this.trail.length > (this.fever ? 26 : 18)) this.trail.shift();

    for (const g of this.gems) {
      if (g.collected) continue;
      const dist = Math.hypot(this.orb.x - g.x, this.orb.y - g.y);
      if (dist < ORB_RADIUS + g.r + 12) {
        g.collected = true;
        if (g.kind === 'shield') {
          this.hasShield = true;
          this.spawnBurst(g.x, g.y, 28, '#22d3ee');
          this.spawnShockwave(g.x, g.y, '#22d3ee', 85);
          this.triggerFlash('#22d3ee', 0.22);
          this.spawnFloatingText(g.x, g.y - 12, 'מגן פעיל! 🛡️', '#67e8f9', 1.15);
          soundEngine.playShieldSave();
          this.emitHud();
        } else {
          this.runGems += 1;
          this.progress = { ...this.progress, totalGems: this.progress.totalGems + 1 };
          saveProgress(this.progress);
          this.callbacks.onProgressChange(this.progress);

          const bonus = 50 * Math.max(1, this.combo);
          this.addScore(bonus, g.x, g.y, '💎', '#38bdf8');
          this.spawnBurst(g.x, g.y, 26, '#38bdf8');
          this.spawnShockwave(g.x, g.y, '#38bdf8', 75);
          this.triggerFlash('#38bdf8', 0.18);
          this.shake = Math.max(this.shake, 5.5);
          soundEngine.playGem(this.combo);
        }
      }
    }

    if (this.orb.vy > 0) {
      const activeGate = this.ledges.find(
        (gl) => gl.type === 'gate' && !gl.cleared && gl.index > this.orb.ledgeIndex,
      );

      for (const l of this.ledges) {
        if (l.broken) continue;
        if (activeGate && l.index > activeGate.index) continue;

        const topY = l.y;
        const wasAbove = prevY + ORB_RADIUS <= topY + 6;
        const nowBelow = this.orb.y + ORB_RADIUS >= topY;
        const withinX = this.orb.x >= l.x - l.w / 2 - 4 && this.orb.x <= l.x + l.w / 2 + 4;

        if (wasAbove && nowBelow && withinX) {
          const distFromCenter = Math.abs(this.orb.x - l.x);
          const isPerfect = distFromCenter < l.w * 0.2;
          l.bounceAnim = 7;

          if (l.type === 'gate' && !l.cleared) {
            l.cleared = true;
            l.type = 'normal';
            this.addScore(150 * Math.max(1, this.combo), this.orb.x, topY - 28, 'שער נפתח! 🔓', '#e9d5ff');
            this.spawnBurst(this.orb.x, topY, 42, '#a855f7');
            this.spawnShockwave(this.orb.x, topY, '#c084fc', 135);
            this.triggerFlash('#c084fc', 0.3);
            this.shake = 9;
            this.hitStopFrames = 3;
            soundEngine.playGateOpen();
          }

          if (l.type === 'heal' && this.mode === 'classic' && this.lives < this.maxLives) {
            this.lives = Math.min(this.maxLives, this.lives + 1);
            l.type = 'normal';
            this.spawnBurst(this.orb.x, topY, 30, '#fb7185');
            this.spawnShockwave(this.orb.x, topY, '#fda4af', 95);
            this.spawnFloatingText(this.orb.x, topY - 28, '+1 ❤️ חיים!', '#fda4af', 1.15);
            soundEngine.playHeal();
          }

          // Spring ledge launches the orb sky-high!
          if (l.type === 'spring') {
            this.orb.y = topY - ORB_RADIUS;
            this.orb.vx = (this.orb.x - l.x) * 0.04;
            this.orb.vy = -19.5;
            this.orb.grounded = false;
            this.orb.ledgeIndex = l.index;
            this.orb.scaleX = 0.72;
            this.orb.scaleY = 1.38;

            const newFloor = Math.max(this.floor, l.index + 1);
            this.floor = newFloor;
            this.updateCombo(this.combo + 2);
            this.addScore(120 * Math.max(1, this.combo), this.orb.x, topY - 24, '🚀 SPRING BOOST!', '#5eead4');
            this.spawnBurst(this.orb.x, topY, 40, '#2dd4bf');
            this.spawnShockwave(this.orb.x, topY, '#5eead4', 130);
            this.triggerFlash('#2dd4bf', 0.25);
            this.shake = 8;
            this.targetCamY = -l.y;
            soundEngine.playSpring();
            this.ensureLedgesAhead();
            this.emitHud();
            break;
          }

          this.orb.y = topY - ORB_RADIUS;
          this.orb.vx = 0;
          this.orb.vy = 0;
          this.orb.grounded = true;
          this.orb.ledgeIndex = l.index;
          this.orb.scaleX = 1.34;
          this.orb.scaleY = 0.7;

          const newFloor = l.index + 1;
          if (newFloor > this.floor) {
            this.floor = newFloor;
            this.updateCombo(isPerfect ? this.combo + 2 : this.combo + 1);
            const pts = (isPerfect ? 100 : 40) * Math.max(1, this.combo);

            const callout = isPerfect
              ? this.combo >= 6
                ? '⚡ GODLIKE!'
                : '✨ PERFECT!'
              : '';
            this.addScore(pts, this.orb.x, l.y - 22, callout);

            if (isPerfect) {
              this.spawnBurst(this.orb.x, l.y, this.fever ? 48 : 38, '#fde047');
              this.spawnShockwave(this.orb.x, l.y, '#fde047', 125);
              this.triggerFlash('#fde047', 0.26);
              this.shake = 9;
              if (this.combo >= 4) this.hitStopFrames = 2;
              soundEngine.playPerfect(this.floor, this.combo);
            } else {
              this.spawnBurst(this.orb.x, l.y, 22, '#fb923c');
              this.spawnShockwave(this.orb.x, l.y, '#fde68a', 70);
              this.shake = 4.5;
              soundEngine.playNote(this.floor);
            }

            if (this.floor > this.progress.bestFloor) {
              this.newBestFloor = true;
              this.progress = { ...this.progress, bestFloor: this.floor };
              saveProgress(this.progress);
              this.callbacks.onProgressChange(this.progress);
            }
            if (this.floor % 5 === 0) {
              this.callbacks.onToast(`קומה ${this.floor}! ממשיכים למעלה ✨`);
            }
          } else {
            this.updateCombo(0);
            soundEngine.playNote(this.floor);
          }

          this.targetCamY = -l.y;
          this.trail = [];
          this.ensureLedgesAhead();
          this.emitHud();
          break;
        }
      }
    }

    const safeLedge = this.ledges[this.orb.ledgeIndex];
    if (safeLedge && this.orb.y > safeLedge.y + this.h * 0.48) {
      if (this.hasShield) {
        this.hasShield = false;
        this.orb.x = safeLedge.x;
        this.orb.y = safeLedge.y - ORB_RADIUS;
        this.orb.vx = 0;
        this.orb.vy = -14;
        this.orb.grounded = false;
        this.trail = [];
        this.shake = 9;
        this.triggerFlash('#22d3ee', 0.3);
        this.spawnBurst(this.orb.x, safeLedge.y, 34, '#22d3ee');
        this.spawnShockwave(this.orb.x, safeLedge.y, '#67e8f9', 120);
        this.spawnFloatingText(this.orb.x, safeLedge.y - 30, 'המגן הציל אותך! 🛡️', '#67e8f9', 1.15);
        soundEngine.playShieldSave();
        this.emitHud();
        return;
      }

      if (this.mode === 'zen') {
        // Zen mode: gentle respawn on current ledge without losing lives
        this.orb.x = safeLedge.x;
        this.orb.y = safeLedge.y - ORB_RADIUS;
        this.orb.vx = 0;
        this.orb.vy = 0;
        this.orb.grounded = true;
        this.trail = [];
        this.spawnBurst(this.orb.x, this.orb.y, 16, '#93c5fd');
        this.emitHud();
        return;
      }

      this.lives -= 1;
      this.updateCombo(0);
      this.trail = [];
      this.shake = 10;
      soundEngine.playDamage();

      if (this.lives <= 0) {
        this.gameOver = true;
        this.aiming = false;
        this.orb.vx = 0;
        this.orb.vy = 0;
        this.spawnBurst(this.orb.x, safeLedge.y, 24, '#f43f5e');
        this.emitHud();
        return;
      }

      this.orb.x = safeLedge.x;
      this.orb.y = safeLedge.y - ORB_RADIUS;
      this.orb.vx = 0;
      this.orb.vy = 0;
      this.orb.grounded = true;
      this.spawnBurst(this.orb.x, this.orb.y, 18, '#fb7185');
      this.spawnFloatingText(this.orb.x, this.orb.y - 26, 'נפסלת! -1 ❤️', '#fda4af');
      this.emitHud();
    }
  }

  private drawBackground(): void {
    // 4 smooth biomes as you climb
    const f = this.floor - 1;
    let top = '#1e3a5f';
    let bot = '#3b6e8c';
    if (f < 15) {
      const t = f / 15;
      top = lerpColor('#1e3a5f', '#1e1b4b', t);
      bot = lerpColor('#3b6e8c', '#4c1d95', t);
    } else if (f < 30) {
      const t = (f - 15) / 15;
      top = lerpColor('#1e1b4b', '#064e3b', t);
      bot = lerpColor('#4c1d95', '#0f172a', t);
    } else {
      const t = Math.min(1, (f - 30) / 20);
      top = lerpColor('#064e3b', '#090d16', t);
      bot = lerpColor('#0f172a', '#311042', t);
    }

    const grad = this.ctx.createLinearGradient(0, 0, 0, this.h);
    grad.addColorStop(0, top);
    grad.addColorStop(1, bot);
    this.ctx.fillStyle = grad;
    this.ctx.fillRect(0, 0, this.w, this.h);

    const starBoost = Math.min(1, f / 25);
    for (const s of this.stars) {
      const twinkle = 0.4 + 0.6 * Math.sin(this.time * 2.0 + s.phase);
      this.ctx.fillStyle = `rgba(255,255,255,${twinkle * (0.35 + starBoost * 0.55)})`;
      this.ctx.beginPath();
      this.ctx.arc(
        s.x * this.w,
        (s.y * this.h + this.camY * 0.08) % this.h,
        s.r,
        0,
        Math.PI * 2,
      );
      this.ctx.fill();
    }

    // 1. Soft Drifting Clouds (Floors 1 - 20)
    if (f < 22) {
      const cloudAlpha = Math.max(0, 1 - f / 22) * 0.14;
      this.ctx.save();
      this.ctx.fillStyle = `rgba(255, 255, 255, ${cloudAlpha})`;
      for (let i = 0; i < 6; i++) {
        const cx = ((i * 230 + this.time * (8 + i * 2)) % (this.w + 240)) - 120;
        const cy = ((i * 150 + this.camY * 0.22) % (this.h + 160)) - 80;
        const normY = cy < -80 ? cy + this.h + 160 : cy;
        this.ctx.beginPath();
        this.ctx.arc(cx, normY, 34, 0, Math.PI * 2);
        this.ctx.arc(cx + 28, normY - 10, 28, 0, Math.PI * 2);
        this.ctx.arc(cx + 54, normY, 32, 0, Math.PI * 2);
        this.ctx.fill();
      }
      this.ctx.restore();
    }

    // 2. Floating Fireflies / Energy Motes (Floors 5 - 35)
    if (f >= 4 && f < 36) {
      const moteAlpha = f < 10 ? (f - 4) / 6 : Math.max(0, 1 - (f - 28) / 8);
      this.ctx.save();
      for (let i = 0; i < 14; i++) {
        const mx = ((i * 173 + Math.sin(this.time * 0.7 + i) * 35) % this.w + this.w) % this.w;
        const rawY = (i * 117 + this.camY * 0.32 - this.time * 14) % this.h;
        const my = rawY < 0 ? rawY + this.h : rawY;
        const pulse = 0.4 + 0.6 * Math.sin(this.time * 3 + i * 1.7);
        this.ctx.fillStyle =
          i % 2 === 0
            ? `rgba(253, 224, 71, ${pulse * moteAlpha * 0.55})`
            : `rgba(94, 234, 212, ${pulse * moteAlpha * 0.55})`;
        this.ctx.beginPath();
        this.ctx.arc(mx, my, 2.2 + pulse * 1.4, 0, Math.PI * 2);
        this.ctx.fill();
      }
      this.ctx.restore();
    }

    // 3. Aurora Borealis Ribbons (Floors 12 - 42)
    if (f >= 11 && f < 45) {
      const auroraAlpha = f < 18 ? (f - 11) / 7 : Math.max(0, 1 - (f - 35) / 10);
      this.ctx.save();
      for (let band = 0; band < 2; band++) {
        const gradA = this.ctx.createLinearGradient(0, 0, this.w, 0);
        gradA.addColorStop(0, `rgba(45, 212, 191, 0)`);
        gradA.addColorStop(0.35, `rgba(45, 212, 191, ${0.14 * auroraAlpha})`);
        gradA.addColorStop(0.65, `rgba(168, 85, 247, ${0.14 * auroraAlpha})`);
        gradA.addColorStop(1, `rgba(56, 189, 248, 0)`);
        this.ctx.fillStyle = gradA;
        this.ctx.beginPath();
        const baseY = this.h * (0.2 + band * 0.16);
        this.ctx.moveTo(0, baseY);
        for (let x = 0; x <= this.w; x += 40) {
          const wave = Math.sin(x * 0.008 + this.time * 0.8 + band * 2) * 28;
          this.ctx.lineTo(x, baseY + wave);
        }
        this.ctx.lineTo(this.w, baseY + 75);
        this.ctx.lineTo(0, baseY + 75);
        this.ctx.closePath();
        this.ctx.fill();
      }
      this.ctx.restore();
    }

    // 4. Distant Planets & Cosmic Nebulas (Floors 18+)
    if (f >= 17) {
      const spaceAlpha = Math.min(1, (f - 17) / 8);
      this.ctx.save();

      // Ringed planet
      const px = this.w * 0.78;
      const py = ((this.h * 0.25 + this.camY * 0.06) % (this.h + 200));
      const planetY = py < -100 ? py + this.h + 200 : py;
      const pGrad = this.ctx.createRadialGradient(px - 10, planetY - 10, 4, px, planetY, 34);
      pGrad.addColorStop(0, `rgba(192, 132, 252, ${0.42 * spaceAlpha})`);
      pGrad.addColorStop(1, `rgba(49, 46, 129, ${0.22 * spaceAlpha})`);
      this.ctx.fillStyle = pGrad;
      this.ctx.beginPath();
      this.ctx.arc(px, planetY, 34, 0, Math.PI * 2);
      this.ctx.fill();

      this.ctx.strokeStyle = `rgba(216, 180, 254, ${0.28 * spaceAlpha})`;
      this.ctx.lineWidth = 4;
      this.ctx.beginPath();
      this.ctx.ellipse(px, planetY, 56, 13, -0.25, 0, Math.PI * 2);
      this.ctx.stroke();

      // Distant crescent moon
      const mx = this.w * 0.2;
      const my = ((this.h * 0.6 + this.camY * 0.09) % (this.h + 180));
      const moonY = my < -90 ? my + this.h + 180 : my;
      this.ctx.fillStyle = `rgba(186, 230, 253, ${0.22 * spaceAlpha})`;
      this.ctx.beginPath();
      this.ctx.arc(mx, moonY, 18, 0, Math.PI * 2);
      this.ctx.fill();

      // Deep space nebula glow (Floors 26+)
      if (f >= 25) {
        const nebAlpha = Math.min(1, (f - 25) / 10) * 0.16;
        const neb = this.ctx.createRadialGradient(
          this.w * 0.35,
          this.h * 0.4,
          10,
          this.w * 0.35,
          this.h * 0.4,
          this.w * 0.45,
        );
        neb.addColorStop(0, `rgba(236, 72, 153, ${nebAlpha})`);
        neb.addColorStop(0.5, `rgba(99, 102, 241, ${nebAlpha * 0.7})`);
        neb.addColorStop(1, 'rgba(0,0,0,0)');
        this.ctx.fillStyle = neb;
        this.ctx.fillRect(0, 0, this.w, this.h);
      }

      this.ctx.restore();
    }

    // Shooting stars
    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const st = this.shootingStars[i];
      st.x += st.vx;
      st.y += st.vy;
      st.life -= 0.025;
      if (st.life <= 0) {
        this.shootingStars.splice(i, 1);
        continue;
      }
      this.ctx.save();
      this.ctx.strokeStyle = `rgba(255, 255, 255, ${st.life * 0.7})`;
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.moveTo(st.x, st.y);
      this.ctx.lineTo(st.x - st.vx * 4, st.y - st.vy * 4);
      this.ctx.stroke();
      this.ctx.restore();
    }
  }

  private animate(): void {
    this.time += 0.016;

    if (!this.paused) {
      if (this.hitStopFrames > 0) {
        this.hitStopFrames -= 1;
      } else {
        this.updatePhysics();
      }
    }

    this.camY += (this.targetCamY - this.camY) * 0.09;
    if (this.shake > 0.1) {
      this.shake *= 0.85;
    } else {
      this.shake = 0;
    }

    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }

    this.drawBackground();

    const baseScreenY = this.h * 0.72 + this.camY;
    const activeGate = this.ledges.find(
      (gl) => gl.type === 'gate' && !gl.cleared && gl.index > this.orb.ledgeIndex,
    );

    for (const l of this.ledges) {
      if (l.broken) continue;
      const sy = baseScreenY + l.y + l.bounceAnim;
      if (sy < -60 || sy > this.h + 80) continue;

      const isCurrent = l.index === this.orb.ledgeIndex;
      const isGate = l.type === 'gate' && !l.cleared;
      const isCrumble = l.type === 'crumble';
      const isSpring = l.type === 'spring';
      const isHeal = l.type === 'heal';
      const isLockedAboveGate = activeGate && l.index > activeGate.index;
      const shakeX = isCrumble && l.crumbling ? (Math.random() - 0.5) * 6 : 0;
      const baseAlpha =
        isCrumble && l.crumbling ? Math.max(0.25, l.crumbleLeft / l.crumbleTime) : 1;
      const alpha = isLockedAboveGate ? 0.25 : baseAlpha;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = isGate
        ? 'rgba(168, 85, 247, 0.96)'
        : isSpring
          ? 'rgba(45, 212, 191, 0.96)'
          : isHeal
            ? 'rgba(251, 113, 133, 0.96)'
            : isCrumble
              ? 'rgba(251, 146, 60, 0.95)'
              : isCurrent
                ? 'rgba(253, 230, 138, 0.92)'
                : 'rgba(241, 245, 249, 0.88)';
      ctx.shadowColor = isGate
        ? 'rgba(168, 85, 247, 0.85)'
        : isSpring
          ? 'rgba(45, 212, 191, 0.8)'
          : isHeal
            ? 'rgba(251, 113, 133, 0.75)'
            : isCrumble
              ? 'rgba(251, 146, 60, 0.65)'
              : isCurrent
                ? 'rgba(253, 230, 138, 0.45)'
                : 'rgba(15, 23, 42, 0.35)';
      ctx.shadowBlur = isGate || isSpring ? 24 : isCrumble || isHeal ? 16 : isCurrent ? 16 : 8;
      ctx.beginPath();
      ctx.roundRect(l.x - l.w / 2 + shakeX, sy, l.w, l.h, 7);
      ctx.fill();

      if (!isGate && !isCrumble && !isSpring && !isHeal && l.index > 0) {
        const pulse = 0.55 + 0.35 * Math.sin(this.time * 4 + l.index);
        ctx.fillStyle = `rgba(245, 158, 11, ${pulse})`;
        ctx.fillRect(l.x - 11 + shakeX, sy + 2, 22, 4);
      }

      if (isSpring) {
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⚡ קפיץ', l.x + shakeX, sy - 6);
      } else if (isHeal) {
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('❤️ ריפוי', l.x + shakeX, sy - 6);
      } else if (isGate) {
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.25)';
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(0, sy + l.h / 2);
        ctx.lineTo(this.w, sy + l.h / 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🔒 חובה', l.x + shakeX, sy - 6);
      }

      if (isCrumble && l.crumbling) {
        const ratio = Math.max(0, l.crumbleLeft / l.crumbleTime);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.fillRect(l.x - l.w / 2 + shakeX, sy + l.h - 3, l.w * ratio, 3);
      }
      ctx.restore();
    }

    // Collectibles (Gems & Shields)
    for (const g of this.gems) {
      if (g.collected) continue;
      const gy = baseScreenY + g.y + Math.sin(this.time * 3 + g.pulse) * 5;
      if (gy < -40 || gy > this.h + 40) continue;

      ctx.save();
      ctx.translate(g.x, gy);
      if (g.kind === 'shield') {
        ctx.strokeStyle = '#67e8f9';
        ctx.fillStyle = 'rgba(34, 211, 238, 0.25)';
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 16;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, g.r + Math.sin(this.time * 4) * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = '11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🛡️', 0, 1);
      } else {
        ctx.rotate(this.time * 1.5 + g.pulse);
        ctx.fillStyle = '#38bdf8';
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(0, -g.r);
        ctx.lineTo(g.r, 0);
        ctx.lineTo(0, g.r);
        ctx.lineTo(-g.r, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.r += (sw.maxR - sw.r) * 0.14;
      sw.alpha -= 0.032;
      if (sw.alpha <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = sw.alpha;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sw.x, baseScreenY + sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Slingshot trajectory & power ring
    if (this.aiming && this.orb.grounded) {
      const dx = this.dragStartX - this.dragX;
      const dy = this.dragStartY - this.dragY;
      const dist = Math.hypot(dx, dy);
      if (dist >= 16) {
        const clamped = Math.min(dist, MAX_PULL);
        const powerRatio = clamped / MAX_PULL;
        const nx = dx / dist;
        const ny = dy / dist;

        if (ny <= -0.1) {
          const ox = this.orb.x;
          const oy = baseScreenY + this.orb.y;
          const ringColor =
            powerRatio > 0.8 ? '#fb7185' : powerRatio > 0.45 ? '#fde047' : '#4ade80';

          // Power ring around orb
          ctx.save();
          ctx.strokeStyle = ringColor;
          ctx.lineWidth = 3;
          ctx.globalAlpha = 0.75;
          ctx.beginPath();
          ctx.arc(ox, oy, ORB_RADIUS + 8 + powerRatio * 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * powerRatio);
          ctx.stroke();

          // Slingshot pull line
          ctx.strokeStyle = 'rgba(255,255,255,0.28)';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(ox - nx * clamped * 0.45, oy - ny * clamped * 0.45);
          ctx.stroke();
          ctx.restore();

          let px = this.orb.x;
          let py = this.orb.y;
          let pvx = nx * clamped * LAUNCH_POWER;
          let pvy = ny * clamped * LAUNCH_POWER;
          for (let i = 0; i < 20; i++) {
            pvy += GRAVITY;
            px += pvx;
            py += pvy;
            if (px < ORB_RADIUS) {
              px = ORB_RADIUS;
              pvx *= -0.78;
            }
            if (px > this.w - ORB_RADIUS) {
              px = this.w - ORB_RADIUS;
              pvx *= -0.78;
            }
            ctx.fillStyle = `rgba(255, 255, 255, ${0.88 - i * 0.04})`;
            ctx.beginPath();
            ctx.arc(px, baseScreenY + py, Math.max(2, 4.5 - i * 0.14), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // Skin & Orb Trail
    const skin = getSkinById(this.progress.selectedSkin);
    const dynamicGlow =
      skin.id === 'prism'
        ? `hsl(${Math.round((this.time * 140) % 360)}, 90%, 68%)`
        : skin.glowColor;

    for (let i = 0; i < this.trail.length; i++) {
      const tr = this.trail[i];
      const a = (i / this.trail.length) * (this.fever ? 0.72 : 0.48);
      ctx.fillStyle =
        skin.id === 'prism'
          ? `hsla(${Math.round((this.time * 140 + i * 16) % 360)}, 90%, 68%, ${a})`
          : `${skin.trailColor}${a})`;
      ctx.beginPath();
      ctx.arc(
        tr.x,
        baseScreenY + tr.y,
        ORB_RADIUS * (i / this.trail.length) * (this.fever ? 1.05 : 0.85),
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    // Glowing Orb with squash & stretch
    ctx.save();
    const ox = this.orb.x;
    const oy = baseScreenY + this.orb.y;
    ctx.translate(ox, oy);
    ctx.scale(this.orb.scaleX, this.orb.scaleY);

    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, ORB_RADIUS * (this.fever ? 2.6 : 2.1));
    glow.addColorStop(0, skin.coreColor);
    glow.addColorStop(0.45, dynamicGlow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, ORB_RADIUS * (this.fever ? 2.6 : 2.1), 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = skin.coreColor;
    ctx.beginPath();
    ctx.arc(0, 0, ORB_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    // Skin-specific visual flair
    if (skin.id === 'nebula' || skin.id === 'galaxy') {
      const orbitAngle = this.time * 3.2;
      const moonX = Math.cos(orbitAngle) * (ORB_RADIUS + 8);
      const moonY = Math.sin(orbitAngle) * (ORB_RADIUS + 8);
      ctx.fillStyle = skin.id === 'galaxy' ? '#fde047' : '#e9d5ff';
      ctx.beginPath();
      ctx.arc(moonX, moonY, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (skin.id === 'cyber') {
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, ORB_RADIUS + 3.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (skin.id === 'frost') {
      ctx.save();
      ctx.rotate(this.time * 1.5);
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-7, -7, 14, 14);
      ctx.restore();
    }

    // Active Shield Aura
    if (this.hasShield) {
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, ORB_RADIUS + 6 + Math.sin(this.time * 5) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += pt.gravity;
      pt.vx *= 0.985;
      pt.life -= 0.022;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = pt.life;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, baseScreenY + pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Floating score texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy;
      ft.life -= 0.02;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = ft.life;
      ctx.font = `bold ${Math.round(20 * ft.scale)}px Heebo, sans-serif`;
      ctx.textAlign = 'center';
      ctx.shadowColor = ft.color;
      ctx.shadowBlur = 12;
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, baseScreenY + ft.y);
      ctx.restore();
    }

    // Fever mode border aura
    if (this.fever) {
      const pulse = 0.16 + 0.1 * Math.sin(this.time * 6);
      ctx.save();
      ctx.strokeStyle = `rgba(251, 191, 36, ${pulse})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, this.w, this.h);
      ctx.restore();
    }

    // Dopamine screen flash
    if (this.flashAlpha > 0.01) {
      ctx.save();
      ctx.fillStyle = this.flashColor;
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillRect(0, 0, this.w, this.h);
      ctx.restore();
      this.flashAlpha *= 0.84;
    }

    ctx.restore();
  }
}
