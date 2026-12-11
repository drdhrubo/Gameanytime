import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Lightbulb,
  Lock,
  Play,
  RotateCcw,
  Star,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatTimeMmSs } from '../game/dates';
import {
  LEVEL_CHAPTERS,
  LevelChapterId,
  TOTAL_LEVELS,
  getLevelSpec,
} from '../game/levels';
import { computeStatsSummary } from '../game/retention';
import { HINT_PENALTY_SECONDS, MAX_HINTS_PER_PUZZLE } from '../game/types';
import { useGameStore } from '../store/useGameStore';
import { trackEvent } from '../utils/analytics';
import { PuzzleBoard } from '../components/PuzzleBoard';
import { Button, Card, ProgressBar } from '../components/ui/Primitives';

type ChapterFilter = 'all' | LevelChapterId;

export default function LevelsPage() {
  const {
    mode,
    activeLevelNumber,
    highestUnlockedLevel,
    levelSolves,
    dailySolves,
    archiveSolves,
    practiceSolvesCount,
    userRating,
    path,
    elapsedSeconds,
    hintsUsed,
    extraHintsGranted,
    hintPreview,
    status,
    invalidShakeTick,
    announcement,
    settings,
    getActivePuzzle,
    openLevel,
    startAtOrExtendTo,
    stepDirection,
    undoStep,
    resetBoard,
    requestHint,
    submitRating,
    updateSettings,
  } = useGameStore();

  const [view, setView] = useState<'map' | 'play'>('map');
  const [chapterFilter, setChapterFilter] = useState<ChapterFilter>('all');

  useEffect(() => {
    trackEvent('page_view', { path: '/levels' });
  }, []);

  useEffect(() => {
    if (view === 'play') {
      document.body.dataset.state = status === 'won' ? 'won' : 'playing';
    } else {
      document.body.dataset.state = 'levels_map';
    }
  }, [view, status]);

  const puzzle = useMemo(
    () => getActivePuzzle(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, activeLevelNumber]
  );

  const completedCount = Object.keys(levelSolves).length;
  const totalStars = Object.values(levelSolves).reduce(
    (sum, rec) => sum + rec.stars,
    0
  );
  const maxStars = TOTAL_LEVELS * 3;
  const spec = getLevelSpec(activeLevelNumber);

  const maxHints = MAX_HINTS_PER_PUZZLE + extraHintsGranted;
  const hintsRemaining = Math.max(0, maxHints - hintsUsed);
  const totalCells = puzzle.size * puzzle.size;

  const stats = computeStatsSummary(
    dailySolves,
    archiveSolves,
    practiceSolvesCount,
    undefined,
    completedCount
  );
  const showRatingPrompt = stats.totalGamesSolved >= 3;

  const handleOpenLevel = (lvl: number) => {
    if (lvl > highestUnlockedLevel) return;
    openLevel(lvl);
    setView('play');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToMap = () => {
    setView('map');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  if (view === 'play' && mode === 'levels') {
    const earnedRecord = levelSolves[activeLevelNumber];
    const hasNextLevel = activeLevelNumber < TOTAL_LEVELS;

    return (
      <div className="max-w-[500px] mx-auto">
        <div className="flex flex-col items-center text-center mb-4">
          <button
            type="button"
            onClick={handleBackToMap}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2B4C7E] dark:text-[#6C9BFF] hover:underline mb-2 cursor-pointer min-h-[36px] px-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            All 100 Levels
          </button>

          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#555E6B] dark:text-[#9AA5B5]">
            <span>{spec.chapter.title} Chapter</span>
            <span aria-hidden="true">·</span>
            <span>{spec.size}×{spec.size} Grid</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">3★ ≤ {formatTimeMmSs(spec.parSeconds)}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1 tabular-nums">
            Level {activeLevelNumber} of {TOTAL_LEVELS}
          </h1>
        </div>

        {/* Compact HUD */}
        <div className="flex items-center justify-between gap-3 mb-2.5 px-1">
          <div className="flex items-center gap-3 text-sm">
            <span className="font-mono font-semibold tabular-nums text-[#171A1F] dark:text-[#F1F3F6]">
              {formatTimeMmSs(elapsedSeconds)}
            </span>
            <span aria-hidden="true" className="text-[#C9C4B8] dark:text-[#3A4352]">
              |
            </span>
            <span className="text-xs sm:text-sm text-[#555E6B] dark:text-[#9AA5B5] tabular-nums">
              {path.length}/{totalCells} cells
            </span>
          </div>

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

        <div className="mb-3 px-1">
          <ProgressBar
            value={path.length}
            max={totalCells}
            label={`${path.length} of ${totalCells} cells filled`}
          />
        </div>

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

        {status === 'won' ? (
          <Card
            className="p-5 sm:p-6 max-w-[460px] mx-auto mt-4"
            data-testid="level-result-panel"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
                  Level Complete
                </p>
                <h2 className="text-xl font-bold tracking-tight mt-0.5 tabular-nums">
                  Level {activeLevelNumber} · {spec.chapter.title}
                </h2>
                <div
                  className="flex items-center gap-1 mt-2"
                  aria-label={`Earned ${earnedRecord?.stars ?? 1} out of 3 stars`}
                >
                  {[1, 2, 3].map((s) => {
                    const filled = (earnedRecord?.stars ?? 1) >= s;
                    return (
                      <Star
                        key={s}
                        className={`w-5 h-5 ${
                          filled
                            ? 'fill-[#D97706] text-[#D97706]'
                            : 'text-[#C9C4B8] dark:text-[#3A4352]'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="text-right tabular-nums">
                <div className="font-mono text-2xl font-bold text-[#171A1F] dark:text-[#F1F3F6]">
                  {formatTimeMmSs(elapsedSeconds)}
                </div>
                <p className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">
                  {hintsUsed === 0
                    ? 'No hints'
                    : `${hintsUsed} hint${hintsUsed > 1 ? 's' : ''} (+${
                        hintsUsed * HINT_PENALTY_SECONDS
                      }s)`}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              {hasNextLevel ? (
                <Button
                  variant="primary"
                  className="flex-1 min-w-[160px]"
                  onClick={() => handleOpenLevel(activeLevelNumber + 1)}
                >
                  <span>Next Level (Level {activeLevelNumber + 1})</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              ) : (
                <Button
                  variant="primary"
                  className="flex-1 min-w-[160px]"
                  onClick={handleBackToMap}
                >
                  Campaign Complete · All Levels
                </Button>
              )}

              <Button variant="secondary" onClick={resetBoard}>
                <RotateCcw className="w-4 h-4" />
                Replay
              </Button>
              <Button variant="ghost" onClick={handleBackToMap}>
                All Levels
              </Button>
            </div>

            {showRatingPrompt && (
              <div className="mt-5 pt-4 border-t border-[#ECE9E0] dark:border-[#2A313C] flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-[#4A5362] dark:text-[#A3AEBE]">
                  {userRating
                    ? `Your rating: ${userRating}/5`
                    : 'Enjoying Daily Path? Rate it:'}
                </span>
                <div
                  className="flex items-center gap-1"
                  role="group"
                  aria-label="Rate this game 1 to 5 stars"
                >
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = (userRating ?? 0) >= star;
                    return (
                      <button
                        key={star}
                        type="button"
                        onClick={() => submitRating(star)}
                        aria-label={`Rate ${star} out of 5 stars`}
                        className="p-1.5 rounded-lg hover:bg-[#ECE9E0] dark:hover:bg-[#252C37] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2B4C7E]"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            active
                              ? 'fill-[#D97706] text-[#D97706]'
                              : 'text-[#9AA5B5]'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </Card>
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
            <p className="text-center text-xs text-[#555E6B] dark:text-[#9AA5B5]">
              Solve without hints under par time to earn 3 stars and unlock Level{' '}
              {Math.min(TOTAL_LEVELS, activeLevelNumber + 1)}.
            </p>
          </div>
        )}
      </div>
    );
  }

  const visibleChapters =
    chapterFilter === 'all'
      ? LEVEL_CHAPTERS
      : LEVEL_CHAPTERS.filter((c) => c.id === chapterFilter);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
            Progressive Campaign · 4 Chapters
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
            100-Level Challenge
          </h1>
          <p className="text-sm text-[#555E6B] dark:text-[#9AA5B5] mt-1">
            Progress from 5×5 Starter paths to 8×8 Master grids. Clear each level to unlock the next.
          </p>
        </div>

        <Button
          variant="primary"
          size="md"
          onClick={() => handleOpenLevel(highestUnlockedLevel)}
        >
          <Play className="w-4 h-4 fill-current" />
          Continue Level {highestUnlockedLevel}
        </Button>
      </div>

      {/* Campaign Progress Summary */}
      <Card className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="font-semibold tabular-nums">
            {completedCount} / {TOTAL_LEVELS} Levels Solved
          </div>
          <div className="flex items-center gap-4 text-xs sm:text-sm text-[#555E6B] dark:text-[#9AA5B5] tabular-nums">
            <span className="inline-flex items-center gap-1 font-semibold text-[#171A1F] dark:text-[#F1F3F6]">
              <Star className="w-4 h-4 fill-[#D97706] text-[#D97706]" />
              {totalStars} / {maxStars} Stars
            </span>
            <span>Unlocked: Level {highestUnlockedLevel}</span>
          </div>
        </div>
        <ProgressBar
          value={completedCount}
          max={TOTAL_LEVELS}
          label={`${completedCount} of ${TOTAL_LEVELS} levels completed`}
        />
      </Card>

      {/* Chapter Filter Controls */}
      <div
        role="tablist"
        aria-label="Filter levels by chapter"
        className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#ECE9E0] dark:bg-[#1F252E] w-fit max-w-full"
      >
        <button
          type="button"
          role="tab"
          aria-selected={chapterFilter === 'all'}
          onClick={() => setChapterFilter('all')}
          className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap min-h-[40px] cursor-pointer transition-colors ${
            chapterFilter === 'all'
              ? 'bg-white text-[#171A1F] shadow-sm dark:bg-[#2B3340] dark:text-[#F1F3F6]'
              : 'text-[#555E6B] hover:text-[#171A1F] dark:text-[#9AA5B5] dark:hover:text-[#F1F3F6]'
          }`}
        >
          All (1–100)
        </button>
        {LEVEL_CHAPTERS.map((chap) => {
          const active = chapterFilter === chap.id;
          return (
            <button
              key={chap.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setChapterFilter(chap.id)}
              className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap min-h-[40px] cursor-pointer transition-colors ${
                active
                  ? 'bg-white text-[#171A1F] shadow-sm dark:bg-[#2B3340] dark:text-[#F1F3F6]'
                  : 'text-[#555E6B] hover:text-[#171A1F] dark:text-[#9AA5B5] dark:hover:text-[#F1F3F6]'
              }`}
            >
              {chap.title} ({chap.startLevel}–{chap.endLevel})
            </button>
          );
        })}
      </div>

      {/* Chapter Sections & Level Tiles */}
      <div className="space-y-6">
        {visibleChapters.map((chap) => {
          const levelsInChap: number[] = [];
          let chapCompleted = 0;
          for (let n = chap.startLevel; n <= chap.endLevel; n++) {
            levelsInChap.push(n);
            if (levelSolves[n]) chapCompleted++;
          }

          return (
            <section key={chap.id} aria-labelledby={`chapter-${chap.id}`}>
              <div className="flex items-baseline justify-between gap-2 mb-3">
                <h2
                  id={`chapter-${chap.id}`}
                  className="text-base sm:text-lg font-bold tracking-tight"
                >
                  {chap.title} · {chap.gridLabel} Grid
                  <span className="ml-2 text-xs font-medium text-[#555E6B] dark:text-[#9AA5B5] tabular-nums">
                    Levels {chap.startLevel}–{chap.endLevel}
                  </span>
                </h2>
                <span className="text-xs font-semibold tabular-nums text-[#555E6B] dark:text-[#9AA5B5]">
                  {chapCompleted}/{levelsInChap.length} solved
                </span>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-8 gap-2.5">
                {levelsInChap.map((lvl) => {
                  const rec = levelSolves[lvl];
                  const unlocked = lvl <= highestUnlockedLevel;
                  const isCurrentFrontier = unlocked && !rec && lvl === highestUnlockedLevel;

                  return (
                    <button
                      key={lvl}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => handleOpenLevel(lvl)}
                      aria-label={
                        !unlocked
                          ? `Level ${lvl} (Locked)`
                          : rec
                            ? `Level ${lvl} (Solved, ${rec.stars} stars)`
                            : `Play Level ${lvl}`
                      }
                      className={`relative rounded-xl border p-2.5 min-h-[68px] flex flex-col items-center justify-center gap-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B4C7E] ${
                        !unlocked
                          ? 'bg-[#ECE9E0]/60 border-[#DEDBD2] text-[#7B8494] dark:bg-[#171B22] dark:border-[#242B35] dark:text-[#5B6576] cursor-not-allowed'
                          : isCurrentFrontier
                            ? 'bg-[#2B4C7E]/8 border-2 border-[#2B4C7E] text-[#171A1F] hover:bg-[#2B4C7E]/15 dark:bg-[#4F7AC2]/15 dark:border-[#6C9BFF] dark:text-[#F1F3F6] dark:hover:bg-[#4F7AC2]/25 cursor-pointer'
                            : rec
                              ? 'bg-white border-[#0D9488]/45 text-[#171A1F] hover:border-[#0D9488] dark:bg-[#1A1F26] dark:border-[#2DD4BF]/40 dark:text-[#F1F3F6] dark:hover:border-[#2DD4BF] cursor-pointer'
                              : 'bg-white border-[#E6E3DA] text-[#171A1F] hover:border-[#2B4C7E] dark:bg-[#1A1F26] dark:border-[#2A313C] dark:text-[#F1F3F6] dark:hover:border-[#6C9BFF] cursor-pointer'
                      }`}
                    >
                      {rec && (
                        <Check
                          className="w-3 h-3 text-[#0D9488] dark:text-[#2DD4BF] absolute top-1.5 right-1.5"
                          aria-hidden="true"
                        />
                      )}
                      {!unlocked && (
                        <Lock
                          className="w-3 h-3 opacity-60 absolute top-1.5 right-1.5"
                          aria-hidden="true"
                        />
                      )}

                      <span className="font-mono text-base font-bold tabular-nums leading-none">
                        {lvl}
                      </span>

                      {rec ? (
                        <div className="flex items-center gap-0.5" aria-hidden="true">
                          {[1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              className={`w-3 h-3 ${
                                rec.stars >= s
                                  ? 'fill-[#D97706] text-[#D97706]'
                                  : 'text-[#D6D2C8] dark:text-[#333C4A]'
                              }`}
                            />
                          ))}
                        </div>
                      ) : unlocked ? (
                        <span className="text-[10px] font-semibold text-[#2B4C7E] dark:text-[#6C9BFF]">
                          {isCurrentFrontier ? 'Next' : 'Play'}
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium opacity-75">
                          Locked
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
