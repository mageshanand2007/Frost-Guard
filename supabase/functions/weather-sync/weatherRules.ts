// FrostGuard AI — weather-to-operations rules.
// Pure functions only: no Deno, no Supabase, no network. The weather-sync Edge
// Function imports this file, and the Node unit tests import it too, so there is
// one implementation of the thresholds, the corridor risk and the alert planning.

export type RiskLevel = 'Low' | 'Moderate' | 'High' | 'Critical';
export type WeatherHazard = 'snowfall' | 'freezing-rain' | 'extreme-cold';
export type FreezingKind = 'none' | 'freezing-drizzle' | 'freezing-rain' | 'heavy-freezing-rain';

const RISK_RANK: Record<RiskLevel, number> = { Low: 0, Moderate: 1, High: 2, Critical: 3 };

export function maxLevel(levels: (RiskLevel | null)[]): RiskLevel | null {
  let best: RiskLevel | null = null;
  for (const level of levels) {
    if (level && (best === null || RISK_RANK[level] > RISK_RANK[best])) best = level;
  }
  return best;
}

const round1 = (v: number) => Math.round(v * 10) / 10;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Heuristic winter risk level from current conditions (the same rule the weather_current row uses). */
export function currentRiskLevel(snowCmHr: number, windKph: number, feelsLikeC: number): RiskLevel {
  if (snowCmHr >= 5 || windKph >= 60 || feelsLikeC <= -30) return 'Critical';
  if (snowCmHr >= 2.5 || windKph >= 40 || feelsLikeC <= -20) return 'High';
  if (snowCmHr > 0 || windKph >= 25 || feelsLikeC <= -10) return 'Moderate';
  return 'Low';
}

/** 0..0.98 risk index for a forecast day from snow, wind and wind chill. */
export function dayRiskIndex(snowCm: number, maxWindKph: number, minWindChillC: number): number {
  const snow = Math.min(0.45, snowCm * 0.05);
  const wind = Math.min(0.25, Math.max(0, maxWindKph - 25) * 0.01);
  const cold = Math.min(0.2, Math.max(0, -minWindChillC - 10) * 0.02);
  return round1(clamp(0.1 + snow + wind + cold, 0, 0.98) * 100) / 100;
}

/** Freezing precipitation kind from a WeatherAPI condition text (English). */
export function classifyFreezing(text: string): FreezingKind {
  const t = (text ?? '').toLowerCase();
  if (/(heavy|moderate or heavy) freezing rain/.test(t)) return 'heavy-freezing-rain';
  if (t.includes('freezing rain')) return 'freezing-rain';
  if (t.includes('freezing drizzle')) return 'freezing-drizzle';
  return 'none';
}

const FREEZING_RANK: Record<FreezingKind, number> = {
  none: 0,
  'freezing-drizzle': 1,
  'freezing-rain': 2,
  'heavy-freezing-rain': 3,
};

/** Forecast conditions the rules use. Every field comes from WeatherAPI; nothing is estimated locally. */
export interface WeatherObservation {
  observedAt: string;
  forecastDate: string;
  temperatureC: number;
  feelsLikeC: number;
  windKph: number;
  humidityPct: number;
  conditionText: string;
  /** Snowfall in the current hour (cm/h). */
  snowNowCmHr: number;
  /** Forecast snowfall total for the current local day (cm). */
  todaySnowCm: number;
  /** Highest hourly snowfall in the next 24 hours (cm/h). */
  next24MaxSnowCmHr: number;
  /** Lowest wind chill in the next 24 hours (°C). */
  next24MinWindChillC: number;
  /** Strongest freezing precipitation in the current condition or the next 24 hours. */
  next24Freezing: FreezingKind;
  /** Day-0 risk index from dayRiskIndex (shown on the forecast). */
  todayRiskIndex: number;
  todayMaxWindKph: number;
}

interface HourLike {
  time?: string;
  temp_c?: number;
  wind_kph?: number;
  snow_cm?: number;
  windchill_c?: number;
  feelslike_c?: number;
  condition?: { text?: string };
}

/** Maps a WeatherAPI current.json + forecast.json pair to the observation the rules use. */
export function buildObservation(current: any, forecast: any): WeatherObservation {
  const cur = current.current;
  const days: any[] = forecast.forecast.forecastday;
  const localtime = String(forecast.location.localtime);
  const localHour = Number(localtime.slice(11, 13));
  const todayHours: HourLike[] = days[0].hour;
  const nowHour = todayHours[localHour] ?? todayHours[0];

  // The next 24 hours, starting at the current local hour, across today and tomorrow.
  const allHours: HourLike[] = [...todayHours, ...(days[1]?.hour ?? [])];
  const window24 = allHours.slice(localHour, localHour + 24);

  let freezing: FreezingKind = classifyFreezing(String(cur.condition?.text ?? ''));
  for (const hour of window24) {
    const kind = classifyFreezing(String(hour.condition?.text ?? ''));
    if (FREEZING_RANK[kind] > FREEZING_RANK[freezing]) freezing = kind;
  }

  const windChills = window24.map((h) => Number(h.windchill_c ?? h.feelslike_c ?? 0));
  const snows = window24.map((h) => Number(h.snow_cm ?? 0));
  const todayWinds = todayHours.map((h) => Number(h.wind_kph ?? 0));
  const todaySnow = round1(Number(days[0].day?.totalsnow_cm ?? 0));
  const minTodayWindChill = Math.min(...todayHours.map((h) => Number(h.windchill_c ?? 0)));

  return {
    observedAt: localtime,
    forecastDate: String(days[0].date),
    temperatureC: round1(Number(cur.temp_c)),
    feelsLikeC: round1(Number(cur.feelslike_c)),
    windKph: Number(cur.wind_kph),
    humidityPct: Math.round(Number(cur.humidity)),
    conditionText: String(cur.condition?.text ?? ''),
    snowNowCmHr: round1(Number(nowHour.snow_cm ?? 0)),
    todaySnowCm: todaySnow,
    next24MaxSnowCmHr: round1(snows.length ? Math.max(...snows) : 0),
    next24MinWindChillC: windChills.length ? Math.min(...windChills) : minTodayWindChill,
    next24Freezing: freezing,
    todayRiskIndex: dayRiskIndex(todaySnow, Math.max(...todayWinds, 0), minTodayWindChill),
    todayMaxWindKph: Math.max(...todayWinds, 0),
  };
}

// ---------------------------------------------------------------------------
// Hazard thresholds
// ---------------------------------------------------------------------------

export const HAZARD_TITLE: Record<WeatherHazard, string> = {
  snowfall: 'Significant snowfall',
  'freezing-rain': 'Freezing rain',
  'extreme-cold': 'Dangerous cold',
};

/** Snowfall: today's forecast total (cm) or the hourly peak (cm/h), whichever is higher. */
export function snowfallLevel(dayCm: number, hourlyCmHr: number): RiskLevel | null {
  if (dayCm >= 15 || hourlyCmHr >= 5) return 'Critical';
  if (dayCm >= 10 || hourlyCmHr >= 2.5) return 'High';
  if (dayCm >= 5) return 'Moderate';
  return null;
}

export function freezingRainLevel(kind: FreezingKind): RiskLevel | null {
  if (kind === 'heavy-freezing-rain') return 'Critical';
  if (kind === 'freezing-rain') return 'High';
  if (kind === 'freezing-drizzle') return 'Moderate';
  return null;
}

/** Dangerous cold, judged on wind chill over the next 24 hours. */
export function extremeColdLevel(minWindChillC: number): RiskLevel | null {
  if (minWindChillC <= -30) return 'Critical';
  if (minWindChillC <= -20) return 'High';
  return null;
}

export interface HazardSignal {
  hazard: WeatherHazard;
  level: RiskLevel;
  title: string;
  detail: string;
}

/** Only hazards at or above the alert threshold are returned. */
export function evaluateHazards(obs: WeatherObservation): HazardSignal[] {
  const signals: HazardSignal[] = [];

  const snow = snowfallLevel(obs.todaySnowCm, obs.next24MaxSnowCmHr);
  if (snow) {
    signals.push({
      hazard: 'snowfall',
      level: snow,
      title: HAZARD_TITLE.snowfall,
      detail: `Forecast ${obs.todaySnowCm} cm today, up to ${obs.next24MaxSnowCmHr} cm/h in the next 24 h (WeatherAPI).`,
    });
  }

  const freezing = freezingRainLevel(obs.next24Freezing);
  if (freezing) {
    const label = obs.next24Freezing.replace(/-/g, ' ');
    signals.push({
      hazard: 'freezing-rain',
      level: freezing,
      title: HAZARD_TITLE['freezing-rain'],
      detail: `Forecast ${label} within the next 24 h (WeatherAPI).`,
    });
  }

  const cold = extremeColdLevel(obs.next24MinWindChillC);
  if (cold) {
    signals.push({
      hazard: 'extreme-cold',
      level: cold,
      title: HAZARD_TITLE['extreme-cold'],
      detail: `Wind chill forecast to reach ${obs.next24MinWindChillC} °C in the next 24 h (WeatherAPI).`,
    });
  }

  return signals;
}

// ---------------------------------------------------------------------------
// Corridor weather risk
// ---------------------------------------------------------------------------

export interface CorridorWeatherRisk {
  riskLevel: RiskLevel;
  riskScore: number;
  temperatureC: number;
  windChillC: number;
  snowForecastTodayCm: number;
  /** Forecast-based ice indicator (0..100). Derived from freezing precipitation; not a measurement. */
  iceIndicatorPct: number;
  observedAt: string;
  forecastDate: string;
  activeHazards: WeatherHazard[];
}

export function iceIndicatorPct(kind: FreezingKind): number {
  if (kind === 'heavy-freezing-rain') return 90;
  if (kind === 'freezing-rain') return 70;
  if (kind === 'freezing-drizzle') return 40;
  return 0;
}

/**
 * Corridor risk from the city-level forecast. Every corridor receives the same
 * WeatherAPI point forecast, so corridor risk currently varies only by corridor
 * identity in the alert plan, not by weather.
 */
export function corridorWeatherRisk(obs: WeatherObservation, signals: HazardSignal[]): CorridorWeatherRisk {
  const base = currentRiskLevel(obs.snowNowCmHr, obs.windKph, obs.feelsLikeC);
  return {
    riskLevel: maxLevel([base, ...signals.map((s) => s.level)]) ?? 'Low',
    riskScore: obs.todayRiskIndex,
    temperatureC: obs.temperatureC,
    windChillC: obs.feelsLikeC,
    snowForecastTodayCm: obs.todaySnowCm,
    iceIndicatorPct: iceIndicatorPct(obs.next24Freezing),
    observedAt: obs.observedAt,
    forecastDate: obs.forecastDate,
    activeHazards: signals.map((s) => s.hazard),
  };
}

// ---------------------------------------------------------------------------
// Alert planning (idempotent: replanning after an applied plan is a no-op)
// ---------------------------------------------------------------------------

/** Same normalisation as the dashboard's alertDedupeKey (services/alertService.ts). */
export function normaliseText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function alertDedupeKey(corridorName: string, title: string): string {
  return `${normaliseText(corridorName)}|${normaliseText(title)}`;
}

export interface CorridorRef {
  id: string;
  name: string;
}

/** A live (Open or Acknowledged) alert that the weather sync issued earlier. */
export interface LiveWeatherAlert {
  id: string;
  corridor: string;
  title: string;
  riskLevel: RiskLevel;
  detail: string;
  status: 'Open' | 'Acknowledged';
  dedupeKey: string;
}

export interface WeatherAlertPlan {
  create: { corridor: CorridorRef; signal: HazardSignal; dedupeKey: string }[];
  update: { id: string; riskLevel: RiskLevel; detail: string; dedupeKey: string }[];
  resolve: { id: string; dedupeKey: string }[];
}

/**
 * Compare the hazards that are active now with the live weather alerts.
 *  - active hazard with no live alert -> create
 *  - active hazard with a live alert whose severity or detail changed -> update in place
 *  - live alert whose hazard has cleared -> resolve
 *  - extra live duplicates for one key -> resolve (the database should prevent these)
 * The caller passes only alerts with source 'weather', so operator alerts are never touched.
 */
export function planWeatherAlerts(
  corridors: CorridorRef[],
  signals: HazardSignal[],
  live: LiveWeatherAlert[],
): WeatherAlertPlan {
  const wanted = new Map<string, { corridor: CorridorRef; signal: HazardSignal; dedupeKey: string }>();
  for (const corridor of corridors) {
    for (const signal of signals) {
      const dedupeKey = alertDedupeKey(corridor.name, signal.title);
      if (!wanted.has(dedupeKey)) wanted.set(dedupeKey, { corridor, signal, dedupeKey });
    }
  }

  const plan: WeatherAlertPlan = { create: [], update: [], resolve: [] };
  const kept = new Map<string, LiveWeatherAlert>();

  for (const alert of live) {
    if (!wanted.has(alert.dedupeKey) || kept.has(alert.dedupeKey)) {
      plan.resolve.push({ id: alert.id, dedupeKey: alert.dedupeKey });
      continue;
    }
    kept.set(alert.dedupeKey, alert);
  }

  for (const [dedupeKey, want] of wanted) {
    const existing = kept.get(dedupeKey);
    if (!existing) {
      plan.create.push(want);
      continue;
    }
    if (existing.riskLevel !== want.signal.level || existing.detail !== want.signal.detail) {
      plan.update.push({ id: existing.id, riskLevel: want.signal.level, detail: want.signal.detail, dedupeKey });
    }
  }

  return plan;
}

/** The stored alert record for a new weather alert. Matches the dashboard's AlertRecord shape plus source. */
export function weatherAlertData(
  id: string,
  corridor: CorridorRef,
  signal: HazardSignal,
  nowIso: string,
) {
  return {
    id,
    createdAt: nowIso,
    title: signal.title,
    corridor: corridor.name,
    corridorId: corridor.id,
    riskLevel: signal.level,
    channel: 'Internal',
    incidentId: null,
    status: 'Open',
    dedupeKey: alertDedupeKey(corridor.name, signal.title),
    acknowledgedAt: null,
    resolvedAt: null,
    source: 'weather',
    detail: signal.detail,
  };
}
