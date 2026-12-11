export const haptics = {
  checkpoint(enabled: boolean) {
    if (!enabled || typeof navigator === 'undefined' || !navigator.vibrate) return;
    try {
      navigator.vibrate(12);
    } catch {
      // Ignore on unsupported platforms
    }
  },

  invalid(enabled: boolean) {
    if (!enabled || typeof navigator === 'undefined' || !navigator.vibrate) return;
    try {
      navigator.vibrate([16, 24, 16]);
    } catch {
      // Ignore
    }
  },

  win(enabled: boolean) {
    if (!enabled || typeof navigator === 'undefined' || !navigator.vibrate) return;
    try {
      navigator.vibrate([20, 35, 35]);
    } catch {
      // Ignore
    }
  },
};
