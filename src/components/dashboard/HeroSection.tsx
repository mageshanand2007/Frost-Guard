import { CloudSnow, Wind } from '@phosphor-icons/react';
import { useTorontoClock } from '@/hooks/useTorontoClock';
import type { RiskLevel, ThemeMode, WeatherSummary } from '@/types/shell';

interface HeroSectionProps {
  weather: WeatherSummary;
  theme: ThemeMode;
}

const RISK_PILL_STYLES: Record<RiskLevel, string> = {
  Low: 'bg-status-nominal-bg border-status-nominal-border text-status-nominal',
  Moderate: 'bg-sev-high-bg border-sev-high-border text-sev-high',
  High: 'bg-sev-critical-bg border-sev-critical-border text-sev-critical',
  Critical: 'bg-sev-critical-solid border-sev-critical-solid text-white',
};

export function HeroSection({ weather, theme }: HeroSectionProps) {
  const { time, zone } = useTorontoClock();
  const isLight = theme === 'daylight-field';

  return (
    <section
      aria-label="Toronto winter operations overview hero"
      className="relative overflow-hidden rounded-[var(--radius-lg)] border border-subtle"
    >
      {/* Background photographic winter imagery */}
      <img
        src="/images/toronto-winter-hero.jpg"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />

      {/* Atmospheric scrim preserving legibility in both themes */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background: isLight
            ? 'linear-gradient(90deg, rgba(8, 25, 43, 0.88) 0%, rgba(11, 33, 56, 0.72) 55%, rgba(11, 33, 56, 0.56) 100%)'
            : 'linear-gradient(90deg, rgba(6, 21, 34, 0.90) 0%, rgba(6, 21, 34, 0.62) 52%, rgba(6, 21, 34, 0.54) 100%), linear-gradient(180deg, rgba(6, 21, 34, 0.15) 0%, rgba(6, 21, 34, 0.88) 100%)',
        }}
      />

      <div className="relative z-10 flex flex-col justify-between gap-4 px-5 py-5 sm:px-7 sm:py-6 lg:flex-row lg:items-center">
        {/* Left: Hero Display Headline */}
        <div className="max-w-xl">
          <h1 className="text-[28px] leading-[1.15] font-bold tracking-[-0.025em] sm:text-[34px] lg:text-[38px]">
            <span className="block text-[#4ADE80]">
              AI-Powered Winter
            </span>
            <span className="block text-white">
              Risk &amp; Response Platform
            </span>
          </h1>
          <p className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] font-medium tracking-[0.02em] text-slate-200 sm:text-[14px]">
            <span>Detect</span>
            <span aria-hidden="true" className="text-slate-400">•</span>
            <span>Predict</span>
            <span aria-hidden="true" className="text-slate-400">•</span>
            <span>Prevent</span>
            <span aria-hidden="true" className="text-slate-400">•</span>
            <span>Respond</span>
          </p>
        </div>

        {/* Right: Floating Weather & Operational Information Panel */}
        <div
          aria-label="Toronto current winter weather and operational risk"
          className="grid grid-cols-2 items-center gap-3 rounded-[var(--radius-lg)] border border-white/15 bg-[#0A1E30]/78 px-4 py-3.5 text-white shadow-[0_12px_32px_rgba(2,8,16,0.45)] backdrop-blur-md sm:grid-cols-4 sm:gap-0 sm:px-5"
        >
          {/* Temp & Location */}
          <div className="flex items-center gap-3 sm:pr-5">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/8 text-[#38BDF8]">
              <CloudSnow size={26} weight="duotone" aria-hidden="true" />
            </span>
            <div>
              <div className="fg-tabular text-[22px] leading-6 font-bold tracking-[-0.02em]">
                {weather.temperatureC} °C
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-slate-300">
                {weather.locationLabel}
              </div>
            </div>
          </div>

          {/* Wind */}
          <div className="sm:border-l sm:border-white/12 sm:px-5">
            <div className="flex items-center gap-1 text-[11px] font-medium text-slate-300">
              <Wind size={12} weight="regular" aria-hidden="true" />
              <span>Wind</span>
            </div>
            <div className="fg-tabular mt-0.5 text-[15px] font-semibold text-white">
              {weather.windKmh} km/h
            </div>
            <div className="font-mono text-[10px] text-slate-400">
              Snow {weather.snowfallCmHr} cm/h
            </div>
          </div>

          {/* Humidity */}
          <div className="sm:border-l sm:border-white/12 sm:px-5">
            <div className="text-[11px] font-medium text-slate-300">
              Humidity
            </div>
            <div className="fg-tabular mt-0.5 text-[15px] font-semibold text-white">
              {weather.humidityPct}%
            </div>
            <div className="fg-tabular font-mono text-[10px] text-slate-400">
              {time} {zone}
            </div>
          </div>

          {/* Winter Risk Pill */}
          <div className="sm:border-l sm:border-white/12 sm:pl-5">
            <div className="mb-1 text-[11px] font-medium text-slate-300">
              Winter Risk
            </div>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${RISK_PILL_STYLES[weather.riskLevel]}`}
            >
              {weather.riskLevel}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
