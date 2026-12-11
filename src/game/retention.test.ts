import test from 'node:test';
import assert from 'node:assert/strict';
import { addDaysUtc } from './dates';
import { DailyProgressMap, calculateStreaks, computeStatsSummary } from './retention';
import { SolveRecord } from './types';

function makeRecord(date: string, tier: 'easy' | 'medium' | 'hard', timeSeconds = 90, hintsUsed = 0): SolveRecord {
  return {
    date,
    tier,
    timeSeconds,
    hintsUsed,
    completedAt: `${date}T12:00:00Z`,
    pathLength: 25,
  };
}

test('5-day consecutive streak increments and resets after missed day without freeze', () => {
  const solves: DailyProgressMap = {};
  for (let i = 0; i < 5; i++) {
    const d = addDaysUtc('2026-12-12', i);
    solves[d] = { easy: makeRecord(d, 'easy') };
  }

  const active = calculateStreaks(solves, '2026-12-16');
  assert.equal(active.currentStreak, 5);
  assert.equal(active.bestStreak, 5);
  assert.equal(active.freezesAvailable, 0);

  // Two days later without playing resets currentStreak to 0, keeps bestStreak 5
  const broken = calculateStreaks(solves, '2026-12-18');
  assert.equal(broken.currentStreak, 0);
  assert.equal(broken.bestStreak, 5);
});

test('7-day streak earns a freeze that automatically protects a single missed day', () => {
  const solves: DailyProgressMap = {};
  for (let i = 0; i < 7; i++) {
    const d = addDaysUtc('2026-12-12', i);
    solves[d] = { easy: makeRecord(d, 'easy') };
  }
  // Skip 2026-12-19, play 2026-12-20
  solves['2026-12-20'] = { medium: makeRecord('2026-12-20', 'medium', 120, 1) };

  const streak = calculateStreaks(solves, '2026-12-20');
  assert.equal(streak.currentStreak, 8);
  assert.equal(streak.freezesUsed, 1);
  assert.deepEqual(streak.frozenDates, ['2026-12-19']);
  assert.equal(streak.freezesAvailable, 0);
});

test('stats summary aggregates daily, archive, and practice solves', () => {
  const daily: DailyProgressMap = {
    '2026-12-12': { easy: makeRecord('2026-12-12', 'easy', 60, 0) },
    '2026-12-13': { medium: makeRecord('2026-12-13', 'medium', 140, 1) },
  };
  const archive: DailyProgressMap = {
    '2026-12-10': { easy: makeRecord('2026-12-10', 'easy', 80, 0) },
  };

  const summary = computeStatsSummary(daily, archive, 2, '2026-12-13');
  assert.equal(summary.totalGamesSolved, 5);
  assert.equal(summary.dailySolvesCount, 2);
  assert.equal(summary.archiveSolvesCount, 1);
  assert.equal(summary.practiceSolvesCount, 2);
  assert.equal(summary.averageTimeByTier.easy, 70);
  assert.equal(summary.bestTimeByTier.easy, 60);
  assert.equal(summary.hintUsageRate, 33);
  assert.equal(summary.last14Days.length, 14);
});
