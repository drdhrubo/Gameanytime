import { addDaysUtc, diffDaysUtc, getRecentDates, getTodayUtc } from './dates';
import { SolveRecord, Tier } from './types';

export const STREAK_MILESTONES = [3, 7, 14, 30, 100] as const;

export interface DailyProgressMap {
  [date: string]: Partial<Record<Tier, SolveRecord>>;
}

export interface StreakSummary {
  currentStreak: number;
  bestStreak: number;
  freezesAvailable: number;
  freezesUsed: number;
  frozenDates: string[];
  solvedDates: string[];
}

export interface StatsSummary {
  totalGamesSolved: number;
  dailySolvesCount: number;
  archiveSolvesCount: number;
  practiceSolvesCount: number;
  streak: StreakSummary;
  averageTimeByTier: Record<Tier, number | null>;
  bestTimeByTier: Record<Tier, number | null>;
  hintUsageRate: number;
  last14Days: Array<{
    date: string;
    bestTimeSeconds: number | null;
    tiersSolved: number;
  }>;
}

/**
 * Computes daily streak, automatic 7-day earned streak freeze usage, and best streak
 * from a map of daily solves.
 */
export function calculateStreaks(
  dailySolves: DailyProgressMap,
  todayStr: string = getTodayUtc()
): StreakSummary {
  const solvedDates = Object.keys(dailySolves)
    .filter((d) => {
      const rec = dailySolves[d];
      return rec && (rec.easy || rec.medium || rec.hard);
    })
    .sort();

  if (solvedDates.length === 0) {
    return {
      currentStreak: 0,
      bestStreak: 0,
      freezesAvailable: 0,
      freezesUsed: 0,
      frozenDates: [],
      solvedDates: [],
    };
  }

  let runningStreak = 0;
  let bestStreak = 0;
  let earnedFreezes = 0;
  let freezesUsed = 0;
  const frozenDates: string[] = [];
  let prevDate: string | null = null;
  let lastAwardedMultiple = 0;

  for (const dateStr of solvedDates) {
    if (prevDate === null) {
      runningStreak = 1;
    } else {
      const gap = diffDaysUtc(prevDate, dateStr);
      if (gap === 1) {
        runningStreak += 1;
      } else if (gap === 2 && earnedFreezes > 0) {
        // Missed 1 day, automatically apply a streak freeze
        earnedFreezes -= 1;
        freezesUsed += 1;
        frozenDates.push(addDaysUtc(prevDate, 1));
        runningStreak += 1;
      } else {
        runningStreak = 1;
        lastAwardedMultiple = 0;
      }
    }

    // Earn 1 freeze for every 7 consecutive days reached in a streak run
    const currentMultiple = Math.floor(runningStreak / 7);
    if (currentMultiple > lastAwardedMultiple) {
      earnedFreezes += currentMultiple - lastAwardedMultiple;
      lastAwardedMultiple = currentMultiple;
    }

    if (runningStreak > bestStreak) {
      bestStreak = runningStreak;
    }
    prevDate = dateStr;
  }

  // Determine whether the streak is still active as of todayStr
  const lastSolved = solvedDates[solvedDates.length - 1];
  const daysSinceLast = diffDaysUtc(lastSolved, todayStr);
  let currentStreak = 0;
  let freezesAvailable = earnedFreezes;

  if (daysSinceLast <= 1) {
    currentStreak = runningStreak;
  } else if (daysSinceLast === 2 && freezesAvailable > 0) {
    // Yesterday was missed, today isn't over yet, and player holds a freeze
    currentStreak = runningStreak;
  } else {
    currentStreak = 0;
  }

  return {
    currentStreak,
    bestStreak,
    freezesAvailable,
    freezesUsed,
    frozenDates,
    solvedDates,
  };
}

export function isStreakMilestone(streak: number): number | null {
  return (STREAK_MILESTONES as readonly number[]).includes(streak) ? streak : null;
}

export function computeStatsSummary(
  dailySolves: DailyProgressMap,
  archiveSolves: DailyProgressMap,
  practiceSolvesCount: number,
  todayStr: string = getTodayUtc(),
  levelsCompletedCount: number = 0
): StatsSummary {
  const streak = calculateStreaks(dailySolves, todayStr);
  const allRecords: SolveRecord[] = [];
  let dailySolvesCount = 0;
  let archiveSolvesCount = 0;

  for (const date of Object.keys(dailySolves)) {
    const entry = dailySolves[date];
    if (!entry) continue;
    for (const t of ['easy', 'medium', 'hard'] as Tier[]) {
      if (entry[t]) {
        allRecords.push(entry[t]!);
        dailySolvesCount++;
      }
    }
  }

  for (const date of Object.keys(archiveSolves)) {
    const entry = archiveSolves[date];
    if (!entry) continue;
    for (const t of ['easy', 'medium', 'hard'] as Tier[]) {
      if (entry[t]) {
        allRecords.push(entry[t]!);
        archiveSolvesCount++;
      }
    }
  }

  const averageTimeByTier: Record<Tier, number | null> = { easy: null, medium: null, hard: null };
  const bestTimeByTier: Record<Tier, number | null> = { easy: null, medium: null, hard: null };

  for (const tier of ['easy', 'medium', 'hard'] as Tier[]) {
    const times = allRecords.filter((r) => r.tier === tier).map((r) => r.timeSeconds);
    if (times.length > 0) {
      averageTimeByTier[tier] = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
      bestTimeByTier[tier] = Math.min(...times);
    }
  }

  const gamesWithHints = allRecords.filter((r) => r.hintsUsed > 0).length;
  const hintUsageRate =
    allRecords.length > 0 ? Math.round((gamesWithHints / allRecords.length) * 100) : 0;

  const last14 = getRecentDates(14, todayStr)
    .reverse()
    .map((date) => {
      const rec = dailySolves[date];
      if (!rec) {
        return { date, bestTimeSeconds: null, tiersSolved: 0 };
      }
      const times = (['easy', 'medium', 'hard'] as Tier[])
        .map((t) => rec[t]?.timeSeconds)
        .filter((v): v is number => typeof v === 'number');
      return {
        date,
        bestTimeSeconds: times.length > 0 ? Math.min(...times) : null,
        tiersSolved: times.length,
      };
    });

  return {
    totalGamesSolved:
      dailySolvesCount + archiveSolvesCount + practiceSolvesCount + levelsCompletedCount,
    dailySolvesCount,
    archiveSolvesCount,
    practiceSolvesCount,
    streak,
    averageTimeByTier,
    bestTimeByTier,
    hintUsageRate,
    last14Days: last14,
  };
}
