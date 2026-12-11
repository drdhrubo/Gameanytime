# Firestore Security Specification

## 1. Data Invariants
1. All player documents live strictly under `/users/{userId}` and its subcollections (`levelSolves`, `dailySolves`, `rewardClaims`, `cryptoWithdrawals`).
2. Only the authenticated, verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) may read, list, create, or update their own progression records. The verified operator admin (`drdhrubo3429@gmail.com`) may review and update `rewardClaims` and `cryptoWithdrawals` statuses.
3. No regular user may read, query, or mutate another user's profile, level records, daily solves, reward claims, or crypto withdrawals.
4. `uid`, `createdAt`, `levelNumber`, `date`, `tier`, `mode`, `milestoneLevels`, `rewardUsd`, `levelsCompletedAtClaim`, `asset`, `walletAddress`, and `amountUsd` are immutable after creation.
5. `createdAt` and `updatedAt` must equal `request.time`.
6. `highestUnlockedLevel` is bounded `[1, 100000000]`; `totalLevelsCompleted` is bounded `[0, 100000000]`; `levelNumber` is bounded `[1, 100000000]`; `stars` is bounded `[1, 3]`; `timeSeconds` is bounded `[0, 86400]`; `hintsUsed` is bounded `[0, 20]`.
7. `rewardClaims` must match an exact `(milestoneLevels, rewardUsd)` pair (`100->$1`, `1000->$5`, `10000->$10`, `50000->$200`, `100000->$1000`, `1000000->$20000`, `100000000->$100000`), start strictly with `status == 'pending_review'`, and verify that the parent `users/{userId}` profile reports `totalLevelsCompleted >= milestoneLevels`.
8. `cryptoWithdrawals` must use a supported `asset` (`USDT_TRC20`, `USDT_ERC20`, `USDC_SOL`, `BTC`, `ETH`, `SOL`), a valid alphanumeric `walletAddress` (20–128 chars), an integer `amountUsd` between `500` and `121216`, start strictly with `status == 'pending_review'` (no `txHash` on creation), and verify `maxEarnedUsdForLevels(users/{userId}.totalLevelsCompleted) >= amountUsd`.
9. Shadow fields (e.g. `isAdmin`, `role`, `isVerified`) are rejected via strict `hasOnly()` key checks.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/userA`.
2. Unverified email user writing `/users/userA`.
3. Cross-user read/list by `userB` on `/users/userA/levelSolves`, `/users/userA/rewardClaims`, or `/users/userA/cryptoWithdrawals`.
4. Identity spoofing: `userA` creating `/users/userA` with `uid: "userB"`.
5. Shadow field injection: `userA` creating `/users/userA/cryptoWithdrawals/w1` with `role: "admin"` or pre-set `txHash`.
6. Forged timestamp: `userA` creating `/users/userA` with client-provided `createdAt`.
7. Invalid ID poisoning: `levelId`, `claimId`, or `withdrawalId` exceeding 128 chars or containing invalid symbols.
8. Out-of-bounds level: `levelNumber: 100000001` or `highestUnlockedLevel: 999999999`.
9. Below-minimum crypto withdrawal: `userA` creating `cryptoWithdrawals/w1` with `amountUsd: 499` (< $500 minimum).
10. Status self-approval: `userA` creating `cryptoWithdrawals/w1` with `status: 'paid'` or updating `status` from `'pending_review'` to `'approved'`.
11. Insufficient earned balance: `userA` creating `cryptoWithdrawals/w1` with `amountUsd: 500` when `users/userA.totalLevelsCompleted < 100000` (max earned < $500).
12. Deleting user subcollection records or bypassing `affectedKeys().hasOnly(...)` with extra fields on update.
