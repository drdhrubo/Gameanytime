import test from 'node:test';
import assert from 'node:assert/strict';
import { addDaysUtc, getPuzzleNumber } from './dates';
import {
  TUTORIAL_PUZZLE,
  generateDailyPuzzle,
  getHint,
  solvePuzzle,
  validatePath,
} from './engine';
import { TIER_CONFIGS, Tier } from './types';

test('puzzle numbering starts at #1 on 2026-12-12', () => {
  assert.equal(getPuzzleNumber('2026-12-12'), 1);
  assert.equal(getPuzzleNumber('2026-12-13'), 2);
  assert.equal(getPuzzleNumber('2027-01-11'), 31);
});

test('determinism: same date and tier produce identical puzzles', () => {
  const a = generateDailyPuzzle('2026-12-12', 'medium');
  const b = generateDailyPuzzle('2026-12-12', 'medium');
  assert.deepEqual(a.checkpoints, b.checkpoints);
  assert.deepEqual(a.solution, b.solution);
  assert.equal(a.puzzleNumber, 1);
});

test('uniqueness: different dates or tiers produce distinct puzzles', () => {
  const day1 = generateDailyPuzzle('2026-12-12', 'easy');
  const day2 = generateDailyPuzzle('2026-12-13', 'easy');
  const med1 = generateDailyPuzzle('2026-12-12', 'medium');
  assert.notDeepEqual(day1.solution, day2.solution);
  assert.notEqual(day1.size, med1.size);
});

test('tutorial 3x3 puzzle is valid and solvable', () => {
  const res = validatePath(
    TUTORIAL_PUZZLE.size,
    TUTORIAL_PUZZLE.checkpoints,
    TUTORIAL_PUZZLE.solution
  );
  assert.equal(res.valid, true);
  assert.equal(res.complete, true);
  const solved = solvePuzzle(TUTORIAL_PUZZLE.size, TUTORIAL_PUZZLE.checkpoints);
  assert.ok(solved !== null);
});

test('validation rejects invalid moves and accepts valid partial/complete paths', () => {
  const puzzle = generateDailyPuzzle('2026-12-15', 'easy');
  const sol = puzzle.solution;

  // Empty
  assert.equal(validatePath(puzzle.size, puzzle.checkpoints, []).reason, 'empty');

  // Must start at checkpoint 1
  assert.equal(
    validatePath(puzzle.size, puzzle.checkpoints, [sol[1]]).reason,
    'must_start_at_one'
  );

  // Non-adjacent step
  assert.equal(
    validatePath(puzzle.size, puzzle.checkpoints, [sol[0], sol[2]]).reason,
    'non_adjacent'
  );

  // Revisited cell
  assert.equal(
    validatePath(puzzle.size, puzzle.checkpoints, [sol[0], sol[1], sol[0]]).reason,
    'revisited_cell'
  );

  // Checkpoint out of order (jump straight to last checkpoint if adjacent or test synthetically)
  const syntheticCheckpoints = [
    { num: 1, row: 0, col: 0 },
    { num: 2, row: 0, col: 2 },
    { num: 3, row: 0, col: 1 },
  ];
  assert.equal(
    validatePath(3, syntheticCheckpoints, [
      { row: 0, col: 0 },
      { row: 0, col: 1 },
    ]).reason,
    'checkpoint_out_of_order'
  );

  // Valid partial
  const partial = validatePath(puzzle.size, puzzle.checkpoints, sol.slice(0, 5));
  assert.equal(partial.valid, true);
  assert.equal(partial.complete, false);

  // Complete
  const complete = validatePath(puzzle.size, puzzle.checkpoints, sol);
  assert.equal(complete.valid, true);
  assert.equal(complete.complete, true);
});

test('hint returns next up to 3 cells along valid solution or handles divergence', () => {
  const puzzle = generateDailyPuzzle('2026-12-20', 'easy');
  const h0 = getHint(puzzle, []);
  assert.equal(h0.nextCells.length, 3);
  assert.equal(h0.divergeIndex, null);
  assert.deepEqual(h0.nextCells, puzzle.solution.slice(0, 3));

  const hMid = getHint(puzzle, puzzle.solution.slice(0, 4));
  assert.deepEqual(hMid.nextCells, puzzle.solution.slice(4, 7));
  assert.equal(hMid.divergeIndex, null);
});

test('365 days across all 3 tiers generate valid, solvable puzzles quickly', () => {
  const tiers: Tier[] = ['easy', 'medium', 'hard'];
  const start = Date.now();

  for (let day = 0; day < 365; day++) {
    const dateStr = addDaysUtc('2026-12-12', day);
    for (const tier of tiers) {
      const p = generateDailyPuzzle(dateStr, tier);
      const cfg = TIER_CONFIGS[tier];
      assert.equal(p.size, cfg.size);
      assert.equal(p.checkpoints.length, cfg.checkpointsCount);
      assert.equal(p.solution.length, cfg.size * cfg.size);

      // First and last cells must be checkpoints 1 and N
      assert.deepEqual(
        { row: p.checkpoints[0].row, col: p.checkpoints[0].col },
        p.solution[0]
      );
      assert.deepEqual(
        {
          row: p.checkpoints[p.checkpoints.length - 1].row,
          col: p.checkpoints[p.checkpoints.length - 1].col,
        },
        p.solution[p.solution.length - 1]
      );

      const validation = validatePath(p.size, p.checkpoints, p.solution);
      assert.equal(validation.valid, true, `Invalid puzzle on ${dateStr} ${tier}`);
      assert.equal(validation.complete, true, `Incomplete puzzle on ${dateStr} ${tier}`);

      // Verify independent solver confirms solvability on sample days (every 15th day across all tiers)
      if (day % 15 === 0) {
        const solved = solvePuzzle(p.size, p.checkpoints, [], 60_000);
        assert.ok(solved !== null, `Solver could not solve ${dateStr} ${tier}`);
        const recheck = validatePath(p.size, p.checkpoints, solved);
        assert.equal(recheck.complete, true);
      }
    }
  }

  const elapsedMs = Date.now() - start;
  assert.ok(elapsedMs < 10_000, `365-day generation took too long: ${elapsedMs}ms`);
});
