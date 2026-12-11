import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Lightbulb,
  Play,
  RotateCcw,
  Undo2,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FEATURES } from '../config/features';
import { formatDisplayDate, formatTimeMmSs, getTodayUtc } from '../game/dates';
import { MAX_HINTS_PER_PUZZLE, TIER_CONFIGS, Tier } from '../game/types';
import { useGameStore } from '../store/useGameStore';
import { getExperimentFlags, trackEvent } from '../utils/analytics';
import { BelowBoardContent } from '../components/BelowBoardContent';
import { PuzzleBoard } from '../components/PuzzleBoard';
import { ResultPanel } from '../components/ResultPanel';
import { ShareModal } from '../components/ShareModal';
import { TutorialOverlay } from '../components/TutorialOverlay';
import { Button, ProgressBar, Tabs } from '../components/ui/Primitives';

interface HomePageProps {
  forceTutorial: boolean;
  onTutorialDone: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  forceTutorial,
  onTutorialDone,
}) => {
  const {
    mode,
    activeDate,
    activeTier,
    path,
    elapsedSeconds,
    hintsUsed,
    extraHintsGranted,
    hintPreview,
    status,
    invalidShakeTick,
    announcement,
    dailySolves,
    archiveSolves,
    tutorialDone,
    settings,
    getActivePuzzle,
    selectDailyTier,
    openDailyToday,
    startAtOrExtendTo,
    stepDirection,
    undoStep,
    resetBoard,
    requestHint,
    grantRewardedHint,
    completeTutorial,
    updateSettings,
    showToast,
  } = useGameStore();

  const [shareOpen, setShareOpen] = useState(false);
  const [watchingReward, setWatchingReward] = useState(false);
  const boardSectionRef = useRef<HTMLDivElement>(null);

  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const showTutorial = forceTutorial || (!tutorialDone && !autostart);

  const puzzle = useMemo(
    () => getActivePuzzle(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, activeDate, activeTier]
  );

  useEffect(() => {
    trackEvent('page_view', { path: '/' });
  }, []);

  useEffect(() => {
    document.body.dataset.state = showTutorial
      ? 'tutorial'
      : status === 'won'
        ? 'won'
        : 'playing';
  }, [showTutorial, status]);

  const experiments = useMemo(() => getExperimentFlags(), []);
  const today = getTodayUtc();
  const solveMapForDate =
    mode === 'archive' ? archiveSolves[activeDate] : dailySolves[today];

  useEffect(() => {
    if (mode === 'levels') {
      openDailyToday();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tierTabs = (['easy', 'medium', 'hard'] as Tier[]).map((t) => ({
    value: t,
    label: TIER_CONFIGS[t].label,
    done: Boolean(solveMapForDate?.[t]),
  }));

  const maxHints = MAX_HINTS_PER_PUZZLE + extraHintsGranted;
  const hintsRemaining = Math.max(0, maxHints - hintsUsed);
  const totalCells = puzzle.size * puzzle.size;

  const heroCtaLabel =
    experiments.heroCtaCopy === 'start_number' && puzzle.puzzleNumber >= 1
      ? `Start Puzzle #${puzzle.puzzleNumber}`
      : "Play Today's Puzzle";

  const handleHeroStart = () => {
    const cp1 = puzzle.checkpoints.find((c) => c.num === 1);
    if (cp1 && path.length === 0) {
      startAtOrExtendTo({ row: cp1.row, col: cp1.col });
    }
    const boardEl = boardSectionRef.current?.querySelector<HTMLElement>('[data-testid="puzzle-board"]');
    boardEl?.focus();
  };

  const handleRewardedHint = () => {
    setWatchingReward(true);
    window.setTimeout(() => {
      setWatchingReward(false);
      grantRewardedHint();
    }, 1200);
  };

  return (
    <div>
      <div ref={boardSectionRef} className="max-w-[500px] mx-auto">
        {showTutorial ? (
          <TutorialOverlay
            onComplete={() => {
              completeTutorial();
              onTutorialDone();
              showToast('Nice! Here is today’s puzzle.', 'success');
            }}
            onSkip={() => {
              completeTutorial();
              onTutorialDone();
            }}
          />
        ) : (
          <>
            {/* Compact Hero Header */}
            <div className="flex flex-col items-center text-center mb-4">
              {mode === 'archive' && (
                <button
                  type="button"
                  onClick={() => openDailyToday()}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2B4C7E] dark:text-[#6C9BFF] hover:underline mb-2 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to today’s puzzle
                </button>
              )}

              <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#555E6B] dark:text-[#9AA5B5]">
                <span>
                  {mode === 'archive' ? 'Archive Puzzle' : 'Daily Path'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formatDisplayDate(activeDate)}</span>
                <span aria-hidden="true">·</span>
                <span>{puzzle.size}×{puzzle.size} Grid</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1 text-balance">
                {puzzle.puzzleNumber >= 1
                  ? `Puzzle #${puzzle.puzzleNumber}`
                  : `Today’s Puzzle`}
              </h1>

              <div className="mt-3.5">
                <Tabs
                  options={tierTabs}
                  value={activeTier}
                  onChange={selectDailyTier}
                  ariaLabel="Select puzzle difficulty"
                />
              </div>
            </div>

            {/* Compact HUD Strip above the board */}
            <div className="flex items-center justify-between gap-3 mb-2.5 px-1">
              <div className="flex items-center gap-3 text-sm">
                <span className="font-mono font-semibold tabular-nums text-[#171A1F] dark:text-[#F1F3F6]">
                  {formatTimeMmSs(elapsedSeconds)}
                </span>
                <span aria-hidden="true" className="text-[#C9C4B8] dark:text-[#3A4352]">|</span>
                <span className="text-xs sm:text-sm text-[#555E6B] dark:text-[#9AA5B5] tabular-nums">
                  {path.length}/{totalCells} cells
                </span>
              </div>

              <div className="flex items-center gap-2">
                {status === 'idle' && path.length === 0 && (
                  <Button
                    variant="primary"
                    size="sm"
                    data-start="true"
                    onClick={handleHeroStart}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    {heroCtaLabel}
                  </Button>
                )}
                <button
                  type="button"
                  onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
                  aria-label={settings.soundEnabled ? 'Mute sound' : 'Enable sound'}
                  className="p-2 rounded-lg text-[#555E6B] hover:bg-[#ECE9E0] dark:text-[#9AA5B5] dark:hover:bg-[#232A34] cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
                >
                  {settings.soundEnabled ? (
                    <Volume2 className="w-4 h-4" />
                  ) : (
                    <VolumeX className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="mb-3 px-1">
              <ProgressBar
                value={path.length}
                max={totalCells}
                label={`${path.length} of ${totalCells} cells filled`}
              />
            </div>

            {/* Interactive Puzzle Board */}
            <PuzzleBoard
              puzzle={puzzle}
              path={path}
              hintPreview={hintPreview}
              won={status === 'won'}
              shakeTick={invalidShakeTick}
              colorBlindMode={settings.colorBlindMode}
              reducedMotion={settings.reducedMotion}
              announcement={announcement}
              onCellInteract={startAtOrExtendTo}
              onStepDirection={stepDirection}
              onUndo={undoStep}
              onReset={resetBoard}
              onHint={requestHint}
            />

            {/* Controls OR Result Panel */}
            {status === 'won' ? (
              <ResultPanel
                puzzle={puzzle}
                onOpenShareModal={() => setShareOpen(true)}
              />
            ) : (
              <div className="mt-4 space-y-2.5">
                <div className="grid grid-cols-3 gap-2.5 max-w-[460px] mx-auto">
                  <Button
                    variant="secondary"
                    onClick={undoStep}
                    disabled={path.length === 0}
                    aria-label="Undo last step"
                  >
                    <Undo2 className="w-4 h-4" />
                    Undo
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={resetBoard}
                    disabled={path.length === 0}
                    aria-label="Reset puzzle board"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Reset
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={requestHint}
                    disabled={hintsRemaining === 0}
                    aria-label={`Use hint (${hintsRemaining} left, adds 15 seconds)`}
                  >
                    <Lightbulb className="w-4 h-4 text-[#D97706]" />
                    <span>Hint ({hintsRemaining})</span>
                  </Button>
                </div>

                {FEATURES.monetization && hintsRemaining === 0 && (
                  <div className="max-w-[460px] mx-auto text-center">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleRewardedHint}
                      disabled={watchingReward}
                    >
                      <Video className="w-4 h-4" />
                      {watchingReward
                        ? 'Loading extra hint...'
                        : 'Get a hint (watch a short video)'}
                    </Button>
                  </div>
                )}

                <p className="text-center text-xs text-[#555E6B] dark:text-[#9AA5B5]">
                  Drag from 1 through every square in order. Hints add +15s.
                </p>
              </div>
            )}
          </>
        )}
      </div>

      {/* Below-the-board detail sections */}
      <BelowBoardContent
        onScrollToBoard={() => {
          boardSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
        }}
      />

      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        puzzle={puzzle}
      />
    </div>
  );
};
