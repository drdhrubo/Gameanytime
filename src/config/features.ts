export interface FeatureFlags {
  /**
   * Monetization scaffolding flag (default OFF).
   * When false, zero ad slots or rewarded-video prompts are rendered.
   */
  monetization: boolean;
  /**
   * Optional compact consent banner flag (default OFF when no tracking/ads active).
   */
  consentBanner: boolean;
}

export const FEATURES: FeatureFlags = {
  monetization: false,
  consentBanner: false,
};

export const APP_VERSION = '1.0.0';
export const BUILD_UPDATED_DATE = '2026-12-11';
