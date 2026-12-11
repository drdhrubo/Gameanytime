import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Copy, Share2, Star } from 'lucide-react';
import {
  formatCountdown,
  formatTimeMmSs,
  getLocalNextResetTime,
  getMsUntilNextUtcMidnight,
} from '../game/dates';
import { calculateStreaks, computeStatsSummary } from '../game/retention';
import { buildShareText } from '../game/share';
import { HINT_PENALTY_SECONDS, Puzzle, TIER_CONFIGS, Tier } from '../game/types';
import { useGameStore } from '../store/useGameStore';
import { trackEvent } from '../utils/analytics';
import { Button, Card } from './ui/Primitives';

interface ResultPanelProps {
  puzzle: Puzzle;
  onOpenShareModal: () => void;
}

export const ResultPanel: React.FC<ResultPanelProps> = ({
  puzzle,
  onOpenShareModal,
}) => {
  const {
    mode,
    path,
    elapsedSeconds,
    hintsUsed,
    dailySolves,
    archiveSolves,
    levelSolves,
    practiceSolvesCount,
    userRating,
    submitRating,
    selectDailyTier,
    showToast,
  } = useGameStore();

  const [countdown, setCountdown] = useState(() =>
    formatCountdown(getMsUntilNextUtcMidnight())
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(formatCountdown(getMsUntilNextUtcMidnight()));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const streak = calculateStreaks(dailySolves).currentStreak;
  const stats = computeStatsSummary(
    dailySolves,
    archiveSolves,
    practiceSolvesCount,
    undefined,
    Object.keys(levelSolves).length
  );
  const showRatingPrompt = stats.totalGamesSolved >= 3;

  const nextTier: Tier | null =
    puzzle.tier === 'easy' ? 'medium' : puzzle.tier === 'medium' ? 'hard' : null;

  const handleQuickCopy = async () => {
    const text = buildShareText({
      puzzle,
      timeSeconds: elapsedSeconds,
      hintsUsed,
      streak,
      playerPath: path,
      siteUrl: window.location.origin,
    });
    trackEvent('share_click', { method: 'copy_inline', tier: puzzle.tier });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      trackEvent('share_complete', { method: 'copy_inline', tier: puzzle.tier });
      showToast('Result copied to clipboard!', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onOpenShareModal();
    }
  };

  return (
    <Card
      className="p-5 sm:p-6 max-w-[460px] mx-auto mt-4"
      data-testid="result-panel"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#0D9488] dark:text-[#2DD4BF]">
            Puzzle Complete
          </p>
          <h2 className="text-xl font-bold tracking-tight mt-0.5">
            {puzzle.puzzleNumber >= 1 ? `Puzzle #${puzzle.puzzleNumber}` : puzzle.date} ·{' '}
            {TIER_CONFIGS[puzzle.tier].label}
          </h2>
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

      {mode === 'daily' && (
        <div className="mt-4 pt-4 border-t border-[#ECE9E0] dark:border-[#2A313C] flex items-center justify-between gap-4 text-sm">
          <span className="text-[#555E6B] dark:text-[#9AA5B5]">Next puzzle in</span>
          <div className="text-right">
            <span className="font-mono font-semibold tabular-nums text-[#171A1F] dark:text-[#F1F3F6]">
              {countdown}
            </span>
            <span className="block text-xs text-[#555E6B] dark:text-[#9AA5B5]">
              Resets at {getLocalNextResetTime()} local time
            </span>
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <Button
          variant="primary"
          className="flex-1 min-w-[140px]"
          onClick={onOpenShareModal}
        >
          <Share2 className="w-4 h-4" />
          Share Result
        </Button>
        <Button variant="secondary" onClick={handleQuickCopy}>
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          {copied ? 'Copied!' : 'Copy'}
        </Button>
        {nextTier && (
          <Button
            variant="secondary"
            onClick={() => selectDailyTier(nextTier)}
          >
            <span>Play {TIER_CONFIGS[nextTier].label}</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        )}
      </div>

      {showRatingPrompt && (
        <div className="mt-5 pt-4 border-t border-[#ECE9E0] dark:border-[#2A313C] flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-[#4A5362] dark:text-[#A3AEBE]">
            {userRating ? `Your rating: ${userRating}/5` : 'Enjoying Daily Path? Rate it:'}
          </span>
          <div className="flex items-center gap-1" role="group" aria-label="Rate this game 1 to 5 stars">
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
  );
};
