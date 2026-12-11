import { LAUNCH_DATE_UTC } from './types';

const MS_PER_DAY = 86_400_000;

export function formatUtcDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseUtcDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
}

export function getTodayUtc(now: Date = new Date()): string {
  return formatUtcDate(now);
}

export function addDaysUtc(dateStr: string, deltaDays: number): string {
  const dt = parseUtcDate(dateStr);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return formatUtcDate(dt);
}

export function diffDaysUtc(fromDateStr: string, toDateStr: string): number {
  const a = parseUtcDate(fromDateStr).getTime();
  const b = parseUtcDate(toDateStr).getTime();
  return Math.round((b - a) / MS_PER_DAY);
}

/**
 * Puzzle #1 = 2026-12-12, then +1 per day.
 */
export function getPuzzleNumber(dateStr: string): number {
  return diffDaysUtc(LAUNCH_DATE_UTC, dateStr) + 1;
}

export function formatPuzzleLabel(dateStr: string): string {
  const num = getPuzzleNumber(dateStr);
  if (num >= 1) return `#${num}`;
  return formatDisplayDate(dateStr).replace(/, \d{4}$/, '');
}

export function formatPuzzleHeading(dateStr: string): string {
  const num = getPuzzleNumber(dateStr);
  if (num >= 1) return `Puzzle #${num}`;
  return `Daily · ${formatDisplayDate(dateStr).replace(/, \d{4}$/, '')}`;
}

export function formatDisplayDate(dateStr: string): string {
  const dt = parseUtcDate(dateStr);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function getMsUntilNextUtcMidnight(now: Date = new Date()): number {
  const nextMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0,
    0
  );
  return Math.max(0, nextMidnight - now.getTime());
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export function formatTimeMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = String(Math.floor(safe / 60)).padStart(2, '0');
  const s = String(safe % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function getLocalNextResetTime(now: Date = new Date()): string {
  const nextMidnight = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0)
  );
  return nextMidnight.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function getRecentDates(count: number, endDateStr: string = getTodayUtc()): string[] {
  const dates: string[] = [];
  for (let i = 0; i < count; i++) {
    dates.push(addDaysUtc(endDateStr, -i));
  }
  return dates;
}
