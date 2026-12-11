import { generateCustomPuzzle } from './engine';
import { Puzzle, Tier } from './types';

export const TOTAL_LEVELS = 100;

export type LevelChapterId = 'starter' | 'apprentice' | 'tactician' | 'master';

export interface LevelChapter {
  id: LevelChapterId;
  title: string;
  startLevel: number;
  endLevel: number;
  gridLabel: string;
}

export const LEVEL_CHAPTERS: LevelChapter[] = [
  { id: 'starter', title: 'Starter', startLevel: 1, endLevel: 20, gridLabel: '5×5' },
  { id: 'apprentice', title: 'Apprentice', startLevel: 21, endLevel: 50, gridLabel: '6×6' },
  { id: 'tactician', title: 'Tactician', startLevel: 51, endLevel: 80, gridLabel: '7×7' },
  { id: 'master', title: 'Master', startLevel: 81, endLevel: 100, gridLabel: '8×8' },
];

export interface LevelSpec {
  levelNumber: number;
  chapter: LevelChapter;
  size: number;
  checkpointsCount: number;
  tier: Tier;
  parSeconds: number;
}

export interface LevelSolveRecord {
  levelNumber: number;
  timeSeconds: number;
  hintsUsed: number;
  stars: 1 | 2 | 3;
  completedAt: string;
}

export function getLevelSpec(levelNumber: number): LevelSpec {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, Math.round(levelNumber)));

  if (clamped <= 20) {
    return {
      levelNumber: clamped,
      chapter: LEVEL_CHAPTERS[0],
      size: 5,
      checkpointsCount: clamped <= 8 ? 4 : 5,
      tier: 'easy',
      parSeconds: 45,
    };
  }

  if (clamped <= 50) {
    return {
      levelNumber: clamped,
      chapter: LEVEL_CHAPTERS[1],
      size: 6,
      checkpointsCount: clamped <= 35 ? 6 : 7,
      tier: 'medium',
      parSeconds: 75,
    };
  }

  if (clamped <= 80) {
    return {
      levelNumber: clamped,
      chapter: LEVEL_CHAPTERS[2],
      size: 7,
      checkpointsCount: clamped <= 65 ? 8 : 9,
      tier: 'hard',
      parSeconds: 115,
    };
  }

  return {
    levelNumber: clamped,
    chapter: LEVEL_CHAPTERS[3],
    size: 8,
    checkpointsCount: clamped <= 90 ? 10 : 12,
    tier: 'hard',
    parSeconds: 165,
  };
}

export function generateCampaignLevel(levelNumber: number): Puzzle {
  const spec = getLevelSpec(levelNumber);
  return generateCustomPuzzle({
    id: `level-${spec.levelNumber}`,
    date: `level-${spec.levelNumber}`,
    puzzleNumber: spec.levelNumber,
    tier: spec.tier,
    size: spec.size,
    checkpointsCount: spec.checkpointsCount,
    seed: `campaign:level:${spec.levelNumber}`,
  });
}

export function calculateLevelStars(
  levelNumber: number,
  timeSeconds: number,
  hintsUsed: number
): 1 | 2 | 3 {
  const { parSeconds } = getLevelSpec(levelNumber);
  if (hintsUsed === 0 && timeSeconds <= parSeconds) {
    return 3;
  }
  if (hintsUsed <= 1 && timeSeconds <= parSeconds * 2) {
    return 2;
  }
  return 1;
}
