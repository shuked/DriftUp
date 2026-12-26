import type { HudSnapshot } from '../game/types';

interface HudProps {
  hud: HudSnapshot;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onPause: () => void;
  onReset: () => void;
}

export function Hud({ hud, soundEnabled, onToggleSound, onPause, onReset }: HudProps) {
  const livesDisplay =
    hud.mode === 'zen'
      ? '∞ זן'
      : '❤️'.repeat(Math.max(0, hud.lives)) + '🖤'.repeat(Math.max(0, hud.maxLives - hud.lives));

  return (
    <div className="absolute top-0 left-0 right-0 p-3 sm:p-4 flex items-center justify-between gap-2 pointer-events-none z-10">
      <div className="glass rounded-2xl px-3.5 sm:px-4 py-2 flex items-center gap-3 sm:gap-4 pointer-events-auto">
        <div>
          <div className="text-[11px] opacity-75">קומה</div>
          <div className="text-xl sm:text-2xl font-bold leading-none tabular-nums">
            {hud.floor}
          </div>
        </div>
        <div className="h-7 w-px bg-white/20" />
        <div>
          <div className="text-[11px] opacity-75">ניקוד</div>
          <div className="text-xl sm:text-2xl font-bold leading-none tabular-nums text-amber-300">
            {hud.score}
          </div>
        </div>
        <div className="h-7 w-px bg-white/20 hidden sm:block" />
        <div className="hidden sm:block">
          <div className="text-[11px] opacity-75">שיא</div>
          <div className="text-lg font-semibold leading-none tabular-nums">{hud.bestFloor}</div>
        </div>
        <div className="h-7 w-px bg-white/20" />
        <div>
          <div className="text-[11px] opacity-75">חיים</div>
          <div className="text-sm sm:text-base leading-none tracking-tight">{livesDisplay}</div>
        </div>
        <div className="h-7 w-px bg-white/20" />
        <div>
          <div className="text-[11px] opacity-75">יהלומים</div>
          <div className="text-sm sm:text-base font-semibold leading-none tabular-nums text-sky-300">
            💎 {hud.totalGems}
          </div>
        </div>
      </div>

      {/* Combo / Fever / Shield Badges */}
      <div className="flex items-center gap-2 pointer-events-none">
        {hud.hasShield && (
          <div className="glass rounded-full px-3 py-1 text-xs font-bold text-cyan-300 border-cyan-400/40 animate-pulse">
            🛡️ מגן
          </div>
        )}
        <div
          className={`glass rounded-full px-3.5 py-1.5 text-sm font-bold transition-all duration-200 ${
            hud.fever
              ? 'text-amber-200 bg-amber-500/35 border-amber-300/60 scale-105 shadow-lg shadow-amber-500/30'
              : 'text-amber-300'
          } ${hud.combo >= 2 ? 'opacity-100 scale-100' : 'opacity-0 scale-90'}`}
        >
          {hud.fever ? `🔥 FEVER x${hud.combo} (x2)` : `x${hud.combo} קומבו`}
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
        <button
          type="button"
          onClick={onPause}
          title="השהיה"
          className="glass w-10 h-10 rounded-xl flex items-center justify-center hover:scale-105 active:scale-95 transition cursor-pointer"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 9v6m4-6v6" />
          </svg>
        </button>
        <button
          type="button"
          onClick={onToggleSound}
          title="צליל"
          className="glass w-10 h-10 rounded-xl flex items-center justify-center hover:scale-105 active:scale-95 transition cursor-pointer"
        >
          {soundEnabled ? (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M11 5L6 9H2v6h4l5 4V5z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.54 8.46a5 5 0 010 7.07" />
            </svg>
          ) : (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M11 5L6 9H2v6h4l5 4V5z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M23 9l-6 6M17 9l6 6" />
            </svg>
          )}
        </button>
        <button
          type="button"
          onClick={onReset}
          title="התחל מחדש"
          className="glass w-10 h-10 rounded-xl flex items-center justify-center hover:scale-105 active:scale-95 transition cursor-pointer"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
