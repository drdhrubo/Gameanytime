import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Share2 } from 'lucide-react';
import { calculateStreaks } from '../game/retention';
import { buildShareText, renderShareCardToDataUrl } from '../game/share';
import { Puzzle } from '../game/types';
import { useGameStore } from '../store/useGameStore';
import { trackEvent } from '../utils/analytics';
import { Button, Modal } from './ui/Primitives';

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  puzzle: Puzzle;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  open,
  onClose,
  puzzle,
}) => {
  const { path, elapsedSeconds, hintsUsed, dailySolves, showToast } =
    useGameStore();
  const [copied, setCopied] = useState(false);

  const streak = calculateStreaks(dailySolves).currentStreak;

  const shareText = useMemo(
    () =>
      buildShareText({
        puzzle,
        timeSeconds: elapsedSeconds,
        hintsUsed,
        streak,
        playerPath: path,
        siteUrl: typeof window !== 'undefined' ? window.location.origin : '',
      }),
    [puzzle, elapsedSeconds, hintsUsed, streak, path]
  );

  const cardPreviewUrl = useMemo(() => {
    if (!open) return null;
    return renderShareCardToDataUrl({
      puzzle,
      timeSeconds: elapsedSeconds,
      hintsUsed,
      streak,
      playerPath: path,
    });
  }, [open, puzzle, elapsedSeconds, hintsUsed, streak, path]);

  const handleCopy = async () => {
    trackEvent('share_click', { method: 'clipboard', tier: puzzle.tier });
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      trackEvent('share_complete', { method: 'clipboard', tier: puzzle.tier });
      showToast('Copied!', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Unable to copy automatically. Select the text below.', 'warning');
    }
  };

  const handleNativeShare = async () => {
    trackEvent('share_click', { method: 'native', tier: puzzle.tier });
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Daily Puzzle Challenge #${puzzle.puzzleNumber}`,
          text: shareText,
        });
        trackEvent('share_complete', { method: 'native', tier: puzzle.tier });
        return;
      } catch {
        // Fallback to copy if cancelled or unsupported
      }
    }
    await handleCopy();
  };

  const handleDownloadImage = () => {
    if (!cardPreviewUrl) return;
    const a = document.createElement('a');
    a.href = cardPreviewUrl;
    a.download = `daily-path-${puzzle.puzzleNumber}-${puzzle.tier}.png`;
    a.click();
    trackEvent('share_complete', { method: 'image_download', tier: puzzle.tier });
  };

  return (
    <Modal open={open} onClose={onClose} title="Share Your Result">
      <div className="space-y-4">
        <p className="text-sm text-[#555E6B] dark:text-[#9AA5B5]">
          Spoiler-free summary — safe to paste in group chats without giving away the path.
        </p>

        <pre className="p-4 rounded-xl bg-[#F7F6F2] dark:bg-[#111418] border border-[#E6E3DA] dark:border-[#2A313C] font-mono text-xs sm:text-sm whitespace-pre-wrap leading-relaxed">
          {shareText}
        </pre>

        {cardPreviewUrl && (
          <div className="rounded-xl overflow-hidden border border-[#E6E3DA] dark:border-[#2A313C]">
            <img
              src={cardPreviewUrl}
              alt={`Share card preview for Daily Path #${puzzle.puzzleNumber}`}
              className="w-full h-auto block"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          <Button variant="primary" onClick={handleCopy} className="flex-1">
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied!' : 'Copy result'}
          </Button>
          <Button variant="secondary" onClick={handleNativeShare}>
            <Share2 className="w-4 h-4" />
            Share
          </Button>
          {cardPreviewUrl && (
            <Button variant="secondary" onClick={handleDownloadImage}>
              <Download className="w-4 h-4" />
              Save Image
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
};
