import type { GameMode, PersistentProgress } from '../game/types';

interface StartOverlayProps {
  progress: PersistentProgress;
  selectedMode: GameMode;
  visible: boolean;
  onSelectMode: (mode: GameMode) => void;
  onOpenShop: () => void;
  onStart: () => void;
}

export function StartOverlay({
  progress,
  selectedMode,
  visible,
  onSelectMode,
  onOpenShop,
  onStart,
}: StartOverlayProps) {
  if (!visible) return null;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-sm transition-opacity duration-300">
      <div className="glass rounded-3xl p-7 max-w-xs w-full text-center shadow-2xl border border-white/25">
        <div className="w-16 h-16 mx-auto mb-3 rounded-2xl bg-gradient-to-tr from-amber-400 to-yellow-200 flex items-center justify-center shadow-lg shadow-amber-400/30">
          <span className="text-3xl">✨</span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight mb-1">Drift Up</h1>
        <p className="text-sm opacity-80 mb-4">כוונו, שחררו וטפסו הכי גבוה שאפשר!</p>

        {/* Legend */}
        <div className="grid grid-cols-4 gap-1.5 mb-4 text-[10px]">
          <div className="rounded-xl bg-white/10 p-1.5">
            <div className="w-6 h-2 mx-auto mb-1 rounded bg-slate-100" />
            <div className="font-medium">רגיל</div>
          </div>
          <div className="rounded-xl bg-white/10 p-1.5">
            <div className="w-6 h-2 mx-auto mb-1 rounded bg-purple-400" />
            <div className="font-medium">חובה</div>
          </div>
          <div className="rounded-xl bg-white/10 p-1.5">
            <div className="w-6 h-2 mx-auto mb-1 rounded bg-orange-400" />
            <div className="font-medium">מתפורר</div>
          </div>
          <div className="rounded-xl bg-white/10 p-1.5">
            <div className="w-6 h-2 mx-auto mb-1 rounded bg-teal-400" />
            <div className="font-medium">קפיץ</div>
          </div>
        </div>

        {/* Mode Toggle */}
        <div className="grid grid-cols-2 gap-2 mb-4 p-1 rounded-2xl bg-white/10">
          <button
            type="button"
            onClick={() => onSelectMode('classic')}
            className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              selectedMode === 'classic'
                ? 'bg-amber-400 text-slate-900 shadow'
                : 'text-white/80 hover:text-white'
            }`}
          >
            🔥 קלאסי (3 חיים)
          </button>
          <button
            type="button"
            onClick={() => onSelectMode('zen')}
            className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              selectedMode === 'zen'
                ? 'bg-sky-400 text-slate-900 shadow'
                : 'text-white/80 hover:text-white'
            }`}
          >
            🧘 מצב זן (רגוע)
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-2 mb-5 text-xs">
          <div className="rounded-xl bg-white/10 py-2 px-1">
            <div className="opacity-70 text-[10px]">שיא קומה</div>
            <div className="font-bold text-amber-300">{progress.bestFloor}</div>
          </div>
          <div className="rounded-xl bg-white/10 py-2 px-1">
            <div className="opacity-70 text-[10px]">שיא ניקוד</div>
            <div className="font-bold text-amber-300">{progress.bestScore}</div>
          </div>
          <div className="rounded-xl bg-white/10 py-2 px-1">
            <div className="opacity-70 text-[10px]">יהלומים</div>
            <div className="font-bold text-sky-300">💎 {progress.totalGems}</div>
          </div>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onStart}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-900 font-bold text-lg shadow-lg shadow-amber-400/25 hover:brightness-105 active:scale-95 transition cursor-pointer"
          >
            התחל משחק
          </button>
          <button
            type="button"
            onClick={onOpenShop}
            className="w-full py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-semibold text-sm transition cursor-pointer"
          >
            🎨 סקינים לכדור
          </button>
        </div>
      </div>
    </div>
  );
}
