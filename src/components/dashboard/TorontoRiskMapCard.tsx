import { useState } from 'react';
import {
  Crosshair,
  MapTrifold,
  Minus,
  Plus,
} from '@phosphor-icons/react';
import type { RiskLevel, WinterIncident } from '@/types/shell';

interface TorontoRiskMapCardProps {
  incidents: WinterIncident[];
  selectedIncidentId: string | null;
  onSelectIncident: (incident: WinterIncident) => void;
}

const LEGEND_ITEMS: { level: RiskLevel; dotClass: string }[] = [
  { level: 'Low', dotClass: 'bg-[#4ADE80]' },
  { level: 'Moderate', dotClass: 'bg-[#FACC15]' },
  { level: 'High', dotClass: 'bg-[#FB923C]' },
  { level: 'Critical', dotClass: 'bg-[#EF4444]' },
];

export function TorontoRiskMapCard({
  incidents,
  selectedIncidentId,
  onSelectIncident,
}: TorontoRiskMapCardProps) {
  const [zoom, setZoom] = useState(1);
  const [riskFilter, setRiskFilter] = useState<RiskLevel | 'All'>('All');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const visibleIncidents =
    riskFilter === 'All'
      ? incidents
      : incidents.filter((item) => item.riskLevel === riskFilter);

  const hoveredIncident =
    incidents.find((item) => item.id === hoveredId) ?? null;

  return (
    <section
      aria-labelledby="risk-map-heading"
      className="fg-glass-card flex h-full flex-col rounded-[var(--radius-lg)] p-4 sm:p-5"
    >
      {/* Header */}
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapTrifold
            size={20}
            weight="duotone"
            aria-hidden="true"
            className="text-emerald-accent"
          />
          <h2
            id="risk-map-heading"
            className="text-[16px] font-semibold tracking-[-0.01em] text-ink-primary"
          >
            Risk Map
          </h2>
          <span className="hidden font-mono text-[11px] text-ink-muted sm:inline">
            · Toronto &amp; GTA Corridors
          </span>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-border bg-emerald-tint px-2.5 py-0.5 text-[11px] font-semibold text-emerald-accent">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-emerald-accent"
          />
          <span>Live</span>
        </span>
      </div>

      {/* Interactive Satellite-Style Terrain & Corridor Risk Map */}
      <div className="relative min-h-[260px] flex-1 overflow-hidden rounded-[var(--radius-md)] border border-subtle bg-[#071D30]">
        <svg
          viewBox="0 0 760 440"
          role="img"
          aria-label="Interactive Toronto and Southern Ontario winter risk corridor map"
          className="h-full w-full select-none"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <linearGradient id="lakeGradient" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#071B2E" />
              <stop offset="55%" stopColor="#092640" />
              <stop offset="100%" stopColor="#061726" />
            </linearGradient>

            <linearGradient id="landTerrain" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#133827" />
              <stop offset="45%" stopColor="#194B30" />
              <stop offset="100%" stopColor="#0F2D21" />
            </linearGradient>

            <radialGradient id="plumeCritical" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#EF4444" stopOpacity="0.92" />
              <stop offset="35%" stopColor="#F97316" stopOpacity="0.78" />
              <stop offset="68%" stopColor="#FACC15" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#22C55E" stopOpacity="0" />
            </radialGradient>

            <radialGradient id="plumeHigh" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#F97316" stopOpacity="0.86" />
              <stop offset="45%" stopColor="#FACC15" stopOpacity="0.56" />
              <stop offset="80%" stopColor="#4ADE80" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#22C55E" stopOpacity="0" />
            </radialGradient>

            <radialGradient id="plumeModerate" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FACC15" stopOpacity="0.72" />
              <stop offset="55%" stopColor="#4ADE80" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#22C55E" stopOpacity="0" />
            </radialGradient>

            <filter id="markerShadow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#000" floodOpacity="0.6" />
            </filter>
          </defs>

          {/* Deep Water Base */}
          <rect width="760" height="440" fill="url(#lakeGradient)" />

          {/* Zoomable Map Group centered around Toronto/GTA */}
          <g
            transform={`translate(${380 * (1 - zoom)} ${220 * (1 - zoom)}) scale(${zoom})`}
          >
            {/* Surrounding Ontario / NY landmass */}
            <path
              d="M-40,-20 L790,-20 L790,460 L-40,460 Z"
              fill="#0A201A"
              opacity="0.4"
            />

            {/* Primary Southern Ontario / GTA Landmass Polygon */}
            <path
              d="M 35 120 L 95 65 L 180 42 L 295 30 L 420 28 L 555 38 L 690 58 L 748 115 L 732 205 L 650 245 L 555 268 L 465 292 L 395 316 L 335 342 L 285 375 L 245 410 L 185 395 L 145 340 L 115 280 L 65 215 Z"
              fill="url(#landTerrain)"
              stroke="rgba(255,255,255,0.72)"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />

            {/* Secondary Forest / Escarpment & Urban Green Patches */}
            <path
              d="M 120 110 C 190 75, 290 65, 385 88 C 460 105, 535 90, 625 120 C 660 145, 650 205, 575 225 C 485 245, 390 250, 295 275 C 215 295, 165 260, 125 205 Z"
              fill="#225B38"
              opacity="0.45"
            />
            <path
              d="M 165 135 C 215 118, 285 120, 325 155 C 365 190, 305 245, 235 235 C 185 228, 145 180, 165 135 Z"
              fill="#2C6F43"
              opacity="0.38"
            />

            {/* Lake Simcoe */}
            <path
              d="M 395 86 C 415 76, 442 84, 444 104 C 446 122, 424 132, 404 126 C 388 120, 382 96, 395 86 Z"
              fill="#0A2842"
              stroke="rgba(186,230,253,0.45)"
              strokeWidth="1"
            />

            {/* Subtle Geospatial Lat/Lng Grid */}
            <g stroke="rgba(148,163,184,0.12)" strokeWidth="0.75" strokeDasharray="3 4">
              <line x1="0" y1="110" x2="760" y2="110" />
              <line x1="0" y1="220" x2="760" y2="220" />
              <line x1="0" y1="330" x2="760" y2="330" />
              <line x1="190" y1="0" x2="190" y2="440" />
              <line x1="380" y1="0" x2="380" y2="440" />
              <line x1="570" y1="0" x2="570" y2="440" />
            </g>

            {/* Winter Risk Heat Plumes */}
            <circle cx="224" cy="212" r="78" fill="url(#plumeHigh)" />
            <circle cx="395" cy="272" r="96" fill="url(#plumeCritical)" />
            <circle cx="468" cy="210" r="72" fill="url(#plumeModerate)" />
            <circle cx="425" cy="166" r="64" fill="url(#plumeHigh)" />

            {/* Toronto Major Winter Corridors */}
            <g fill="none" strokeLinecap="round" strokeLinejoin="round">
              {/* Hwy 401 */}
              <path
                d="M 155 202 Q 305 178 430 166 T 615 178"
                stroke="#38BDF8"
                strokeOpacity="0.65"
                strokeWidth="2.2"
              />
              {/* Gardiner Expressway / QEW */}
              <path
                d="M 248 345 Q 320 302 394 282 T 456 266"
                stroke="#F87171"
                strokeOpacity="0.82"
                strokeWidth="2.4"
              />
              {/* Don Valley Parkway */}
              <path
                d="M 432 276 Q 454 242 468 214 T 458 158"
                stroke="#FBBF24"
                strokeOpacity="0.75"
                strokeWidth="2.2"
              />
              {/* Hwy 427 */}
              <path
                d="M 272 292 L 246 218 L 236 168"
                stroke="#38BDF8"
                strokeOpacity="0.55"
                strokeWidth="1.8"
              />
            </g>

            {/* Geographic Labels */}
            <text
              x="296"
              y="222"
              fill="rgba(255,255,255,0.88)"
              fontSize="15"
              fontWeight="600"
              fontFamily="IBM Plex Sans, sans-serif"
            >
              Toronto · GTA
            </text>
            <text
              x="468"
              y="356"
              fill="rgba(186,230,253,0.65)"
              fontSize="12"
              fontWeight="500"
              letterSpacing="0.08em"
              fontFamily="JetBrains Mono, monospace"
            >
              LAKE ONTARIO
            </text>

            {/* Interactive Incident Warning Pins */}
            {visibleIncidents.map((inc) => {
              const isSelected = inc.id === selectedIncidentId;
              const isHigh = inc.riskLevel === 'High' || inc.riskLevel === 'Critical';
              const fillColor = isHigh ? '#DC2626' : '#D97706';

              return (
                <g
                  key={inc.id}
                  transform={`translate(${inc.mapX}, ${inc.mapY})`}
                  className="cursor-pointer"
                  filter="url(#markerShadow)"
                  tabIndex={0}
                  role="button"
                  aria-label={`${inc.title} (${inc.riskLevel} risk). Click to inspect.`}
                  onClick={() => onSelectIncident(inc)}
                  onMouseEnter={() => setHoveredId(inc.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setHoveredId(inc.id)}
                  onBlur={() => setHoveredId(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectIncident(inc);
                    }
                  }}
                >
                  {isSelected && (
                    <circle
                      r="22"
                      fill="none"
                      stroke="#4ADE80"
                      strokeWidth="2"
                    />
                  )}
                  {/* Triangular warning pin matching reference */}
                  <path
                    d="M 0 -14 L 13 10 L -13 10 Z"
                    fill={fillColor}
                    stroke="#FFFFFF"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                  <rect x="-1" y="-6" width="2" height="7" rx="1" fill="#FFFFFF" />
                  <circle cx="0" cy="4.5" r="1.3" fill="#FFFFFF" />
                </g>
              );
            })}
          </g>
        </svg>

        {/* Bottom-Left Zoom & Recenter Controls */}
        <div
          role="group"
          aria-label="Map zoom controls"
          className="absolute bottom-3 left-3 flex flex-col overflow-hidden rounded-[var(--radius-sm)] border border-white/15 bg-[#081A2A]/90 shadow-lg backdrop-blur-md"
        >
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in map"
            className="fg-focus-ring flex h-8 w-8 items-center justify-center border-b border-white/10 text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Plus size={14} weight="bold" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out map"
            className="fg-focus-ring flex h-8 w-8 items-center justify-center border-b border-white/10 text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Minus size={14} weight="bold" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setRiskFilter('All');
            }}
            aria-label="Reset map view and filter"
            className="fg-focus-ring flex h-8 w-8 items-center justify-center text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Crosshair size={14} weight="regular" aria-hidden="true" />
          </button>
        </div>

        {/* Hover / Focus Callout */}
        {hoveredIncident && (
          <div className="pointer-events-none absolute top-3 right-3 max-w-[230px] rounded-[var(--radius-sm)] border border-white/15 bg-[#071929]/92 px-3 py-2 text-white shadow-lg backdrop-blur-md">
            <div className="font-mono text-[10px] text-[#4ADE80]">
              {hoveredIncident.id} · {hoveredIncident.riskLevel.toUpperCase()}
            </div>
            <div className="mt-0.5 text-[12px] font-semibold leading-4">
              {hoveredIncident.title}
            </div>
            <div className="mt-1 font-mono text-[11px] text-slate-300">
              Pavement: {hoveredIncident.roadTempC} °C
            </div>
          </div>
        )}
      </div>

      {/* Bottom Risk Level Legend & Interactive Filter */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <span className="font-semibold text-ink-primary">Risk Level</span>
        <div className="flex flex-wrap items-center gap-3">
          {LEGEND_ITEMS.map((item) => {
            const active = riskFilter === item.level;
            return (
              <button
                key={item.level}
                type="button"
                onClick={() =>
                  setRiskFilter((prev) => (prev === item.level ? 'All' : item.level))
                }
                aria-pressed={active}
                className={`fg-focus-ring inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[12px] transition-colors ${
                  active
                    ? 'bg-selected font-semibold text-ink-primary ring-1 ring-emerald-border'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rounded-full ${item.dotClass}`}
                />
                <span>{item.level}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
