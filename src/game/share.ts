import { formatTimeMmSs } from './dates';
import { Path, Puzzle, TIER_CONFIGS } from './types';

/**
 * Produces a spoiler-free emoji grid summarizing row turn/flow density
 * without exposing the exact solution order or path segments.
 */
export function buildSpoilerFreeEmojiGrid(puzzle: Puzzle, playerPath: Path): string {
  const { size, checkpoints } = puzzle;
  const cpMap = new Set(checkpoints.map((c) => `${c.row},${c.col}`));
  const dirRows: string[] = [];

  // Map each row by dominant direction transitions (purely coarse summary)
  const pathIndex = new Map<string, number>();
  playerPath.forEach((cell, idx) => {
    pathIndex.set(`${cell.row},${cell.col}`, idx);
  });

  for (let r = 0; r < size; r++) {
    let rowStr = '';
    for (let c = 0; c < size; c++) {
      const key = `${r},${c}`;
      if (cpMap.has(key)) {
        rowStr += '🟦';
      } else {
        const idx = pathIndex.get(key) ?? 0;
        const prev = idx > 0 ? playerPath[idx - 1] : null;
        const next = idx < playerPath.length - 1 ? playerPath[idx + 1] : null;
        const isTurn =
          prev &&
          next &&
          prev.row !== next.row &&
          prev.col !== next.col;
        rowStr += isTurn ? '🟨' : '⬜';
      }
    }
    dirRows.push(rowStr);
  }

  return dirRows.join('\n');
}

export function buildShareText(params: {
  puzzle: Puzzle;
  timeSeconds: number;
  hintsUsed: number;
  streak: number;
  playerPath: Path;
  siteUrl: string;
}): string {
  const { puzzle, timeSeconds, hintsUsed, streak, playerPath, siteUrl } = params;
  const tierLabel = TIER_CONFIGS[puzzle.tier].label;
  const hintLabel = hintsUsed === 1 ? '1 hint' : `${hintsUsed} hints`;
  const grid = buildSpoilerFreeEmojiGrid(puzzle, playerPath);
  const puzzleTag = puzzle.puzzleNumber >= 1 ? `#${puzzle.puzzleNumber}` : puzzle.date;

  return [
    `Daily Puzzle Challenge ${puzzleTag} (${tierLabel})`,
    `Time ${formatTimeMmSs(timeSeconds)}, ${hintLabel}`,
    `Streak ${streak}`,
    grid,
    siteUrl,
  ].join('\n');
}

/**
 * Renders a 1200x630 OpenGraph-ready share card PNG data URL using Canvas 2D.
 */
export function renderShareCardToDataUrl(params: {
  puzzle: Puzzle;
  timeSeconds: number;
  hintsUsed: number;
  streak: number;
  playerPath: Path;
}): string | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const { puzzle, timeSeconds, hintsUsed, streak, playerPath } = params;

  // Background
  ctx.fillStyle = '#F7F6F2';
  ctx.fillRect(0, 0, 1200, 630);

  // Subtle border frame
  ctx.strokeStyle = '#E2E0D8';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, 1144, 574);

  // Left side typography
  ctx.fillStyle = '#2B4C7E';
  ctx.font = '700 28px Outfit, sans-serif';
  ctx.fillText('DAILY PUZZLE CHALLENGE', 76, 108);

  ctx.fillStyle = '#171A1F';
  ctx.font = '700 64px Outfit, sans-serif';
  const titleTag = puzzle.puzzleNumber >= 1 ? `#${puzzle.puzzleNumber}` : puzzle.date;
  ctx.fillText(`Daily Path ${titleTag}`, 76, 192);

  ctx.fillStyle = '#555E6B';
  ctx.font = '600 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${TIER_CONFIGS[puzzle.tier].label} · ${puzzle.size}×${puzzle.size} Grid`, 76, 248);

  // Metrics blocks
  const drawStat = (label: string, value: string, x: number, y: number) => {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(x, y, 180, 130, 16);
    ctx.fill();
    ctx.strokeStyle = '#E2E0D8';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(label, x + 22, y + 42);

    ctx.fillStyle = '#171A1F';
    ctx.font = '700 44px "JetBrains Mono", monospace';
    ctx.fillText(value, x + 22, y + 100);
  };

  drawStat('TIME', formatTimeMmSs(timeSeconds), 76, 310);
  drawStat('HINTS', String(hintsUsed), 276, 310);
  drawStat('STREAK', `${streak}d`, 476, 310);

  ctx.fillStyle = '#64748B';
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Play today’s puzzle free · No login required', 76, 540);

  // Right side: stylized board silhouette (spoiler-free checkpoint positions + abstract blocks)
  const boardSize = 390;
  const bx = 720;
  const by = 120;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(bx, by, boardSize, boardSize, 24);
  ctx.fill();
  ctx.strokeStyle = '#D5D2C8';
  ctx.lineWidth = 3;
  ctx.stroke();

  const pad = 28;
  const inner = boardSize - pad * 2;
  const cellPx = inner / puzzle.size;
  const cpSet = new Set(puzzle.checkpoints.map((c) => `${c.row},${c.col}`));
  const pathLookup = new Map(playerPath.map((c, i) => [`${c.row},${c.col}`, i]));

  for (let r = 0; r < puzzle.size; r++) {
    for (let c = 0; c < puzzle.size; c++) {
      const cx = bx + pad + c * cellPx;
      const cy = by + pad + r * cellPx;
      const isCp = cpSet.has(`${r},${c}`);
      const pIdx = pathLookup.get(`${r},${c}`) ?? 0;
      const ratio = pIdx / Math.max(1, puzzle.size * puzzle.size - 1);

      ctx.fillStyle = isCp
        ? '#2B4C7E'
        : `rgba(43, 76, 126, ${(0.14 + ratio * 0.28).toFixed(2)})`;
      ctx.beginPath();
      ctx.roundRect(cx + 4, cy + 4, cellPx - 8, cellPx - 8, 8);
      ctx.fill();
    }
  }

  return canvas.toDataURL('image/png');
}
