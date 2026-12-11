import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePath } from './engine';
import {
  MIN_CRYPTO_WITHDRAWAL_USD,
  REWARD_MILESTONES,
  TOTAL_LEVELS,
  calculateEarnedMoneySummary,
  calculateLevelStars,
  generateCampaignLevel,
  getLevelSpec,
  isValidCryptoAddress,
} from './levels';

test('levels 1..100 and milestones across 100,000,000 levels generate deterministically and pass validation', () => {
  assert.equal(TOTAL_LEVELS, 100_000_000);
  const start = Date.now();

  const sampleLevels: number[] = [];
  for (let lvl = 1; lvl <= 100; lvl++) {
    sampleLevels.push(lvl);
  }
  sampleLevels.push(
    101,
    1_000,
    10_000,
    50_000,
    100_000,
    1_000_000,
    25_000_000,
    99_999_999,
    100_000_000
  );

  for (const lvl of sampleLevels) {
    const p1 = generateCampaignLevel(lvl);
    const p2 = generateCampaignLevel(lvl);
    assert.deepEqual(p1.checkpoints, p2.checkpoints);
    assert.deepEqual(p1.solution, p2.solution);

    const res = validatePath(p1.size, p1.checkpoints, p1.solution);
    assert.equal(res.valid, true, `Level ${lvl} invalid`);
    assert.equal(res.complete, true, `Level ${lvl} incomplete`);
  }

  assert.equal(getLevelSpec(1).tier, 'hard');
  assert.equal(getLevelSpec(1).size, 7);
  assert.equal(getLevelSpec(21).tier, 'hard');
  assert.equal(getLevelSpec(21).size, 7);
  assert.equal(getLevelSpec(1_000).size, 7);
  assert.equal(getLevelSpec(1_001).size, 8);
  assert.equal(getLevelSpec(100_000_000).tier, 'hard');
  assert.equal(getLevelSpec(100_000_000).size, 8);
  assert.ok(Date.now() - start < 4000, 'Sampled levels up to 100M should generate quickly');
});

test('reward milestones match exact requested schedule', () => {
  assert.deepEqual(
    REWARD_MILESTONES.map((m) => [m.levelsRequired, m.rewardUsd]),
    [
      [100, 1],
      [1_000, 5],
      [10_000, 10],
      [50_000, 200],
      [100_000, 1_000],
      [1_000_000, 20_000],
      [100_000_000, 100_000],
    ]
  );
});

test('level star calculation awards 1-3 stars based on hints and par time', () => {
  assert.equal(calculateLevelStars(1, 90, 0), 3);
  assert.equal(calculateLevelStars(1, 150, 0), 2);
  assert.equal(calculateLevelStars(1, 90, 1), 2);
  assert.equal(calculateLevelStars(1, 300, 0), 1);
  assert.equal(calculateLevelStars(1, 30, 2), 1);
});

test('earned money and crypto withdrawal balance calculation respects $500 minimum', () => {
  assert.equal(MIN_CRYPTO_WITHDRAWAL_USD, 500);
  assert.equal(calculateEarnedMoneySummary(0, []).totalEarnedUsd, 0);
  assert.equal(calculateEarnedMoneySummary(100, []).totalEarnedUsd, 1);
  assert.equal(calculateEarnedMoneySummary(100_000, []).totalEarnedUsd, 1_216);

  const summary = calculateEarnedMoneySummary(100_000, [
    {
      id: 'w_1',
      asset: 'USDT_TRC20',
      walletAddress: 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb',
      amountUsd: 500,
      status: 'pending_review',
      requestedAt: '2026-12-11T00:00:00.000Z',
    },
  ]);
  assert.equal(summary.totalEarnedUsd, 1_216);
  assert.equal(summary.pendingOrApprovedUsd, 500);
  assert.equal(summary.availableBalanceUsd, 716);

  assert.equal(
    isValidCryptoAddress('USDT_TRC20', 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb'),
    true
  );
  assert.equal(isValidCryptoAddress('USDT_TRC20', 'invalid'), false);
  assert.equal(
    isValidCryptoAddress('ETH', '0x742d35Cc6634C0532925a3b844Bc454e4438f44e'),
    true
  );
  assert.equal(
    isValidCryptoAddress('BTC', 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq'),
    true
  );
});
