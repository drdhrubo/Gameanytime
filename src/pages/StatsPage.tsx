import React, { useEffect, useRef, useState } from 'react';
import { Bell, Download, Flame, Layers, ShieldCheck, Star, Upload } from 'lucide-react';
import { formatTimeMmSs, getTodayUtc } from '../game/dates';
import { TOTAL_LEVELS } from '../game/levels';
import { computeStatsSummary } from '../game/retention';
import { TIER_CONFIGS, Tier } from '../game/types';
import { useGameStore } from '../store/useGameStore';
import { trackEvent } from '../utils/analytics';
import { Link } from '../utils/router';
import { Button, Card, ProgressBar } from '../components/ui/Primitives';

export default function StatsPage() {
  const {
    dailySolves,
    archiveSolves,
    levelSolves,
    highestUnlockedLevel,
    practiceSolvesCount,
    settings,
    updateSettings,
    exportProgressJson,
    importProgressJson,
    showToast,
  } = useGameStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);

  useEffect(() => {
    trackEvent('page_view', { path: '/stats' });
  }, []);

  const levelsCompletedCount = Object.keys(levelSolves).length;
  const totalLevelStars = Object.values(levelSolves).reduce(
    (sum, r) => sum + r.stars,
    0
  );

  const stats = computeStatsSummary(
    dailySolves,
    archiveSolves,
    practiceSolvesCount,
    getTodayUtc(),
    levelsCompletedCount
  );

  const maxChartTime = Math.max(
    60,
    ...stats.last14Days.map((d) => d.bestTimeSeconds ?? 0)
  );

  const handleExport = () => {
    const json = exportProgressJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daily-path-backup-${getTodayUtc()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup file downloaded.', 'success');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = importProgressJson(String(reader.result ?? ''));
      if (!result.ok) {
        setImportError(result.error ?? 'Could not import file.');
      } else {
        setImportError(null);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleToggleReminder = async () => {
    if (settings.reminderEnabled) {
      updateSettings({ reminderEnabled: false });
      showToast('Daily reminder turned off.', 'info');
      return;
    }

    if (typeof Notification === 'undefined') {
      showToast('Browser notifications are not supported on this device.', 'warning');
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      updateSettings({ reminderEnabled: true });
      new Notification('Daily Path Reminder Set', {
        body: 'We will remind you when a fresh daily puzzle is waiting.',
        icon: '/pwa-192x192.png',
      });
      showToast('Daily reminder enabled!', 'success');
    } else {
      showToast('Notification permission was declined.', 'warning');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          Your Statistics
        </h1>
        <p className="text-sm text-[#555E6B] dark:text-[#9AA5B5] mt-1">
          Stored locally on this device. Streak freezes unlock automatically every 7 consecutive days.
        </p>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-4">
          <div className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">Games Solved</div>
          <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums mt-1">
            {stats.totalGamesSolved}
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-xs text-[#555E6B] dark:text-[#9AA5B5] flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-[#D97706]" />
            Current Streak
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums mt-1">
            {stats.streak.currentStreak}d
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">Best Streak</div>
          <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums mt-1">
            {stats.streak.bestStreak}d
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-xs text-[#555E6B] dark:text-[#9AA5B5] flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488]" />
            Streak Freezes
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums mt-1">
            {stats.streak.freezesAvailable}
          </div>
          <div className="text-[11px] text-[#555E6B] dark:text-[#9AA5B5] mt-0.5 tabular-nums">
            {stats.streak.freezesUsed} used total
          </div>
        </Card>
      </div>

      {/* 100-Level Campaign Progress */}
      <Card className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#2B4C7E] dark:text-[#6C9BFF]" />
              100-Level Campaign
            </h2>
            <p className="text-xs text-[#555E6B] dark:text-[#9AA5B5] mt-0.5 tabular-nums">
              {levelsCompletedCount} / {TOTAL_LEVELS} solved · Unlocked up to Level {highestUnlockedLevel}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1 text-sm font-semibold tabular-nums">
              <Star className="w-4 h-4 fill-[#D97706] text-[#D97706]" />
              {totalLevelStars} / {TOTAL_LEVELS * 3}
            </span>
            <Link
              to="/levels"
              className="text-sm font-semibold text-[#2B4C7E] dark:text-[#6C9BFF] hover:underline whitespace-nowrap"
            >
              Open Levels
            </Link>
          </div>
        </div>
        <ProgressBar
          value={levelsCompletedCount}
          max={TOTAL_LEVELS}
          label={`${levelsCompletedCount} of ${TOTAL_LEVELS} campaign levels solved`}
        />
      </Card>

      {/* Tier Breakdown */}
      <Card className="p-5">
        <h2 className="text-lg font-bold tracking-tight mb-4">
          Times by Difficulty
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {(['easy', 'medium', 'hard'] as Tier[]).map((tier) => {
            const best = stats.bestTimeByTier[tier];
            const avg = stats.averageTimeByTier[tier];
            return (
              <div
                key={tier}
                className="p-4 rounded-xl bg-[#F7F6F2] dark:bg-[#13171D] border border-[#E6E3DA] dark:border-[#252C37]"
              >
                <div className="font-semibold text-sm">{TIER_CONFIGS[tier].label}</div>
                <div className="mt-3 flex items-baseline justify-between text-sm">
                  <span className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">Best</span>
                  <span className="font-mono font-bold tabular-nums">
                    {best !== null ? formatTimeMmSs(best) : '—'}
                  </span>
                </div>
                <div className="mt-1 flex items-baseline justify-between text-sm">
                  <span className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">Average</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {avg !== null ? formatTimeMmSs(avg) : '—'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-4 pt-4 border-t border-[#ECE9E0] dark:border-[#2A313C] flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-[#555E6B] dark:text-[#9AA5B5]">
            Hint Usage Rate (puzzles solved using 1+ hint)
          </span>
          <span className="font-mono font-semibold tabular-nums">{stats.hintUsageRate}%</span>
        </div>
      </Card>

      {/* Last 14 Days Solve Time Chart */}
      <Card className="p-5">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="text-lg font-bold tracking-tight">
            Last 14 Days · Fastest Daily Time
          </h2>
          <span className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">
            Seconds (lower is faster)
          </span>
        </div>
        <div
          className="h-44 flex items-end gap-1.5 sm:gap-2 pt-6 pb-2 border-b border-[#ECE9E0] dark:border-[#2A313C]"
          role="img"
          aria-label="Bar chart of fastest daily solve times over the last 14 days"
        >
          {stats.last14Days.map((day) => {
            const pct =
              day.bestTimeSeconds !== null
                ? Math.max(12, Math.round((day.bestTimeSeconds / maxChartTime) * 100))
                : 6;
            const label = day.date.slice(5);
            return (
              <div
                key={day.date}
                className="flex-1 flex flex-col items-center justify-end h-full gap-1.5"
                title={
                  day.bestTimeSeconds !== null
                    ? `${day.date}: ${formatTimeMmSs(day.bestTimeSeconds)} (${day.tiersSolved} tiers)`
                    : `${day.date}: Not played`
                }
              >
                <div className="w-full flex-1 flex items-end">
                  <div
                    className={`w-full rounded-t-md transition-all ${
                      day.bestTimeSeconds !== null
                        ? 'bg-[#2B4C7E] dark:bg-[#4F7AC2]'
                        : 'bg-[#ECE9E0] dark:bg-[#252C37]'
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="text-[10px] font-mono tabular-nums text-[#555E6B] dark:text-[#9AA5B5]">
                  {label.slice(3)}
                </span>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Daily Reminder & Backup Export / Import */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-base font-bold">Daily Reminder</h2>
            <p className="text-sm text-[#555E6B] dark:text-[#9AA5B5] mt-1">
              Get a gentle browser notification when you open your browser on a new puzzle day. We only ask for permission when you tap below.
            </p>
          </div>
          <div>
            <Button
              variant={settings.reminderEnabled ? 'secondary' : 'primary'}
              onClick={handleToggleReminder}
            >
              <Bell className="w-4 h-4" />
              {settings.reminderEnabled ? 'Reminder Enabled (Turn Off)' : 'Remind me tomorrow'}
            </Button>
          </div>
        </Card>

        <Card className="p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-base font-bold">Export / Import Progress</h2>
            <p className="text-sm text-[#555E6B] dark:text-[#9AA5B5] mt-1">
              Move your streak, stats, and history to another browser or device using a JSON backup file — no account needed.
            </p>
            {importError && (
              <p className="text-xs font-medium text-[#DC2626] mt-2">{importError}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="secondary" onClick={handleExport}>
              <Download className="w-4 h-4" />
              Export JSON
            </Button>
            <Button
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="w-4 h-4" />
              Import JSON
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleImportFile}
            />
          </div>
        </Card>
      </div>
    </div>
  );
}
