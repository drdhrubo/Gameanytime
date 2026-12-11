import { generateCustomPuzzle } from './engine';
import { Puzzle, Tier } from './types';

export const TOTAL_LEVELS = 100_000_000;

export type LevelChapterId =
  | 'starter'
  | 'apprentice'
  | 'tactician'
  | 'master'
  | 'grandmaster'
  | 'legend'
  | 'mythic';

export interface LevelChapter {
  id: LevelChapterId;
  title: string;
  startLevel: number;
  endLevel: number;
  gridLabel: string;
  rangeLabel: string;
}

export const LEVEL_CHAPTERS: LevelChapter[] = [
  { id: 'starter', title: 'Starter', startLevel: 1, endLevel: 20, gridLabel: '7×7', rangeLabel: '1–20' },
  { id: 'apprentice', title: 'Apprentice', startLevel: 21, endLevel: 50, gridLabel: '7×7', rangeLabel: '21–50' },
  { id: 'tactician', title: 'Tactician', startLevel: 51, endLevel: 1_000, gridLabel: '7×7', rangeLabel: '51–1K' },
  { id: 'master', title: 'Master', startLevel: 1_001, endLevel: 50_000, gridLabel: '8×8', rangeLabel: '1K–50K' },
  { id: 'grandmaster', title: 'Grandmaster', startLevel: 50_001, endLevel: 100_000, gridLabel: '8×8', rangeLabel: '50K–100K' },
  { id: 'legend', title: 'Legend', startLevel: 100_001, endLevel: 1_000_000, gridLabel: '8×8', rangeLabel: '100K–1M' },
  { id: 'mythic', title: 'Mythic', startLevel: 1_000_001, endLevel: TOTAL_LEVELS, gridLabel: '8×8', rangeLabel: '1M–100M' },
];

export interface RewardMilestone {
  levelsRequired: number;
  rewardUsd: number;
  label: string;
}

export const REWARD_MILESTONES: RewardMilestone[] = [
  { levelsRequired: 100, rewardUsd: 1, label: '$1' },
  { levelsRequired: 1_000, rewardUsd: 5, label: '$5' },
  { levelsRequired: 10_000, rewardUsd: 10, label: '$10' },
  { levelsRequired: 50_000, rewardUsd: 200, label: '$200' },
  { levelsRequired: 100_000, rewardUsd: 1_000, label: '$1,000' },
  { levelsRequired: 1_000_000, rewardUsd: 20_000, label: '$20,000' },
  { levelsRequired: 100_000_000, rewardUsd: 100_000, label: '$100,000' },
];

export interface RewardClaimRecord {
  milestoneLevels: number;
  rewardUsd: number;
  levelsCompletedAtClaim: number;
  status: 'pending_review' | 'approved' | 'paid';
  requestedAt: string;
}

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

export function getChapterForLevel(levelNumber: number): LevelChapter {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, Math.round(levelNumber)));
  for (const ch of LEVEL_CHAPTERS) {
    if (clamped >= ch.startLevel && clamped <= ch.endLevel) {
      return ch;
    }
  }
  return LEVEL_CHAPTERS[LEVEL_CHAPTERS.length - 1];
}

export function getLevelSpec(levelNumber: number): LevelSpec {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, Math.round(levelNumber)));
  const chapter = getChapterForLevel(clamped);

  if (clamped <= 1_000) {
    const checkpointsCount = clamped <= 20 ? 7 : clamped <= 50 ? 8 : 9;
    return {
      levelNumber: clamped,
      chapter,
      size: 7,
      checkpointsCount,
      tier: 'hard',
      parSeconds: 115,
    };
  }

  // Levels 1,001 .. 100,000,000: 8x8 Hard Master -> Mythic grids with deterministic checkpoint variety
  const checkpointsCount =
    clamped <= 50_000 ? 10 + (clamped % 2) : 10 + (clamped % 4);

  return {
    levelNumber: clamped,
    chapter,
    size: 8,
    checkpointsCount,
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

export const MIN_CRYPTO_WITHDRAWAL_USD = 500;
export const MAX_TOTAL_REWARD_USD = REWARD_MILESTONES.reduce((sum, m) => sum + m.rewardUsd, 0);

export type CryptoAssetId =
  | 'USDT_TRC20'
  | 'USDT_ERC20'
  | 'USDC_SOL'
  | 'BTC'
  | 'ETH'
  | 'SOL';

export interface CryptoAssetOption {
  id: CryptoAssetId;
  label: string;
  symbol: string;
  network: string;
  placeholder: string;
}

export const SUPPORTED_CRYPTO_ASSETS: CryptoAssetOption[] = [
  {
    id: 'USDT_TRC20',
    label: 'USDT (TRC-20)',
    symbol: 'USDT',
    network: 'TRON TRC-20',
    placeholder: 'T... (34-char TRC-20 address)',
  },
  {
    id: 'USDT_ERC20',
    label: 'USDT (ERC-20)',
    symbol: 'USDT',
    network: 'Ethereum ERC-20',
    placeholder: '0x... (42-char ERC-20 address)',
  },
  {
    id: 'USDC_SOL',
    label: 'USDC (Solana)',
    symbol: 'USDC',
    network: 'Solana SPL',
    placeholder: 'Solana wallet address (32-44 chars)',
  },
  {
    id: 'BTC',
    label: 'Bitcoin (BTC)',
    symbol: 'BTC',
    network: 'Bitcoin Mainnet',
    placeholder: 'bc1... or 1.../3... BTC address',
  },
  {
    id: 'ETH',
    label: 'Ethereum (ETH)',
    symbol: 'ETH',
    network: 'Ethereum Mainnet',
    placeholder: '0x... (42-char ETH address)',
  },
  {
    id: 'SOL',
    label: 'Solana (SOL)',
    symbol: 'SOL',
    network: 'Solana Mainnet',
    placeholder: 'Solana wallet address (32-44 chars)',
  },
];

export interface CryptoWithdrawalRecord {
  id: string;
  asset: CryptoAssetId;
  walletAddress: string;
  amountUsd: number;
  status: 'pending_review' | 'approved' | 'paid';
  txHash?: string;
  requestedAt: string;
}

export interface EarnedMoneySummary {
  totalEarnedUsd: number;
  pendingOrApprovedUsd: number;
  paidUsd: number;
  withdrawnOrPendingUsd: number;
  availableBalanceUsd: number;
}

export function calculateEarnedMoneySummary(
  completedLevels: number,
  withdrawals: CryptoWithdrawalRecord[]
): EarnedMoneySummary {
  const totalEarnedUsd = REWARD_MILESTONES.reduce(
    (sum, m) => (completedLevels >= m.levelsRequired ? sum + m.rewardUsd : sum),
    0
  );

  let pendingOrApprovedUsd = 0;
  let paidUsd = 0;
  for (const w of withdrawals) {
    const amt = Math.max(0, Math.round(w.amountUsd || 0));
    if (w.status === 'paid') {
      paidUsd += amt;
    } else {
      pendingOrApprovedUsd += amt;
    }
  }

  const withdrawnOrPendingUsd = pendingOrApprovedUsd + paidUsd;
  const availableBalanceUsd = Math.max(0, totalEarnedUsd - withdrawnOrPendingUsd);

  return {
    totalEarnedUsd,
    pendingOrApprovedUsd,
    paidUsd,
    withdrawnOrPendingUsd,
    availableBalanceUsd,
  };
}

export function isValidCryptoAddress(asset: CryptoAssetId, rawAddress: string): boolean {
  const addr = rawAddress.trim();
  if (addr.length < 20 || addr.length > 128 || !/^[a-zA-Z0-9]+$/.test(addr)) {
    return false;
  }
  switch (asset) {
    case 'USDT_TRC20':
      return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(addr);
    case 'USDT_ERC20':
    case 'ETH':
      return /^0x[a-fA-F0-9]{40}$/.test(addr);
    case 'USDC_SOL':
    case 'SOL':
      return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr);
    case 'BTC':
      return /^(bc1[a-zA-HJ-NP-Z0-9]{25,60}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/.test(addr);
    default:
      return false;
  }
}

export function formatCompactCount(n: number): string {
  if (n >= 1_000_000) {
    const m = n / 1_000_000;
    return Number.isInteger(m) ? `${m}M` : `${m.toFixed(1)}M`;
  }
  if (n >= 1_000) {
    const k = n / 1_000;
    return Number.isInteger(k) ? `${k}K` : `${k.toFixed(1)}K`;
  }
  return String(n);
}
