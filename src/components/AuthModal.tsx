import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Cloud, LogOut, RefreshCw, Users } from 'lucide-react';
import { getTodayUtc } from '../game/dates';
import { TOTAL_LEVELS } from '../game/levels';
import { calculateStreaks } from '../game/retention';
import {
  ADMIN_OPERATOR_EMAIL,
  OperatorUserSummary,
  fetchOperatorUsersAndClaims,
  updateOperatorClaimStatus,
  updateOperatorWithdrawalStatus,
} from '../services/cloudSync';
import { calculateEarnedMoneySummary } from '../game/levels';
import { useGameStore } from '../store/useGameStore';
import { useAuth } from './AuthProvider';
import { Button, Modal } from './ui/Primitives';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ open, onClose }) => {
  const { user, syncing, authError, signInWithGoogle, signOutUser, clearAuthError } =
    useAuth();
  const levelSolves = useGameStore((s) => s.levelSolves);
  const cryptoWithdrawals = useGameStore((s) => s.cryptoWithdrawals);
  const totalLevelsCompleted = useGameStore((s) => s.totalLevelsCompleted);
  const dailySolves = useGameStore((s) => s.dailySolves);
  const highestUnlockedLevel = useGameStore((s) => s.highestUnlockedLevel);

  const [operatorUsers, setOperatorUsers] = useState<OperatorUserSummary[]>([]);
  const [loadingOperator, setLoadingOperator] = useState(false);

  const isOperator =
    Boolean(user?.emailVerified) &&
    user?.email?.toLowerCase() === ADMIN_OPERATOR_EMAIL.toLowerCase();

  const completedLevels = Math.max(
    totalLevelsCompleted,
    Object.keys(levelSolves).length
  );
  const moneySummary = calculateEarnedMoneySummary(completedLevels, cryptoWithdrawals);
  const currentStreak = calculateStreaks(dailySolves, getTodayUtc()).currentStreak;

  const loadOperatorOverview = useCallback(async () => {
    if (!isOperator) return;
    setLoadingOperator(true);
    try {
      const list = await fetchOperatorUsersAndClaims();
      setOperatorUsers(list);
    } catch (err) {
      console.error('Operator directory load failed:', err);
    } finally {
      setLoadingOperator(false);
    }
  }, [isOperator]);

  useEffect(() => {
    if (open && isOperator) {
      void loadOperatorOverview();
    }
  }, [open, isOperator, loadOperatorOverview]);

  const handleClose = () => {
    clearAuthError();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={user ? 'Your Account' : 'Sign In & Cloud Sync'}
      maxWidthClass={isOperator ? 'max-w-xl' : 'max-w-md'}
    >
      {user ? (
        <div className="space-y-5">
          <div className="flex items-center gap-3.5">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt=""
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover border border-[#E6E3DA] dark:border-[#2A313C] shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-[#2B4C7E] text-white font-bold flex items-center justify-center text-lg shrink-0">
                {(user.displayName || user.email || 'P').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="font-bold text-base truncate">
                {user.displayName || 'Daily Path Player'}
              </div>
              {user.email && (
                <div className="text-xs text-[#555E6B] dark:text-[#9AA5B5] truncate">
                  {user.email}
                </div>
              )}
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0D9488] dark:text-[#2DD4BF] mt-1">
                {syncing ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Syncing cloud progress...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Synced to cloud</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-[#F7F6F2] dark:bg-[#13171D] border border-[#E6E3DA] dark:border-[#252C37] p-3 text-center">
              <div className="font-mono text-base font-bold tabular-nums truncate">
                {completedLevels.toLocaleString()}
              </div>
              <div className="text-[11px] text-[#555E6B] dark:text-[#9AA5B5]">
                of {TOTAL_LEVELS.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl bg-[#F7F6F2] dark:bg-[#13171D] border border-[#E6E3DA] dark:border-[#252C37] p-3 text-center">
              <div className="font-mono text-base font-bold tabular-nums text-[#0D9488] dark:text-[#2DD4BF]">
                ${moneySummary.totalEarnedUsd.toLocaleString()}
              </div>
              <div className="text-[11px] text-[#555E6B] dark:text-[#9AA5B5]">Won</div>
            </div>
            <div className="rounded-xl bg-[#F7F6F2] dark:bg-[#13171D] border border-[#E6E3DA] dark:border-[#252C37] p-3 text-center">
              <div className="font-mono text-base font-bold tabular-nums">
                {currentStreak}d
              </div>
              <div className="text-[11px] text-[#555E6B] dark:text-[#9AA5B5]">Streak</div>
            </div>
          </div>

          <p className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">
            Unlocked up to Level {highestUnlockedLevel.toLocaleString()}. Daily solves, archive completions, and milestone claims stay backed up across devices.
          </p>

          {isOperator && (
            <div className="rounded-xl border border-[#DEDBD2] dark:border-[#2E3642] bg-[#F7F6F2] dark:bg-[#13171D] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <Users className="w-4 h-4 text-[#2B4C7E] dark:text-[#6C9BFF]" />
                  <span>Operator Directory · Signed-In Players ({operatorUsers.length})</span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void loadOperatorOverview()}
                  disabled={loadingOperator}
                >
                  {loadingOperator ? 'Refreshing...' : 'Refresh'}
                </Button>
              </div>

              {operatorUsers.length === 0 ? (
                <p className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">
                  {loadingOperator ? 'Loading player accounts...' : 'No synced player profiles yet.'}
                </p>
              ) : (
                <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                  {operatorUsers.map((u) => (
                    <div
                      key={u.uid}
                      className="rounded-lg bg-white dark:bg-[#1A1F26] border border-[#E6E3DA] dark:border-[#252C37] p-2.5 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold truncate">{u.displayName}</span>
                        <span className="font-mono tabular-nums text-[#555E6B] dark:text-[#9AA5B5]">
                          {u.totalLevelsCompleted.toLocaleString()} solved (Lv {u.highestUnlockedLevel.toLocaleString()})
                        </span>
                      </div>
                      {u.claims.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#ECE9E0] dark:border-[#252C37]">
                          {u.claims.map((c) => (
                            <div
                              key={c.milestoneLevels}
                              className="inline-flex items-center gap-1.5 text-[11px] bg-[#F7F6F2] dark:bg-[#13171D] px-2 py-1 rounded-md border border-[#E6E3DA] dark:border-[#2A313C]"
                            >
                              <span className="font-semibold">
                                {c.milestoneLevels.toLocaleString()} (${c.rewardUsd.toLocaleString()}) · {c.status}
                              </span>
                              {c.status === 'pending_review' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await updateOperatorClaimStatus(u.uid, c.milestoneLevels, 'approved');
                                    await loadOperatorOverview();
                                  }}
                                  className="text-[#2B4C7E] dark:text-[#6C9BFF] font-semibold hover:underline cursor-pointer"
                                >
                                  Approve
                                </button>
                              )}
                              {c.status !== 'paid' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await updateOperatorClaimStatus(u.uid, c.milestoneLevels, 'paid');
                                    await loadOperatorOverview();
                                  }}
                                  className="text-[#0D9488] dark:text-[#2DD4BF] font-semibold hover:underline cursor-pointer"
                                >
                                  Mark Paid
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                      {u.withdrawals.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#ECE9E0] dark:border-[#252C37]">
                          {u.withdrawals.map((w) => (
                            <div
                              key={w.id}
                              className="inline-flex flex-wrap items-center gap-1.5 text-[11px] bg-[#F7F6F2] dark:bg-[#13171D] px-2 py-1 rounded-md border border-[#E6E3DA] dark:border-[#2A313C]"
                            >
                              <span className="font-semibold">
                                {w.asset} ${w.amountUsd.toLocaleString()} ({w.walletAddress.slice(0, 6)}...{w.walletAddress.slice(-4)}) · {w.status}
                              </span>
                              {w.status === 'pending_review' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await updateOperatorWithdrawalStatus(u.uid, w.id, 'approved');
                                    await loadOperatorOverview();
                                  }}
                                  className="text-[#2B4C7E] dark:text-[#6C9BFF] font-semibold hover:underline cursor-pointer"
                                >
                                  Approve
                                </button>
                              )}
                              {w.status !== 'paid' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await updateOperatorWithdrawalStatus(u.uid, w.id, 'paid');
                                    await loadOperatorOverview();
                                  }}
                                  className="text-[#0D9488] dark:text-[#2DD4BF] font-semibold hover:underline cursor-pointer"
                                >
                                  Mark Paid
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {authError && (
            <p className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
              {authError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#ECE9E0] dark:border-[#2A313C]">
            <Button variant="secondary" onClick={handleClose}>
              Done
            </Button>
            <Button
              variant="ghost"
              onClick={async () => {
                await signOutUser();
                handleClose();
              }}
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl bg-[#F7F6F2] dark:bg-[#13171D] border border-[#E6E3DA] dark:border-[#252C37] p-3.5">
            <Cloud className="w-5 h-5 text-[#2B4C7E] dark:text-[#6C9BFF] shrink-0 mt-0.5" />
            <div className="text-sm text-[#4A5362] dark:text-[#A3AEBE] space-y-1">
              <p className="font-semibold text-[#171A1F] dark:text-[#F1F3F6]">
                Save your streaks & milestone claims
              </p>
              <p className="text-xs leading-relaxed">
                Sign in with Google to merge your local solves into your account and submit reward milestone claims from any device.
              </p>
            </div>
          </div>

          {authError && (
            <div
              role="alert"
              className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] dark:border-[#7F1D1D] dark:bg-[#450A0A]/40 dark:text-[#FCA5A5] px-3.5 py-2.5 text-xs font-medium"
            >
              {authError}
            </div>
          )}

          <Button
            variant="secondary"
            size="lg"
            className="w-full justify-center"
            onClick={async () => {
              await signInWithGoogle();
            }}
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span>Continue with Google</span>
          </Button>

          <p className="text-[11px] text-center text-[#555E6B] dark:text-[#9AA5B5]">
            Playing as a guest works anytime—your progress is saved locally in this browser.
          </p>
        </div>
      )}
    </Modal>
  );
};
