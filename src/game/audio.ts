import * as Tone from 'tone';

const PENTATONIC_SCALE = [
  'C4',
  'D4',
  'E4',
  'G4',
  'A4',
  'C5',
  'D5',
  'E5',
  'G5',
  'A5',
  'C6',
];

class SoundEngine {
  private marimba: Tone.PolySynth | null = null;
  private bell: Tone.Synth | null = null;
  private whooshNoise: Tone.NoiseSynth | null = null;
  private whooshFilter: Tone.Filter | null = null;
  private bassDrop: Tone.Synth | null = null;
  private enabled = true;
  private initialized = false;

  public async init(): Promise<void> {
    if (this.initialized) return;
    try {
      await Tone.start();

      const limiter = new Tone.Limiter(-3).toDestination();
      const reverb = new Tone.Reverb({ decay: 2.4, preDelay: 0.02, wet: 0.36 }).connect(limiter);
      const delay = new Tone.FeedbackDelay({
        delayTime: '8n.',
        feedback: 0.2,
        wet: 0.14,
      }).connect(reverb);

      // Warm kalimba / marimba FM synth for landings & chords
      const marimba = new Tone.PolySynth(Tone.FMSynth, {
        harmonicity: 2,
        modulationIndex: 1.6,
        oscillator: { type: 'sine' },
        modulation: { type: 'triangle' },
        envelope: { attack: 0.008, decay: 0.42, sustain: 0.06, release: 1.3 },
        modulationEnvelope: { attack: 0.005, decay: 0.18, sustain: 0, release: 0.3 },
      }).connect(delay);
      marimba.volume.value = -11;
      this.marimba = marimba;

      // Crystal bell synth for gems & high sparkles
      const bell = new Tone.Synth({
        oscillator: { type: 'sine' },
        envelope: { attack: 0.004, decay: 0.28, sustain: 0.02, release: 0.9 },
      }).connect(delay);
      bell.volume.value = -14;
      this.bell = bell;

      // Filtered noise whoosh for slingshot launch
      const whooshFilter = new Tone.Filter({
        type: 'bandpass',
        frequency: 420,
        Q: 1.8,
      }).connect(reverb);
      const whooshNoise = new Tone.NoiseSynth({
        noise: { type: 'pink' },
        envelope: { attack: 0.02, decay: 0.14, sustain: 0, release: 0.08 },
      }).connect(whooshFilter);
      whooshNoise.volume.value = -20;
      this.whooshFilter = whooshFilter;
      this.whooshNoise = whooshNoise;

      // Soft warm sub-tone for damage
      const bassDrop = new Tone.Synth({
        oscillator: { type: 'sine' },
        envelope: { attack: 0.01, decay: 0.25, sustain: 0, release: 0.2 },
      }).connect(reverb);
      bassDrop.volume.value = -12;
      this.bassDrop = bassDrop;

      this.initialized = true;
    } catch {
      // Ignore audio initialization errors (e.g., autoplay restrictions)
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public playNote(floor: number): void {
    if (!this.enabled || !this.marimba) return;
    try {
      const offset = floor > 20 ? 3 : 0;
      const note = PENTATONIC_SCALE[(floor - 1 + offset) % PENTATONIC_SCALE.length];
      this.marimba.triggerAttackRelease(note, '4n');
    } catch {
      // Ignore playback errors
    }
  }

  public playLaunch(): void {
    if (!this.enabled) return;
    try {
      const now = Tone.now();
      if (this.whooshNoise && this.whooshFilter) {
        this.whooshFilter.frequency.setValueAtTime(340, now);
        this.whooshFilter.frequency.exponentialRampToValueAtTime(1400, now + 0.16);
        this.whooshNoise.triggerAttackRelease('16n', now);
      }
      if (this.bell) {
        this.bell.triggerAttackRelease('G4', '32n', now);
      }
    } catch {
      // Ignore
    }
  }

  public playPerfect(floor: number, combo: number): void {
    if (!this.enabled || !this.marimba) return;
    try {
      const idx = (floor - 1) % (PENTATONIC_SCALE.length - 4);
      const root = PENTATONIC_SCALE[idx];
      const third = PENTATONIC_SCALE[idx + 2];
      const fifth = PENTATONIC_SCALE[idx + 3];
      const now = Tone.now();
      this.marimba.triggerAttackRelease([root, third, fifth], '2n', now);

      if (this.bell) {
        const sparkleIdx = Math.min(PENTATONIC_SCALE.length - 1, idx + 4 + (combo >= 4 ? 1 : 0));
        this.bell.triggerAttackRelease(PENTATONIC_SCALE[sparkleIdx], '8n', now + 0.06);
      }
    } catch {
      // Ignore
    }
  }

  public playGem(combo: number): void {
    if (!this.enabled || !this.bell) return;
    try {
      const idx = Math.min(PENTATONIC_SCALE.length - 3, 4 + (combo % 5));
      const now = Tone.now();
      this.bell.triggerAttackRelease(PENTATONIC_SCALE[idx], '16n', now);
      this.bell.triggerAttackRelease(PENTATONIC_SCALE[idx + 2], '8n', now + 0.055);
    } catch {
      // Ignore
    }
  }

  public playSpring(): void {
    if (!this.enabled || !this.bell) return;
    try {
      const now = Tone.now();
      ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => {
        this.bell?.triggerAttackRelease(n, '16n', now + i * 0.042);
      });
    } catch {
      // Ignore
    }
  }

  public playGateOpen(): void {
    if (!this.enabled || !this.marimba) return;
    try {
      const now = Tone.now();
      this.marimba.triggerAttackRelease(['C4', 'G4', 'C5', 'E5'], '1n', now);
      this.bell?.triggerAttackRelease('G5', '4n', now + 0.12);
    } catch {
      // Ignore
    }
  }

  public playHeal(): void {
    if (!this.enabled || !this.marimba) return;
    try {
      const now = Tone.now();
      this.marimba.triggerAttackRelease(['F4', 'A4', 'C5'], '4n', now);
    } catch {
      // Ignore
    }
  }

  public playShieldSave(): void {
    if (!this.enabled || !this.marimba) return;
    try {
      const now = Tone.now();
      this.marimba.triggerAttackRelease(['E4', 'G4', 'B4', 'E5'], '2n', now);
    } catch {
      // Ignore
    }
  }

  public playFeverStart(): void {
    if (!this.enabled || !this.marimba) return;
    try {
      const now = Tone.now();
      this.marimba.triggerAttackRelease(['C5', 'E5', 'G5'], '2n', now);
      this.bell?.triggerAttackRelease('C6', '4n', now + 0.09);
    } catch {
      // Ignore
    }
  }

  public playDamage(): void {
    if (!this.enabled || !this.bassDrop) return;
    try {
      const now = Tone.now();
      this.bassDrop.triggerAttackRelease('G2', '8n', now);
      this.bassDrop.triggerAttackRelease('D2', '8n', now + 0.09);
    } catch {
      // Ignore
    }
  }
}

export const soundEngine = new SoundEngine();
