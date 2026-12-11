import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import {
  CryptoAssetId,
  CryptoWithdrawalRecord,
  LevelSolveRecord,
  MAX_TOTAL_REWARD_USD,
  MIN_CRYPTO_WITHDRAWAL_USD,
  REWARD_MILESTONES,
  RewardClaimRecord,
  SUPPORTED_CRYPTO_ASSETS,
  TOTAL_LEVELS,
  calculateEarnedMoneySummary,
  isValidCryptoAddress,
} from '../game/levels';
import { DailyProgressMap } from '../game/retention';
import { SolveRecord, Tier } from '../game/types';

export const ADMIN_OPERATOR_EMAIL = 'drdhrubo3429@gmail.com';

export interface CloudUserProgress {
  highestUnlockedLevel: number;
  totalLevelsCompleted: number;
  levelSolves: Record<number, LevelSolveRecord>;
  dailySolves: DailyProgressMap;
  archiveSolves: DailyProgressMap;
  rewardClaims: Record<number, RewardClaimRecord>;
  cryptoWithdrawals: CryptoWithdrawalRecord[];
  userRating: number | null;
}

export interface OperatorUserSummary {
  uid: string;
  displayName: string;
  highestUnlockedLevel: number;
  totalLevelsCompleted: number;
  claims: RewardClaimRecord[];
  withdrawals: CryptoWithdrawalRecord[];
}

function clampInt(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function safeDisplayName(user: User): string {
  const raw = (user.displayName || user.email?.split('@')[0] || 'Player').trim();
  return (raw || 'Player').slice(0, 80);
}

/**
 * Loads user profile, campaign solves, daily/archive solves, and reward claims from Firestore,
 * merges with local progress, and writes back any local progress missing from cloud.
 */
export async function syncAndMergeProgress(
  user: User,
  local: CloudUserProgress
): Promise<CloudUserProgress> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const levelPath = `users/${uid}/levelSolves`;
  const dailyPath = `users/${uid}/dailySolves`;
  const claimsPath = `users/${uid}/rewardClaims`;
  const withdrawalsPath = `users/${uid}/cryptoWithdrawals`;

  let cloudProfileExists = false;
  let cloudHighestLevel = 1;
  let cloudTotalCompleted = 0;
  let cloudRating: number | null = null;

  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (userSnap.exists()) {
      cloudProfileExists = true;
      const data = userSnap.data();
      if (typeof data.highestUnlockedLevel === 'number') {
        cloudHighestLevel = clampInt(data.highestUnlockedLevel, 1, TOTAL_LEVELS);
      }
      if (typeof data.totalLevelsCompleted === 'number') {
        cloudTotalCompleted = clampInt(data.totalLevelsCompleted, 0, TOTAL_LEVELS);
      }
      if (typeof data.userRating === 'number') {
        cloudRating = clampInt(data.userRating, 1, 5);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const cloudLevelSolves: Record<number, LevelSolveRecord> = {};
  try {
    const q = query(collection(db, levelPath), where('uid', '==', uid), limit(250));
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const lvl = Number(d.levelNumber);
      if (lvl >= 1 && lvl <= TOTAL_LEVELS) {
        cloudLevelSolves[lvl] = {
          levelNumber: lvl,
          timeSeconds: Number(d.timeSeconds) || 0,
          hintsUsed: Number(d.hintsUsed) || 0,
          stars: clampInt(Number(d.stars) || 1, 1, 3) as 1 | 2 | 3,
          completedAt: new Date().toISOString(),
        };
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, levelPath);
  }

  const cloudDaily: DailyProgressMap = {};
  const cloudArchive: DailyProgressMap = {};
  try {
    const q = query(collection(db, dailyPath), where('uid', '==', uid), limit(120));
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const date = String(d.date || '');
      const tier = d.tier as Tier;
      const mode = d.mode === 'archive' ? 'archive' : 'daily';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !['easy', 'medium', 'hard'].includes(tier)) {
        return;
      }
      const rec: SolveRecord = {
        date,
        tier,
        timeSeconds: Number(d.timeSeconds) || 0,
        hintsUsed: Number(d.hintsUsed) || 0,
        completedAt: new Date().toISOString(),
        pathLength: 0,
      };
      const target = mode === 'archive' ? cloudArchive : cloudDaily;
      target[date] = { ...(target[date] ?? {}), [tier]: rec };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, dailyPath);
  }

  const cloudClaims: Record<number, RewardClaimRecord> = {};
  try {
    const q = query(collection(db, claimsPath), where('uid', '==', uid), limit(20));
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const milestoneLevels = Number(d.milestoneLevels);
      const rewardUsd = Number(d.rewardUsd);
      if (milestoneLevels > 0 && rewardUsd > 0) {
        cloudClaims[milestoneLevels] = {
          milestoneLevels,
          rewardUsd,
          levelsCompletedAtClaim: Number(d.levelsCompletedAtClaim) || milestoneLevels,
          status:
            d.status === 'paid' || d.status === 'approved' ? d.status : 'pending_review',
          requestedAt: new Date().toISOString(),
        };
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, claimsPath);
  }

  const cloudWithdrawals: CryptoWithdrawalRecord[] = [];
  try {
    const q = query(collection(db, withdrawalsPath), where('uid', '==', uid), limit(30));
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const amountUsd = Number(d.amountUsd);
      const asset = String(d.asset || '') as CryptoAssetId;
      const walletAddress = String(d.walletAddress || '');
      if (amountUsd >= MIN_CRYPTO_WITHDRAWAL_USD && walletAddress.length >= 20) {
        const createdIso =
          typeof d.createdAt?.toDate === 'function'
            ? d.createdAt.toDate().toISOString()
            : new Date().toISOString();
        cloudWithdrawals.push({
          id: docSnap.id,
          asset,
          walletAddress,
          amountUsd,
          status:
            d.status === 'paid' || d.status === 'approved' ? d.status : 'pending_review',
          txHash: typeof d.txHash === 'string' ? d.txHash : undefined,
          requestedAt: createdIso,
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, withdrawalsPath);
  }

  // Merge levels (keep higher stars or faster time)
  const mergedLevels: Record<number, LevelSolveRecord> = { ...cloudLevelSolves };
  const levelsToUpload: LevelSolveRecord[] = [];
  for (const key of Object.keys(local.levelSolves)) {
    const lvl = Number(key);
    const loc = local.levelSolves[lvl];
    if (!loc) continue;
    const cld = mergedLevels[lvl];
    if (
      !cld ||
      loc.stars > cld.stars ||
      (loc.stars === cld.stars && loc.timeSeconds < cld.timeSeconds)
    ) {
      mergedLevels[lvl] = loc;
      levelsToUpload.push(loc);
    }
  }

  const mergeMaps = (
    a: DailyProgressMap,
    b: DailyProgressMap
  ): { merged: DailyProgressMap; toUpload: SolveRecord[] } => {
    const merged: DailyProgressMap = { ...a };
    const toUpload: SolveRecord[] = [];
    for (const date of Object.keys(b)) {
      const entry = b[date];
      if (!entry) continue;
      for (const tier of ['easy', 'medium', 'hard'] as Tier[]) {
        const rec = entry[tier];
        if (!rec) continue;
        if (!merged[date]?.[tier]) {
          merged[date] = { ...(merged[date] ?? {}), [tier]: rec };
          toUpload.push(rec);
        }
      }
    }
    return { merged, toUpload };
  };

  const dailyMerge = mergeMaps(cloudDaily, local.dailySolves);
  const archiveMerge = mergeMaps(cloudArchive, local.archiveSolves);

  const mergedHighestLevel = Math.max(
    cloudHighestLevel,
    local.highestUnlockedLevel,
    1
  );
  const mergedCompletedCount = Math.max(
    cloudTotalCompleted,
    local.totalLevelsCompleted,
    Object.keys(mergedLevels).length
  );
  const mergedRating = local.userRating ?? cloudRating;
  const mergedClaims: Record<number, RewardClaimRecord> = {
    ...local.rewardClaims,
    ...cloudClaims, // cloud claim status takes precedence
  };

  const withdrawalById = new Map<string, CryptoWithdrawalRecord>();
  for (const w of local.cryptoWithdrawals ?? []) {
    withdrawalById.set(w.id, w);
  }
  for (const w of cloudWithdrawals) {
    withdrawalById.set(w.id, w); // cloud status takes precedence
  }
  const mergedWithdrawals = Array.from(withdrawalById.values()).sort((a, b) =>
    b.requestedAt.localeCompare(a.requestedAt)
  );

  // Create or update profile document
  try {
    const profileRef = doc(db, 'users', uid);
    if (!cloudProfileExists) {
      const payload: Record<string, unknown> = {
        uid,
        displayName: safeDisplayName(user),
        highestUnlockedLevel: clampInt(mergedHighestLevel, 1, TOTAL_LEVELS),
        totalLevelsCompleted: clampInt(mergedCompletedCount, 0, TOTAL_LEVELS),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (mergedRating !== null) {
        payload.userRating = clampInt(mergedRating, 1, 5);
      }
      await setDoc(profileRef, payload);
    } else if (
      mergedHighestLevel > cloudHighestLevel ||
      mergedCompletedCount > cloudTotalCompleted ||
      (mergedRating !== null && cloudRating === null)
    ) {
      const patch: Record<string, unknown> = {
        displayName: safeDisplayName(user),
        highestUnlockedLevel: clampInt(mergedHighestLevel, 1, TOTAL_LEVELS),
        totalLevelsCompleted: clampInt(mergedCompletedCount, 0, TOTAL_LEVELS),
        updatedAt: serverTimestamp(),
      };
      if (mergedRating !== null) {
        patch.userRating = clampInt(mergedRating, 1, 5);
      }
      await updateDoc(profileRef, patch);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  for (const lvlRec of levelsToUpload.slice(0, 100)) {
    await saveLevelSolveToCloud(
      user,
      lvlRec,
      mergedHighestLevel,
      mergedCompletedCount,
      Boolean(cloudLevelSolves[lvlRec.levelNumber]),
      false
    );
  }

  for (const rec of dailyMerge.toUpload.slice(0, 60)) {
    await saveDailySolveToCloud(user, rec, 'daily');
  }
  for (const rec of archiveMerge.toUpload.slice(0, 60)) {
    await saveDailySolveToCloud(user, rec, 'archive');
  }

  return {
    highestUnlockedLevel: mergedHighestLevel,
    totalLevelsCompleted: mergedCompletedCount,
    levelSolves: mergedLevels,
    dailySolves: dailyMerge.merged,
    archiveSolves: archiveMerge.merged,
    rewardClaims: mergedClaims,
    cryptoWithdrawals: mergedWithdrawals,
    userRating: mergedRating,
  };
}

export async function saveLevelSolveToCloud(
  user: User,
  record: LevelSolveRecord,
  highestUnlockedLevel: number,
  totalLevelsCompleted: number,
  alreadyExistsInCloud?: boolean,
  updateProfileSummary = true
): Promise<void> {
  const uid = user.uid;
  const levelId = `level_${clampInt(record.levelNumber, 1, TOTAL_LEVELS)}`;
  const docPath = `users/${uid}/levelSolves/${levelId}`;
  const docRef = doc(db, 'users', uid, 'levelSolves', levelId);

  try {
    let exists = alreadyExistsInCloud;
    if (exists === undefined) {
      const existingSnap = await getDoc(docRef);
      exists = existingSnap.exists();
    }

    if (!exists) {
      await setDoc(docRef, {
        uid,
        levelNumber: clampInt(record.levelNumber, 1, TOTAL_LEVELS),
        timeSeconds: clampInt(record.timeSeconds, 0, 86400),
        hintsUsed: clampInt(record.hintsUsed, 0, 20),
        stars: clampInt(record.stars, 1, 3),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        timeSeconds: clampInt(record.timeSeconds, 0, 86400),
        hintsUsed: clampInt(record.hintsUsed, 0, 20),
        stars: clampInt(record.stars, 1, 3),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }

  if (updateProfileSummary) {
    const profilePath = `users/${uid}`;
    const profileRef = doc(db, 'users', uid);
    try {
      const profileSnap = await getDoc(profileRef);
      if (!profileSnap.exists()) {
        await setDoc(profileRef, {
          uid,
          displayName: safeDisplayName(user),
          highestUnlockedLevel: clampInt(highestUnlockedLevel, 1, TOTAL_LEVELS),
          totalLevelsCompleted: clampInt(totalLevelsCompleted, 0, TOTAL_LEVELS),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(profileRef, {
          displayName: safeDisplayName(user),
          highestUnlockedLevel: clampInt(highestUnlockedLevel, 1, TOTAL_LEVELS),
          totalLevelsCompleted: clampInt(totalLevelsCompleted, 0, TOTAL_LEVELS),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, profilePath);
    }
  }
}

export async function saveDailySolveToCloud(
  user: User,
  record: SolveRecord,
  mode: 'daily' | 'archive'
): Promise<void> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(record.date)) return;
  const uid = user.uid;
  const solveId = `${record.date}_${record.tier}_${mode}`;
  const docPath = `users/${uid}/dailySolves/${solveId}`;
  const docRef = doc(db, 'users', uid, 'dailySolves', solveId);

  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) return;
    await setDoc(docRef, {
      uid,
      date: record.date,
      tier: record.tier,
      mode,
      timeSeconds: clampInt(record.timeSeconds, 0, 86400),
      hintsUsed: clampInt(record.hintsUsed, 0, 20),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function saveUserRatingToCloud(
  user: User,
  stars: number
): Promise<void> {
  const uid = user.uid;
  const profilePath = `users/${uid}`;
  const profileRef = doc(db, 'users', uid);
  try {
    const snap = await getDoc(profileRef);
    if (!snap.exists()) {
      await setDoc(profileRef, {
        uid,
        displayName: safeDisplayName(user),
        highestUnlockedLevel: 1,
        totalLevelsCompleted: 0,
        userRating: clampInt(stars, 1, 5),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(profileRef, {
        userRating: clampInt(stars, 1, 5),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

export async function submitRewardClaimToCloud(
  user: User,
  milestoneLevels: number,
  totalLevelsCompleted: number,
  highestUnlockedLevel: number
): Promise<RewardClaimRecord> {
  const milestone = REWARD_MILESTONES.find((m) => m.levelsRequired === milestoneLevels);
  if (!milestone) {
    throw new Error('Invalid reward milestone.');
  }
  if (totalLevelsCompleted < milestone.levelsRequired) {
    throw new Error(`Complete ${milestone.levelsRequired.toLocaleString()} levels first.`);
  }

  const uid = user.uid;
  const completedClamped = clampInt(totalLevelsCompleted, 0, TOTAL_LEVELS);
  const highestClamped = clampInt(highestUnlockedLevel, 1, TOTAL_LEVELS);

  // Ensure profile doc reflects at least completedClamped before claim rule check
  const profileRef = doc(db, 'users', uid);
  const profilePath = `users/${uid}`;
  try {
    const pSnap = await getDoc(profileRef);
    if (!pSnap.exists()) {
      await setDoc(profileRef, {
        uid,
        displayName: safeDisplayName(user),
        highestUnlockedLevel: highestClamped,
        totalLevelsCompleted: completedClamped,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingCompleted = Number(pSnap.data().totalLevelsCompleted) || 0;
      if (existingCompleted < completedClamped) {
        await updateDoc(profileRef, {
          displayName: safeDisplayName(user),
          highestUnlockedLevel: Math.max(
            Number(pSnap.data().highestUnlockedLevel) || 1,
            highestClamped
          ),
          totalLevelsCompleted: completedClamped,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }

  const claimId = `milestone_${milestone.levelsRequired}`;
  const claimPath = `users/${uid}/rewardClaims/${claimId}`;
  const claimRef = doc(db, 'users', uid, 'rewardClaims', claimId);

  try {
    const existingClaim = await getDoc(claimRef);
    if (existingClaim.exists()) {
      const d = existingClaim.data();
      return {
        milestoneLevels: milestone.levelsRequired,
        rewardUsd: milestone.rewardUsd,
        levelsCompletedAtClaim: Number(d.levelsCompletedAtClaim) || completedClamped,
        status:
          d.status === 'paid' || d.status === 'approved' ? d.status : 'pending_review',
        requestedAt: new Date().toISOString(),
      };
    }

    await setDoc(claimRef, {
      uid,
      displayName: safeDisplayName(user),
      milestoneLevels: milestone.levelsRequired,
      rewardUsd: milestone.rewardUsd,
      levelsCompletedAtClaim: completedClamped,
      status: 'pending_review',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, claimPath);
  }

  return {
    milestoneLevels: milestone.levelsRequired,
    rewardUsd: milestone.rewardUsd,
    levelsCompletedAtClaim: completedClamped,
    status: 'pending_review',
    requestedAt: new Date().toISOString(),
  };
}

export async function submitCryptoWithdrawalToCloud(
  user: User,
  asset: CryptoAssetId,
  rawWalletAddress: string,
  rawAmountUsd: number,
  totalLevelsCompleted: number,
  highestUnlockedLevel: number,
  existingWithdrawals: CryptoWithdrawalRecord[]
): Promise<CryptoWithdrawalRecord> {
  if (!SUPPORTED_CRYPTO_ASSETS.some((a) => a.id === asset)) {
    throw new Error('Unsupported cryptocurrency selected.');
  }

  const walletAddress = rawWalletAddress.trim();
  if (!isValidCryptoAddress(asset, walletAddress)) {
    throw new Error(`Please enter a valid ${asset.replace('_', ' ')} wallet address.`);
  }

  const amountUsd = Math.floor(Number(rawAmountUsd));
  if (!Number.isFinite(amountUsd) || amountUsd < MIN_CRYPTO_WITHDRAWAL_USD) {
    throw new Error(`Minimum crypto withdrawal is $${MIN_CRYPTO_WITHDRAWAL_USD} USD.`);
  }
  if (amountUsd > MAX_TOTAL_REWARD_USD) {
    throw new Error(`Amount cannot exceed maximum reward balance ($${MAX_TOTAL_REWARD_USD.toLocaleString()}).`);
  }

  const money = calculateEarnedMoneySummary(totalLevelsCompleted, existingWithdrawals);
  if (amountUsd > money.availableBalanceUsd) {
    throw new Error(
      `Insufficient available balance ($${money.availableBalanceUsd.toLocaleString()} available).`
    );
  }

  const uid = user.uid;
  const completedClamped = clampInt(totalLevelsCompleted, 0, TOTAL_LEVELS);
  const highestClamped = clampInt(highestUnlockedLevel, 1, TOTAL_LEVELS);

  // Sync user profile first so Firestore rule earned-balance check sees up-to-date completed count
  const profileRef = doc(db, 'users', uid);
  const profilePath = `users/${uid}`;
  try {
    const pSnap = await getDoc(profileRef);
    if (!pSnap.exists()) {
      await setDoc(profileRef, {
        uid,
        displayName: safeDisplayName(user),
        highestUnlockedLevel: highestClamped,
        totalLevelsCompleted: completedClamped,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingCompleted = Number(pSnap.data().totalLevelsCompleted) || 0;
      if (existingCompleted < completedClamped) {
        await updateDoc(profileRef, {
          displayName: safeDisplayName(user),
          highestUnlockedLevel: Math.max(
            Number(pSnap.data().highestUnlockedLevel) || 1,
            highestClamped
          ),
          totalLevelsCompleted: completedClamped,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }

  const withdrawalId = `cw_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const docPath = `users/${uid}/cryptoWithdrawals/${withdrawalId}`;
  const docRef = doc(db, 'users', uid, 'cryptoWithdrawals', withdrawalId);

  try {
    await setDoc(docRef, {
      uid,
      displayName: safeDisplayName(user),
      asset,
      walletAddress,
      amountUsd,
      status: 'pending_review',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }

  return {
    id: withdrawalId,
    asset,
    walletAddress,
    amountUsd,
    status: 'pending_review',
    requestedAt: new Date().toISOString(),
  };
}

/**
 * Operator-only helper: lists signed-in player profiles, reward claims, and crypto withdrawals.
 * Protected by Firestore security rules (`isAdmin()`).
 */
export async function fetchOperatorUsersAndClaims(): Promise<OperatorUserSummary[]> {
  const results: OperatorUserSummary[] = [];
  try {
    const usersSnap = await getDocs(query(collection(db, 'users'), limit(50)));
    for (const userDoc of usersSnap.docs) {
      const d = userDoc.data();
      const uid = userDoc.id;
      const claims: RewardClaimRecord[] = [];
      const withdrawals: CryptoWithdrawalRecord[] = [];
      try {
        const claimsSnap = await getDocs(
          query(collection(db, `users/${uid}/rewardClaims`), limit(20))
        );
        claimsSnap.forEach((cDoc) => {
          const cd = cDoc.data();
          claims.push({
            milestoneLevels: Number(cd.milestoneLevels) || 0,
            rewardUsd: Number(cd.rewardUsd) || 0,
            levelsCompletedAtClaim: Number(cd.levelsCompletedAtClaim) || 0,
            status:
              cd.status === 'paid' || cd.status === 'approved'
                ? cd.status
                : 'pending_review',
            requestedAt:
              typeof cd.createdAt?.toDate === 'function'
                ? cd.createdAt.toDate().toISOString()
                : new Date().toISOString(),
          });
        });
      } catch {
        // Ignore subcollection read failure for individual record
      }
      try {
        const wSnap = await getDocs(
          query(collection(db, `users/${uid}/cryptoWithdrawals`), limit(20))
        );
        wSnap.forEach((wDoc) => {
          const wd = wDoc.data();
          withdrawals.push({
            id: wDoc.id,
            asset: String(wd.asset || 'USDT_TRC20') as CryptoAssetId,
            walletAddress: String(wd.walletAddress || ''),
            amountUsd: Number(wd.amountUsd) || 0,
            status:
              wd.status === 'paid' || wd.status === 'approved'
                ? wd.status
                : 'pending_review',
            txHash: typeof wd.txHash === 'string' ? wd.txHash : undefined,
            requestedAt:
              typeof wd.createdAt?.toDate === 'function'
                ? wd.createdAt.toDate().toISOString()
                : new Date().toISOString(),
          });
        });
      } catch {
        // Ignore subcollection read failure for individual record
      }
      results.push({
        uid,
        displayName: String(d.displayName || 'Player'),
        highestUnlockedLevel: Number(d.highestUnlockedLevel) || 1,
        totalLevelsCompleted: Number(d.totalLevelsCompleted) || 0,
        claims,
        withdrawals,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
  return results;
}

export async function updateOperatorClaimStatus(
  targetUid: string,
  milestoneLevels: number,
  nextStatus: 'approved' | 'paid'
): Promise<void> {
  const claimId = `milestone_${milestoneLevels}`;
  const path = `users/${targetUid}/rewardClaims/${claimId}`;
  try {
    await updateDoc(doc(db, 'users', targetUid, 'rewardClaims', claimId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateOperatorWithdrawalStatus(
  targetUid: string,
  withdrawalId: string,
  nextStatus: 'approved' | 'paid',
  txHash?: string
): Promise<void> {
  const path = `users/${targetUid}/cryptoWithdrawals/${withdrawalId}`;
  const cleanHash = txHash?.trim();
  const payload: Record<string, unknown> = {
    status: nextStatus,
    updatedAt: serverTimestamp(),
  };
  if (cleanHash && /^[a-zA-Z0-9]{1,128}$/.test(cleanHash)) {
    payload.txHash = cleanHash;
  }
  try {
    await updateDoc(doc(db, 'users', targetUid, 'cryptoWithdrawals', withdrawalId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
