import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Lightbulb,
  Lock,
  Play,
  RotateCcw,
  Star,
  Undo2,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import { formatTimeMmSs } from '../game/dates';
import {
  CryptoAssetId,
  LEVEL_CHAPTERS,
  LevelChapterId,
  MIN_CRYPTO_WITHDRAWAL_USD,
  REWARD_MILESTONES,
  SUPPORTED_CRYPTO_ASSETS,
  TOTAL_LEVELS,
  calculateEarnedMoneySummary,
  formatCompactCount,
  getChapterForLevel,
  getLevelSpec,
  isValidCryptoAddress,
} from '../game/levels';
import { computeStatsSummary } from '../game/retention';
import { HINT_PENALTY_SECONDS, MAX_HINTS_PER_PUZZLE } from '../game/types';
import {
  submitCryptoWithdrawalToCloud,
  submitRewardClaimToCloud,
} from '../services/cloudSync';
import { useGameStore } from '../store/useGameStore';
import { trackEvent } from '../utils/analytics';
import { useAuth } from '../components/AuthProvider';
import { PuzzleBoard } from '../components/PuzzleBoard';
import { Button, Card, ProgressBar } from '../components/ui/Primitives';

const LEVELS_PER_PAGE = 40;

interface LevelsPageProps {
  onOpenAuth?: () => void;
}

export default function LevelsPage({ onOpenAuth }: LevelsPageProps) {
  const { user } = useAuth();
  const {
    mode,
    activeLevelNumber,
    highestUnlockedLevel,
    totalLevelsCompleted,
    levelSolves,
    rewardClaims,
    cryptoWithdrawals,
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
    recordRewardClaim,
    recordCryptoWithdrawal,
    startAtOrExtendTo,
    stepDirection,
    undoStep,
    resetBoard,
    requestHint,
    submitRating,
    updateSettings,
    showToast,
  } = useGameStore();

  const [view, setView] = useState<'map' | 'play'>('map');
  const [selectedChapterId, setSelectedChapterId] = useState<LevelChapterId>(
    () => getChapterForLevel(highestUnlockedLevel).id
  );
  const [pageIndex, setPageIndex] = useState<number>(() => {
    const ch = getChapterForLevel(highestUnlockedLevel);
    return Math.floor((highestUnlockedLevel - ch.startLevel) / LEVELS_PER_PAGE);
  });
  const [jumpInput, setJumpInput] = useState('');
  const [claimingMilestone, setClaimingMilestone] = useState<number | null>(null);
  const [cryptoAsset, setCryptoAsset] = useState<CryptoAssetId>('USDT_TRC20');
  const [walletAddress, setWalletAddress] = useState('');
  const [withdrawAmountInput, setWithdrawAmountInput] = useState('500');
  const [submittingWithdraw, setSubmittingWithdraw] = useState(false);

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

  const completedCount = Math.max(
    totalLevelsCompleted,
    Object.keys(levelSolves).length
  );
  const moneySummary = useMemo(
    () => calculateEarnedMoneySummary(completedCount, cryptoWithdrawals),
    [completedCount, cryptoWithdrawals]
  );
  const selectedCryptoOption =
    SUPPORTED_CRYPTO_ASSETS.find((a) => a.id === cryptoAsset) ??
    SUPPORTED_CRYPTO_ASSETS[0];
  const spec = getLevelSpec(activeLevelNumber);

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

  const stats = computeStatsSummary(
    dailySolves,
    archiveSolves,
    practiceSolvesCount,
    undefined,
    completedCount
  );
  const showRatingPrompt = stats.totalGamesSolved >= 3;

  const activeChapter =
    LEVEL_CHAPTERS.find((c) => c.id === selectedChapterId) ?? LEVEL_CHAPTERS[0];
  const chapterLevelSpan = activeChapter.endLevel - activeChapter.startLevel + 1;
  const totalPagesInChapter = Math.max(
    1,
    Math.ceil(chapterLevelSpan / LEVELS_PER_PAGE)
  );
  const safePageIndex = Math.max(0, Math.min(totalPagesInChapter - 1, pageIndex));
  const pageStartLevel =
    activeChapter.startLevel + safePageIndex * LEVELS_PER_PAGE;
  const pageEndLevel = Math.min(
    activeChapter.endLevel,
    pageStartLevel + LEVELS_PER_PAGE - 1
  );

  const levelsOnPage = useMemo(() => {
    const arr: number[] = [];
    for (let n = pageStartLevel; n <= pageEndLevel; n++) {
      arr.push(n);
    }
    return arr;
  }, [pageStartLevel, pageEndLevel]);

  const handleSelectChapter = (chapId: LevelChapterId) => {
    const ch = LEVEL_CHAPTERS.find((c) => c.id === chapId) ?? LEVEL_CHAPTERS[0];
    setSelectedChapterId(chapId);
    if (highestUnlockedLevel >= ch.startLevel && highestUnlockedLevel <= ch.endLevel) {
      setPageIndex(
        Math.floor((highestUnlockedLevel - ch.startLevel) / LEVELS_PER_PAGE)
      );
    } else {
      setPageIndex(0);
    }
  };

  const handleOpenLevel = (lvl: number) => {
    if (lvl > highestUnlockedLevel) return;
    openLevel(lvl);
    setView('play');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToMap = () => {
    const ch = getChapterForLevel(highestUnlockedLevel);
    setSelectedChapterId(ch.id);
    setPageIndex(Math.floor((highestUnlockedLevel - ch.startLevel) / LEVELS_PER_PAGE));
    setView('map');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(jumpInput.replace(/,/g, '').trim());
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > TOTAL_LEVELS) {
      showToast(`Enter a level number between 1 and ${TOTAL_LEVELS.toLocaleString()}.`, 'warning');
      return;
    }
    const target = Math.round(parsed);
    const ch = getChapterForLevel(target);
    setSelectedChapterId(ch.id);
    setPageIndex(Math.floor((target - ch.startLevel) / LEVELS_PER_PAGE));
    if (target <= highestUnlockedLevel) {
      handleOpenLevel(target);
    } else {
      showToast(
        `Level ${target.toLocaleString()} is locked. Clear up to Level ${highestUnlockedLevel.toLocaleString()} first.`,
        'info'
      );
    }
  };

  const handleClaimReward = async (milestoneLevels: number) => {
    if (!user || !user.emailVerified) {
      showToast('Sign in with Google to submit a reward milestone claim.', 'info');
      onOpenAuth?.();
      return;
    }

    setClaimingMilestone(milestoneLevels);
    try {
      const claim = await submitRewardClaimToCloud(
        user,
        milestoneLevels,
        completedCount,
        highestUnlockedLevel
      );
      recordRewardClaim(claim);
      showToast(
        `Claim submitted for ${milestoneLevels.toLocaleString()} levels ($${claim.rewardUsd.toLocaleString()}) — pending operator verification.`,
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not submit reward claim right now.',
        'warning'
      );
    } finally {
      setClaimingMilestone(null);
    }
  };

  const handleCryptoWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) {
      showToast('Sign in with Google to submit a crypto withdrawal.', 'info');
      onOpenAuth?.();
      return;
    }

    const parsedAmount = Math.floor(Number(withdrawAmountInput));
    if (!Number.isFinite(parsedAmount) || parsedAmount < MIN_CRYPTO_WITHDRAWAL_USD) {
      showToast(`Minimum crypto withdrawal is $${MIN_CRYPTO_WITHDRAWAL_USD} USD.`, 'warning');
      return;
    }
    if (parsedAmount > moneySummary.availableBalanceUsd) {
      showToast(
        `Available balance is $${moneySummary.availableBalanceUsd.toLocaleString()} (minimum $${MIN_CRYPTO_WITHDRAWAL_USD}).`,
        'warning'
      );
      return;
    }
    if (!isValidCryptoAddress(cryptoAsset, walletAddress)) {
      showToast(
        `Please enter a valid ${selectedCryptoOption.label} wallet address.`,
        'warning'
      );
      return;
    }

    setSubmittingWithdraw(true);
    try {
      const record = await submitCryptoWithdrawalToCloud(
        user,
        cryptoAsset,
        walletAddress,
        parsedAmount,
        completedCount,
        highestUnlockedLevel,
        cryptoWithdrawals
      );
      recordCryptoWithdrawal(record);
      setWalletAddress('');
      showToast(
        `Crypto withdrawal of $${record.amountUsd.toLocaleString()} (${selectedCryptoOption.symbol}) submitted for verification.`,
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not submit withdrawal request.',
        'warning'
      );
    } finally {
      setSubmittingWithdraw(false);
    }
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
            All {TOTAL_LEVELS.toLocaleString()} Levels
          </button>

          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#555E6B] dark:text-[#9AA5B5]">
            <span className="font-semibold text-[#2B4C7E] dark:text-[#6C9BFF]">
              Hard · {spec.chapter.title}
            </span>
            <span aria-hidden="true">·</span>
            <span>{spec.size}×{spec.size} Grid</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">3★ ≤ {formatTimeMmSs(spec.parSeconds)}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1 tabular-nums">
            Level {activeLevelNumber.toLocaleString()}
          </h1>
        </div>

        {/* Compact HUD */}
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
                  Level {activeLevelNumber.toLocaleString()} · {spec.chapter.title}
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
                  <span>Next Level (Level {(activeLevelNumber + 1).toLocaleString()})</span>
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
              {Math.min(TOTAL_LEVELS, activeLevelNumber + 1).toLocaleString()}.
            </p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
            Hard-Only Campaign · 100,000,000 Deterministic Levels
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
            100-Million-Level Hard Challenge
          </h1>
          <p className="text-sm text-[#555E6B] dark:text-[#9AA5B5] mt-1">
            Every level is Hard mode: advance from 7×7 Starter grids to 8×8 Mythic challenges and track milestone reward tiers.
          </p>
        </div>

        <Button
          variant="primary"
          size="md"
          onClick={() => handleOpenLevel(highestUnlockedLevel)}
        >
          <Play className="w-4 h-4 fill-current" />
          Continue Level {highestUnlockedLevel.toLocaleString()}
        </Button>
      </div>

      {/* Campaign Progress & Won Money Summary */}
      <Card className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="font-semibold tabular-nums">
            {completedCount.toLocaleString()} / {TOTAL_LEVELS.toLocaleString()} Levels Solved
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-[#555E6B] dark:text-[#9AA5B5] tabular-nums">
            <span
              data-testid="won-money-display"
              className="inline-flex items-center gap-1.5 font-bold text-[#0D9488] dark:text-[#2DD4BF]"
            >
              <CircleDollarSign className="w-4 h-4 shrink-0" />
              ${moneySummary.totalEarnedUsd.toLocaleString()} Won
            </span>
            <span>Available: ${moneySummary.availableBalanceUsd.toLocaleString()}</span>
            <span>Unlocked: Level {highestUnlockedLevel.toLocaleString()}</span>
          </div>
        </div>
        <ProgressBar
          value={completedCount}
          max={TOTAL_LEVELS}
          label={`${completedCount.toLocaleString()} of ${TOTAL_LEVELS.toLocaleString()} levels completed`}
        />
      </Card>

      {/* Crypto Currency Withdrawal (Min $500) */}
      <Card className="p-4 sm:p-5 space-y-4" data-testid="crypto-withdraw-section">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold tracking-tight flex items-center gap-2">
              <Wallet className="w-5 h-5 text-[#0D9488] dark:text-[#2DD4BF]" />
              Crypto Withdrawal (Min ${MIN_CRYPTO_WITHDRAWAL_USD})
            </h2>
            <p className="text-xs text-[#555E6B] dark:text-[#9AA5B5] mt-0.5">
              Withdraw your won milestone balance via cryptocurrency once you reach at least ${MIN_CRYPTO_WITHDRAWAL_USD} USD.
            </p>
          </div>
          <span className="font-mono text-sm font-bold tabular-nums text-[#0D9488] dark:text-[#2DD4BF]">
            Available: ${moneySummary.availableBalanceUsd.toLocaleString()}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-[#F7F6F2] dark:bg-[#13171D] border border-[#E6E3DA] dark:border-[#252C37] p-3">
            <div className="text-[11px] text-[#555E6B] dark:text-[#9AA5B5]">Total Won</div>
            <div className="font-mono text-lg font-bold tabular-nums mt-0.5 text-[#171A1F] dark:text-[#F1F3F6]">
              ${moneySummary.totalEarnedUsd.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl bg-[#F7F6F2] dark:bg-[#13171D] border border-[#E6E3DA] dark:border-[#252C37] p-3">
            <div className="text-[11px] text-[#555E6B] dark:text-[#9AA5B5]">Pending / Paid</div>
            <div className="font-mono text-lg font-bold tabular-nums mt-0.5 text-[#171A1F] dark:text-[#F1F3F6]">
              ${moneySummary.withdrawnOrPendingUsd.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl bg-[#F7F6F2] dark:bg-[#13171D] border border-[#E6E3DA] dark:border-[#252C37] p-3">
            <div className="text-[11px] text-[#555E6B] dark:text-[#9AA5B5]">Min Withdraw</div>
            <div className="font-mono text-lg font-bold tabular-nums mt-0.5 text-[#D97706] dark:text-[#FBBF24]">
              ${MIN_CRYPTO_WITHDRAWAL_USD}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#555E6B] dark:text-[#9AA5B5] tabular-nums">
            <span>Progress to ${MIN_CRYPTO_WITHDRAWAL_USD} crypto payout minimum</span>
            <span>
              ${Math.min(moneySummary.availableBalanceUsd, MIN_CRYPTO_WITHDRAWAL_USD).toLocaleString()} / ${MIN_CRYPTO_WITHDRAWAL_USD}
            </span>
          </div>
          <ProgressBar
            value={Math.min(moneySummary.availableBalanceUsd, MIN_CRYPTO_WITHDRAWAL_USD)}
            max={MIN_CRYPTO_WITHDRAWAL_USD}
            label={`$${moneySummary.availableBalanceUsd} of $${MIN_CRYPTO_WITHDRAWAL_USD} minimum withdrawal balance`}
          />
        </div>

        <form onSubmit={handleCryptoWithdrawSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1">
          <div className="sm:col-span-4 space-y-1">
            <label
              htmlFor="crypto-asset-select"
              className="block text-xs font-semibold text-[#4A5362] dark:text-[#A3AEBE]"
            >
              Cryptocurrency &amp; Network
            </label>
            <select
              id="crypto-asset-select"
              value={cryptoAsset}
              onChange={(e) => setCryptoAsset(e.target.value as CryptoAssetId)}
              className="w-full px-3 py-2 rounded-xl text-sm bg-white dark:bg-[#1A1F26] border border-[#DEDBD2] dark:border-[#2E3642] text-[#171A1F] dark:text-[#F1F3F6] focus:outline-2 focus:outline-[#2B4C7E] min-h-[42px]"
            >
              {SUPPORTED_CRYPTO_ASSETS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-5 space-y-1">
            <label
              htmlFor="crypto-wallet-input"
              className="block text-xs font-semibold text-[#4A5362] dark:text-[#A3AEBE]"
            >
              {selectedCryptoOption.network} Wallet Address
            </label>
            <input
              id="crypto-wallet-input"
              type="text"
              value={walletAddress}
              onChange={(e) => setWalletAddress(e.target.value)}
              placeholder={selectedCryptoOption.placeholder}
              autoComplete="off"
              spellCheck={false}
              className="w-full px-3 py-2 rounded-xl text-sm font-mono bg-white dark:bg-[#1A1F26] border border-[#DEDBD2] dark:border-[#2E3642] text-[#171A1F] dark:text-[#F1F3F6] focus:outline-2 focus:outline-[#2B4C7E] min-h-[42px]"
            />
          </div>

          <div className="sm:col-span-3 space-y-1">
            <div className="flex items-center justify-between">
              <label
                htmlFor="crypto-amount-input"
                className="block text-xs font-semibold text-[#4A5362] dark:text-[#A3AEBE]"
              >
                Amount (USD)
              </label>
              {moneySummary.availableBalanceUsd >= MIN_CRYPTO_WITHDRAWAL_USD && (
                <button
                  type="button"
                  onClick={() =>
                    setWithdrawAmountInput(String(moneySummary.availableBalanceUsd))
                  }
                  className="text-[11px] font-semibold text-[#2B4C7E] dark:text-[#6C9BFF] hover:underline cursor-pointer"
                >
                  Max
                </button>
              )}
            </div>
            <input
              id="crypto-amount-input"
              type="number"
              min={MIN_CRYPTO_WITHDRAWAL_USD}
              step={1}
              value={withdrawAmountInput}
              onChange={(e) => setWithdrawAmountInput(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-sm font-mono tabular-nums bg-white dark:bg-[#1A1F26] border border-[#DEDBD2] dark:border-[#2E3642] text-[#171A1F] dark:text-[#F1F3F6] focus:outline-2 focus:outline-[#2B4C7E] min-h-[42px]"
            />
          </div>

          <div className="sm:col-span-12 flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">
              {moneySummary.availableBalanceUsd < MIN_CRYPTO_WITHDRAWAL_USD
                ? `Minimum withdrawal is $${MIN_CRYPTO_WITHDRAWAL_USD} USD. Reach 100,000+ levels to unlock $1,216 total rewards.`
                : 'Requests require Google Sign-In and manual operator verification before crypto transfer.'}
            </p>
            {!user || !user.emailVerified ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onOpenAuth?.()}
              >
                Sign In to Withdraw
              </Button>
            ) : (
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={
                  submittingWithdraw ||
                  moneySummary.availableBalanceUsd < MIN_CRYPTO_WITHDRAWAL_USD
                }
              >
                {submittingWithdraw
                  ? 'Submitting...'
                  : `Withdraw $${Math.max(
                      MIN_CRYPTO_WITHDRAWAL_USD,
                      Math.floor(Number(withdrawAmountInput) || MIN_CRYPTO_WITHDRAWAL_USD)
                    ).toLocaleString()} (${selectedCryptoOption.symbol})`}
              </Button>
            )}
          </div>
        </form>

        {cryptoWithdrawals.length > 0 && (
          <div className="pt-3 border-t border-[#ECE9E0] dark:border-[#2A313C] space-y-2">
            <div className="text-xs font-semibold text-[#4A5362] dark:text-[#A3AEBE]">
              Recent Crypto Withdrawal Requests
            </div>
            <div className="space-y-1.5">
              {cryptoWithdrawals.slice(0, 5).map((w) => {
                const opt = SUPPORTED_CRYPTO_ASSETS.find((a) => a.id === w.asset);
                const shortAddr =
                  w.walletAddress.length > 14
                    ? `${w.walletAddress.slice(0, 7)}...${w.walletAddress.slice(-5)}`
                    : w.walletAddress;
                return (
                  <div
                    key={w.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F7F6F2] dark:bg-[#13171D] border border-[#E6E3DA] dark:border-[#252C37] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-semibold text-[#171A1F] dark:text-[#F1F3F6]">
                        {opt?.label ?? w.asset}
                      </span>
                      <span className="font-mono text-[#555E6B] dark:text-[#9AA5B5]">
                        {shortAddr}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 tabular-nums">
                      <span className="font-mono font-bold text-[#171A1F] dark:text-[#F1F3F6]">
                        ${w.amountUsd.toLocaleString()}
                      </span>
                      <span
                        className={`font-semibold capitalize ${
                          w.status === 'paid'
                            ? 'text-[#0D9488] dark:text-[#2DD4BF]'
                            : 'text-[#D97706] dark:text-[#FBBF24]'
                        }`}
                      >
                        {w.status.replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      {/* Milestone Reward Tiers */}
      <Card className="p-4 sm:p-5 space-y-3.5" data-testid="milestone-rewards">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-bold tracking-tight flex items-center gap-2">
            <Award className="w-5 h-5 text-[#D97706]" />
            Milestone Reward Tiers
          </h2>
          <span className="text-xs text-[#555E6B] dark:text-[#9AA5B5] tabular-nums">
            {completedCount.toLocaleString()} {completedCount === 1 ? 'level' : 'levels'} completed · ${moneySummary.totalEarnedUsd.toLocaleString()} won
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {REWARD_MILESTONES.map((m) => {
            const unlocked = completedCount >= m.levelsRequired;
            const claim = rewardClaims[m.levelsRequired];
            const remaining = Math.max(0, m.levelsRequired - completedCount);

            return (
              <div
                key={m.levelsRequired}
                className={`rounded-xl border p-3 flex flex-col justify-between gap-2.5 ${
                  claim
                    ? 'bg-[#0D9488]/8 border-[#0D9488]/40 dark:bg-[#2DD4BF]/10 dark:border-[#2DD4BF]/35'
                    : unlocked
                      ? 'bg-[#D97706]/8 border-[#D97706]/50 dark:bg-[#FBBF24]/10 dark:border-[#FBBF24]/40'
                      : 'bg-[#F7F6F2] border-[#E6E3DA] dark:bg-[#13171D] dark:border-[#252C37]'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[#555E6B] dark:text-[#9AA5B5] tabular-nums">
                    {m.levelsRequired.toLocaleString()} levels
                  </span>
                  <span className="font-mono text-lg font-bold tabular-nums text-[#171A1F] dark:text-[#F1F3F6]">
                    {m.label}
                  </span>
                </div>

                {claim ? (
                  <div className="text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF] capitalize">
                    Status: {claim.status.replace('_', ' ')}
                  </div>
                ) : unlocked ? (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => void handleClaimReward(m.levelsRequired)}
                    disabled={claimingMilestone === m.levelsRequired}
                    className="w-full"
                  >
                    {claimingMilestone === m.levelsRequired
                      ? 'Submitting...'
                      : `Request ${m.label} Claim`}
                  </Button>
                ) : (
                  <div className="text-[11px] text-[#555E6B] dark:text-[#9AA5B5] tabular-nums">
                    {remaining.toLocaleString()} more to unlock
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <p className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">
          Milestone claims require Google Sign-In and manual operator verification before fulfillment; no automated payouts are sent inside the browser.
        </p>
      </Card>

      {/* Chapter Filter & Jump-to-Level */}
      <div className="space-y-3">
        <div
          role="tablist"
          aria-label="Select campaign chapter"
          className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#ECE9E0] dark:bg-[#1F252E]"
        >
          {LEVEL_CHAPTERS.map((chap) => {
            const active = selectedChapterId === chap.id;
            return (
              <button
                key={chap.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectChapter(chap.id)}
                className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap min-h-[40px] cursor-pointer transition-colors ${
                  active
                    ? 'bg-white text-[#171A1F] shadow-sm dark:bg-[#2B3340] dark:text-[#F1F3F6]'
                    : 'text-[#555E6B] hover:text-[#171A1F] dark:text-[#9AA5B5] dark:hover:text-[#F1F3F6]'
                }`}
              >
                {chap.title} ({chap.rangeLabel})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold tracking-tight">
              {activeChapter.title} · {activeChapter.gridLabel} Grid
            </h2>
            <p className="text-xs text-[#555E6B] dark:text-[#9AA5B5] tabular-nums">
              Showing Levels {pageStartLevel.toLocaleString()}–{pageEndLevel.toLocaleString()} of{' '}
              {activeChapter.startLevel.toLocaleString()}–{activeChapter.endLevel.toLocaleString()}
            </p>
          </div>

          <form onSubmit={handleJumpSubmit} className="flex items-center gap-2">
            <label htmlFor="jump-level-input" className="sr-only">
              Jump to level number
            </label>
            <input
              id="jump-level-input"
              type="text"
              inputMode="numeric"
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              placeholder={`Level (1–${formatCompactCount(TOTAL_LEVELS)})`}
              className="w-36 sm:w-44 px-3 py-2 rounded-xl text-sm bg-white dark:bg-[#1A1F26] border border-[#DEDBD2] dark:border-[#2E3642] text-[#171A1F] dark:text-[#F1F3F6] focus:outline-2 focus:outline-[#2B4C7E] tabular-nums min-h-[40px]"
            />
            <Button type="submit" variant="secondary" size="sm" className="min-h-[40px]">
              Go
            </Button>
          </form>
        </div>
      </div>

      {/* Paginated 40-Level Tile Grid */}
      <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-8 gap-2.5">
        {levelsOnPage.map((lvl) => {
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
                  ? `Level ${lvl.toLocaleString()} (Locked)`
                  : rec
                    ? `Level ${lvl.toLocaleString()} (Solved, ${rec.stars} stars)`
                    : `Play Level ${lvl.toLocaleString()}`
              }
              className={`relative rounded-xl border p-2 min-h-[68px] flex flex-col items-center justify-center gap-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B4C7E] ${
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

              <span
                className={`font-mono font-bold tabular-nums leading-tight text-center break-all ${
                  lvl >= 1_000_000
                    ? 'text-[10px]'
                    : lvl >= 10_000
                      ? 'text-[11px] sm:text-xs'
                      : 'text-sm'
                }`}
              >
                {lvl.toLocaleString()}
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
                <span className="text-[10px] font-medium opacity-75">Locked</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Pagination Controls */}
      {totalPagesInChapter > 1 && (
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#E6E3DA] dark:border-[#252C37]">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
            disabled={safePageIndex === 0}
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </Button>
          <span className="text-xs sm:text-sm text-[#555E6B] dark:text-[#9AA5B5] tabular-nums">
            Page {(safePageIndex + 1).toLocaleString()} of{' '}
            {totalPagesInChapter.toLocaleString()}
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              setPageIndex((p) => Math.min(totalPagesInChapter - 1, p + 1))
            }
            disabled={safePageIndex >= totalPagesInChapter - 1}
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
