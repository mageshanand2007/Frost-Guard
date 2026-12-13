import type { ComponentType } from 'react';
import {
  ArrowUpRight,
  CloudSnow,
  Drop,
  MapTrifold,
  Snowflake,
  Truck,
  WarningOctagon,
  Wind,
} from '@phosphor-icons/react';
import type { IconProps } from '@phosphor-icons/react';
import { useTorontoClock } from '@/hooks/useTorontoClock';
import type { RiskLevel, WeatherSummary, WorkspaceViewId } from '@/types/shell';

interface HeroSectionProps {
  weather: WeatherSummary;
  activeIncidentsCount: number;
  criticalIncidentsCount: number;
  fleetDeployedCount: number;
  fleetTotalCount: number;
  avgRiskIndex: string;
  onNavigate: (view: WorkspaceViewId) => void;
}

const RISK_PILL_STYLES: Record<RiskLevel, string> = {
  Low: 'bg-status-nominal-bg border-status-nominal-border text-status-nominal',
  Moderate: 'bg-sev-high-bg border-sev-high-border text-sev-high',
  High: 'bg-sev-critical-bg border-sev-critical-border text-sev-critical',
  Critical: 'bg-sev-critical-solid border-sev-critical-solid text-white',
};

const CAPABILITY_CHIPS = ['Detect', 'Predict', 'Prevent', 'Respond', 'Toronto, ON'];

interface ModuleCard {
  view: WorkspaceViewId;
  tile: string;
  Icon: ComponentType<IconProps>;
  tag: string;
  title: string;
  detail: string;
  metric: string;
}

export function HeroSection({
  weather,
  activeIncidentsCount,
  criticalIncidentsCount,
  fleetDeployedCount,
  fleetTotalCount,
  avgRiskIndex,
  onNavigate,
}: HeroSectionProps) {
  const { time, zone } = useTorontoClock();

  const cards: ModuleCard[] = [
    {
      view: 'live-map',
      tile: 'fg-tile-blue',
      Icon: MapTrifold,
      tag: 'LIVE',
      title: 'Live Map',
      detail: 'Corridor risk, incidents and fleet on an interactive Toronto map.',
      metric: `${activeIncidentsCount} active incidents plotted`,
    },
    {
      view: 'resources',
      tile: 'fg-tile-green',
      Icon: Truck,
      tag: 'FLEET',
      title: 'Plow & Salt Fleet',
      detail: 'Snowplows, salt trucks and brine tankers across the city.',
      metric: `${fleetDeployedCount}/${fleetTotalCount} units deployed`,
    },
    {
      view: 'prediction',
      tile: 'fg-tile-purple',
      Icon: CloudSnow,
      tag: '72H',
      title: 'Weather & Prediction',
      detail: 'Storm accumulation, black-ice risk and wind-chill modelling.',
      metric: `Avg risk index ${avgRiskIndex}`,
    },
    {
      view: 'incidents',
      tile: 'fg-tile-orange',
      Icon: WarningOctagon,
      tag: 'TRIAGE',
      title: 'Incidents',
      detail: 'Active winter emergencies, severity triage and dispatch.',
      metric: `${criticalIncidentsCount} high / critical open`,
    },
  ];

  return (
    <section
      aria-label="Toronto winter command overview"
      className="grid grid-cols-1 gap-6 py-2 lg:grid-cols-12 lg:items-center lg:gap-8 lg:py-6"
    >
      {/* Left: headline, capability chips, weather strip */}
      <div className="lg:col-span-6">
        <p className="fg-chip mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-semibold tracking-[0.06em] text-emerald-accent uppercase">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-status-nominal"
          />
          <span>
            Command Overview ·{' '}
            <span className="fg-tabular font-mono">
              {time} {zone}
            </span>
          </span>
        </p>
        <h1 className="fg-heading text-[32px] leading-[1.08] font-extrabold tracking-[-0.03em] sm:text-[42px] xl:text-[50px]">
          <span className="block">Toronto Winter</span>
          <span className="block">Risk &amp; Response</span>
          <span className="fg-gradient-text block pb-1">Command Platform</span>
        </h1>
        <p className="mt-4 max-w-[34rem] text-[14px] leading-6 text-ink-secondary sm:text-[15px]">
          AI-powered monitoring for Toronto&rsquo;s expressways, hydro feeders and
          warming centres — detect hazards early, predict storm impact and
          dispatch crews before conditions escalate.
        </p>

        <ul className="mt-5 flex flex-wrap gap-2" aria-label="Platform capabilities">
          {CAPABILITY_CHIPS.map((chip) => (
            <li
              key={chip}
              className="fg-chip rounded-full px-3.5 py-1.5 text-[12px] font-semibold text-ink-secondary"
            >
              {chip}
            </li>
          ))}
        </ul>

        {/* Weather strip */}
        <div
          aria-label="Toronto current winter weather and operational risk"
          className="fg-glass-card mt-5 grid grid-cols-2 gap-3 rounded-[var(--radius-lg)] px-4 py-3 sm:grid-cols-4 sm:gap-0"
        >
          <div className="flex items-center gap-2.5 sm:pr-4">
            <span className="fg-tile fg-tile-blue h-10 w-10 shrink-0 rounded-xl">
              <Snowflake size={20} weight="bold" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="fg-tabular fg-heading text-[20px] leading-6 font-bold tracking-[-0.02em]">
                {weather.temperatureC} °C
              </div>
              <div className="truncate text-[11px] text-ink-muted">
                {weather.locationLabel}
              </div>
            </div>
          </div>
          <div className="sm:border-l sm:border-subtle sm:px-4">
            <div className="flex items-center gap-1 text-[11px] text-ink-muted">
              <Wind size={12} aria-hidden="true" /> Wind
            </div>
            <div className="fg-tabular text-[15px] font-semibold text-ink-primary">
              {weather.windKmh} km/h
            </div>
            <div className="font-mono text-[10px] text-ink-muted">
              Snow {weather.snowfallCmHr} cm/h
            </div>
          </div>
          <div className="sm:border-l sm:border-subtle sm:px-4">
            <div className="flex items-center gap-1 text-[11px] text-ink-muted">
              <Drop size={12} aria-hidden="true" /> Humidity
            </div>
            <div className="fg-tabular text-[15px] font-semibold text-ink-primary">
              {weather.humidityPct}%
            </div>
            <div className="truncate font-mono text-[10px] text-ink-muted">
              {weather.conditionLabel}
            </div>
          </div>
          <div className="sm:border-l sm:border-subtle sm:pl-4">
            <div className="mb-1 text-[11px] text-ink-muted">Winter Risk</div>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${RISK_PILL_STYLES[weather.riskLevel]}`}
            >
              {weather.riskLevel}
            </span>
          </div>
        </div>
      </div>

      {/* Right: 2x2 module cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6">
        {cards.map(({ view, tile, Icon, tag, title, detail, metric }) => (
          <button
            key={view}
            type="button"
            onClick={() => onNavigate(view)}
            className="fg-glass-card fg-focus-ring fg-lift group flex min-h-[176px] flex-col rounded-[var(--radius-xl)] p-5 text-left"
          >
            <div className="flex items-start justify-between gap-2">
              <span className={`fg-tile ${tile} h-12 w-12`}>
                <Icon size={24} weight="fill" aria-hidden="true" />
              </span>
              <span className="rounded-full bg-hover px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.06em] text-ink-muted">
                {tag}
              </span>
            </div>
            <div className="mt-4 flex items-center gap-1.5">
              <span className="fg-heading text-[16px] font-bold tracking-[-0.01em]">
                {title}
              </span>
              <ArrowUpRight
                size={14}
                weight="bold"
                aria-hidden="true"
                className="text-ink-muted transition-colors group-hover:text-emerald-accent"
              />
            </div>
            <p className="mt-1 text-[12px] leading-[1.45] text-ink-secondary">
              {detail}
            </p>
            <p className="fg-tabular mt-auto pt-2 font-mono text-[11px] font-semibold text-emerald-accent">
              {metric}
            </p>
          </button>
        ))}
      </div>
    </section>
  );
}
