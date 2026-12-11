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
import { LevelSolveRecord, TOTAL_LEVELS } from '../game/levels';
import { DailyProgressMap } from '../game/retention';
import { SolveRecord, Tier } from '../game/types';

export interface CloudUserProgress {
  highestUnlockedLevel: number;
  levelSolves: Record<number, LevelSolveRecord>;
  dailySolves: DailyProgressMap;
  archiveSolves: DailyProgressMap;
  userRating: number | null;
}

function clampInt(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function safeDisplayName(user: User): string {
  const raw = (user.displayName || user.email?.split('@')[0] || 'Player').trim();
  return (raw || 'Player').slice(0, 80);
}

/**
 * Loads user profile, 100-level solves, and daily/archive solves from Firestore,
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

  let cloudProfileExists = false;
  let cloudHighestLevel = 1;
  let cloudRating: number | null = null;

  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (userSnap.exists()) {
      cloudProfileExists = true;
      const data = userSnap.data();
      if (typeof data.highestUnlockedLevel === 'number') {
        cloudHighestLevel = clampInt(data.highestUnlockedLevel, 1, TOTAL_LEVELS);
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
    const q = query(collection(db, levelPath), where('uid', '==', uid), limit(100));
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const lvl = Number(d.levelNumber);
      if (lvl >= 1 && lvl <= TOTAL_LEVELS) {
        cloudLevelSolves[lvl] = {
          levelNumber: lvl,
          timeSeconds: Number(d.timeSeconds) || 0,
          hintsUsed: Number(d.hintsUsed) || 0,
          stars: (clampInt(Number(d.stars) || 1, 1, 3) as 1 | 2 | 3),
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

  // Merge daily & archive maps
  const mergeMaps = (
    a: DailyProgressMap,
    b: DailyProgressMap,
    mode: 'daily' | 'archive'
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

  const dailyMerge = mergeMaps(cloudDaily, local.dailySolves, 'daily');
  const archiveMerge = mergeMaps(cloudArchive, local.archiveSolves, 'archive');

  const mergedHighestLevel = Math.max(
    cloudHighestLevel,
    local.highestUnlockedLevel,
    1
  );
  const mergedCompletedCount = Object.keys(mergedLevels).length;
  const mergedRating = local.userRating ?? cloudRating;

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
      mergedCompletedCount > Object.keys(cloudLevelSolves).length ||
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

  // Upload missing/improved local records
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
    levelSolves: mergedLevels,
    dailySolves: dailyMerge.merged,
    archiveSolves: archiveMerge.merged,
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
    if (snap.exists()) return; // dailySolves are immutable once created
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
