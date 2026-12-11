import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePath } from './engine';
import {
  TOTAL_LEVELS,
  calculateLevelStars,
  generateCampaignLevel,
  getLevelSpec,
} from './levels';

test('all 100 campaign levels generate deterministically and pass validation', () => {
  assert.equal(TOTAL_LEVELS, 100);
  const start = Date.now();

  for (let lvl = 1; lvl <= TOTAL_LEVELS; lvl++) {
    const p1 = generateCampaignLevel(lvl);
    const p2 = generateCampaignLevel(lvl);
    assert.deepEqual(p1.checkpoints, p2.checkpoints);
    assert.deepEqual(p1.solution, p2.solution);

    const res = validatePath(p1.size, p1.checkpoints, p1.solution);
    assert.equal(res.valid, true, `Level ${lvl} invalid`);
    assert.equal(res.complete, true, `Level ${lvl} incomplete`);
  }

  assert.equal(getLevelSpec(1).size, 5);
  assert.equal(getLevelSpec(21).size, 6);
  assert.equal(getLevelSpec(51).size, 7);
  assert.equal(getLevelSpec(81).size, 8);
  assert.equal(getLevelSpec(100).size, 8);
  assert.ok(Date.now() - start < 3000, '100 levels should generate quickly');
});

test('level star calculation awards 1-3 stars based on hints and par time', () => {
  assert.equal(calculateLevelStars(1, 30, 0), 3);
  assert.equal(calculateLevelStars(1, 60, 0), 2);
  assert.equal(calculateLevelStars(1, 30, 1), 2);
  assert.equal(calculateLevelStars(1, 200, 0), 1);
  assert.equal(calculateLevelStars(1, 20, 2), 1);
});
