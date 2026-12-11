import { useState } from 'react';
import { Warning } from '@phosphor-icons/react';
import type { ForecastPoint } from '@/types/shell';

interface RiskForecastCardProps {
  points: ForecastPoint[];
  lastRunLabel: string;
}

export function RiskForecastCard({
  points,
  lastRunLabel,
}: RiskForecastCardProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 460;
  const height = 190;
  const padLeft = 36;
  const padRight = 22;
  const padTop = 22;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const coords = points.map((pt, idx) => {
    const x =
      padLeft + (idx / Math.max(1, points.length - 1)) * plotW;
    const y = padTop + (1 - pt.riskIndex) * plotH;
    return { ...pt, x, y };
  });

  // Smooth cubic path
  const linePath = coords.reduce((acc, pt, idx) => {
    if (idx === 0) return `M ${pt.x} ${pt.y}`;
    const prev = coords[idx - 1];
    const cx = (prev.x + pt.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${
    padTop + plotH
  } L ${coords[0].x} ${padTop + plotH} Z`;

  const peakPoint = coords[coords.length - 1];
  const inspectedPoint =
    hoveredIdx !== null ? coords[hoveredIdx] : peakPoint;

  const yTicks = [0.0, 0.2, 0.4, 0.6, 0.8, 1.0];
  const xTickIndices = [0, 2, 4, 6];

  return (
    <section
      aria-labelledby="risk-forecast-heading"
      className="fg-glass-card flex flex-col rounded-[var(--radius-lg)] p-4 sm:p-5"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-emerald-tint text-emerald-accent">
            <Warning size={15} weight="duotone" aria-hidden="true" />
          </span>
          <h2
            id="risk-forecast-heading"
            className="text-[16px] font-semibold tracking-[-0.01em] text-ink-primary"
          >
            Risk Forecast{' '}
            <span className="text-[13px] font-normal text-ink-muted">
              (Next 72 Hours)
            </span>
          </h2>
        </div>

        <span className="font-mono text-[11px] text-ink-muted">
          {lastRunLabel}
        </span>
      </div>

      {/* Interactive SVG Area Line Chart */}
      <div className="relative mt-1">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`72 hour Toronto winter risk forecast peaking at ${peakPoint.riskIndex.toFixed(2)}`}
          className="h-[190px] w-full overflow-visible"
        >
          <defs>
            <linearGradient id="emeraldAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4ADE80" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#22C55E" stopOpacity="0.02" />
            </linearGradient>
            <filter id="emeraldGlow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#4ADE80" floodOpacity="0.55" />
            </filter>
          </defs>

          {/* Horizontal Gridlines & Y-axis Labels */}
          {yTicks.map((tick) => {
            const y = padTop + (1 - tick) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="currentColor"
                  className="text-subtle"
                  strokeWidth="1"
                  strokeOpacity="0.7"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="11"
                  fontFamily="JetBrains Mono, monospace"
                  className="fill-ink-muted"
                >
                  {tick.toFixed(1)}
                </text>
              </g>
            );
          })}

          {/* Area Fill & Glowing Emerald Line */}
          <path d={areaPath} fill="url(#emeraldAreaFill)" />
          <path
            d={linePath}
            fill="none"
            stroke="#4ADE80"
            strokeWidth="2.8"
            strokeLinecap="round"
            filter="url(#emeraldGlow)"
          />

          {/* Interactive Data Nodes */}
          {coords.map((pt, idx) => {
            const isHighlighted =
              hoveredIdx === idx || (hoveredIdx === null && idx === coords.length - 1);
            const showDot = idx === 0 || idx === 2 || idx === 4 || idx === 6 || hoveredIdx === idx;
            return (
              <g key={pt.label}>
                {showDot && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHighlighted ? 5 : 4}
                    fill="#061522"
                    stroke="#4ADE80"
                    strokeWidth="2.2"
                  />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={14}
                  fill="transparent"
                  className="cursor-pointer"
                  tabIndex={0}
                  role="button"
                  aria-label={`${pt.label}: Risk ${pt.riskIndex.toFixed(2)}, Snowfall ${pt.snowfallCm} cm/h, Wind chill ${pt.windChillC} °C`}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onFocus={() => setHoveredIdx(idx)}
                  onBlur={() => setHoveredIdx(null)}
                />
              </g>
            );
          })}

          {/* Peak / Active Pill Callout matching 0.82 reference badge */}
          <g
            transform={`translate(${Math.min(width - 42, inspectedPoint.x)}, ${Math.max(
              18,
              inspectedPoint.y - 22,
            )})`}
          >
            <rect
              x="-23"
              y="-12"
              width="46"
              height="22"
              rx="11"
              fill="#4ADE80"
            />
            <text
              x="0"
              y="3"
              textAnchor="middle"
              fontSize="11.5"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
              fill="#04120B"
            >
              {inspectedPoint.riskIndex.toFixed(2)}
            </text>
          </g>

          {/* X-axis Labels */}
          {xTickIndices.map((idx) => {
            const pt = coords[idx];
            if (!pt) return null;
            return (
              <text
                key={pt.label}
                x={pt.x}
                y={height - 4}
                textAnchor="middle"
                fontSize="11"
                fontFamily="IBM Plex Sans, sans-serif"
                className="fill-ink-muted"
              >
                {pt.label}
              </text>
            );
          })}
        </svg>

        {/* Secondary Telemetry Summary Strip */}
        <div className="mt-1 flex items-center justify-between border-t border-subtle pt-2 text-[11px] text-ink-muted">
          <span>
            Horizon: <strong className="text-ink-primary">{inspectedPoint.label}</strong>
          </span>
          <span className="fg-tabular font-mono">
            Snow {inspectedPoint.snowfallCm} cm/h · Wind chill {inspectedPoint.windChillC} °C
          </span>
        </div>
      </div>
    </section>
  );
}
