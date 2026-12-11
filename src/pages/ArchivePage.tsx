import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, Play } from 'lucide-react';
import {
  formatDisplayDate,
  formatPuzzleHeading,
  formatTimeMmSs,
  getRecentDates,
  getTodayUtc,
} from '../game/dates';
import { useGameStore } from '../store/useGameStore';
import { trackEvent } from '../utils/analytics';
import { useRouter } from '../utils/router';
import { Card } from '../components/ui/Primitives';

type ArchiveFilter = 'all' | 'unsolved' | 'solved';

export default function ArchivePage() {
  const { navigate } = useRouter();
  const { dailySolves, archiveSolves, openArchivePuzzle } = useGameStore();
  const [filter, setFilter] = useState<ArchiveFilter>('all');

  const today = getTodayUtc();
  const days = useMemo(() => getRecentDates(30, today), [today]);

  useEffect(() => {
    trackEvent('page_view', { path: '/archive' });
  }, []);

  const dayEntries = useMemo(() => {
    return days.map((dateStr) => {
      const isToday = dateStr === today;
      const record = isToday
        ? dailySolves[dateStr]?.hard
        : archiveSolves[dateStr]?.hard ?? dailySolves[dateStr]?.hard;
      return {
        dateStr,
        isToday,
        record,
      };
    });
  }, [days, today, dailySolves, archiveSolves]);

  const totalSolved = dayEntries.filter((d) => Boolean(d.record)).length;

  const filteredEntries = useMemo(() => {
    if (filter === 'solved') return dayEntries.filter((d) => Boolean(d.record));
    if (filter === 'unsolved') return dayEntries.filter((d) => !d.record);
    return dayEntries;
  }, [dayEntries, filter]);

  const handleOpenDay = (dateStr: string) => {
    openArchivePuzzle(dateStr, 'hard');
    navigate('/');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#2B4C7E] dark:text-[#6C9BFF] flex items-center gap-1.5">
            <Calendar className="w-4 h-4" />
            Past 30 Days · Hard 7×7 Only
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
            Hard Puzzle Archive
          </h1>
          <p className="text-sm text-[#555E6B] dark:text-[#9AA5B5] mt-1">
            Every archive board is a 7×7 Hard puzzle. Archive solves count toward total solved without affecting your daily streak.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-sm font-semibold tabular-nums text-[#171A1F] dark:text-[#F1F3F6]">
            {totalSolved}/30 Solved
          </span>
          <div
            role="tablist"
            aria-label="Filter archive puzzles"
            className="inline-flex p-1 rounded-xl bg-[#ECE9E0] dark:bg-[#1F252E] gap-1"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'unsolved', label: 'Unsolved' },
                { id: 'solved', label: 'Solved' },
              ] as const
            ).map((opt) => {
              const active = filter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap min-h-[36px] cursor-pointer transition-colors ${
                    active
                      ? 'bg-white text-[#171A1F] shadow-sm dark:bg-[#2B3340] dark:text-[#F1F3F6]'
                      : 'text-[#555E6B] hover:text-[#171A1F] dark:text-[#9AA5B5] dark:hover:text-[#F1F3F6]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {filteredEntries.length === 0 ? (
        <Card className="p-8 text-center text-sm text-[#555E6B] dark:text-[#9AA5B5]">
          {filter === 'solved'
            ? 'No archive Hard puzzles solved yet. Pick any day to start.'
            : 'Every Hard puzzle from the last 30 days is solved!'}
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {filteredEntries.map(({ dateStr, isToday, record }) => {
            const solved = Boolean(record);
            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => handleOpenDay(dateStr)}
                className={`text-left rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B4C7E] ${
                  solved
                    ? 'bg-white border-[#0D9488]/40 hover:border-[#0D9488] dark:bg-[#1A1F26] dark:border-[#2DD4BF]/35 dark:hover:border-[#2DD4BF]'
                    : 'bg-white border-[#E6E3DA] hover:border-[#2B4C7E] dark:bg-[#1A1F26] dark:border-[#2A313C] dark:hover:border-[#6C9BFF]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display font-bold text-base tabular-nums text-[#171A1F] dark:text-[#F1F3F6]">
                      {isToday ? 'Today' : formatPuzzleHeading(dateStr)}
                    </div>
                    <div className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">
                      {formatDisplayDate(dateStr)}
                    </div>
                  </div>
                  <span className="text-xs font-semibold tabular-nums text-[#555E6B] dark:text-[#9AA5B5]">
                    7×7 Hard
                  </span>
                </div>

                <div
                  className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-between gap-2 border ${
                    solved
                      ? 'bg-[#0D9488]/10 border-[#0D9488]/30 text-[#0D9488] dark:bg-[#2DD4BF]/12 dark:border-[#2DD4BF]/30 dark:text-[#2DD4BF]'
                      : 'bg-[#F7F6F2] border-[#E6E3DA] text-[#171A1F] dark:bg-[#13171D] dark:border-[#252C37] dark:text-[#F1F3F6]'
                  }`}
                >
                  {solved && record ? (
                    <>
                      <span className="inline-flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        Solved
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatTimeMmSs(record.timeSeconds)}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="inline-flex items-center gap-1.5">
                        <Play className="w-3.5 h-3.5 fill-current shrink-0 text-[#2B4C7E] dark:text-[#6C9BFF]" />
                        Play Hard
                      </span>
                      <span className="text-[#555E6B] dark:text-[#9AA5B5]">7×7</span>
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
