import { type CSSProperties, useMemo, useState } from 'react';
import type { YearWallReport } from '../shared/schema';
import {
  buildYearWallGrid,
  formatCost,
  formatTokens,
  type WallCell,
  type WallTheme,
} from '../theme/design';
import { FONT_MONO } from '../theme/design';

interface TokenWallSvgProps {
  report: YearWallReport;
  theme: WallTheme;
  width?: number;
  gap?: number;
  interactive?: boolean;
  fluid?: boolean;
  animate?: boolean;
  animateBaseDelayMs?: number;
}

export function TokenWallSvg({
  report,
  theme,
  width = 820,
  gap = 2.6,
  interactive = false,
  fluid = false,
  animate = false,
  animateBaseDelayMs = 180,
}: TokenWallSvgProps) {
  const cells = useMemo(() => buildYearWallGrid(report), [report]);
  const [hovered, setHovered] = useState<WallCell | null>(null);

  const cols = Math.max(1, Math.ceil(cells.length / 7));
  const maxCellSize = ((width - 52 * gap) / 53) * 1.2;
  const cellSize = Math.min((width - (cols - 1) * gap) / cols, maxCellSize);
  const svgWidth = cols * cellSize + (cols - 1) * gap;
  const height = 7 * cellSize + 6 * gap;

  return (
    <div style={{ width: fluid ? '100%' : svgWidth, position: 'relative' }}>
      <svg
        width={fluid ? '100%' : svgWidth}
        height={fluid ? undefined : height}
        viewBox={`0 0 ${svgWidth} ${height}`}
        style={{
          display: 'block',
          width: fluid ? '100%' : svgWidth,
          maxWidth: fluid && cols < 36 ? svgWidth : undefined,
          height: 'auto',
        }}
        role="img"
        aria-label={`${report.year} token activity matrix`}
      >
        {cells.map((cell, idx) => {
          if (!cell.date) return null;
          const col = Math.floor(idx / 7);
          const row = idx % 7;
          const x = col * (cellSize + gap);
          const y = row * (cellSize + gap);
          const isHot = interactive && hovered?.date && hovered.date === cell.date;
          const fill = theme.levels[cell.level] ?? theme.levels[0];

          return (
            <rect
              key={idx}
              x={x}
              y={y}
              width={cellSize}
              height={cellSize}
              fill={fill}
              stroke={isHot ? theme.highlight : 'none'}
              strokeWidth={isHot ? 1.5 : 0}
              className={animate ? 'tw-draft-cell' : undefined}
              style={{
                cursor: interactive ? 'crosshair' : undefined,
                ...(animate
                  ? ({ '--d': `${animateBaseDelayMs + col * 10 + row * 12}ms` } as CSSProperties)
                  : {}),
              }}
              onMouseEnter={interactive ? () => setHovered(cell) : undefined}
              onMouseLeave={interactive ? () => setHovered(null) : undefined}
            />
          );
        })}
      </svg>

      {interactive && (
        <div
          style={{
            marginTop: 8,
            minHeight: 28,
            padding: '6px 10px',
            border: `1px solid ${theme.line}`,
            background: theme.surface,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            fontFamily: FONT_MONO,
            fontSize: 11,
            color: theme.ink,
          }}
        >
          {hovered && hovered.date ? (
            <>
              <span>{hovered.date}</span>
              {hovered.tokens > 0 ? (
                <span style={{ color: theme.accent }}>
                  {formatTokens(hovered.tokens)} tokens · {formatCost(hovered.cost)} · {hovered.topModel}
                </span>
              ) : (
                <span style={{ color: theme.muted }}>0 tokens recorded</span>
              )}
            </>
          ) : (
            <span style={{ color: theme.muted }}>
              Hover any cell to inspect daily token volume ({report.totals.activeDays} active days in {report.year})
            </span>
          )}
        </div>
      )}
    </div>
  );
}
