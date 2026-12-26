import type { BallSkin, PersistentProgress, SkinId } from './types';

const STORAGE_KEY = 'driftup_progress_v2';
const LEGACY_BEST_KEY = 'driftup_best';

export const BALL_SKINS: BallSkin[] = [
  {
    id: 'sun',
    name: 'שמש זהובה',
    cost: 0,
    coreColor: '#fffbeb',
    glowColor: '#fde047',
    trailColor: 'rgba(254, 243, 199, ',
    previewGradient: 'from-amber-300 to-yellow-100',
  },
  {
    id: 'aurora',
    name: 'זוהר צפוני',
    cost: 15,
    coreColor: '#ecfeff',
    glowColor: '#2dd4bf',
    trailColor: 'rgba(94, 234, 212, ',
    previewGradient: 'from-teal-400 to-cyan-200',
  },
  {
    id: 'emerald',
    name: 'יער קסום',
    cost: 20,
    coreColor: '#ecfdf5',
    glowColor: '#34d399',
    trailColor: 'rgba(52, 211, 153, ',
    previewGradient: 'from-emerald-400 to-lime-200',
  },
  {
    id: 'inferno',
    name: 'להבה קוסמית',
    cost: 30,
    coreColor: '#fff7ed',
    glowColor: '#fb7185',
    trailColor: 'rgba(251, 146, 60, ',
    previewGradient: 'from-rose-500 to-amber-300',
  },
  {
    id: 'nebula',
    name: 'ערפילית סגולה',
    cost: 40,
    coreColor: '#faf5ff',
    glowColor: '#a855f7',
    trailColor: 'rgba(168, 85, 247, ',
    previewGradient: 'from-purple-500 to-fuchsia-300',
  },
  {
    id: 'prism',
    name: 'פריזמה קשתית',
    cost: 50,
    coreColor: '#ffffff',
    glowColor: '#c084fc',
    trailColor: 'rgba(192, 132, 252, ',
    previewGradient: 'from-fuchsia-400 via-sky-400 to-amber-300',
  },
  {
    id: 'frost',
    name: 'קריסטל קרח',
    cost: 60,
    coreColor: '#f0f9ff',
    glowColor: '#38bdf8',
    trailColor: 'rgba(125, 211, 252, ',
    previewGradient: 'from-sky-400 to-indigo-200',
  },
  {
    id: 'cyber',
    name: 'ניאון סייבר',
    cost: 80,
    coreColor: '#fdf4ff',
    glowColor: '#f472b6',
    trailColor: 'rgba(244, 114, 182, ',
    previewGradient: 'from-pink-500 via-purple-500 to-cyan-400',
  },
  {
    id: 'galaxy',
    name: 'גלקסיה מלכותית',
    cost: 120,
    coreColor: '#fef9c3',
    glowColor: '#818cf8',
    trailColor: 'rgba(129, 140, 248, ',
    previewGradient: 'from-indigo-500 via-violet-500 to-amber-300',
  },
];

export function getSkinById(id: SkinId): BallSkin {
  return BALL_SKINS.find((s) => s.id === id) ?? BALL_SKINS[0];
}

export function loadProgress(): PersistentProgress {
  const legacyBest = parseInt(localStorage.getItem(LEGACY_BEST_KEY) || '1', 10) || 1;
  const fallback: PersistentProgress = {
    bestFloor: legacyBest,
    bestScore: 0,
    maxCombo: 0,
    totalGems: 0,
    unlockedSkins: ['sun'],
    selectedSkin: 'sun',
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistentProgress>;
    const unlocked = Array.isArray(parsed.unlockedSkins) && parsed.unlockedSkins.length > 0
      ? parsed.unlockedSkins
      : (['sun'] as SkinId[]);
    return {
      bestFloor: Math.max(legacyBest, parsed.bestFloor ?? 1),
      bestScore: parsed.bestScore ?? 0,
      maxCombo: parsed.maxCombo ?? 0,
      totalGems: parsed.totalGems ?? 0,
      unlockedSkins: unlocked,
      selectedSkin: parsed.selectedSkin ?? 'sun',
    };
  } catch {
    return fallback;
  }
}

export function saveProgress(progress: PersistentProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    localStorage.setItem(LEGACY_BEST_KEY, String(progress.bestFloor));
  } catch {
    // Ignore storage quota errors
  }
}
