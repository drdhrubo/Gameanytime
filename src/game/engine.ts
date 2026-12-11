import { getPuzzleNumber } from './dates';
import { createSeededRng } from './rng';
import {
  Cell,
  Checkpoint,
  HintResult,
  Path,
  Puzzle,
  TIER_CONFIGS,
  Tier,
  ValidationResult,
} from './types';

const DIRS: readonly Cell[] = [
  { row: -1, col: 0 },
  { row: 1, col: 0 },
  { row: 0, col: -1 },
  { row: 0, col: 1 },
];

export function cellKey(c: Cell): number {
  return (c.row << 4) | c.col;
}

export function cellsEqual(a: Cell, b: Cell): boolean {
  return a.row === b.row && a.col === b.col;
}

export function isAdjacent(a: Cell, b: Cell): boolean {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

function buildInitialSerpentine(size: number, rng: () => number): Path {
  const path: Path = [];
  const transpose = rng() < 0.5;
  const flipRow = rng() < 0.5;
  const flipCol = rng() < 0.5;

  for (let r = 0; r < size; r++) {
    for (let i = 0; i < size; i++) {
      const c = r % 2 === 0 ? i : size - 1 - i;
      const rr = flipRow ? size - 1 - r : r;
      const cc = flipCol ? size - 1 - c : c;
      path.push(transpose ? { row: cc, col: rr } : { row: rr, col: cc });
    }
  }
  return path;
}

function reverseSegment(path: Path, start: number, end: number): void {
  let l = start;
  let r = end;
  while (l < r) {
    const tmp = path[l];
    path[l] = path[r];
    path[r] = tmp;
    l++;
    r--;
  }
}

/**
 * Generates a randomized Hamiltonian path on an NxN grid using the Backbite algorithm.
 * Every intermediate state is guaranteed to remain a valid Hamiltonian path.
 */
export function generateHamiltonianPath(size: number, rng: () => number): Path {
  const path = buildInitialSerpentine(size, rng);
  const totalCells = size * size;
  const indexMap = new Int16Array(size * size);

  const syncIndexMap = () => {
    for (let i = 0; i < totalCells; i++) {
      indexMap[path[i].row * size + path[i].col] = i;
    }
  };

  syncIndexMap();

  const iterations = totalCells * 20;
  for (let iter = 0; iter < iterations; iter++) {
    const fromHead = rng() < 0.5;
    const endCell = fromHead ? path[0] : path[totalCells - 1];
    const candidates: number[] = [];

    for (let d = 0; d < 4; d++) {
      const nr = endCell.row + DIRS[d].row;
      const nc = endCell.col + DIRS[d].col;
      if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
        const k = indexMap[nr * size + nc];
        if (fromHead) {
          if (k >= 2) candidates.push(k);
        } else {
          if (k <= totalCells - 3) candidates.push(k);
        }
      }
    }

    if (candidates.length === 0) continue;
    const k = candidates[Math.floor(rng() * candidates.length)];

    if (fromHead) {
      reverseSegment(path, 0, k - 1);
      for (let i = 0; i < k; i++) {
        indexMap[path[i].row * size + path[i].col] = i;
      }
    } else {
      reverseSegment(path, k + 1, totalCells - 1);
      for (let i = k + 1; i < totalCells; i++) {
        indexMap[path[i].row * size + path[i].col] = i;
      }
    }
  }

  return path;
}

function placeCheckpoints(path: Path, count: number, rng: () => number): Checkpoint[] {
  const total = path.length;
  const indices: number[] = [0];

  const interiorCount = count - 2;
  if (interiorCount > 0) {
    const step = (total - 1) / (count - 1);
    for (let i = 1; i <= interiorCount; i++) {
      const ideal = Math.round(i * step);
      const jitter = Math.floor(rng() * 3) - 1; // -1, 0, +1
      const prev = indices[indices.length - 1];
      const maxAllowed = total - 1 - (interiorCount - i + 1) * 2;
      const idx = Math.max(prev + 2, Math.min(maxAllowed, ideal + jitter));
      indices.push(idx);
    }
  }

  indices.push(total - 1);

  return indices.map((pathIdx, i) => ({
    num: i + 1,
    row: path[pathIdx].row,
    col: path[pathIdx].col,
  }));
}

/**
 * Validates a player's path against puzzle rules:
 * - Starts at checkpoint 1
 * - Orthogonal adjacent steps only
 * - No revisited cells
 * - Visits checkpoints strictly in ascending order
 * - Complete when all cells are visited and all checkpoints are reached
 */
export function validatePath(
  size: number,
  checkpoints: Checkpoint[],
  path: Path
): ValidationResult {
  const totalCheckpoints = checkpoints.length;
  if (path.length === 0) {
    return {
      valid: false,
      complete: false,
      reason: 'empty',
      reachedCheckpoints: 0,
      totalCheckpoints,
    };
  }

  const cpLookup = new Map<number, number>();
  for (const cp of checkpoints) {
    cpLookup.set(cellKey({ row: cp.row, col: cp.col }), cp.num);
  }

  const firstCp = cpLookup.get(cellKey(path[0]));
  if (firstCp !== 1) {
    return {
      valid: false,
      complete: false,
      reason: 'must_start_at_one',
      reachedCheckpoints: 0,
      totalCheckpoints,
    };
  }

  const visited = new Set<number>();
  let nextExpectedCp = 2;

  for (let i = 0; i < path.length; i++) {
    const cell = path[i];
    if (cell.row < 0 || cell.row >= size || cell.col < 0 || cell.col >= size) {
      return {
        valid: false,
        complete: false,
        reason: 'non_adjacent',
        reachedCheckpoints: nextExpectedCp - 1,
        totalCheckpoints,
      };
    }

    const key = cellKey(cell);
    if (visited.has(key)) {
      return {
        valid: false,
        complete: false,
        reason: 'revisited_cell',
        reachedCheckpoints: nextExpectedCp - 1,
        totalCheckpoints,
      };
    }

    if (i > 0 && !isAdjacent(path[i - 1], cell)) {
      return {
        valid: false,
        complete: false,
        reason: 'non_adjacent',
        reachedCheckpoints: nextExpectedCp - 1,
        totalCheckpoints,
      };
    }

    visited.add(key);

    if (i > 0) {
      const cp = cpLookup.get(key);
      if (cp !== undefined) {
        if (cp !== nextExpectedCp) {
          return {
            valid: false,
            complete: false,
            reason: 'checkpoint_out_of_order',
            reachedCheckpoints: nextExpectedCp - 1,
            totalCheckpoints,
          };
        }
        nextExpectedCp++;
      }
    }
  }

  const reachedCheckpoints = nextExpectedCp - 1;
  if (path.length < size * size) {
    return {
      valid: true,
      complete: false,
      reason: 'incomplete_grid',
      reachedCheckpoints,
      totalCheckpoints,
    };
  }

  if (reachedCheckpoints !== totalCheckpoints) {
    return {
      valid: false,
      complete: false,
      reason: 'missing_checkpoints',
      reachedCheckpoints,
      totalCheckpoints,
    };
  }

  return {
    valid: true,
    complete: true,
    reachedCheckpoints,
    totalCheckpoints,
  };
}

/**
 * Bounded backtracking solver with connectivity & dead-end pruning.
 * Confirms puzzle solvability or finds a completion from a valid partial prefix.
 */
export function solvePuzzle(
  size: number,
  checkpoints: Checkpoint[],
  prefixPath: Path = [],
  maxNodes: number = 120_000
): Path | null {
  const totalCells = size * size;
  const cpGrid = new Int16Array(totalCells);
  for (const cp of checkpoints) {
    cpGrid[cp.row * size + cp.col] = cp.num;
  }

  const startCell = checkpoints.find((c) => c.num === 1);
  const endCell = checkpoints.find((c) => c.num === checkpoints.length);
  if (!startCell || !endCell) return null;

  const visited = new Uint8Array(totalCells);
  const current: Path = [];
  let nextCp = 2;

  if (prefixPath.length > 0) {
    const check = validatePath(size, checkpoints, prefixPath);
    if (!check.valid) return null;
    if (check.complete) return [...prefixPath];
    for (const c of prefixPath) {
      visited[c.row * size + c.col] = 1;
      current.push({ row: c.row, col: c.col });
    }
    nextCp = check.reachedCheckpoints + 1;
  } else {
    visited[startCell.row * size + startCell.col] = 1;
    current.push({ row: startCell.row, col: startCell.col });
  }

  const endIdx = endCell.row * size + endCell.col;
  let nodes = 0;

  // Reusable BFS queue to avoid GC churn inside DFS
  const bfsQueue = new Int16Array(totalCells);
  const bfsSeen = new Uint8Array(totalCells);

  const isConnectedAndReachable = (headIdx: number, remainingCount: number): boolean => {
    if (remainingCount === 0) return true;
    bfsSeen.fill(0);
    let qHead = 0;
    let qTail = 0;
    bfsQueue[qTail++] = headIdx;
    bfsSeen[headIdx] = 1;
    let reachedUnvisited = 0;

    while (qHead < qTail) {
      const idx = bfsQueue[qHead++];
      const r = Math.floor(idx / size);
      const c = idx % size;

      for (let d = 0; d < 4; d++) {
        const nr = r + DIRS[d].row;
        const nc = c + DIRS[d].col;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
        const nIdx = nr * size + nc;
        if (visited[nIdx] || bfsSeen[nIdx]) continue;
        bfsSeen[nIdx] = 1;
        bfsQueue[qTail++] = nIdx;
        reachedUnvisited++;

        if (nIdx !== endIdx) {
          let freeNeighbors = 0;
          for (let d2 = 0; d2 < 4; d2++) {
            const nnr = nr + DIRS[d2].row;
            const nnc = nc + DIRS[d2].col;
            if (nnr < 0 || nnr >= size || nnc < 0 || nnc >= size) continue;
            const nnIdx = nnr * size + nnc;
            if (!visited[nnIdx] || nnIdx === headIdx) {
              freeNeighbors++;
            }
          }
          if (freeNeighbors < 2) {
            return false;
          }
        }
      }
    }

    return reachedUnvisited === remainingCount;
  };

  const dfs = (expectedCp: number): boolean => {
    if (current.length === totalCells) {
      return expectedCp === checkpoints.length + 1;
    }
    if (++nodes > maxNodes) return false;

    const head = current[current.length - 1];
    const headIdx = head.row * size + head.col;
    const remaining = totalCells - current.length;

    if (!isConnectedAndReachable(headIdx, remaining)) {
      return false;
    }

    // Collect valid neighbors and sort by Warnsdorff heuristic (fewest onward moves first)
    const neighbors: { r: number; c: number; idx: number; cp: number; deg: number }[] = [];
    for (let d = 0; d < 4; d++) {
      const nr = head.row + DIRS[d].row;
      const nc = head.col + DIRS[d].col;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
      const nIdx = nr * size + nc;
      if (visited[nIdx]) continue;

      const cp = cpGrid[nIdx];
      if (cp !== 0 && cp !== expectedCp) continue;
      if (nIdx === endIdx && current.length + 1 < totalCells) continue;

      let deg = 0;
      for (let d2 = 0; d2 < 4; d2++) {
        const nnr = nr + DIRS[d2].row;
        const nnc = nc + DIRS[d2].col;
        if (nnr >= 0 && nnr < size && nnc >= 0 && nnc < size && !visited[nnr * size + nnc]) {
          deg++;
        }
      }
      neighbors.push({ r: nr, c: nc, idx: nIdx, cp, deg });
    }

    neighbors.sort((a, b) => a.deg - b.deg);

    for (const n of neighbors) {
      visited[n.idx] = 1;
      current.push({ row: n.r, col: n.c });
      const nextExpected = n.cp === expectedCp ? expectedCp + 1 : expectedCp;

      if (dfs(nextExpected)) return true;

      current.pop();
      visited[n.idx] = 0;
    }

    return false;
  };

  return dfs(nextCp) ? current : null;
}

export function generateCustomPuzzle(params: {
  id: string;
  date: string;
  puzzleNumber: number;
  tier: Tier;
  size: number;
  checkpointsCount: number;
  seed: string;
}): Puzzle {
  const { id, date, puzzleNumber, tier, size, checkpointsCount, seed } = params;

  for (let attempt = 0; attempt < 8; attempt++) {
    const attemptSeed = attempt === 0 ? seed : `${seed}:retry:${attempt}`;
    const rng = createSeededRng(attemptSeed);
    const solution = generateHamiltonianPath(size, rng);
    const checkpoints = placeCheckpoints(solution, checkpointsCount, rng);

    const check = validatePath(size, checkpoints, solution);
    if (check.complete) {
      return {
        id,
        date,
        puzzleNumber,
        tier,
        size,
        checkpoints,
        solution,
        seed: attemptSeed,
      };
    }
  }

  const rng = createSeededRng(`${seed}:fallback`);
  const solution = generateHamiltonianPath(size, rng);
  const checkpoints = placeCheckpoints(solution, checkpointsCount, rng);
  return {
    id,
    date,
    puzzleNumber,
    tier,
    size,
    checkpoints,
    solution,
    seed: `${seed}:fallback`,
  };
}

/**
 * Generates a deterministic, guaranteed-solvable puzzle from a date + tier (or custom seed).
 */
export function generateDailyPuzzle(dateStr: string, tier: Tier, customSeed?: string): Puzzle {
  const cfg = TIER_CONFIGS[tier];
  const baseSeed = customSeed ?? `${dateStr}:${tier}`;
  return generateCustomPuzzle({
    id: `${dateStr}-${tier}`,
    date: dateStr,
    puzzleNumber: getPuzzleNumber(dateStr),
    tier,
    size: cfg.size,
    checkpointsCount: cfg.checkpointsCount,
    seed: baseSeed,
  });
}

/**
 * Returns the next up to 3 cells along a valid solution.
 * If the player's current path is solvable, extends from their head;
 * otherwise rewinds to the longest matching prefix of the stored solution.
 */
export function getHint(puzzle: Puzzle, currentPath: Path): HintResult {
  if (currentPath.length === 0) {
    return {
      nextCells: puzzle.solution.slice(0, 3),
      divergeIndex: null,
    };
  }

  // Check if currentPath matches a prefix of puzzle.solution
  let matchesStoredPrefix = currentPath.length <= puzzle.solution.length;
  if (matchesStoredPrefix) {
    for (let i = 0; i < currentPath.length; i++) {
      if (!cellsEqual(currentPath[i], puzzle.solution[i])) {
        matchesStoredPrefix = false;
        break;
      }
    }
  }

  if (matchesStoredPrefix) {
    return {
      nextCells: puzzle.solution.slice(currentPath.length, currentPath.length + 3),
      divergeIndex: null,
    };
  }

  // Try solving from the player's current alternative branch
  const solvedFromHere = solvePuzzle(puzzle.size, puzzle.checkpoints, currentPath, 15_000);
  if (solvedFromHere) {
    return {
      nextCells: solvedFromHere.slice(currentPath.length, currentPath.length + 3),
      divergeIndex: null,
    };
  }

  // Otherwise find where the player diverged from the stored solution
  let commonLen = 0;
  while (
    commonLen < currentPath.length &&
    commonLen < puzzle.solution.length &&
    cellsEqual(currentPath[commonLen], puzzle.solution[commonLen])
  ) {
    commonLen++;
  }

  return {
    nextCells: puzzle.solution.slice(commonLen, commonLen + 3),
    divergeIndex: commonLen,
  };
}

export const TUTORIAL_PUZZLE: Puzzle = {
  id: 'tutorial-3x3',
  date: 'tutorial',
  puzzleNumber: 0,
  tier: 'easy',
  size: 3,
  checkpoints: [
    { num: 1, row: 0, col: 0 },
    { num: 2, row: 1, col: 1 },
    { num: 3, row: 2, col: 2 },
  ],
  solution: [
    { row: 0, col: 0 },
    { row: 0, col: 1 },
    { row: 0, col: 2 },
    { row: 1, col: 2 },
    { row: 1, col: 1 },
    { row: 1, col: 0 },
    { row: 2, col: 0 },
    { row: 2, col: 1 },
    { row: 2, col: 2 },
  ],
  seed: 'tutorial-3x3',
};
