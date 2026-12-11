# Firestore Security Specification

## 1. Data Invariants
1. All player documents live strictly under `/users/{userId}` and its subcollections (`levelSolves`, `dailySolves`).
2. Only the authenticated, verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) may read, list, create, or update their own records.
3. No user may read, query, or mutate another user's profile, level records, or daily solves.
4. `uid`, `createdAt`, `levelNumber`, `date`, `tier`, and `mode` are immutable after creation.
5. `createdAt` and `updatedAt` must equal `request.time`.
6. `highestUnlockedLevel` is bounded `[1, 100]`; `levelNumber` is bounded `[1, 100]`; `stars` is bounded `[1, 3]`; `timeSeconds` is bounded `[0, 86400]`; `hintsUsed` is bounded `[0, 20]`.
7. Shadow fields (e.g. `isAdmin`, `role`, `isVerified`) are rejected via strict `hasOnly()` key checks.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/userA`.
2. Unverified email user writing `/users/userA`.
3. Cross-user read/list by `userB` on `/users/userA/levelSolves`.
4. Identity spoofing: `userA` creating `/users/userA` with `uid: "userB"`.
5. Shadow field injection: `userA` creating `/users/userA` with `role: "admin"`.
6. Forged timestamp: `userA` creating `/users/userA` with client-provided `createdAt`.
7. Invalid ID poisoning: `levelId` exceeding 128 chars or containing invalid symbols.
8. Out-of-bounds level: `levelNumber: 101` or `highestUnlockedLevel: 999`.
9. Out-of-bounds stars: `stars: 5` on `levelSolves`.
10. Invalid daily tier: `tier: "impossible"` on `dailySolves`.
11. Mutating immutable `createdAt` or `uid` on update.
12. Deleting user subcollection records or bypassing `affectedKeys().hasOnly(...)` with extra fields on update.
