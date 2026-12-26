import type { HudSnapshot } from '../game/types';

interface GameOverOverlayProps {
  hud: HudSnapshot;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export function GameOverOverlay({ hud, onPlayAgain, onMainMenu }: GameOverOverlayProps) {
  if (!hud.gameOver) return null;

  const isNewRecord = hud.newBestFloor || hud.newBestScore;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm">
      <div className="glass rounded-3xl p-7 max-w-xs w-full text-center shadow-2xl">
        <div className="text-4xl mb-2">{isNewRecord ? '🏆' : '💔'}</div>
        <h2 className="text-2xl font-bold mb-1">
          {isNewRecord ? 'שיא חדש!' : 'נגמרו החיים!'}
        </h2>
        <p className="text-sm opacity-80 mb-5">
          {isNewRecord
            ? 'כל הכבוד! שברת את השיא האישי שלך'
            : 'הטיפוס הסתיים הפעם, בואו ננסה לשבור את השיא'}
        </p>
        <div className="grid grid-cols-2 gap-2.5 mb-5">
          <div className="rounded-2xl bg-white/10 p-3">
            <div className="text-xs opacity-70">קומה</div>
            <div className="text-2xl font-bold tabular-nums">{hud.floor}</div>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <div className="text-xs opacity-70">ניקוד</div>
            <div className="text-2xl font-bold tabular-nums text-amber-300">{hud.score}</div>
          </div>
          <div className="rounded-2xl bg-white/10 p-2.5">
            <div className="text-[11px] opacity-70">קומבו מקסימלי</div>
            <div className="text-lg font-bold tabular-nums text-orange-300">x{hud.runMaxCombo}</div>
          </div>
          <div className="rounded-2xl bg-white/10 p-2.5">
            <div className="text-[11px] opacity-70">יהלומים שנאספו</div>
            <div className="text-lg font-bold tabular-nums text-sky-300">💎 {hud.runGems}</div>
          </div>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onPlayAgain}
            className="w-full py-3 rounded-2xl bg-amber-400 text-slate-900 font-bold text-base shadow-lg hover:bg-amber-300 active:scale-95 transition cursor-pointer"
          >
            שחקו שוב
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 font-semibold text-sm transition cursor-pointer"
          >
            תפריט ראשי וסקינים
          </button>
        </div>
      </div>
    </div>
  );
}
