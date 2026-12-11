import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  Keyboard,
  Smartphone,
  Star,
} from 'lucide-react';
import { BUILD_UPDATED_DATE, FEATURES } from '../config/features';
import {
  formatDisplayDate,
  formatPuzzleLabel,
  getRecentDates,
  getTodayUtc,
} from '../game/dates';
import { Tier } from '../game/types';
import { useGameStore } from '../store/useGameStore';
import {
  getAnalyticsConsent,
  setAnalyticsConsent,
} from '../utils/analytics';
import { Button, Card } from './ui/Primitives';

const FAQ_ITEMS = [
  {
    q: 'Is Daily Puzzle Challenge free to play?',
    a: 'Yes. Daily Path is completely free in your browser with no downloads, no login wall, and no pre-game wait.',
  },
  {
    q: 'Do I need an account?',
    a: 'No account is required. You can start drawing on today’s puzzle immediately and your progress is saved locally in your browser.',
  },
  {
    q: 'When does the daily puzzle change?',
    a: 'New Easy, Medium, and Hard puzzles unlock every day at 00:00 UTC, identical for every player worldwide.',
  },
  {
    q: 'How is the streak counted?',
    a: 'Solving at least one tier on the current UTC day extends your streak. Every 7 consecutive days earns a Streak Freeze that automatically protects one missed day.',
  },
  {
    q: 'Can I play past puzzles?',
    a: 'Yes. Tap any of the recent days below or open the Archive page to play puzzles from the past 30 days. Archive solves count toward your total solved without altering your streak.',
  },
  {
    q: 'Is my progress saved across devices?',
    a: 'Progress is stored locally on your device. On the Stats page you can export a JSON backup file and import it on another browser or device.',
  },
];

export const BelowBoardContent: React.FC<{ onScrollToBoard: () => void }> = ({
  onScrollToBoard,
}) => {
  const { userRating, dailySolves, openArchivePuzzle } = useGameStore();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [consent, setConsent] = useState(getAnalyticsConsent());

  const today = getTodayUtc();
  const recentDates = getRecentDates(7, today);

  return (
    <div className="mt-12 space-y-12 max-w-3xl mx-auto">
      {/* Optional non-intrusive monetization banner (default OFF) */}
      {FEATURES.monetization && (
        <section aria-label="Sponsor slot">
          <div className="h-24 rounded-2xl border border-dashed border-[#D6D3C9] dark:border-[#2E3642] flex items-center justify-center text-xs text-[#555E6B] dark:text-[#9AA5B5]">
            Sponsor Banner Slot (Reserved 96px height · Zero CLS)
          </div>
        </section>
      )}

      {/* 1. How to Play: 3 concise steps with looping SVG mini-animations */}
      <section aria-labelledby="how-to-play-heading">
        <h2
          id="how-to-play-heading"
          className="text-xl sm:text-2xl font-bold tracking-tight mb-4"
        >
          How to Play
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-4 flex flex-col gap-3">
            <div className="h-24 rounded-xl bg-[#F7F6F2] dark:bg-[#13171D] flex items-center justify-center">
              <svg viewBox="0 0 100 60" className="w-24 h-16" aria-hidden="true">
                <rect x="10" y="10" width="24" height="24" rx="5" fill="#2B4C7E" />
                <text x="22" y="27" textAnchor="middle" fill="white" fontSize="13" fontWeight="700">1</text>
                <rect x="38" y="10" width="24" height="24" rx="5" fill="#E6E3DA" />
                <rect x="66" y="10" width="24" height="24" rx="5" fill="#E6E3DA" />
                <path d="M22 22 L50 22 L78 22" stroke="#2B4C7E" strokeWidth="5" strokeLinecap="round" fill="none" className="animate-demo-trace" />
              </svg>
            </div>
            <div>
              <h3 className="font-semibold text-base">1. Start at 1</h3>
              <p className="text-sm text-[#555E6B] dark:text-[#9AA5B5] mt-1">
                Press or tap checkpoint 1 and drag into an adjacent square.
              </p>
            </div>
          </Card>

          <Card className="p-4 flex flex-col gap-3">
            <div className="h-24 rounded-xl bg-[#F7F6F2] dark:bg-[#13171D] flex items-center justify-center">
              <svg viewBox="0 0 100 60" className="w-24 h-16" aria-hidden="true">
                <rect x="20" y="6" width="22" height="22" rx="4" fill="#2B4C7E" opacity="0.2" />
                <rect x="46" y="6" width="22" height="22" rx="4" fill="#2B4C7E" opacity="0.2" />
                <rect x="20" y="32" width="22" height="22" rx="4" fill="#2B4C7E" opacity="0.2" />
                <rect x="46" y="32" width="22" height="22" rx="4" fill="#2B4C7E" opacity="0.2" />
                <path d="M31 17 L57 17 L57 43 L31 43" stroke="#0D9488" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" className="animate-demo-trace" />
              </svg>
            </div>
            <div>
              <h3 className="font-semibold text-base">2. Fill Every Square</h3>
              <p className="text-sm text-[#555E6B] dark:text-[#9AA5B5] mt-1">
                Draw one unbroken line that visits every cell without crossing itself.
              </p>
            </div>
          </Card>

          <Card className="p-4 flex flex-col gap-3">
            <div className="h-24 rounded-xl bg-[#F7F6F2] dark:bg-[#13171D] flex items-center justify-center">
              <svg viewBox="0 0 100 60" className="w-24 h-16" aria-hidden="true">
                <circle cx="22" cy="30" r="11" fill="#2B4C7E" />
                <text x="22" y="34" textAnchor="middle" fill="white" fontSize="12" fontWeight="700">1</text>
                <circle cx="50" cy="30" r="11" fill="#0D9488" />
                <text x="50" y="34" textAnchor="middle" fill="white" fontSize="12" fontWeight="700">2</text>
                <circle cx="78" cy="30" r="11" fill="#D97706" />
                <text x="78" y="34" textAnchor="middle" fill="white" fontSize="12" fontWeight="700">3</text>
                <path d="M33 30 L39 30 M61 30 L67 30" stroke="#555E6B" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </div>
            <div>
              <h3 className="font-semibold text-base">3. Hit Numbers in Order</h3>
              <p className="text-sm text-[#555E6B] dark:text-[#9AA5B5] mt-1">
                Reach each numbered checkpoint in ascending order, ending on the last one.
              </p>
            </div>
          </Card>
        </div>
      </section>

      {/* 2. Controls: Separate Desktop & Mobile cards */}
      <section aria-labelledby="controls-heading">
        <h2
          id="controls-heading"
          className="text-xl sm:text-2xl font-bold tracking-tight mb-4"
        >
          Controls
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card className="p-5">
            <div className="flex items-center gap-2 font-semibold text-base mb-3">
              <Keyboard className="w-5 h-5 text-[#2B4C7E] dark:text-[#6C9BFF]" />
              <span>Desktop</span>
            </div>
            <ul className="space-y-2 text-sm text-[#4A5362] dark:text-[#A3AEBE]">
              <li>Click and drag from checkpoint 1 to draw your path.</li>
              <li>Drag back over the previous cell to undo a step.</li>
              <li>Use Arrow keys to extend, Backspace to undo, Esc to reset, H for a hint.</li>
            </ul>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2 font-semibold text-base mb-3">
              <Smartphone className="w-5 h-5 text-[#0D9488] dark:text-[#2DD4BF]" />
              <span>Phone &amp; Tablet</span>
            </div>
            <ul className="space-y-2 text-sm text-[#4A5362] dark:text-[#A3AEBE]">
              <li>Touch checkpoint 1 and slide your finger across adjacent squares.</li>
              <li>Slide backward along your line to backtrack instantly.</li>
              <li>Tap any earlier square in your path to rewind straight to it.</li>
            </ul>
          </Card>
        </div>
      </section>

      {/* 3. Recent 7 Days Strip */}
      <section aria-labelledby="recent-heading">
        <h2
          id="recent-heading"
          className="text-xl sm:text-2xl font-bold tracking-tight mb-4"
        >
          Recent Puzzles
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
          {recentDates.map((dateStr) => {
            const solves = dailySolves[dateStr];
            const solvedTiers = (['easy', 'medium', 'hard'] as Tier[]).filter(
              (t) => Boolean(solves?.[t])
            );
            const isToday = dateStr === today;
            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => {
                  openArchivePuzzle(dateStr);
                  onScrollToBoard();
                }}
                className="text-left p-3 rounded-xl bg-white border border-[#E6E3DA] hover:border-[#2B4C7E] dark:bg-[#1A1F26] dark:border-[#2A313C] dark:hover:border-[#6C9BFF] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2B4C7E]"
              >
                <div className="text-xs font-semibold text-[#2B4C7E] dark:text-[#6C9BFF] tabular-nums">
                  {isToday ? 'Today' : formatPuzzleLabel(dateStr)}
                </div>
                <div className="text-xs text-[#555E6B] dark:text-[#9AA5B5] mt-0.5 truncate">
                  {formatDisplayDate(dateStr)}
                </div>
                <div className="mt-2 flex items-center gap-1 text-xs font-medium">
                  {solvedTiers.length > 0 ? (
                    <span className="inline-flex items-center gap-1 text-[#0D9488] dark:text-[#2DD4BF]">
                      <Check className="w-3.5 h-3.5" />
                      {solvedTiers.length}/3
                    </span>
                  ) : (
                    <span className="text-[#555E6B] dark:text-[#9AA5B5]">Play</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Game Info / Stat Block (Real local data only) */}
      <section aria-labelledby="about-game-heading">
        <h2
          id="about-game-heading"
          className="text-xl sm:text-2xl font-bold tracking-tight mb-4"
        >
          Game Details
        </h2>
        <Card className="p-5">
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-y-4 gap-x-6 text-sm">
            <div>
              <dt className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">Your Rating</dt>
              <dd className="font-semibold mt-0.5 flex items-center gap-1 tabular-nums">
                {userRating ? (
                  <>
                    <Star className="w-4 h-4 fill-[#D97706] text-[#D97706]" />
                    <span>{userRating} / 5</span>
                  </>
                ) : (
                  <span className="text-[#555E6B] dark:text-[#9AA5B5] font-normal">
                    Unlocks after 3 solves
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">Genre</dt>
              <dd className="font-semibold mt-0.5">Puzzle Games</dd>
            </div>
            <div>
              <dt className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">Devices</dt>
              <dd className="font-semibold mt-0.5">Desktop, phone, tablet</dd>
            </div>
            <div>
              <dt className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">Developer</dt>
              <dd className="font-semibold mt-0.5">Daily Puzzle Challenge</dd>
            </div>
            <div>
              <dt className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">Last Updated</dt>
              <dd className="font-semibold mt-0.5 tabular-nums">{BUILD_UPDATED_DATE}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">Save Storage</dt>
              <dd className="font-semibold mt-0.5">On-device (No login)</dd>
            </div>
          </dl>
        </Card>
      </section>

      {/* 5. FAQ Accordion (matches FAQPage JSON-LD) */}
      <section aria-labelledby="faq-heading">
        <h2 id="faq-heading" className="text-xl sm:text-2xl font-bold tracking-tight mb-4">
          Frequently Asked Questions
        </h2>
        <Card className="divide-y divide-[#ECE9E0] dark:divide-[#2A313C]">
          {FAQ_ITEMS.map((item, idx) => {
            const expanded = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpenFaq(expanded ? null : idx)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-semibold text-sm sm:text-base cursor-pointer hover:bg-[#F7F6F2]/70 dark:hover:bg-[#1F252E]/50 transition-colors"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                      expanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {expanded && (
                  <div className="px-5 pb-4 text-sm text-[#4A5362] dark:text-[#A3AEBE] leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </Card>
      </section>

      {/* Optional compact privacy/consent choice (shown only if feature flag enabled and unset) */}
      {FEATURES.consentBanner && consent === 'unset' && (
        <Card className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <p className="text-xs text-[#4A5362] dark:text-[#A3AEBE]">
            We use optional local telemetry to improve puzzle difficulty. No personal data is collected.
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setAnalyticsConsent('rejected');
                setConsent('rejected');
              }}
            >
              Reject
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setAnalyticsConsent('accepted');
                setConsent('accepted');
              }}
            >
              Accept
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
};
