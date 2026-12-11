import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Lightbulb,
  Play,
  RotateCcw,
  Undo2,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FEATURES } from '../config/features';
import { formatDisplayDate, formatTimeMmSs } from '../game/dates';
import { REWARD_MILESTONES } from '../game/levels';
import { MAX_HINTS_PER_PUZZLE } from '../game/types';
import { useGameStore } from '../store/useGameStore';
import { getExperimentFlags, trackEvent } from '../utils/analytics';
import { Link } from '../utils/router';
import { BelowBoardContent } from '../components/BelowBoardContent';
import { PuzzleBoard } from '../components/PuzzleBoard';
import { ResultPanel } from '../components/ResultPanel';
import { ShareModal } from '../components/ShareModal';
import { TutorialOverlay } from '../components/TutorialOverlay';
import { Button, Card, ProgressBar } from '../components/ui/Primitives';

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
    highestUnlockedLevel,
    totalLevelsCompleted,
    levelSolves,
    path,
    elapsedSeconds,
    hintsUsed,
    extraHintsGranted,
    hintPreview,
    status,
    invalidShakeTick,
    announcement,
    tutorialDone,
    settings,
    getActivePuzzle,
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

  useEffect(() => {
    if (mode === 'levels') {
      openDailyToday();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const maxHints = MAX_HINTS_PER_PUZZLE + extraHintsGranted;
  const hintsRemaining = Math.max(0, maxHints - hintsUsed);
  const totalCells = puzzle.size * puzzle.size;

  const nextCheckpointNum = useMemo(() => {
    if (status === 'won') return null;
    const cpMap = new Map<string, number>();
    for (const cp of puzzle.checkpoints) {
      cpMap.set(`${cp.row},${cp.col}`, cp.num);
    }
    let highest = 0;
    for (const c of path) {
      const cp = cpMap.get(`${c.row},${c.col}`);
      if (cp !== undefined && cp > highest) {
        highest = cp;
      }
    }
    return Math.min(puzzle.checkpoints.length, highest + 1);
  }, [status, puzzle.checkpoints, path]);

  const completedLevels = Math.max(
    totalLevelsCompleted,
    Object.keys(levelSolves).length
  );
  const nextMilestone =
    REWARD_MILESTONES.find((m) => completedLevels < m.levelsRequired) ??
    REWARD_MILESTONES[REWARD_MILESTONES.length - 1];

  const heroCtaLabel =
    experiments.heroCtaCopy === 'start_number' && puzzle.puzzleNumber >= 1
      ? `Start Puzzle #${puzzle.puzzleNumber}`
      : 'Start Hard Path';

  const handleHeroStart = () => {
    const cp1 = puzzle.checkpoints.find((c) => c.num === 1);
    if (cp1 && path.length === 0) {
      startAtOrExtendTo({ row: cp1.row, col: cp1.col });
    }
    const boardEl = boardSectionRef.current?.querySelector<HTMLElement>(
      '[data-testid="puzzle-board"]'
    );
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
              showToast('Nice! Here is today’s Hard puzzle.', 'success');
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
                  Back to today’s Hard puzzle
                </button>
              )}

              <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#555E6B] dark:text-[#9AA5B5]">
                <span className="font-semibold text-[#2B4C7E] dark:text-[#6C9BFF]">
                  {mode === 'archive' ? 'Archive Hard' : 'Daily Hard'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formatDisplayDate(activeDate)}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{puzzle.size}×{puzzle.size} Grid</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1 text-balance">
                {puzzle.puzzleNumber >= 1
                  ? `Puzzle #${puzzle.puzzleNumber}`
                  : 'Today’s Hard Puzzle'}
              </h1>
            </div>

            {/* Compact HUD Strip above the board */}
            <div className="flex items-center justify-between gap-2 mb-2.5 px-1">
              <div className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm whitespace-nowrap">
                <span className="font-mono font-semibold tabular-nums text-[#171A1F] dark:text-[#F1F3F6]">
                  {formatTimeMmSs(elapsedSeconds)}
                </span>
                <span aria-hidden="true" className="text-[#C9C4B8] dark:text-[#3A4352]">
                  |
                </span>
                <span className="text-[#555E6B] dark:text-[#9AA5B5] tabular-nums">
                  {path.length}/{totalCells}
                  <span className="hidden sm:inline"> cells</span>
                </span>
                {nextCheckpointNum !== null && (
                  <>
                    <span aria-hidden="true" className="text-[#C9C4B8] dark:text-[#3A4352]">
                      |
                    </span>
                    <span className="font-semibold text-[#D97706] dark:text-[#FBBF24] tabular-nums">
                      Next #{nextCheckpointNum}/{puzzle.checkpoints.length}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {status === 'idle' && path.length === 0 && (
                  <Button
                    variant="primary"
                    size="sm"
                    data-start="true"
                    onClick={handleHeroStart}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span className="sm:hidden">Start</span>
                    <span className="hidden sm:inline">{heroCtaLabel}</span>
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
                  Drag or use Arrows from #1 through every square in order · Hints add +15s
                </p>
              </div>
            )}

            {/* Quick Campaign Callout */}
            <Card className="mt-5 p-3.5 sm:p-4 max-w-[460px] mx-auto flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D97706] dark:text-[#FBBF24]">
                  <Award className="w-3.5 h-3.5 shrink-0" />
                  <span>100M Hard Campaign · Rewards</span>
                </div>
                <p className="text-xs sm:text-sm text-[#4A5362] dark:text-[#A3AEBE] mt-0.5 tabular-nums">
                  Lv {highestUnlockedLevel.toLocaleString()} ready · Next reward {nextMilestone.label} at{' '}
                  {nextMilestone.levelsRequired.toLocaleString()} lvls
                </p>
              </div>
              <Link to="/levels" className="shrink-0">
                <Button variant="secondary" size="sm">
                  <span>Play Levels</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </Card>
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
