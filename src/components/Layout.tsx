import React, { useEffect, useState } from 'react';
import { Flame, HelpCircle, LogIn, Settings } from 'lucide-react';
import { APP_VERSION } from '../config/features';
import { getTodayUtc } from '../game/dates';
import { calculateStreaks } from '../game/retention';
import { useGameStore } from '../store/useGameStore';
import { getExperimentFlags } from '../utils/analytics';
import { Link, useRouter } from '../utils/router';
import { useAuth } from './AuthProvider';
import { IconButton } from './ui/Primitives';

interface LayoutProps {
  children: React.ReactNode;
  onOpenHelp: () => void;
  onOpenSettings: () => void;
  onOpenAuth: () => void;
}

export const Layout: React.FC<LayoutProps> = ({
  children,
  onOpenHelp,
  onOpenSettings,
  onOpenAuth,
}) => {
  const { pathname } = useRouter();
  const { user } = useAuth();
  const dailySolves = useGameStore((s) => s.dailySolves);
  const mode = useGameStore((s) => s.mode);
  const openDailyToday = useGameStore((s) => s.openDailyToday);
  const streak = calculateStreaks(dailySolves, getTodayUtc()).currentStreak;
  const experiments = getExperimentFlags();
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const showStreakInHeader =
    experiments.streakVisibility === 'always' || streak > 0;

  const navItems = [
    { to: '/', label: 'Today' },
    { to: '/archive', label: 'Archive' },
    { to: '/stats', label: 'Stats' },
    { to: '/levels', label: 'Levels' },
  ];

  const bugMailto = `mailto:support@dailypuzzlechallenge.app?subject=${encodeURIComponent(
    `Bug Report - Daily Path v${APP_VERSION}`
  )}&body=${encodeURIComponent(
    `Describe what happened:\n\nPage: ${pathname}\nBrowser: ${
      typeof navigator !== 'undefined' ? navigator.userAgent : ''
    }`
  )}`;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F6F2] text-[#171A1F] dark:bg-[#111418] dark:text-[#F1F3F6]">
      {/* Compact 3-zone top bar */}
      <header className="border-b border-[#E6E3DA] dark:border-[#252C37] bg-[#F7F6F2] dark:bg-[#111418] sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <Link
            to="/"
            onClick={() => {
              if (mode === 'levels') openDailyToday();
            }}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#171A1F] dark:text-[#F1F3F6] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B4C7E] rounded-md"
          >
            Daily Path
          </Link>

          {/* Zone 2: Clean single-line navigation links */}
          <nav aria-label="Primary navigation" className="hidden sm:flex items-center gap-6">
            {navItems.map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => {
                    if (item.to === '/' && mode === 'levels') {
                      openDailyToday();
                    }
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2B4C7E] ${
                    active
                      ? 'border-[#2B4C7E] text-[#171A1F] dark:border-[#6C9BFF] dark:text-[#F1F3F6]'
                      : 'border-transparent text-[#555E6B] hover:text-[#171A1F] dark:text-[#9AA5B5] dark:hover:text-[#F1F3F6]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Compact action utilities */}
          <div className="flex items-center gap-1 shrink-0">
            {showStreakInHeader && (
              <Link
                to="/stats"
                aria-label={`Current streak: ${streak} days. View stats`}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl min-h-[44px] text-sm font-semibold tabular-nums text-[#D97706] hover:bg-[#ECE9E0] dark:text-[#FBBF24] dark:hover:bg-[#232A34] transition-colors whitespace-nowrap shrink-0"
              >
                <Flame className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>{streak}</span>
              </Link>
            )}
            <IconButton label="How to play tutorial" onClick={onOpenHelp}>
              <HelpCircle className="w-5 h-5" />
            </IconButton>
            <IconButton label="Open settings" onClick={onOpenSettings}>
              <Settings className="w-5 h-5" />
            </IconButton>
            <button
              type="button"
              onClick={onOpenAuth}
              aria-label={user ? 'Account and cloud sync' : 'Sign in to sync progress'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl min-h-[44px] text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 border border-[#DEDBD2] bg-white text-[#171A1F] hover:bg-[#F2EFE8] dark:border-[#2E3642] dark:bg-[#1E242D] dark:text-[#F1F3F6] dark:hover:bg-[#262E3A] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B4C7E]"
            >
              {user ? (
                <>
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <span className="w-5 h-5 rounded-full bg-[#2B4C7E] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                      {(user.displayName || user.email || 'P').charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="hidden sm:inline max-w-[96px] truncate">
                    {user.displayName?.split(' ')[0] || 'Account'}
                  </span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Sign In</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mobile compact nav row (kept under 15% viewport height) */}
        <nav
          aria-label="Mobile navigation"
          className="sm:hidden border-t border-[#E6E3DA] dark:border-[#252C37] px-3 py-1 flex items-center justify-around"
        >
          {navItems.map((item) => {
            const active = pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => {
                  if (item.to === '/' && mode === 'levels') {
                    openDailyToday();
                  }
                }}
                aria-current={active ? 'page' : undefined}
                className={`text-xs font-semibold px-2.5 py-2 min-h-[36px] flex items-center whitespace-nowrap shrink-0 border-b-2 ${
                  active
                    ? 'border-[#2B4C7E] text-[#171A1F] dark:border-[#6C9BFF] dark:text-[#F1F3F6]'
                    : 'border-transparent text-[#555E6B] dark:text-[#9AA5B5]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      {!isOnline && (
        <div
          role="status"
          className="bg-[#D97706] text-white text-xs font-medium text-center py-1.5 px-4"
        >
          Offline mode — you can keep playing your cached puzzle.
        </div>
      )}

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {children}
      </main>

      <footer className="border-t border-[#E6E3DA] dark:border-[#252C37] py-8 mt-8">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-[#555E6B] dark:text-[#9AA5B5]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link to="/about" className="hover:text-[#171A1F] dark:hover:text-[#F1F3F6]">
              About
            </Link>
            <Link to="/privacy" className="hover:text-[#171A1F] dark:hover:text-[#F1F3F6]">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-[#171A1F] dark:hover:text-[#F1F3F6]">
              Terms
            </Link>
            <Link to="/contact" className="hover:text-[#171A1F] dark:hover:text-[#F1F3F6]">
              Contact
            </Link>
            <a
              href={bugMailto}
              className="hover:text-[#171A1F] dark:hover:text-[#F1F3F6]"
            >
              Report a bug
            </a>
          </div>
          <div className="flex items-center gap-3 text-xs tabular-nums">
            <span>Daily Puzzle Challenge</span>
            <span aria-hidden="true">·</span>
            <span>/health v{APP_VERSION}</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
