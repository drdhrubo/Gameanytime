import React, { useEffect } from 'react';
import { Calendar, Check } from 'lucide-react';
import {
  formatDisplayDate,
  formatPuzzleHeading,
  getRecentDates,
  getTodayUtc,
} from '../game/dates';
import { TIER_CONFIGS, Tier } from '../game/types';
import { useGameStore } from '../store/useGameStore';
import { trackEvent } from '../utils/analytics';
import { useRouter } from '../utils/router';
import { Card } from '../components/ui/Primitives';

export default function ArchivePage() {
  const { navigate } = useRouter();
  const { dailySolves, archiveSolves, openArchivePuzzle } = useGameStore();
  const today = getTodayUtc();
  const days = getRecentDates(30, today);

  useEffect(() => {
    trackEvent('page_view', { path: '/archive' });
  }, []);

  const handleOpenDay = (dateStr: string, tier?: Tier) => {
    openArchivePuzzle(dateStr, tier);
    navigate('/');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#2B4C7E] dark:text-[#6C9BFF] flex items-center gap-1.5">
            <Calendar className="w-4 h-4" />
            Past 30 Days
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
            Puzzle Archive
          </h1>
          <p className="text-sm text-[#555E6B] dark:text-[#9AA5B5] mt-1">
            Play any puzzle from the last 30 days. Archive solves count toward total solved without affecting your daily streak.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {days.map((dateStr) => {
          const isToday = dateStr === today;
          const record = isToday ? dailySolves[dateStr] : archiveSolves[dateStr] ?? dailySolves[dateStr];
          const solvedCount = (['easy', 'medium', 'hard'] as Tier[]).filter((t) =>
            Boolean(record?.[t])
          ).length;

          return (
            <Card
              key={dateStr}
              className="p-4 flex flex-col justify-between gap-3 hover:border-[#2B4C7E] dark:hover:border-[#6C9BFF] transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-display font-bold text-base tabular-nums">
                    {isToday ? 'Today' : formatPuzzleHeading(dateStr)}
                  </div>
                  <div className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">
                    {formatDisplayDate(dateStr)}
                  </div>
                </div>
                <span className="text-xs font-semibold tabular-nums text-[#555E6B] dark:text-[#9AA5B5]">
                  {solvedCount}/3
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(['easy', 'medium', 'hard'] as Tier[]).map((tier) => {
                  const solved = Boolean(record?.[tier]);
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => handleOpenDay(dateStr, tier)}
                      className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 min-h-[36px] cursor-pointer transition-colors border ${
                        solved
                          ? 'bg-[#0D9488]/12 border-[#0D9488]/30 text-[#0D9488] dark:bg-[#2DD4BF]/12 dark:border-[#2DD4BF]/30 dark:text-[#2DD4BF]'
                          : 'bg-[#F7F6F2] border-[#E6E3DA] text-[#171A1F] hover:bg-[#ECE9E0] dark:bg-[#13171D] dark:border-[#252C37] dark:text-[#F1F3F6] dark:hover:bg-[#232A34]'
                      }`}
                    >
                      {solved && <Check className="w-3 h-3 shrink-0" />}
                      <span>{TIER_CONFIGS[tier].label}</span>
                    </button>
                  );
                })}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
