import React, { useEffect, useRef, useState } from 'react';
import { Award, Bell, CircleDollarSign, Download, Flame, Layers, ShieldCheck, Upload } from 'lucide-react';
import { formatTimeMmSs, getTodayUtc } from '../game/dates';
import { REWARD_MILESTONES, TOTAL_LEVELS, calculateEarnedMoneySummary } from '../game/levels';
import { computeStatsSummary } from '../game/retention';
import { useGameStore } from '../store/useGameStore';
import { trackEvent } from '../utils/analytics';
import { Link } from '../utils/router';
import { Button, Card, ProgressBar } from '../components/ui/Primitives';

export default function StatsPage() {
  const {
    dailySolves,
    archiveSolves,
    levelSolves,
    cryptoWithdrawals,
    totalLevelsCompleted,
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

  const levelsCompletedCount = Math.max(
    totalLevelsCompleted,
    Object.keys(levelSolves).length
  );
  const moneySummary = calculateEarnedMoneySummary(
    levelsCompletedCount,
    cryptoWithdrawals
  );
  const nextMilestone =
    REWARD_MILESTONES.find((m) => levelsCompletedCount < m.levelsRequired) ??
    REWARD_MILESTONES[REWARD_MILESTONES.length - 1];

  const stats = computeStatsSummary(
    dailySolves,
    archiveSolves,
    practiceSolvesCount,
    getTodayUtc(),
    levelsCompletedCount
  );

  const hardSolvedCount =
    Object.values(dailySolves).filter((d) => Boolean(d.hard)).length +
    Object.values(archiveSolves).filter((d) => Boolean(d.hard)).length;
  const hardBest = stats.bestTimeByTier.hard;
  const hardAvg = stats.averageTimeByTier.hard;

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
        body: 'We will remind you when a fresh daily Hard puzzle is waiting.',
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
          Hard-only mode across Daily, Archive, and the 100M Campaign. Streak freezes unlock every 7 consecutive days.
        </p>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-4">
          <div className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">Total Solved</div>
          <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums mt-1">
            {stats.totalGamesSolved.toLocaleString()}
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

      {/* 100-Million-Level Campaign Progress */}
      <Card className="p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#2B4C7E] dark:text-[#6C9BFF]" />
              100-Million-Level Hard Campaign
            </h2>
            <p className="text-xs text-[#555E6B] dark:text-[#9AA5B5] mt-0.5 tabular-nums">
              {levelsCompletedCount.toLocaleString()} / {TOTAL_LEVELS.toLocaleString()} solved · Unlocked up to Level {highestUnlockedLevel.toLocaleString()}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <span
              data-testid="stats-total-won"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488]/10 dark:bg-[#2DD4BF]/12 border border-[#0D9488]/25 dark:border-[#2DD4BF]/30 px-2.5 py-1 text-sm font-bold tabular-nums text-[#0D9488] dark:text-[#2DD4BF] whitespace-nowrap"
            >
              <CircleDollarSign className="w-4 h-4 shrink-0" />
              Total Won: ${moneySummary.totalEarnedUsd.toLocaleString()}
            </span>
            <Link
              to="/levels"
              className="text-sm font-semibold text-[#2B4C7E] dark:text-[#6C9BFF] hover:underline whitespace-nowrap"
            >
              Levels &amp; Withdraw
            </Link>
          </div>
        </div>
        <ProgressBar
          value={levelsCompletedCount}
          max={TOTAL_LEVELS}
          label={`${levelsCompletedCount.toLocaleString()} of ${TOTAL_LEVELS.toLocaleString()} campaign levels solved`}
        />
        <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-[#555E6B] dark:text-[#9AA5B5] tabular-nums">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#171A1F] dark:text-[#F1F3F6]">
            <Award className="w-4 h-4 text-[#D97706]" />
            Next Reward Milestone: {nextMilestone.label} at {nextMilestone.levelsRequired.toLocaleString()} levels
          </span>
          <span>
            {Math.max(0, nextMilestone.levelsRequired - levelsCompletedCount).toLocaleString()} remaining
          </span>
        </div>
      </Card>

      {/* Hard Mode Performance Breakdown */}
      <Card className="p-5">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 className="text-lg font-bold tracking-tight">
            Hard Mode Performance (7×7 Daily &amp; Archive)
          </h2>
          <span className="text-xs font-semibold text-[#2B4C7E] dark:text-[#6C9BFF]">
            Hard Only
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-4 rounded-xl bg-[#F7F6F2] dark:bg-[#13171D] border border-[#E6E3DA] dark:border-[#252C37]">
            <div className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">Hard Solved</div>
            <div className="font-mono text-xl font-bold tabular-nums mt-1">
              {hardSolvedCount}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[#F7F6F2] dark:bg-[#13171D] border border-[#E6E3DA] dark:border-[#252C37]">
            <div className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">Best Time</div>
            <div className="font-mono text-xl font-bold tabular-nums mt-1">
              {hardBest !== null ? formatTimeMmSs(hardBest) : '—'}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[#F7F6F2] dark:bg-[#13171D] border border-[#E6E3DA] dark:border-[#252C37]">
            <div className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">Average Time</div>
            <div className="font-mono text-xl font-bold tabular-nums mt-1">
              {hardAvg !== null ? formatTimeMmSs(hardAvg) : '—'}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[#F7F6F2] dark:bg-[#13171D] border border-[#E6E3DA] dark:border-[#252C37]">
            <div className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">Hint Usage</div>
            <div className="font-mono text-xl font-bold tabular-nums mt-1">
              {stats.hintUsageRate}%
            </div>
          </div>
        </div>
      </Card>

      {/* Last 14 Days Solve Time Chart */}
      <Card className="p-5">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="text-lg font-bold tracking-tight">
            Last 14 Days · Daily Solve Time
          </h2>
          <span className="text-xs text-[#555E6B] dark:text-[#9AA5B5]">
            Seconds (lower is faster)
          </span>
        </div>
        <div
          className="h-44 flex items-end gap-1.5 sm:gap-2 pt-6 pb-2 border-b border-[#ECE9E0] dark:border-[#2A313C]"
          role="img"
          aria-label="Bar chart of daily solve times over the last 14 days"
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
                    ? `${day.date}: ${formatTimeMmSs(day.bestTimeSeconds)} (Hard)`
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
              Sign in with Google for automatic cloud sync, or export a JSON backup file to move progress between browsers.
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
