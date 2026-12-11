import React, { useEffect, useState } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import {
  TUTORIAL_PUZZLE,
  cellsEqual,
  isAdjacent,
  validatePath,
} from '../game/engine';
import { Cell, Path } from '../game/types';
import { useGameStore } from '../store/useGameStore';
import { trackEvent } from '../utils/analytics';
import { soundFx } from '../utils/audio';
import { PuzzleBoard } from './PuzzleBoard';
import { Button, Card } from './ui/Primitives';

interface TutorialOverlayProps {
  onComplete: () => void;
  onSkip: () => void;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  onComplete,
  onSkip,
}) => {
  const settings = useGameStore((s) => s.settings);
  const [path, setPath] = useState<Path>([]);
  const [shakeTick, setShakeTick] = useState(0);
  const [won, setWon] = useState(false);

  useEffect(() => {
    trackEvent('tutorial_start');
  }, []);

  const currentStep =
    path.length === 0 ? 1 : path.length < 5 ? 2 : 3;

  const stepMessages: Record<number, string> = {
    1: 'Step 1 of 3 · Start by touching or clicking 1',
    2: 'Step 2 of 3 · Draw through every square without lifting',
    3: 'Step 3 of 3 · Reach the numbers in order (1 → 2 → 3)',
  };

  const handleCell = (cell: Cell) => {
    if (won) return;

    if (path.length >= 2 && cellsEqual(cell, path[path.length - 2])) {
      setPath((p) => p.slice(0, -1));
      soundFx.undo(settings.soundEnabled);
      return;
    }

    const existingIdx = path.findIndex((c) => cellsEqual(c, cell));
    if (existingIdx >= 0) {
      if (existingIdx === path.length - 1) return;
      setPath((p) => p.slice(0, existingIdx + 1));
      return;
    }

    let next: Path;
    if (path.length === 0) {
      if (cell.row !== 0 || cell.col !== 0) {
        setShakeTick((t) => t + 1);
        soundFx.invalid(settings.soundEnabled);
        return;
      }
      next = [cell];
    } else {
      if (!isAdjacent(path[path.length - 1], cell)) return;
      next = [...path, cell];
    }

    const res = validatePath(TUTORIAL_PUZZLE.size, TUTORIAL_PUZZLE.checkpoints, next);
    if (!res.valid) {
      setShakeTick((t) => t + 1);
      soundFx.invalid(settings.soundEnabled);
      return;
    }

    soundFx.step(settings.soundEnabled, next.length);
    setPath(next);

    if (res.complete) {
      setWon(true);
      soundFx.win(settings.soundEnabled);
      window.setTimeout(() => {
        onComplete();
      }, 950);
    }
  };

  const handleDir = (dr: number, dc: number) => {
    if (won) return;
    if (path.length === 0) {
      handleCell({ row: 0, col: 0 });
      return;
    }
    const head = path[path.length - 1];
    const next = { row: head.row + dr, col: head.col + dc };
    if (next.row < 0 || next.row >= 3 || next.col < 0 || next.col >= 3) {
      setShakeTick((t) => t + 1);
      return;
    }
    handleCell(next);
  };

  return (
    <Card className="p-5 sm:p-6 max-w-lg mx-auto" data-testid="tutorial-card">
      <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#ECE9E0] dark:border-[#2A313C]">
        <div>
          <p className="text-xs font-semibold text-[#2B4C7E] dark:text-[#6C9BFF]">
            Quick 20-Second Warm-Up
          </p>
          <h1 className="text-xl font-bold tracking-tight mt-0.5">
            How Daily Path Works
          </h1>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onSkip}
          aria-label="Skip tutorial and play today's puzzle"
        >
          Skip
        </Button>
      </div>

      <div className="mt-4">
        <p className="text-sm font-medium text-[#171A1F] dark:text-[#F1F3F6] text-center mb-4">
          {won ? 'Nice! Here is today’s puzzle...' : stepMessages[currentStep]}
        </p>

        <div className="relative">
          <PuzzleBoard
            puzzle={TUTORIAL_PUZZLE}
            path={path}
            won={won}
            shakeTick={shakeTick}
            colorBlindMode={settings.colorBlindMode}
            reducedMotion={settings.reducedMotion}
            onCellInteract={handleCell}
            onStepDirection={handleDir}
            onUndo={() => setPath((p) => p.slice(0, -1))}
            onReset={() => setPath([])}
            maxWidthPx={310}
          />

          {/* Subtle animated gesture hint before first move */}
          {path.length === 0 && !settings.reducedMotion && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 w-[260px] h-[260px] z-30"
            >
              <div className="w-7 h-7 rounded-full bg-[#2B4C7E]/90 text-white border-2 border-white shadow-md flex items-center justify-center animate-demo-cursor">
                <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="currentColor">
                  <path d="M4 2l8 6-3.5 1 2 4-1.5.7-2-4L4 12V2z" />
                </svg>
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          {won ? (
            <div className="w-full flex items-center justify-center gap-2 text-[#0D9488] dark:text-[#2DD4BF] font-semibold text-sm py-2">
              <CheckCircle2 className="w-5 h-5" />
              <span>Nice! Loading today’s puzzle...</span>
            </div>
          ) : (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPath([])}
                disabled={path.length === 0}
              >
                <RotateCcw className="w-4 h-4" />
                Reset demo
              </Button>
              <span className="text-xs text-[#555E6B] dark:text-[#9AA5B5] tabular-nums">
                {path.length} / 9 squares
              </span>
            </>
          )}
        </div>
      </div>
    </Card>
  );
};
