export type Tier = 'easy' | 'medium' | 'hard';

export interface Cell {
  row: number;
  col: number;
}

export type Path = Cell[];

export interface Checkpoint {
  num: number;
  row: number;
  col: number;
}

export interface Puzzle {
  id: string;
  date: string; // YYYY-MM-DD (UTC) or 'practice-<seed>'
  puzzleNumber: number;
  tier: Tier;
  size: number;
  checkpoints: Checkpoint[];
  solution: Path;
  seed: string;
}

export interface ValidationResult {
  valid: boolean;
  complete: boolean;
  reason?:
    | 'empty'
    | 'must_start_at_one'
    | 'non_adjacent'
    | 'revisited_cell'
    | 'checkpoint_out_of_order'
    | 'incomplete_grid'
    | 'missing_checkpoints';
  reachedCheckpoints: number;
  totalCheckpoints: number;
}

export interface HintResult {
  nextCells: Path;
  divergeIndex: number | null; // non-null if player path diverged from any valid completion
}

export interface SolveRecord {
  date: string;
  tier: Tier;
  timeSeconds: number;
  hintsUsed: number;
  completedAt: string;
  pathLength: number;
}

export interface TierConfig {
  tier: Tier;
  label: string;
  size: number;
  checkpointsCount: number;
  estimatedMinutes: string;
}

export const TIER_CONFIGS: Record<Tier, TierConfig> = {
  easy: {
    tier: 'easy',
    label: 'Easy',
    size: 5,
    checkpointsCount: 5,
    estimatedMinutes: '1–2 min',
  },
  medium: {
    tier: 'medium',
    label: 'Medium',
    size: 6,
    checkpointsCount: 7,
    estimatedMinutes: '2–4 min',
  },
  hard: {
    tier: 'hard',
    label: 'Hard',
    size: 7,
    checkpointsCount: 9,
    estimatedMinutes: '3–6 min',
  },
};

export const LAUNCH_DATE_UTC = '2026-12-12';
export const HINT_PENALTY_SECONDS = 15;
export const MAX_HINTS_PER_PUZZLE = 3;
