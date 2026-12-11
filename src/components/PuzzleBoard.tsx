import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cellsEqual, isAdjacent } from '../game/engine';
import { Cell, Path, Puzzle } from '../game/types';

interface PuzzleBoardProps {
  puzzle: Puzzle;
  path: Path;
  hintPreview?: Path;
  won?: boolean;
  shakeTick?: number;
  colorBlindMode?: boolean;
  reducedMotion?: boolean;
  announcement?: string;
  onCellInteract: (cell: Cell) => void;
  onStepDirection: (dr: number, dc: number) => void;
  onUndo: () => void;
  onReset: () => void;
  onHint?: () => void;
  maxWidthPx?: number;
}

export const PuzzleBoard: React.FC<PuzzleBoardProps> = ({
  puzzle,
  path,
  hintPreview = [],
  won = false,
  shakeTick = 0,
  colorBlindMode = false,
  reducedMotion = false,
  announcement = '',
  onCellInteract,
  onStepDirection,
  onUndo,
  onReset,
  onHint,
  maxWidthPx = 460,
}) => {
  const gridRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const lastPointerCellRef = useRef<Cell | null>(null);
  const [shaking, setShaking] = useState(false);

  useEffect(() => {
    if (shakeTick === 0 || reducedMotion) return;
    setShaking(true);
    const id = window.setTimeout(() => setShaking(false), 300);
    return () => window.clearTimeout(id);
  }, [shakeTick, reducedMotion]);

  const checkpointMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const cp of puzzle.checkpoints) {
      map.set(`${cp.row},${cp.col}`, cp.num);
    }
    return map;
  }, [puzzle.checkpoints]);

  const pathIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    path.forEach((c, idx) => map.set(`${c.row},${c.col}`, idx));
    return map;
  }, [path]);

  const hintSet = useMemo(() => {
    return new Set(hintPreview.map((c) => `${c.row},${c.col}`));
  }, [hintPreview]);

  const nextTargetCpNum = useMemo(() => {
    if (won) return null;
    let highest = 0;
    for (const c of path) {
      const cp = checkpointMap.get(`${c.row},${c.col}`);
      if (cp !== undefined && cp > highest) {
        highest = cp;
      }
    }
    return Math.min(puzzle.checkpoints.length, highest + 1);
  }, [won, path, checkpointMap, puzzle.checkpoints.length]);

  const getCellFromPointer = useCallback(
    (clientX: number, clientY: number): Cell | null => {
      const el = gridRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return null;
      }
      const col = Math.min(
        puzzle.size - 1,
        Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * puzzle.size))
      );
      const row = Math.min(
        puzzle.size - 1,
        Math.max(0, Math.floor(((clientY - rect.top) / rect.height) * puzzle.size))
      );
      return { row, col };
    },
    [puzzle.size]
  );

  /**
   * Handles rapid drags by stepping orthogonally toward the target cell
   * when a fast swipe skips 1-2 intermediate cells.
   */
  const processDraggedCell = useCallback(
    (target: Cell) => {
      const prev = lastPointerCellRef.current;
      if (prev && cellsEqual(prev, target)) return;

      const head = path[path.length - 1];
      if (!head || isAdjacent(head, target) || (path.length >= 2 && cellsEqual(path[path.length - 2], target))) {
        lastPointerCellRef.current = target;
        onCellInteract(target);
        return;
      }

      const manhattan = Math.abs(target.row - head.row) + Math.abs(target.col - head.col);
      if (manhattan > 1 && manhattan <= 3) {
        // Attempt orthogonal step toward target along dominant axis
        const dr = target.row === head.row ? 0 : Math.sign(target.row - head.row);
        const dc = target.col === head.col ? 0 : Math.sign(target.col - head.col);
        const candidates: Cell[] = [];
        if (Math.abs(target.row - head.row) >= Math.abs(target.col - head.col)) {
          if (dr !== 0) candidates.push({ row: head.row + dr, col: head.col });
          if (dc !== 0) candidates.push({ row: head.row, col: head.col + dc });
        } else {
          if (dc !== 0) candidates.push({ row: head.row, col: head.col + dc });
          if (dr !== 0) candidates.push({ row: head.row + dr, col: head.col });
        }
        const chosen = candidates.find((c) => !pathIndexMap.has(`${c.row},${c.col}`));
        if (chosen) {
          lastPointerCellRef.current = chosen;
          onCellInteract(chosen);
          return;
        }
      }

      lastPointerCellRef.current = target;
      onCellInteract(target);
    },
    [onCellInteract, path, pathIndexMap]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (won) return;
    const cell = getCellFromPointer(e.clientX, e.clientY);
    if (!cell) return;
    draggingRef.current = true;
    lastPointerCellRef.current = cell;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    onCellInteract(cell);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || won) return;
    const cell = getCellFromPointer(e.clientX, e.clientY);
    if (!cell) return;
    processDraggedCell(cell);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
    lastPointerCellRef.current = null;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      onStepDirection(-1, 0);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      onStepDirection(1, 0);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onStepDirection(0, -1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      onStepDirection(0, 1);
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      onUndo();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onReset();
    } else if ((e.key === 'h' || e.key === 'H') && onHint) {
      e.preventDefault();
      onHint();
    }
  };

  // Build SVG polyline points in 0..100 normalized space
  const svgPathPoints = useMemo(() => {
    if (path.length === 0) return '';
    return path
      .map((cell) => {
        const x = ((cell.col + 0.5) / puzzle.size) * 100;
        const y = ((cell.row + 0.5) / puzzle.size) * 100;
        return `${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(' ');
  }, [path, puzzle.size]);

  const headCell = path.length > 0 ? path[path.length - 1] : null;
  const strokeWidth = puzzle.size <= 3 ? 11 : puzzle.size <= 5 ? 7.4 : puzzle.size === 6 ? 6.2 : 5.4;

  const gradColors = colorBlindMode
    ? ['#0072B2', '#009E73', '#E69F00'] // Okabe-Ito high contrast
    : ['#2B4C7E', '#0D9488', '#D97706'];

  const totalCheckpoints = puzzle.checkpoints.length;

  return (
    <div className="w-full mx-auto select-none" style={{ maxWidth: `${maxWidthPx}px` }}>
      <div
        ref={gridRef}
        data-testid="puzzle-board"
        tabIndex={0}
        role="application"
        aria-label={`Daily Path ${puzzle.size} by ${puzzle.size} puzzle grid. ${path.length} of ${
          puzzle.size * puzzle.size
        } cells filled. Use arrow keys to draw, Backspace to undo, Escape to reset.`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        className={`relative aspect-square w-full rounded-2xl p-2 sm:p-2.5 bg-white dark:bg-[#1A1F26] border-2 touch-none outline-none transition-all duration-150 focus-visible:ring-4 focus-visible:ring-[#2B4C7E]/30 dark:focus-visible:ring-[#6C9BFF]/30 ${
          won
            ? 'border-[#0D9488] dark:border-[#2DD4BF] shadow-[0_0_0_4px_rgba(13,148,136,0.12)] dark:shadow-[0_0_0_4px_rgba(45,212,191,0.12)]'
            : 'border-[#DEDBD2] dark:border-[#2D3542] shadow-xs'
        } ${shaking ? 'animate-shake' : ''}`}
      >
        {/* Grid cells */}
        <div
          className="grid w-full h-full gap-1 sm:gap-1.5 relative z-10"
          style={{
            gridTemplateColumns: `repeat(${puzzle.size}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${puzzle.size}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: puzzle.size * puzzle.size }).map((_, idx) => {
            const row = Math.floor(idx / puzzle.size);
            const col = idx % puzzle.size;
            const key = `${row},${col}`;
            const cpNum = checkpointMap.get(key);
            const pIdx = pathIndexMap.get(key);
            const isVisited = pIdx !== undefined;
            const isHead = headCell?.row === row && headCell?.col === col;
            const isHint = hintSet.has(key);
            const isStart = cpNum === 1;
            const isFinal = cpNum === totalCheckpoints;
            const isNextTarget = cpNum !== undefined && cpNum === nextTargetCpNum && !isVisited;

            return (
              <div
                key={key}
                data-cell={`${row}-${col}`}
                data-visited={isVisited ? 'true' : 'false'}
                className={`relative flex items-center justify-center rounded-lg sm:rounded-xl border transition-colors duration-150 ${
                  won && isVisited
                    ? 'bg-[#0D9488]/10 border-[#0D9488]/30 dark:bg-[#2DD4BF]/12 dark:border-[#2DD4BF]/30'
                    : isVisited
                      ? 'bg-[#2B4C7E]/10 border-[#2B4C7E]/25 dark:bg-[#4F7AC2]/18 dark:border-[#6C9BFF]/30'
                      : isHint
                        ? 'bg-[#D97706]/15 border-[#D97706] border-dashed dark:bg-[#FBBF24]/15 dark:border-[#FBBF24]'
                        : 'bg-[#F7F6F2] border-[#E6E3DA] hover:border-[#2B4C7E]/45 dark:bg-[#13171D] dark:border-[#252C37] dark:hover:border-[#6C9BFF]/45'
                }`}
              >
                {cpNum !== undefined && (
                  <span
                    className={`relative z-20 flex items-center justify-center font-display font-bold tabular-nums transition-transform duration-150 ${
                      puzzle.size >= 7
                        ? 'w-7 h-7 sm:w-8 sm:h-8 text-xs sm:text-sm'
                        : 'w-8 h-8 sm:w-10 sm:h-10 text-sm sm:text-base'
                    } ${
                      colorBlindMode && isStart
                        ? 'rounded-lg'
                        : colorBlindMode && isFinal
                          ? 'rounded-full ring-2 ring-offset-2 ring-[#D97706] dark:ring-offset-[#1A1F26]'
                          : 'rounded-full'
                    } ${
                      isVisited
                        ? won
                          ? 'bg-[#0D9488] text-white dark:bg-[#2DD4BF] dark:text-[#0F1419] shadow-sm scale-105'
                          : 'bg-[#2B4C7E] text-white dark:bg-[#4F7AC2] shadow-sm scale-105'
                        : isNextTarget
                          ? 'bg-white text-[#171A1F] border-2 border-[#D97706] ring-2 ring-[#D97706]/30 ring-offset-1 dark:bg-[#1F2630] dark:text-[#F1F3F6] dark:border-[#FBBF24] dark:ring-[#FBBF24]/30 dark:ring-offset-[#13171D]'
                          : 'bg-white text-[#171A1F] border-2 border-[#2B4C7E] dark:bg-[#1F2630] dark:text-[#F1F3F6] dark:border-[#6C9BFF]'
                    }`}
                  >
                    {cpNum}
                  </span>
                )}

                {isHead && !won && !reducedMotion && cpNum === undefined && (
                  <span
                    aria-hidden="true"
                    className="absolute z-20 w-4 h-4 rounded-full bg-[#D97706]/40 animate-pulse-ring pointer-events-none"
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Continuous rounded SVG path overlay */}
        <svg
          viewBox="0 0 100 100"
          className="absolute inset-2 sm:inset-2.5 w-[calc(100%-1rem)] sm:w-[calc(100%-1.25rem)] h-[calc(100%-1rem)] sm:h-[calc(100%-1.25rem)] pointer-events-none z-15"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`path-grad-${puzzle.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={gradColors[0]} />
              <stop offset="55%" stopColor={gradColors[1]} />
              <stop offset="100%" stopColor={gradColors[2]} />
            </linearGradient>
          </defs>

          {/* Hint dashed preview path */}
          {hintPreview.length > 0 && (path.length > 0 || hintPreview.length >= 2) && (
            <polyline
              fill="none"
              stroke="#D97706"
              strokeWidth={strokeWidth * 0.68}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="2.5 2.5"
              points={(path.length > 0 ? [path[path.length - 1], ...hintPreview] : hintPreview)
                .map((c) => {
                  const x = ((c.col + 0.5) / puzzle.size) * 100;
                  const y = ((c.row + 0.5) / puzzle.size) * 100;
                  return `${x.toFixed(2)},${y.toFixed(2)}`;
                })
                .join(' ')}
            />
          )}

          {/* Active continuous line */}
          {path.length >= 2 && (
            <polyline
              fill="none"
              stroke={`url(#path-grad-${puzzle.id})`}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.85}
              points={svgPathPoints}
            />
          )}

          {/* Active head dot */}
          {headCell && (
            <circle
              cx={((headCell.col + 0.5) / puzzle.size) * 100}
              cy={((headCell.row + 0.5) / puzzle.size) * 100}
              r={strokeWidth * 0.68}
              fill={won ? '#0D9488' : gradColors[2]}
            />
          )}
        </svg>
      </div>

      {/* Screen reader live announcements */}
      <div className="sr-only" role="status" aria-live="polite">
        {announcement}
      </div>
    </div>
  );
};
