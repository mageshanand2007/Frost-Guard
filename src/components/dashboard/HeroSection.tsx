import type { ComponentType, CSSProperties } from 'react';
import {
  ArrowUpRight,
  ChartLineUp,
  CloudSnow,
  Crosshair,
  Drop,
  MapTrifold,
  ShieldCheck,
  Snowflake,
  Truck,
  Warning,
  Wind,
} from '@phosphor-icons/react';
import type { IconProps } from '@phosphor-icons/react';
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

const CAPABILITIES: Array<{ label: string; Icon: ComponentType<IconProps> }> = [
  { label: 'Detect', Icon: Crosshair },
  { label: 'Predict', Icon: ChartLineUp },
  { label: 'Prevent', Icon: ShieldCheck },
  { label: 'Respond', Icon: Truck },
];

/** Photos live in public/images/photos (licences in CREDITS.md there). */
const PHOTO = {
  skyline: '/images/photos/toronto-skyline-panorama.jpg',
  harbour: '/images/photos/toronto-harbour-ice.jpg',
  plow: '/images/photos/toronto-snowplough.jpg',
  spruce: '/images/photos/snowy-spruce.jpg',
  sprucePair: '/images/photos/snowy-spruce-pair.jpg',
};

/**
 * Soft edge fade so photos blend into the icy background like the reference.
 * Several gradients are intersected, so every listed edge fades.
 */
const fade = (...gradients: string[]): CSSProperties => {
  const image = gradients.join(', ');
  return gradients.length > 1
    ? { maskImage: image, WebkitMaskImage: image, maskComposite: 'intersect', WebkitMaskComposite: 'source-in' }
    : { maskImage: image, WebkitMaskImage: image };
};

const TREE_FADE = fade('radial-gradient(ellipse 36% 48% at 50% 56%, #000 55%, transparent 100%)');

interface ModuleCard {
  view: WorkspaceViewId;
  tile: string;
  Icon: ComponentType<IconProps>;
  tag?: { label: string; tone: 'live' | 'info' };
  title: string;
  detail: string;
  /** Live figure for this module, exposed as the card's description. */
  metric: string;
  image?: string;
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
  const cards: ModuleCard[] = [
    {
      view: 'live-map',
      tile: 'fg-tile-blue',
      Icon: MapTrifold,
      tag: { label: 'LIVE', tone: 'live' },
      title: 'Live Map',
      detail: 'Corridor risk, incidents and fleet on an interactive Toronto map.',
      metric: `${activeIncidentsCount} active incidents plotted`,
      image: PHOTO.harbour,
    },
    {
      view: 'resources',
      tile: 'fg-tile-green',
      Icon: Truck,
      title: 'Plow & Salt Fleet',
      detail: 'Snowplows, salt trucks and brine tankers across the city.',
      metric: `${fleetDeployedCount}/${fleetTotalCount} units deployed`,
      image: PHOTO.plow,
    },
    {
      view: 'prediction',
      tile: 'fg-tile-blue',
      Icon: CloudSnow,
      tag: { label: '↑ 72h', tone: 'info' },
      title: 'Weather & Prediction',
      detail: 'Storm accumulation, black-ice risk and wind-chill modeling.',
      metric: `Average risk index ${avgRiskIndex}`,
    },
    {
      view: 'incidents',
      tile: 'fg-tile-orange',
      Icon: Warning,
      title: 'Incidents',
      detail: 'Active winter emergencies, severity triage and dispatch.',
      metric: `${criticalIncidentsCount} high or critical incidents open`,
      image: PHOTO.sprucePair,
    },
  ];

  return (
    <section
      aria-label="Toronto winter command overview"
      className="relative isolate grid grid-cols-1 gap-6 pt-2 pb-2 lg:grid-cols-[1.08fr_1fr] lg:items-center lg:gap-6 lg:pt-6"
    >
      {/* Snowy spruce at the far left and right edges (decorative) */}
      <img
        src={PHOTO.spruce}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[-40px] left-[-92px] -z-10 hidden h-[320px] w-auto opacity-95 lg:block"
        style={TREE_FADE}
      />
      <img
        src={PHOTO.spruce}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute right-[-96px] bottom-[-10px] -z-10 hidden h-[250px] w-auto -scale-x-100 opacity-90 lg:block"
        style={TREE_FADE}
      />

      {/* Left: headline, capability chips, skyline and weather strip */}
      <div className="relative">
        {/* Toronto skyline over the frozen harbour, behind the text */}
        <img
          src={PHOTO.skyline}
          alt="Toronto skyline and CN Tower across the frozen harbour in winter"
          className="pointer-events-none absolute top-[19%] left-[34%] -z-10 hidden h-[380px] w-auto max-w-none lg:block"
          style={fade(
            'linear-gradient(to right, transparent 0%, #000 28%, #000 90%, transparent 100%)',
            'linear-gradient(to bottom, transparent 0%, #000 26%, #000 84%, transparent 100%)',
          )}
        />

        <p className="fg-chip inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.06em] uppercase">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-status-nominal" />
          <span className="text-emerald-accent">Command Overview</span>
          <span aria-hidden="true" className="text-ink-muted">·</span>
          <span className="tracking-normal text-status-nominal normal-case">Live</span>
        </p>

        <h1 className="fg-heading mt-5 text-[34px] leading-[1.06] font-extrabold tracking-[-0.035em] sm:text-[44px] xl:text-[54px]">
          <span className="block">Toronto Winter</span>
          <span className="block">Risk &amp; Response</span>
          <span className="fg-gradient-text block pb-1">Command Platform</span>
        </h1>

        <p className="mt-4 max-w-[33rem] text-[14px] leading-[1.6] text-ink-secondary sm:text-[15px]">
          AI-powered monitoring for Toronto&rsquo;s expressways, hydro feeders and
          warming centres — detect hazards early, predict storm impact and
          dispatch crews before conditions escalate.
        </p>

        <ul className="mt-6 flex flex-wrap gap-2.5" aria-label="Platform capabilities">
          {CAPABILITIES.map(({ label, Icon }) => (
            <li
              key={label}
              className="fg-chip inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold text-ink-primary"
            >
              <Icon size={16} weight="regular" aria-hidden="true" className="text-emerald-accent" />
              {label}
            </li>
          ))}
        </ul>

        {/* Skyline on small screens, where it cannot sit behind the text */}
        <img
          src={PHOTO.skyline}
          alt=""
          aria-hidden="true"
          className="mt-6 h-[150px] w-full rounded-[var(--radius-lg)] object-cover object-[20%_center] lg:hidden"
        />

        {/* Weather strip */}
        <div
          aria-label="Toronto current winter weather and operational risk"
          className="fg-glass-card mt-6 grid grid-cols-2 gap-4 rounded-[var(--radius-xl)] px-5 py-4 sm:grid-cols-[1.15fr_1fr_1.25fr_0.8fr] sm:gap-0 lg:mt-24"
        >
          <div className="flex items-center gap-3.5 sm:pr-5">
            <span className="fg-tile fg-tile-blue h-12 w-12 shrink-0 rounded-2xl">
              <Snowflake size={24} weight="bold" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="fg-tabular fg-heading text-[26px] leading-7 font-bold tracking-[-0.02em]">
                {weather.temperatureC}°C
              </div>
              <div className="truncate text-[12px] text-ink-secondary">{weather.locationLabel}</div>
            </div>
          </div>
          <div className="sm:border-l sm:border-subtle sm:px-5">
            <div className="flex items-center gap-1.5 text-[12px] text-ink-secondary">
              <Wind size={14} aria-hidden="true" className="text-emerald-accent" /> Wind
            </div>
            <div className="fg-tabular fg-heading text-[20px] leading-7 font-bold">{weather.windKmh} km/h</div>
            <div className="text-[11px] text-ink-muted">Snow {weather.snowfallCmHr} cm/h</div>
          </div>
          <div className="sm:border-l sm:border-subtle sm:px-5">
            <div className="flex items-center gap-1.5 text-[12px] text-ink-secondary">
              <Drop size={14} aria-hidden="true" className="text-emerald-accent" /> Humidity
            </div>
            <div className="fg-tabular fg-heading text-[20px] leading-7 font-bold">{weather.humidityPct}%</div>
            <div className="truncate text-[11px] text-ink-muted">{weather.conditionLabel}</div>
          </div>
          <div className="sm:border-l sm:border-subtle sm:pl-5">
            <div className="text-[12px] text-ink-secondary">Winter Risk</div>
            <span
              className={`mt-1.5 inline-flex items-center rounded-full border px-3 py-0.5 text-[13px] font-semibold ${RISK_PILL_STYLES[weather.riskLevel]}`}
            >
              {weather.riskLevel}
            </span>
          </div>
        </div>
      </div>

      {/* Right: 2x2 module cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {cards.map(({ view, tile, Icon, tag, title, detail, metric, image }) => (
          <button
            key={view}
            type="button"
            onClick={() => onNavigate(view)}
            title={metric}
            className="fg-glass-card fg-focus-ring fg-lift group relative isolate flex min-h-[188px] flex-col overflow-hidden rounded-[var(--radius-xl)] p-5 text-left"
          >
            {image ? (
              <img
                src={image}
                alt=""
                aria-hidden="true"
                loading="lazy"
                className="pointer-events-none absolute right-0 bottom-0 -z-10 h-[96px] w-[118px] object-cover"
                style={fade('radial-gradient(ellipse 90% 95% at 80% 85%, #000 45%, transparent 80%)')}
              />
            ) : (
              <Snowflake
                size={70}
                weight="thin"
                aria-hidden="true"
                className="pointer-events-none absolute right-4 bottom-3 -z-10 text-ice opacity-60"
              />
            )}

            <div className="flex items-start justify-between gap-2">
              <span className={`fg-tile ${tile} h-14 w-14 rounded-2xl`}>
                <Icon size={28} weight="fill" aria-hidden="true" />
              </span>
              {tag && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-[0.04em] ${
                    tag.tone === 'live'
                      ? 'border-status-nominal-border bg-status-nominal-bg text-status-nominal'
                      : 'border-sev-advisory-border bg-sev-advisory-bg text-sev-advisory'
                  }`}
                >
                  {tag.tone === 'live' && (
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-status-nominal" />
                  )}
                  {tag.label}
                </span>
              )}
            </div>
            <div className="mt-5 flex items-center gap-2">
              <span className="fg-heading text-[19px] font-bold tracking-[-0.015em]">{title}</span>
              <ArrowUpRight
                size={15}
                weight="bold"
                aria-hidden="true"
                className="text-ink-secondary transition-colors group-hover:text-emerald-accent"
              />
            </div>
            <p className="mt-1.5 max-w-[12.75rem] text-[13px] leading-[1.5] text-ink-secondary">{detail}</p>
            <span className="sr-only">{metric}</span>
          </button>
        ))}
      </div>

      <p className="text-[10px] leading-4 text-ink-muted lg:col-span-2 lg:pr-36 lg:text-right">
        Photos via Wikimedia Commons:{' '}
        Dillan Payne (
        <a className="underline-offset-2 hover:underline" href="https://commons.wikimedia.org/wiki/File:Toronto_Skyline_from_Algonquin_Island,_February_28_2026_(05).jpg" target="_blank" rel="noreferrer">skyline</a>,{' '}
        <a className="underline-offset-2 hover:underline" href="https://commons.wikimedia.org/wiki/File:Toronto_Skyline_from_Snake_Island,_February_28_2026_(08).jpg" target="_blank" rel="noreferrer">harbour</a>;{' '}
        <a className="underline-offset-2 hover:underline" href="https://creativecommons.org/licenses/by-sa/4.0" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>) ·{' '}
        <a className="underline-offset-2 hover:underline" href="https://commons.wikimedia.org/wiki/File:The_City_of_Toronto_snowplough.jpg" target="_blank" rel="noreferrer">City of Toronto / Jose San Juan</a>{' '}
        (<a className="underline-offset-2 hover:underline" href="https://creativecommons.org/licenses/by/2.0" target="_blank" rel="noreferrer">CC BY 2.0</a>) ·{' '}
        <a className="underline-offset-2 hover:underline" href="https://commons.wikimedia.org/wiki/File:White_Spruce,_Brampton,_Ontario_(5322599282).jpg" target="_blank" rel="noreferrer">Allen McGregor</a>{' '}
        (CC BY 2.0) ·{' '}
        <a className="underline-offset-2 hover:underline" href="https://commons.wikimedia.org/wiki/File:Two_spruce_trees_on_a_winter%27s_day_(Unsplash).jpg" target="_blank" rel="noreferrer">Milo McDowell</a>{' '}
        (CC0). Cropped and resized.
      </p>
    </section>
  );
}
