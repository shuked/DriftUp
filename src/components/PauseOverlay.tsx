interface PauseOverlayProps {
  visible: boolean;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}

export function PauseOverlay({
  visible,
  onResume,
  onRestart,
  onMainMenu,
}: PauseOverlayProps) {
  if (!visible) return null;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="glass rounded-3xl p-7 max-w-xs w-full text-center shadow-2xl">
        <div className="text-3xl mb-2">⏸️</div>
        <h2 className="text-2xl font-bold mb-1">המשחק מושהה</h2>
        <p className="text-xs opacity-75 mb-5">קחו נשימה עמוקה והמשיכו לטפס</p>
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 rounded-2xl bg-amber-400 text-slate-900 font-bold text-base shadow-lg hover:bg-amber-300 active:scale-95 transition cursor-pointer"
          >
            המשך משחק
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 font-semibold text-sm transition cursor-pointer"
          >
            התחל מחדש
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 font-semibold text-sm transition cursor-pointer"
          >
            תפריט ראשי
          </button>
        </div>
      </div>
    </div>
  );
}
