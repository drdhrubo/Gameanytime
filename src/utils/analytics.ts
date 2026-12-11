/**
 * Privacy-friendly analytics wrapper and local A/B flag assignment.
 *
 * Funnel metrics tracked from these events:
 * - visit_to_puzzle_start: page_view('/') -> puzzle_start
 * - puzzle_start_to_puzzle_complete: puzzle_start -> puzzle_complete
 * - complete_to_share: puzzle_complete -> share_complete
 * - day_1_return: returning visit with puzzle_start on UTC day D+1
 * - day_7_return: returning visit with puzzle_start on UTC day D+7
 */

export type AnalyticsEventName =
  | 'page_view'
  | 'tutorial_start'
  | 'tutorial_complete'
  | 'puzzle_start'
  | 'puzzle_complete'
  | 'share_click'
  | 'share_complete'
  | 'archive_open'
  | 'streak_milestone'
  | 'rating_submit';

export type AnalyticsProps = Record<string, string | number | boolean | undefined>;

const CONSENT_STORAGE_KEY = 'dpc_analytics_consent';
const AB_STORAGE_KEY = 'dpc_ab_flags_v1';

export type ConsentChoice = 'accepted' | 'rejected' | 'unset';

export function getAnalyticsConsent(): ConsentChoice {
  if (typeof window === 'undefined') return 'unset';
  try {
    const val = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (val === 'accepted' || val === 'rejected') return val;
    return 'unset';
  } catch {
    return 'unset';
  }
}

export function setAnalyticsConsent(choice: 'accepted' | 'rejected'): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, choice);
  } catch {
    // Ignore storage errors
  }
}

export function trackEvent(name: AnalyticsEventName, props: AnalyticsProps = {}): void {
  // Never emit tracking if user explicitly rejected analytics
  if (getAnalyticsConsent() === 'rejected') return;

  if (import.meta.env.DEV) {
    // Privacy-friendly dev console telemetry with zero personal data
    console.debug(`[analytics] ${name}`, props);
  }
}

export interface ExperimentAssignments {
  heroCtaCopy: 'play_today' | 'start_number';
  streakVisibility: 'always' | 'after_first_solve';
}

export function getExperimentFlags(): ExperimentAssignments {
  const defaults: ExperimentAssignments = {
    heroCtaCopy: 'play_today',
    streakVisibility: 'always',
  };
  if (typeof window === 'undefined') return defaults;

  try {
    const existing = localStorage.getItem(AB_STORAGE_KEY);
    if (existing) {
      return { ...defaults, ...JSON.parse(existing) };
    }
    const assigned: ExperimentAssignments = {
      heroCtaCopy: Math.random() < 0.5 ? 'play_today' : 'start_number',
      streakVisibility: Math.random() < 0.5 ? 'always' : 'after_first_solve',
    };
    localStorage.setItem(AB_STORAGE_KEY, JSON.stringify(assigned));
    return assigned;
  } catch {
    return defaults;
  }
}
