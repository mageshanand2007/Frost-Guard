// Unit checks for the weather-to-operations flow (no network, no Supabase).
// Run with:  npm run test:weather-rules
// Covers WeatherAPI mapping, hazard thresholds, corridor risk, and the alert plan
// (create, update, resolve, duplicate prevention, idempotent replanning).
//
// The forecast objects below are TEST FIXTURES shaped like WeatherAPI responses.
// They exist only in this file. The app never uses them at runtime.
import assert from 'node:assert/strict';
import {
  alertDedupeKey,
  buildObservation,
  classifyFreezing,
  corridorWeatherRisk,
  currentRiskLevel,
  evaluateHazards,
  extremeColdLevel,
  freezingRainLevel,
  planWeatherAlerts,
  snowfallLevel,
  weatherAlertData,
  type CorridorRef,
  type HazardSignal,
  type LiveWeatherAlert,
} from '../supabase/functions/weather-sync/weatherRules';
import { alertDedupeKey as appDedupeKey } from '@/services/alertService';

let passed = 0;
const failures: string[] = [];
function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (err) {
    failures.push(name);
    console.log(`FAIL  ${name}\n      ${(err as Error).message}`);
  }
}

// ---- Test fixtures (WeatherAPI-shaped) -------------------------------------
interface HourOpts {
  snow?: number;
  condition?: string;
  windChill?: number;
}
function hours(overrides: Record<number, HourOpts> = {}, base: HourOpts = {}) {
  return Array.from({ length: 24 }, (_, h) => {
    const o = { ...base, ...(overrides[h] ?? {}) };
    return {
      time: `2026-12-19 ${String(h).padStart(2, '0')}:00`,
      temp_c: -6,
      wind_kph: 18,
      snow_cm: o.snow ?? 0,
      windchill_c: o.windChill ?? -12,
      feelslike_c: o.windChill ?? -12,
      condition: { text: o.condition ?? 'Cloudy' },
    };
  });
}

function fixture(opts: {
  localHour?: number;
  todaySnow?: number;
  todayHours?: Record<number, HourOpts>;
  tomorrowHours?: Record<number, HourOpts>;
  base?: HourOpts;
  currentCondition?: string;
} = {}) {
  const hh = String(opts.localHour ?? 10).padStart(2, '0');
  const current = {
    current: {
      temp_c: -6,
      feelslike_c: -12,
      wind_kph: 18,
      humidity: 62,
      condition: { text: opts.currentCondition ?? 'Light snow' },
    },
  };
  const forecast = {
    location: { name: 'Toronto', region: 'Ontario', localtime: `2026-12-19 ${hh}:00` },
    forecast: {
      forecastday: [
        {
          date: '2026-12-19',
          day: { totalsnow_cm: opts.todaySnow ?? 0, maxwind_kph: 20 },
          hour: hours(opts.todayHours, opts.base),
        },
        {
          date: '2026-12-20',
          day: { totalsnow_cm: 0, maxwind_kph: 10 },
          hour: hours(opts.tomorrowHours, opts.base),
        },
      ],
    },
    alerts: { alert: [] },
  };
  return { current, forecast };
}

const CORRIDORS: CorridorRef[] = [
  { id: 'COR-GAR', name: 'Gardiner Expressway (Humber Bay – DVP)' },
  { id: 'COR-401', name: 'Highway 401 Express & Collector (427 – Meadowvale)' },
];

/** Applies a plan to a live-alert list the way the Edge Function does, so replanning can be checked. */
function applyPlan(live: LiveWeatherAlert[], plan: ReturnType<typeof planWeatherAlerts>): LiveWeatherAlert[] {
  let next = live.filter((a) => !plan.resolve.some((r) => r.id === a.id));
  next = next.map((a) => {
    const u = plan.update.find((x) => x.id === a.id);
    return u ? { ...a, riskLevel: u.riskLevel, detail: u.detail } : a;
  });
  for (const c of plan.create) {
    next.push({
      id: `NEW-${next.length}-${c.dedupeKey}`,
      corridor: c.corridor.name,
      title: c.signal.title,
      riskLevel: c.signal.level,
      detail: c.signal.detail,
      status: 'Open',
      dedupeKey: c.dedupeKey,
    });
  }
  return next;
}

const sig = (title: string, level: HazardSignal['level'], detail = 'd'): HazardSignal => ({
  hazard: 'snowfall',
  level,
  title,
  detail,
});

// ---- Mapping and thresholds ------------------------------------------------

test('mapping: a day with no hazard produces no signals; corridor risk uses the existing current-conditions rule', () => {
  const { current, forecast } = fixture({ currentCondition: 'Cloudy' });
  const obs = buildObservation(current, forecast);
  const signals = evaluateHazards(obs);
  assert.deepEqual(signals, []);
  // Feels-like -12 °C is Moderate under the existing weather_current rule (<= -10).
  assert.equal(corridorWeatherRisk(obs, signals).riskLevel, currentRiskLevel(0, 18, -12));
  assert.equal(corridorWeatherRisk(obs, signals).riskLevel, 'Moderate');
});

test('mapping: observation reads the forecast from the current local hour', () => {
  const { current, forecast } = fixture({ localHour: 10, todayHours: { 10: { snow: 3 } } });
  const obs = buildObservation(current, forecast);
  assert.equal(obs.snowNowCmHr, 3);
  assert.equal(obs.observedAt, '2026-12-19 10:00');
});

test('mapping: freezing rain beyond the next 24 hours is ignored', () => {
  // Local hour 10; hour index 40 (tomorrow 16:00) is outside the 24-hour window [10, 34).
  const { current, forecast } = fixture({ localHour: 10, tomorrowHours: { 16: { condition: 'Freezing rain' } } });
  const obs = buildObservation(current, forecast);
  assert.equal(obs.next24Freezing, 'none');
});

test('mapping: freezing rain inside the next 24 hours is detected', () => {
  const { current, forecast } = fixture({ localHour: 10, todayHours: { 15: { condition: 'Freezing rain' } } });
  assert.equal(buildObservation(current, forecast).next24Freezing, 'freezing-rain');
});

test('snowfall: thresholds at 5, 10 and 15 cm, and hourly peaks at 2.5 and 5 cm/h', () => {
  assert.equal(snowfallLevel(4.9, 0), null);
  assert.equal(snowfallLevel(5, 0), 'Moderate');
  assert.equal(snowfallLevel(10, 0), 'High');
  assert.equal(snowfallLevel(15, 0), 'Critical');
  assert.equal(snowfallLevel(0, 2.5), 'High');
  assert.equal(snowfallLevel(0, 5), 'Critical');
});

test('freezing rain: classification and level', () => {
  assert.equal(classifyFreezing('Moderate or heavy freezing rain'), 'heavy-freezing-rain');
  assert.equal(classifyFreezing('Light freezing rain'), 'freezing-rain');
  assert.equal(classifyFreezing('Patchy freezing drizzle nearby'), 'freezing-drizzle');
  assert.equal(classifyFreezing('Light snow'), 'none');
  assert.equal(freezingRainLevel('heavy-freezing-rain'), 'Critical');
  assert.equal(freezingRainLevel('freezing-rain'), 'High');
  assert.equal(freezingRainLevel('freezing-drizzle'), 'Moderate');
  assert.equal(freezingRainLevel('none'), null);
});

test('dangerous cold: wind chill thresholds at -20 and -30 °C', () => {
  assert.equal(extremeColdLevel(-19), null);
  assert.equal(extremeColdLevel(-20), 'High');
  assert.equal(extremeColdLevel(-30), 'Critical');
});

test('corridor risk: highest hazard wins and riskScore is the day-0 forecast index', () => {
  const { current, forecast } = fixture({ todaySnow: 12, todayHours: { 15: { condition: 'Heavy freezing rain' } } });
  const obs = buildObservation(current, forecast);
  const signals = evaluateHazards(obs);
  const risk = corridorWeatherRisk(obs, signals);
  assert.equal(risk.riskLevel, 'Critical');
  assert.equal(risk.riskScore, obs.todayRiskIndex);
  assert.equal(risk.iceIndicatorPct, 90);
  assert.equal(risk.snowForecastTodayCm, 12);
});

test('current risk: matches the weather_current rule', () => {
  assert.equal(currentRiskLevel(5, 0, 0), 'Critical');
  assert.equal(currentRiskLevel(0, 0, -25), 'High');
  assert.equal(currentRiskLevel(0, 0, 5), 'Low');
});

// ---- Alert planning --------------------------------------------------------

test('alert key: identical to the dashboard dedupe key', () => {
  const name = '  Highway 401   Express & Collector (427 – Meadowvale) ';
  assert.equal(alertDedupeKey(name, 'Freezing rain'), appDedupeKey(name, 'Freezing rain'));
});

test('plan: a new hazard creates one alert per corridor', () => {
  const plan = planWeatherAlerts(CORRIDORS, [sig('Freezing rain', 'High')], []);
  assert.equal(plan.create.length, 2);
  assert.deepEqual(plan.update, []);
  assert.deepEqual(plan.resolve, []);
});

test('duplicates: replanning after an applied plan creates nothing (idempotent)', () => {
  const signals = [sig('Significant snowfall', 'High'), sig('Freezing rain', 'Critical')];
  const first = planWeatherAlerts(CORRIDORS, signals, []);
  const live = applyPlan([], first);
  assert.equal(live.length, 4);
  const second = planWeatherAlerts(CORRIDORS, signals, live);
  assert.deepEqual(second, { create: [], update: [], resolve: [] });
});

test('duplicates: two live alerts with one key keep one and resolve the extra', () => {
  const key = alertDedupeKey(CORRIDORS[0].name, 'Freezing rain');
  const base = { corridor: CORRIDORS[0].name, title: 'Freezing rain', riskLevel: 'High' as const, detail: 'd', status: 'Open' as const, dedupeKey: key };
  const plan = planWeatherAlerts([CORRIDORS[0]], [sig('Freezing rain', 'High', 'd')], [
    { ...base, id: 'A' },
    { ...base, id: 'B' },
  ]);
  assert.deepEqual(plan.create, []);
  assert.deepEqual(plan.resolve.map((r) => r.id), ['B']);
});

test('update: a severity change updates the live alert in place, without a new one', () => {
  const key = alertDedupeKey(CORRIDORS[0].name, 'Freezing rain');
  const live: LiveWeatherAlert[] = [
    { id: 'A', corridor: CORRIDORS[0].name, title: 'Freezing rain', riskLevel: 'High', detail: 'old', status: 'Acknowledged', dedupeKey: key },
  ];
  const plan = planWeatherAlerts([CORRIDORS[0]], [sig('Freezing rain', 'Critical', 'new')], live);
  assert.deepEqual(plan.create, []);
  assert.deepEqual(plan.resolve, []);
  assert.deepEqual(plan.update, [{ id: 'A', riskLevel: 'Critical', detail: 'new', dedupeKey: key }]);
});

test('resolve: a cleared hazard resolves its live alert', () => {
  const key = alertDedupeKey(CORRIDORS[0].name, 'Freezing rain');
  const live: LiveWeatherAlert[] = [
    { id: 'A', corridor: CORRIDORS[0].name, title: 'Freezing rain', riskLevel: 'High', detail: 'd', status: 'Open', dedupeKey: key },
  ];
  const plan = planWeatherAlerts([CORRIDORS[0]], [], live);
  assert.deepEqual(plan.resolve, [{ id: 'A', dedupeKey: key }]);
  assert.deepEqual(plan.create, []);
});

test('scope: only the alerts passed in are considered, so operator alerts are never resolved', () => {
  // The Edge Function passes only rows with source 'weather'. An operator alert with the
  // same corridor and title is not in the list, so the planner neither resolves nor updates it.
  const plan = planWeatherAlerts(CORRIDORS, [], []);
  assert.deepEqual(plan, { create: [], update: [], resolve: [] });
});

test('stored record: weather alerts carry source, channel and the shared dedupe key', () => {
  const data = weatherAlertData('ALR-WX-1', CORRIDORS[0], sig('Freezing rain', 'High', 'Forecast freezing rain'), '2026-12-19T10:00:00.000Z');
  assert.equal(data.source, 'weather');
  assert.equal(data.channel, 'Internal');
  assert.equal(data.status, 'Open');
  assert.equal(data.dedupeKey, alertDedupeKey(CORRIDORS[0].name, 'Freezing rain'));
  assert.equal(data.corridorId, 'COR-GAR');
});

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length > 0) {
  console.log(`Failed: ${failures.join('; ')}`);
  process.exit(1);
}
