import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { syncAndMergeProgress } from '../services/cloudSync';
import { useGameStore } from '../store/useGameStore';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  syncing: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  authReady: false,
  syncing: false,
  authError: null,
  signInWithGoogle: async () => {},
  signOutUser: async () => {},
  clearAuthError: () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const showToast = useGameStore((s) => s.showToast);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser && nextUser.emailVerified) {
        setSyncing(true);
        try {
          const state = useGameStore.getState();
          const merged = await syncAndMergeProgress(nextUser, {
            highestUnlockedLevel: state.highestUnlockedLevel,
            totalLevelsCompleted: Math.max(
              state.totalLevelsCompleted,
              Object.keys(state.levelSolves).length
            ),
            levelSolves: state.levelSolves,
            dailySolves: state.dailySolves,
            archiveSolves: state.archiveSolves,
            rewardClaims: state.rewardClaims,
            cryptoWithdrawals: state.cryptoWithdrawals,
            userRating: state.userRating,
          });
          useGameStore.getState().mergeCloudState(merged);
        } catch (err) {
          console.error('Cloud sync failed:', err);
          setAuthError('Could not sync cloud progress right now.');
        } finally {
          setSyncing(false);
        }
      }
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in! Progress synced to your account.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled or blocked.';
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('Sign-in popup was closed before completing.');
      } else {
        setAuthError(msg);
      }
    }
  }, [showToast]);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    try {
      await signOut(auth);
      showToast('Signed out. Local progress remains on this device.', 'info');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not sign out.');
    }
  }, [showToast]);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        syncing,
        authError,
        signInWithGoogle,
        signOutUser,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  return useContext(AuthContext);
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error('Application error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#F7F6F2] text-[#171A1F] dark:bg-[#111418] dark:text-[#F1F3F6]">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#1A1F26] border border-[#E6E3DA] dark:border-[#2A313C] p-6 text-center space-y-4">
            <h1 className="text-xl font-bold">Something went wrong</h1>
            <p className="text-sm text-[#555E6B] dark:text-[#9AA5B5]">
              Your puzzle progress is safely stored. Reload the page to continue.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-[#2B4C7E] text-white text-sm font-semibold cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
