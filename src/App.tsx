import { useCallback, useEffect, useRef, useState } from 'react';
import { GameOverOverlay } from './components/GameOverOverlay';
import { Hud } from './components/Hud';
import { PauseOverlay } from './components/PauseOverlay';
import { SkinShopModal } from './components/SkinShopModal';
import { StartOverlay } from './components/StartOverlay';
import { soundEngine } from './game/audio';
import { DriftUpEngine } from './game/engine';
import { loadProgress } from './game/storage';
import type { GameMode, HudSnapshot, PersistentProgress, SkinId } from './game/types';

const INITIAL_PROGRESS = loadProgress();

const INITIAL_HUD: HudSnapshot = {
  floor: 1,
  score: 0,
  combo: 0,
  runMaxCombo: 0,
  runGems: 0,
  lives: 3,
  maxLives: 3,
  bestFloor: INITIAL_PROGRESS.bestFloor,
  bestScore: INITIAL_PROGRESS.bestScore,
  totalGems: INITIAL_PROGRESS.totalGems,
  hasShield: false,
  fever: false,
  mode: 'classic',
  gameOver: false,
  newBestFloor: false,
  newBestScore: false,
  showHint: true,
};

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<DriftUpEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [progress, setProgress] = useState<PersistentProgress>(INITIAL_PROGRESS);
  const [selectedMode, setSelectedMode] = useState<GameMode>('classic');
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 1800);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new DriftUpEngine(canvas, {
      onHudChange: (snapshot) => setHud(snapshot),
      onToast: showToast,
      onProgressChange: (nextProgress) => setProgress(nextProgress),
    });
    engineRef.current = engine;
    const unmount = engine.mount();

    return () => {
      unmount();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [showToast]);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundEngine.setEnabled(next);
  };

  const handleStart = () => {
    setStarted(true);
    setPaused(false);
    engineRef.current?.startGame(selectedMode, true);
  };

  const handleReset = () => {
    setStarted(true);
    setPaused(false);
    engineRef.current?.startGame(selectedMode, false);
    showToast('התחלה חדשה!');
  };

  const handlePause = () => {
    if (!started || hud.gameOver) return;
    setPaused(true);
    engineRef.current?.setPaused(true);
  };

  const handleResume = () => {
    setPaused(false);
    engineRef.current?.setPaused(false);
  };

  const handleMainMenu = () => {
    setPaused(false);
    setStarted(false);
    engineRef.current?.setPaused(false);
    engineRef.current?.startGame(selectedMode, false);
  };

  const handleSelectOrUnlockSkin = (skinId: SkinId) => {
    const success = engineRef.current?.unlockSkin(skinId);
    if (success) {
      showToast('הסקין הופעל! ✨');
    }
  };

  return (
    <div className="h-screen w-screen relative overflow-hidden">
      <canvas ref={canvasRef} className="block w-full h-full" />

      <Hud
        hud={hud}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onPause={handlePause}
        onReset={handleReset}
      />

      {/* Floating Toast */}
      <div
        className={`absolute top-20 left-1/2 -translate-x-1/2 pointer-events-none z-20 transition-opacity duration-300 ${
          toast ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="glass rounded-full px-4 py-1.5 text-sm font-medium whitespace-nowrap">
          {toast ?? ''}
        </div>
      </div>

      {/* Bottom Hint */}
      <div
        className={`absolute bottom-6 left-1/2 -translate-x-1/2 pointer-events-none z-10 transition-opacity duration-300 ${
          hud.showHint ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="glass rounded-full px-4 py-1.5 text-xs opacity-90 whitespace-nowrap">
          משכו אחורה כדי לכוון ושחררו כדי לקפוץ למעלה
        </div>
      </div>

      <StartOverlay
        progress={progress}
        selectedMode={selectedMode}
        visible={!started}
        onSelectMode={setSelectedMode}
        onOpenShop={() => setShopOpen(true)}
        onStart={handleStart}
      />

      <PauseOverlay
        visible={started && paused && !hud.gameOver}
        onResume={handleResume}
        onRestart={handleReset}
        onMainMenu={handleMainMenu}
      />

      <GameOverOverlay
        hud={hud}
        onPlayAgain={handleReset}
        onMainMenu={handleMainMenu}
      />

      <SkinShopModal
        visible={shopOpen}
        progress={progress}
        onSelectOrUnlock={handleSelectOrUnlockSkin}
        onClose={() => setShopOpen(false)}
      />
    </div>
  );
}

export default App;
