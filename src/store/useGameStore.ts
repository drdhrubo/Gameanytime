import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { auth } from '../firebase';
import { getTodayUtc } from '../game/dates';
import {
  cellsEqual,
  generateDailyPuzzle,
  getHint,
  isAdjacent,
  validatePath,
} from '../game/engine';
import {
  CryptoWithdrawalRecord,
  LevelSolveRecord,
  RewardClaimRecord,
  TOTAL_LEVELS,
  calculateLevelStars,
  generateCampaignLevel,
} from '../game/levels';
import {
  DailyProgressMap,
  calculateStreaks,
  isStreakMilestone,
} from '../game/retention';
import {
  Cell,
  HINT_PENALTY_SECONDS,
  MAX_HINTS_PER_PUZZLE,
  Path,
  Puzzle,
  SolveRecord,
  Tier,
} from '../game/types';
import {
  CloudUserProgress,
  saveDailySolveToCloud,
  saveLevelSolveToCloud,
  saveUserRatingToCloud,
} from '../services/cloudSync';
import { trackEvent } from '../utils/analytics';
import { soundFx } from '../utils/audio';
import { haptics } from '../utils/haptics';

export type PlayMode = 'daily' | 'archive' | 'levels';
export type ThemePreference = 'system' | 'light' | 'dark';

export interface GameSettings {
  theme: ThemePreference;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  reducedMotion: boolean;
  colorBlindMode: boolean;
  reminderEnabled: boolean;
}

export interface InProgressBoard {
  path: Path;
  elapsedSeconds: number;
  hintsUsed: number;
  extraHintsGranted: number;
  started: boolean;
}

interface ActiveToast {
  id: number;
  message: string;
  tone?: 'info' | 'success' | 'warning';
}

interface GameStoreState {
  // Active session context
  mode: PlayMode;
  activeDate: string;
  activeTier: Tier;
  activeLevelNumber: number;

  // Board interaction state
  path: Path;
  elapsedSeconds: number;
  hintsUsed: number;
  extraHintsGranted: number;
  hintPreview: Path;
  status: 'idle' | 'playing' | 'won';
  started: boolean;
  invalidShakeTick: number;
  announcement: string;

  // Persistence
  inProgressByKey: Record<string, InProgressBoard>;
  dailySolves: DailyProgressMap;
  archiveSolves: DailyProgressMap;
  highestUnlockedLevel: number;
  totalLevelsCompleted: number;
  levelSolves: Record<number, LevelSolveRecord>;
  rewardClaims: Record<number, RewardClaimRecord>;
  cryptoWithdrawals: CryptoWithdrawalRecord[];
  practiceSolvesCount: number;
  tutorialDone: boolean;
  userRating: number | null;
  lastSeenUtcDate: string;
  settings: GameSettings;

  // Ephemeral UI
  toast: ActiveToast | null;
  lastMilestoneCelebrated: number | null;

  // Computed / helper actions
  getActivePuzzle: () => Puzzle;
  syncDayRollover: () => void;
  selectDailyTier: (tier: Tier) => void;
  openArchivePuzzle: (dateStr: string, tier?: Tier) => void;
  openDailyToday: (tier?: Tier) => void;
  openLevel: (levelNumber: number) => void;
  mergeCloudState: (cloud: CloudUserProgress) => void;
  recordRewardClaim: (claim: RewardClaimRecord) => void;
  recordCryptoWithdrawal: (withdrawal: CryptoWithdrawalRecord) => void;

  // Path manipulation
  startAtOrExtendTo: (cell: Cell) => void;
  stepDirection: (dr: number, dc: number) => void;
  undoStep: () => void;
  resetBoard: () => void;
  requestHint: () => void;
  grantRewardedHint: () => void;
  tickTimer: () => void;

  // Retention & settings
  completeTutorial: () => void;
  submitRating: (stars: number) => void;
  updateSettings: (partial: Partial<GameSettings>) => void;
  showToast: (message: string, tone?: 'info' | 'success' | 'warning') => void;
  clearToast: () => void;
  exportProgressJson: () => string;
  importProgressJson: (raw: string) => { ok: boolean; error?: string };
  resetAllProgress: () => void;
}

const DEFAULT_SETTINGS: GameSettings = {
  theme: 'system',
  soundEnabled: false,
  hapticsEnabled: true,
  reducedMotion: false,
  colorBlindMode: false,
  reminderEnabled: false,
};

function makeBoardKey(
  mode: PlayMode,
  date: string,
  tier: Tier,
  levelNumber: number
): string {
  return mode === 'levels' ? `level:${levelNumber}` : `${mode}:${date}:${tier}`;
}

function loadBoardState(
  state: Pick<
    GameStoreState,
    'inProgressByKey' | 'dailySolves' | 'archiveSolves' | 'levelSolves'
  >,
  mode: PlayMode,
  date: string,
  tier: Tier,
  levelNumber: number
): {
  path: Path;
  elapsedSeconds: number;
  hintsUsed: number;
  extraHintsGranted: number;
  status: 'idle' | 'playing' | 'won';
  started: boolean;
} {
  if (mode === 'levels') {
    const rec = state.levelSolves[levelNumber];
    if (rec) {
      const p = generateCampaignLevel(levelNumber);
      return {
        path: p.solution,
        elapsedSeconds: rec.timeSeconds,
        hintsUsed: rec.hintsUsed,
        extraHintsGranted: 0,
        status: 'won',
        started: true,
      };
    }
  }

  if (mode === 'daily' && state.dailySolves[date]?.[tier]) {
    const rec = state.dailySolves[date]![tier]!;
    const p = generateDailyPuzzle(date, tier);
    return {
      path: p.solution,
      elapsedSeconds: rec.timeSeconds,
      hintsUsed: rec.hintsUsed,
      extraHintsGranted: 0,
      status: 'won',
      started: true,
    };
  }
  if (mode === 'archive' && state.archiveSolves[date]?.[tier]) {
    const rec = state.archiveSolves[date]![tier]!;
    const p = generateDailyPuzzle(date, tier);
    return {
      path: p.solution,
      elapsedSeconds: rec.timeSeconds,
      hintsUsed: rec.hintsUsed,
      extraHintsGranted: 0,
      status: 'won',
      started: true,
    };
  }

  const key = makeBoardKey(mode, date, tier, levelNumber);
  const saved = state.inProgressByKey[key];
  if (saved) {
    return {
      path: saved.path,
      elapsedSeconds: saved.elapsedSeconds,
      hintsUsed: saved.hintsUsed,
      extraHintsGranted: saved.extraHintsGranted ?? 0,
      status: saved.started ? 'playing' : 'idle',
      started: saved.started,
    };
  }

  return {
    path: [],
    elapsedSeconds: 0,
    hintsUsed: 0,
    extraHintsGranted: 0,
    status: 'idle',
    started: false,
  };
}

let toastSeq = 1;

export const useGameStore = create<GameStoreState>()(
  persist(
    (set, get) => {
      const initialToday = getTodayUtc();
      return {
        mode: 'daily',
        activeDate: initialToday,
        activeTier: 'hard',
        activeLevelNumber: 1,

        path: [],
        elapsedSeconds: 0,
        hintsUsed: 0,
        extraHintsGranted: 0,
        hintPreview: [],
        status: 'idle',
        started: false,
        invalidShakeTick: 0,
        announcement: '',

        inProgressByKey: {},
        dailySolves: {},
        archiveSolves: {},
        highestUnlockedLevel: 1,
        totalLevelsCompleted: 0,
        levelSolves: {},
        rewardClaims: {},
        cryptoWithdrawals: [],
        practiceSolvesCount: 0,
        tutorialDone: false,
        userRating: null,
        lastSeenUtcDate: initialToday,
        settings: DEFAULT_SETTINGS,

        toast: null,
        lastMilestoneCelebrated: null,

        getActivePuzzle: () => {
          const { mode, activeDate, activeTier, activeLevelNumber } = get();
          if (mode === 'levels') {
            return generateCampaignLevel(activeLevelNumber);
          }
          return generateDailyPuzzle(activeDate, activeTier);
        },

        syncDayRollover: () => {
          const today = getTodayUtc();
          const { lastSeenUtcDate, mode, activeDate, activeTier, activeLevelNumber } =
            get();
          if (lastSeenUtcDate !== today) {
            if (mode === 'daily' && activeDate !== today) {
              const nextBoard = loadBoardState(
                get(),
                'daily',
                today,
                activeTier,
                activeLevelNumber
              );
              set({
                activeDate: today,
                lastSeenUtcDate: today,
                hintPreview: [],
                ...nextBoard,
              });
            } else {
              set({ lastSeenUtcDate: today });
            }
            get().showToast('A new daily puzzle is ready!', 'info');
          }
        },

        selectDailyTier: () => {
          const state = get();
          const targetDate = state.mode === 'archive' ? state.activeDate : getTodayUtc();
          const targetMode: PlayMode = state.mode === 'archive' ? 'archive' : 'daily';
          const tier: Tier = 'hard';

          const curKey = makeBoardKey(
            state.mode,
            state.activeDate,
            state.activeTier,
            state.activeLevelNumber
          );
          const nextInProgress = { ...state.inProgressByKey };
          if (state.status !== 'won') {
            nextInProgress[curKey] = {
              path: state.path,
              elapsedSeconds: state.elapsedSeconds,
              hintsUsed: state.hintsUsed,
              extraHintsGranted: state.extraHintsGranted,
              started: state.started,
            };
          }

          const loaded = loadBoardState(
            { ...state, inProgressByKey: nextInProgress },
            targetMode,
            targetDate,
            tier,
            state.activeLevelNumber
          );

          set({
            mode: targetMode,
            activeDate: targetDate,
            activeTier: tier,
            inProgressByKey: nextInProgress,
            hintPreview: [],
            announcement: 'Hard puzzle active.',
            ...loaded,
          });
        },

        openArchivePuzzle: (dateStr) => {
          const state = get();
          const today = getTodayUtc();
          const isToday = dateStr === today;
          const nextMode: PlayMode = isToday ? 'daily' : 'archive';
          const nextTier: Tier = 'hard';

          const loaded = loadBoardState(
            state,
            nextMode,
            dateStr,
            nextTier,
            state.activeLevelNumber
          );
          trackEvent('archive_open', { date: dateStr, tier: nextTier });

          set({
            mode: nextMode,
            activeDate: dateStr,
            activeTier: nextTier,
            hintPreview: [],
            announcement: `Opened hard puzzle for ${dateStr}.`,
            ...loaded,
          });
        },

        openDailyToday: () => {
          const today = getTodayUtc();
          const state = get();
          const nextTier: Tier = 'hard';
          const loaded = loadBoardState(
            state,
            'daily',
            today,
            nextTier,
            state.activeLevelNumber
          );
          set({
            mode: 'daily',
            activeDate: today,
            activeTier: nextTier,
            hintPreview: [],
            ...loaded,
          });
        },

        openLevel: (levelNumber) => {
          const state = get();
          const clamped = Math.max(
            1,
            Math.min(state.highestUnlockedLevel, Math.round(levelNumber))
          );
          const loaded = loadBoardState(
            state,
            'levels',
            state.activeDate,
            state.activeTier,
            clamped
          );
          set({
            mode: 'levels',
            activeLevelNumber: clamped,
            hintPreview: [],
            announcement: `Opened Level ${clamped} of ${TOTAL_LEVELS}.`,
            ...loaded,
          });
        },

        mergeCloudState: (cloud) => {
          set((state) => {
            const highestUnlockedLevel = Math.max(
              state.highestUnlockedLevel,
              cloud.highestUnlockedLevel
            );
            const levelSolves = { ...state.levelSolves, ...cloud.levelSolves };
            const totalLevelsCompleted = Math.max(
              state.totalLevelsCompleted,
              cloud.totalLevelsCompleted,
              Object.keys(levelSolves).length
            );
            const dailySolves = { ...state.dailySolves, ...cloud.dailySolves };
            const archiveSolves = { ...state.archiveSolves, ...cloud.archiveSolves };
            const rewardClaims = { ...state.rewardClaims, ...cloud.rewardClaims };
            const withdrawalMap = new Map<string, CryptoWithdrawalRecord>();
            for (const w of state.cryptoWithdrawals) {
              withdrawalMap.set(w.id, w);
            }
            for (const w of cloud.cryptoWithdrawals ?? []) {
              withdrawalMap.set(w.id, w);
            }
            const cryptoWithdrawals = Array.from(withdrawalMap.values()).sort((a, b) =>
              b.requestedAt.localeCompare(a.requestedAt)
            );
            const userRating = state.userRating ?? cloud.userRating;

            const reloaded = loadBoardState(
              {
                inProgressByKey: state.inProgressByKey,
                dailySolves,
                archiveSolves,
                levelSolves,
              },
              state.mode,
              state.activeDate,
              state.activeTier,
              state.activeLevelNumber
            );

            return {
              highestUnlockedLevel,
              totalLevelsCompleted,
              levelSolves,
              dailySolves,
              archiveSolves,
              rewardClaims,
              cryptoWithdrawals,
              userRating,
              ...reloaded,
            };
          });
        },

        recordRewardClaim: (claim) => {
          set((state) => ({
            rewardClaims: {
              ...state.rewardClaims,
              [claim.milestoneLevels]: claim,
            },
          }));
        },

        recordCryptoWithdrawal: (withdrawal) => {
          set((state) => ({
            cryptoWithdrawals: [
              withdrawal,
              ...state.cryptoWithdrawals.filter((w) => w.id !== withdrawal.id),
            ],
          }));
        },

        startAtOrExtendTo: (cell) => {
          const state = get();
          if (state.status === 'won') return;
          const puzzle = state.getActivePuzzle();
          const { path, settings } = state;

          if (path.length >= 2 && cellsEqual(cell, path[path.length - 2])) {
            get().undoStep();
            return;
          }

          const existingIdx = path.findIndex((c) => cellsEqual(c, cell));
          if (existingIdx >= 0) {
            if (existingIdx === path.length - 1) return;
            const trimmed = path.slice(0, existingIdx + 1);
            soundFx.undo(settings.soundEnabled);
            set({
              path: trimmed,
              hintPreview: [],
              announcement: `Rewound path to ${trimmed.length} of ${
                puzzle.size * puzzle.size
              } cells.`,
            });
            return;
          }

          let nextPath: Path;
          if (path.length === 0) {
            const cp1 = puzzle.checkpoints.find((c) => c.num === 1)!;
            if (!cellsEqual(cell, { row: cp1.row, col: cp1.col })) {
              soundFx.invalid(settings.soundEnabled);
              haptics.invalid(settings.hapticsEnabled);
              set((s) => ({
                invalidShakeTick: s.invalidShakeTick + 1,
                announcement: 'Start at checkpoint 1.',
              }));
              return;
            }
            nextPath = [cell];
          } else {
            const head = path[path.length - 1];
            if (!isAdjacent(head, cell)) {
              return;
            }
            nextPath = [...path, cell];
          }

          const validation = validatePath(puzzle.size, puzzle.checkpoints, nextPath);
          if (!validation.valid) {
            soundFx.invalid(settings.soundEnabled);
            haptics.invalid(settings.hapticsEnabled);
            set((s) => ({
              invalidShakeTick: s.invalidShakeTick + 1,
              announcement:
                validation.reason === 'checkpoint_out_of_order'
                  ? 'Visit numbered checkpoints in ascending order.'
                  : 'Invalid move.',
            }));
            return;
          }

          if (!state.started) {
            trackEvent('puzzle_start', {
              mode: state.mode,
              tier: state.activeTier,
              date: state.activeDate,
            });
          }

          const hitCp = puzzle.checkpoints.find((c) =>
            cellsEqual({ row: c.row, col: c.col }, cell)
          );
          if (hitCp && !validation.complete) {
            soundFx.checkpoint(settings.soundEnabled, hitCp.num);
            haptics.checkpoint(settings.hapticsEnabled);
          } else if (!validation.complete) {
            soundFx.step(settings.soundEnabled, nextPath.length);
          }

          const remainingHints = state.hintPreview.filter(
            (hc) => !nextPath.some((pc) => cellsEqual(pc, hc))
          );

          const boardKey = makeBoardKey(
            state.mode,
            state.activeDate,
            state.activeTier,
            state.activeLevelNumber
          );

          if (validation.complete) {
            const finalTime = state.elapsedSeconds + state.hintsUsed * HINT_PENALTY_SECONDS;

            soundFx.win(settings.soundEnabled);
            haptics.win(settings.hapticsEnabled);

            const nextInProgress = { ...state.inProgressByKey };
            delete nextInProgress[boardKey];

            let nextDaily = state.dailySolves;
            let nextArchive = state.archiveSolves;
            let nextLevelSolves = state.levelSolves;
            let nextHighestLevel = state.highestUnlockedLevel;
            let nextTotalCompleted = Math.max(
              state.totalLevelsCompleted,
              Object.keys(state.levelSolves).length
            );

            const currentUser = auth.currentUser;

            if (state.mode === 'levels') {
              const lvl = state.activeLevelNumber;
              const stars = calculateLevelStars(lvl, finalTime, state.hintsUsed);
              const existingRec = state.levelSolves[lvl];
              const bestRec: LevelSolveRecord = {
                levelNumber: lvl,
                timeSeconds: existingRec
                  ? Math.min(existingRec.timeSeconds, finalTime)
                  : finalTime,
                hintsUsed: existingRec
                  ? Math.min(existingRec.hintsUsed, state.hintsUsed)
                  : state.hintsUsed,
                stars: existingRec
                  ? (Math.max(existingRec.stars, stars) as 1 | 2 | 3)
                  : stars,
                completedAt: new Date().toISOString(),
              };

              nextLevelSolves = {
                ...state.levelSolves,
                [lvl]: bestRec,
              };
              if (!existingRec) {
                nextTotalCompleted = Math.max(
                  nextTotalCompleted + 1,
                  Object.keys(nextLevelSolves).length
                );
              }
              nextHighestLevel = Math.min(
                TOTAL_LEVELS,
                Math.max(state.highestUnlockedLevel, lvl + 1)
              );

              if (currentUser && currentUser.emailVerified) {
                void saveLevelSolveToCloud(
                  currentUser,
                  bestRec,
                  nextHighestLevel,
                  nextTotalCompleted
                ).catch((err) => console.error('Cloud level save failed:', err));
              }
            } else {
              const record: SolveRecord = {
                date: state.activeDate,
                tier: state.activeTier,
                timeSeconds: finalTime,
                hintsUsed: state.hintsUsed,
                completedAt: new Date().toISOString(),
                pathLength: nextPath.length,
              };

              if (state.mode === 'daily') {
                nextDaily = {
                  ...state.dailySolves,
                  [state.activeDate]: {
                    ...(state.dailySolves[state.activeDate] ?? {}),
                    [state.activeTier]: record,
                  },
                };
              } else {
                nextArchive = {
                  ...state.archiveSolves,
                  [state.activeDate]: {
                    ...(state.archiveSolves[state.activeDate] ?? {}),
                    [state.activeTier]: record,
                  },
                };
              }

              if (currentUser && currentUser.emailVerified) {
                void saveDailySolveToCloud(currentUser, record, state.mode).catch(
                  (err) => console.error('Cloud daily save failed:', err)
                );
              }
            }

            const prevStreak = calculateStreaks(state.dailySolves, getTodayUtc()).currentStreak;
            const newStreak = calculateStreaks(nextDaily, getTodayUtc()).currentStreak;
            const milestone =
              state.mode === 'daily' && newStreak > prevStreak
                ? isStreakMilestone(newStreak)
                : null;

            trackEvent('puzzle_complete', {
              mode: state.mode,
              tier: state.activeTier,
              timeSeconds: finalTime,
              hintsUsed: state.hintsUsed,
            });

            if (milestone) {
              trackEvent('streak_milestone', { streak: milestone });
            }

            set({
              path: nextPath,
              elapsedSeconds: finalTime,
              hintPreview: [],
              status: 'won',
              started: true,
              inProgressByKey: nextInProgress,
              dailySolves: nextDaily,
              archiveSolves: nextArchive,
              levelSolves: nextLevelSolves,
              highestUnlockedLevel: nextHighestLevel,
              totalLevelsCompleted: nextTotalCompleted,
              announcement: `Puzzle solved in ${finalTime} seconds!`,
              lastMilestoneCelebrated: milestone ?? state.lastMilestoneCelebrated,
            });

            if (milestone) {
              get().showToast(`${milestone}-day streak milestone reached!`, 'success');
            }
          } else {
            const nextInProgress = {
              ...state.inProgressByKey,
              [boardKey]: {
                path: nextPath,
                elapsedSeconds: state.elapsedSeconds,
                hintsUsed: state.hintsUsed,
                extraHintsGranted: state.extraHintsGranted,
                started: true,
              },
            };

            set({
              path: nextPath,
              hintPreview: remainingHints,
              status: 'playing',
              started: true,
              inProgressByKey: nextInProgress,
              announcement: hitCp
                ? `Checkpoint ${hitCp.num} of ${puzzle.checkpoints.length} reached.`
                : '',
            });
          }
        },

        stepDirection: (dr, dc) => {
          const state = get();
          if (state.status === 'won') return;
          const puzzle = state.getActivePuzzle();
          if (state.path.length === 0) {
            const cp1 = puzzle.checkpoints.find((c) => c.num === 1)!;
            get().startAtOrExtendTo({ row: cp1.row, col: cp1.col });
            return;
          }
          const head = state.path[state.path.length - 1];
          const nextCell = { row: head.row + dr, col: head.col + dc };
          if (
            nextCell.row < 0 ||
            nextCell.row >= puzzle.size ||
            nextCell.col < 0 ||
            nextCell.col >= puzzle.size
          ) {
            soundFx.invalid(state.settings.soundEnabled);
            set((s) => ({ invalidShakeTick: s.invalidShakeTick + 1 }));
            return;
          }
          get().startAtOrExtendTo(nextCell);
        },

        undoStep: () => {
          const state = get();
          if (state.status === 'won' || state.path.length === 0) return;
          const nextPath = state.path.slice(0, -1);
          soundFx.undo(state.settings.soundEnabled);
          const boardKey = makeBoardKey(
            state.mode,
            state.activeDate,
            state.activeTier,
            state.activeLevelNumber
          );
          set({
            path: nextPath,
            hintPreview: [],
            inProgressByKey: {
              ...state.inProgressByKey,
              [boardKey]: {
                path: nextPath,
                elapsedSeconds: state.elapsedSeconds,
                hintsUsed: state.hintsUsed,
                extraHintsGranted: state.extraHintsGranted,
                started: state.started,
              },
            },
            announcement:
              nextPath.length === 0
                ? 'Path cleared.'
                : `Undid step. ${nextPath.length} cells filled.`,
          });
        },

        resetBoard: () => {
          const state = get();
          if (state.status === 'won' && state.mode !== 'levels') return;
          const boardKey = makeBoardKey(
            state.mode,
            state.activeDate,
            state.activeTier,
            state.activeLevelNumber
          );
          soundFx.undo(state.settings.soundEnabled);
          set({
            path: [],
            hintPreview: [],
            status: 'idle',
            elapsedSeconds: state.status === 'won' ? 0 : state.elapsedSeconds,
            hintsUsed: state.status === 'won' ? 0 : state.hintsUsed,
            inProgressByKey: {
              ...state.inProgressByKey,
              [boardKey]: {
                path: [],
                elapsedSeconds: state.status === 'won' ? 0 : state.elapsedSeconds,
                hintsUsed: state.status === 'won' ? 0 : state.hintsUsed,
                extraHintsGranted: state.extraHintsGranted,
                started: state.status === 'won' ? false : state.started,
              },
            },
            announcement: 'Board reset.',
          });
        },

        requestHint: () => {
          const state = get();
          if (state.status === 'won') return;
          const maxAllowed = MAX_HINTS_PER_PUZZLE + state.extraHintsGranted;
          if (state.hintsUsed >= maxAllowed) {
            get().showToast('No hints remaining for this puzzle.', 'warning');
            return;
          }

          const puzzle = state.getActivePuzzle();
          const hint = getHint(puzzle, state.path);
          let nextPath = state.path;

          if (hint.divergeIndex !== null) {
            nextPath = state.path.slice(0, hint.divergeIndex);
            get().showToast(
              'Path rewound to the last valid branch (+15s hint penalty).',
              'info'
            );
          } else {
            get().showToast(
              `Showing next ${hint.nextCells.length} steps (+15s).`,
              'info'
            );
          }

          const nextHintsUsed = state.hintsUsed + 1;
          const boardKey = makeBoardKey(
            state.mode,
            state.activeDate,
            state.activeTier,
            state.activeLevelNumber
          );

          set({
            path: nextPath,
            hintsUsed: nextHintsUsed,
            hintPreview: hint.nextCells,
            started: true,
            status: 'playing',
            inProgressByKey: {
              ...state.inProgressByKey,
              [boardKey]: {
                path: nextPath,
                elapsedSeconds: state.elapsedSeconds,
                hintsUsed: nextHintsUsed,
                extraHintsGranted: state.extraHintsGranted,
                started: true,
              },
            },
            announcement: `Hint applied. Next ${hint.nextCells.length} cells highlighted.`,
          });
        },

        grantRewardedHint: () => {
          set((s) => ({
            extraHintsGranted: s.extraHintsGranted + 1,
          }));
          get().requestHint();
        },

        tickTimer: () => {
          const state = get();
          if (state.status !== 'playing') return;
          const nextElapsed = state.elapsedSeconds + 1;
          const boardKey = makeBoardKey(
            state.mode,
            state.activeDate,
            state.activeTier,
            state.activeLevelNumber
          );
          set({
            elapsedSeconds: nextElapsed,
            inProgressByKey: {
              ...state.inProgressByKey,
              [boardKey]: {
                path: state.path,
                elapsedSeconds: nextElapsed,
                hintsUsed: state.hintsUsed,
                extraHintsGranted: state.extraHintsGranted,
                started: state.started,
              },
            },
          });
        },

        completeTutorial: () => {
          set({ tutorialDone: true });
          trackEvent('tutorial_complete');
        },

        submitRating: (stars) => {
          const clamped = Math.max(1, Math.min(5, Math.round(stars)));
          set({ userRating: clamped });
          trackEvent('rating_submit', { stars: clamped });
          const currentUser = auth.currentUser;
          if (currentUser && currentUser.emailVerified) {
            void saveUserRatingToCloud(currentUser, clamped).catch((err) =>
              console.error('Cloud rating save failed:', err)
            );
          }
          get().showToast(`Thanks for rating Daily Path ${clamped}/5!`, 'success');
        },

        updateSettings: (partial) => {
          set((s) => ({
            settings: { ...s.settings, ...partial },
          }));
        },

        showToast: (message, tone = 'info') => {
          const id = ++toastSeq;
          set({ toast: { id, message, tone } });
        },

        clearToast: () => {
          set({ toast: null });
        },

        exportProgressJson: () => {
          const s = get();
          return JSON.stringify(
            {
              version: 2,
              exportedAt: new Date().toISOString(),
              dailySolves: s.dailySolves,
              archiveSolves: s.archiveSolves,
              highestUnlockedLevel: s.highestUnlockedLevel,
              totalLevelsCompleted: Math.max(
                s.totalLevelsCompleted,
                Object.keys(s.levelSolves).length
              ),
              levelSolves: s.levelSolves,
              rewardClaims: s.rewardClaims,
              cryptoWithdrawals: s.cryptoWithdrawals,
              practiceSolvesCount: s.practiceSolvesCount,
              tutorialDone: s.tutorialDone,
              userRating: s.userRating,
              settings: s.settings,
            },
            null,
            2
          );
        },

        importProgressJson: (raw) => {
          try {
            const parsed = JSON.parse(raw);
            if (
              !parsed ||
              typeof parsed !== 'object' ||
              (parsed.version !== 1 && parsed.version !== 2)
            ) {
              return { ok: false, error: 'Unrecognized backup file format.' };
            }
            set((s) => {
              const levelSolves = parsed.levelSolves ?? s.levelSolves;
              return {
                dailySolves: parsed.dailySolves ?? s.dailySolves,
                archiveSolves: parsed.archiveSolves ?? s.archiveSolves,
                highestUnlockedLevel:
                  typeof parsed.highestUnlockedLevel === 'number'
                    ? Math.max(s.highestUnlockedLevel, parsed.highestUnlockedLevel)
                    : s.highestUnlockedLevel,
                totalLevelsCompleted: Math.max(
                  s.totalLevelsCompleted,
                  typeof parsed.totalLevelsCompleted === 'number'
                    ? parsed.totalLevelsCompleted
                    : 0,
                  Object.keys(levelSolves).length
                ),
                levelSolves,
                rewardClaims: parsed.rewardClaims ?? s.rewardClaims,
                cryptoWithdrawals: Array.isArray(parsed.cryptoWithdrawals)
                  ? parsed.cryptoWithdrawals
                  : s.cryptoWithdrawals,
                practiceSolvesCount:
                  typeof parsed.practiceSolvesCount === 'number'
                    ? parsed.practiceSolvesCount
                    : s.practiceSolvesCount,
                tutorialDone:
                  typeof parsed.tutorialDone === 'boolean'
                    ? parsed.tutorialDone
                    : s.tutorialDone,
                userRating:
                  typeof parsed.userRating === 'number' ? parsed.userRating : s.userRating,
                settings: parsed.settings ? { ...s.settings, ...parsed.settings } : s.settings,
              };
            });
            get().showToast('Progress imported successfully.', 'success');
            return { ok: true };
          } catch {
            return { ok: false, error: 'Invalid JSON file.' };
          }
        },

        resetAllProgress: () => {
          const today = getTodayUtc();
          set({
            mode: 'daily',
            activeDate: today,
            activeTier: 'hard',
            activeLevelNumber: 1,
            path: [],
            elapsedSeconds: 0,
            hintsUsed: 0,
            extraHintsGranted: 0,
            hintPreview: [],
            status: 'idle',
            started: false,
            inProgressByKey: {},
            dailySolves: {},
            archiveSolves: {},
            highestUnlockedLevel: 1,
            totalLevelsCompleted: 0,
            levelSolves: {},
            rewardClaims: {},
            cryptoWithdrawals: [],
            practiceSolvesCount: 0,
            userRating: null,
            lastMilestoneCelebrated: null,
          });
          get().showToast('All local progress has been reset.', 'info');
        },
      };
    },
    {
      name: 'dpc_state_v1',
      storage: createJSONStorage(() => localStorage),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<GameStoreState>;
        const merged = {
          ...currentState,
          ...persisted,
          activeTier: 'hard' as Tier,
          cryptoWithdrawals: Array.isArray(persisted.cryptoWithdrawals)
            ? persisted.cryptoWithdrawals
            : currentState.cryptoWithdrawals,
        };
        if (persisted.activeTier && persisted.activeTier !== 'hard' && merged.mode !== 'levels') {
          const reloaded = loadBoardState(
            merged,
            merged.mode,
            merged.activeDate,
            'hard',
            merged.activeLevelNumber
          );
          return {
            ...merged,
            ...reloaded,
          };
        }
        return merged;
      },
      partialize: (state) => ({
        mode: state.mode,
        activeDate: state.activeDate,
        activeTier: state.activeTier,
        activeLevelNumber: state.activeLevelNumber,
        path: state.path,
        elapsedSeconds: state.elapsedSeconds,
        hintsUsed: state.hintsUsed,
        extraHintsGranted: state.extraHintsGranted,
        status: state.status,
        started: state.started,
        inProgressByKey: state.inProgressByKey,
        dailySolves: state.dailySolves,
        archiveSolves: state.archiveSolves,
        highestUnlockedLevel: state.highestUnlockedLevel,
        totalLevelsCompleted: state.totalLevelsCompleted,
        levelSolves: state.levelSolves,
        rewardClaims: state.rewardClaims,
        cryptoWithdrawals: state.cryptoWithdrawals,
        practiceSolvesCount: state.practiceSolvesCount,
        tutorialDone: state.tutorialDone,
        userRating: state.userRating,
        lastSeenUtcDate: state.lastSeenUtcDate,
        settings: state.settings,
        lastMilestoneCelebrated: state.lastMilestoneCelebrated,
      }),
    }
  )
);
