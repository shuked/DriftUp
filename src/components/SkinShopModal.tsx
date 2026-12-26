import { BALL_SKINS } from '../game/storage';
import type { PersistentProgress, SkinId } from '../game/types';

interface SkinShopModalProps {
  visible: boolean;
  progress: PersistentProgress;
  onSelectOrUnlock: (skinId: SkinId) => void;
  onClose: () => void;
}

export function SkinShopModal({
  visible,
  progress,
  onSelectOrUnlock,
  onClose,
}: SkinShopModalProps) {
  if (!visible) return null;

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md">
      <div className="glass rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-white/25">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold">חנות סקינים ✨</h2>
          <div className="rounded-full bg-white/15 px-3 py-1 text-sm font-bold text-sky-300">
            💎 {progress.totalGems}
          </div>
        </div>

        <div className="space-y-2.5 mb-5 max-h-[58vh] overflow-y-auto pl-1">
          {BALL_SKINS.map((skin) => {
            const unlocked = progress.unlockedSkins.includes(skin.id);
            const selected = progress.selectedSkin === skin.id;
            const canAfford = progress.totalGems >= skin.cost;

            return (
              <button
                key={skin.id}
                type="button"
                onClick={() => onSelectOrUnlock(skin.id)}
                disabled={!unlocked && !canAfford}
                className={`w-full flex items-center justify-between p-3 rounded-2xl border transition cursor-pointer ${
                  selected
                    ? 'bg-amber-400/20 border-amber-300/70'
                    : unlocked
                      ? 'bg-white/10 border-white/15 hover:bg-white/15'
                      : canAfford
                        ? 'bg-white/10 border-sky-400/40 hover:bg-white/15'
                        : 'bg-white/5 border-white/10 opacity-50 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-full bg-gradient-to-tr ${skin.previewGradient} shadow-md`}
                  />
                  <div className="text-right">
                    <div className="font-semibold text-sm">{skin.name}</div>
                    <div className="text-[11px] opacity-75">
                      {selected ? 'נבחר כעת' : unlocked ? 'פתוח לשימוש' : `עלות: 💎 ${skin.cost}`}
                    </div>
                  </div>
                </div>
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-xl ${
                    selected
                      ? 'bg-amber-400 text-slate-900'
                      : unlocked
                        ? 'bg-white/15 text-white'
                        : canAfford
                          ? 'bg-sky-400 text-slate-900'
                          : 'bg-white/10 text-white/60'
                  }`}
                >
                  {selected ? 'פעיל' : unlocked ? 'בחר' : 'קנה'}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 font-semibold text-sm transition cursor-pointer"
        >
          סגור
        </button>
      </div>
    </div>
  );
}
