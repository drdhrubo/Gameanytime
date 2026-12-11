import { useEffect } from 'react';
import { useGameStore } from '../store/useGameStore';

/**
 * Advances the puzzle timer every second while status === 'playing'
 * and pauses automatically when the document tab is hidden.
 */
export function usePageVisibilityTimer() {
  const status = useGameStore((s) => s.status);
  const tickTimer = useGameStore((s) => s.tickTimer);
  const syncDayRollover = useGameStore((s) => s.syncDayRollover);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncDayRollover();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [syncDayRollover]);

  useEffect(() => {
    if (status !== 'playing') return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        tickTimer();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [status, tickTimer]);
}
