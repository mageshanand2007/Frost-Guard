// FrostGuard AI — Toronto weather sync.
// Calls WeatherAPI.com (current + 7-day forecast + alerts) with the server-side
// secret WEATHERAPI_KEY, then writes the results to Supabase. The key never
// reaches the browser. Invoked by signed-in users (JWT verified by default).
//
// After the weather rows are stored, the same forecast is applied to the
// monitored corridors (corridors.data) and to operational alerts (alerts, with
// source 'weather'). The rules live in weatherRules.ts and are unit-tested.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import {
  buildObservation,
  corridorWeatherRisk,
  currentRiskLevel,
  dayRiskIndex,
  evaluateHazards,
  planWeatherAlerts,
  weatherAlertData,
  type LiveWeatherAlert,
} from './weatherRules.ts';

const API_BASE = 'https://api.weatherapi.com/v1';
const LOCATION = 'Toronto';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });

const round1 = (v: number) => Math.round(v * 10) / 10;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);

  const apiKey = Deno.env.get('WEATHERAPI_KEY');
  if (!apiKey) return json({ error: 'WEATHERAPI_KEY secret is not configured' }, 500);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } },
  );

  const query = (extra: Record<string, string>) =>
    new URLSearchParams({ key: apiKey, q: LOCATION, aqi: 'no', ...extra }).toString();

  const [currentRes, forecastRes] = await Promise.all([
    fetch(`${API_BASE}/current.json?${query({})}`),
    fetch(`${API_BASE}/forecast.json?${query({ days: '7', alerts: 'yes' })}`),
  ]);
  // Never echo upstream bodies: they can contain request details.
  if (!currentRes.ok || !forecastRes.ok) {
    return json({ error: 'WeatherAPI request failed', current: currentRes.status, forecast: forecastRes.status }, 502);
  }

  const current = await currentRes.json();
  const forecast = await forecastRes.json();
  const days: any[] = forecast.forecast.forecastday;
  const obs = buildObservation(current, forecast);
  const nowIso = new Date().toISOString();

  // 1) Current conditions -> weather_current (singleton 'toronto')
  const weather = {
    temperatureC: round1(current.current.temp_c),
    locationLabel: 'Toronto, ON',
    windKmh: Math.round(current.current.wind_kph),
    humidityPct: Math.round(current.current.humidity),
    snowfallCmHr: obs.snowNowCmHr,
    riskLevel: currentRiskLevel(obs.snowNowCmHr, current.current.wind_kph, current.current.feelslike_c),
    conditionLabel: `${current.current.condition.text} · Wind chill ${round1(current.current.feelslike_c)} °C`,
  };
  const { error: wErr } = await admin
    .from('weather_current')
    .upsert({ id: 'toronto', status: weather.riskLevel, data: weather });
  if (wErr) return json({ error: `weather_current: ${wErr.message}` }, 500);

  // 2) 7-day forecast -> forecast_points (one point per day, hourOffset = day * 24)
  const points = days.map((d, i) => {
    const minWindChill = Math.min(...d.hour.map((h: { windchill_c: number }) => h.windchill_c));
    const snowCm = round1(Number(d.day.totalsnow_cm ?? 0));
    const date = new Date(`${d.date}T12:00:00Z`);
    return {
      hourOffset: i * 24,
      label: i === 0 ? 'Today' : date.toLocaleDateString('en-CA', { weekday: 'short', timeZone: 'UTC' }),
      riskIndex: dayRiskIndex(snowCm, d.day.maxwind_kph, minWindChill),
      snowfallCm: snowCm,
      windChillC: Math.round(minWindChill),
    };
  });
  const { error: fErr } = await admin
    .from('forecast_points')
    .upsert(points.map((p) => ({ id: `h${p.hourOffset}`, status: null, data: p })), { onConflict: 'id' });
  if (fErr) return json({ error: `forecast_points: ${fErr.message}` }, 500);
  // Replace the whole forecast set: drop points (e.g. old 12-hour seed rows) that are no longer issued.
  const { data: existingPoints } = await admin.from('forecast_points').select('id');
  const pointIds = new Set(points.map((p) => `h${p.hourOffset}`));
  const stalePoints = (existingPoints ?? []).map((r) => r.id as string).filter((id) => !pointIds.has(id));
  if (stalePoints.length) await admin.from('forecast_points').delete().in('id', stalePoints);

  // 3) Alerts -> weather_alerts; remove alerts that are no longer issued
  const alerts: any[] = forecast.alerts?.alert ?? [];
  const alertRows = alerts.map((a, i) => {
    const id = String(a.id ?? `${a.event ?? 'alert'}-${a.effective ?? i}`).slice(0, 120);
    return { id, status: a.severity ?? null, data: { id, headline: a.headline ?? a.event ?? 'Weather alert', severity: a.severity ?? null, event: a.event ?? null, effective: a.effective ?? null, expires: a.expires ?? null } };
  });
  if (alertRows.length) {
    const { error } = await admin.from('weather_alerts').upsert(alertRows, { onConflict: 'id' });
    if (error) return json({ error: `weather_alerts: ${error.message}` }, 500);
  }
  const { data: existing } = await admin.from('weather_alerts').select('id');
  const keep = new Set(alertRows.map((r) => r.id));
  const stale = (existing ?? []).map((r) => r.id as string).filter((id) => !keep.has(id));
  if (stale.length) await admin.from('weather_alerts').delete().in('id', stale);

  // 4) Corridor risk from the same forecast -> corridors.data (every monitored corridor).
  const signals = evaluateHazards(obs);
  const risk = corridorWeatherRisk(obs, signals);
  const { data: corridorRows, error: cErr } = await admin.from('corridors').select('id,status,data');
  if (cErr) return json({ error: `corridors: ${cErr.message}` }, 500);
  const corridorList = (corridorRows ?? []) as { id: string; status: string | null; data: any }[];
  const updatedEst = new Date(nowIso).toLocaleTimeString('en-CA', {
    timeZone: 'America/Toronto',
    hour: '2-digit',
    minute: '2-digit',
  });
  const corridorUpserts = corridorList.map((row) => ({
    id: row.id,
    status: row.status,
    data: {
      ...row.data,
      riskLevel: risk.riskLevel,
      riskScore: risk.riskScore,
      temperatureC: risk.temperatureC,
      windChillC: risk.windChillC,
      snowAccumulationCm: risk.snowForecastTodayCm,
      iceProbabilityPct: risk.iceIndicatorPct,
      lastUpdatedEst: `${updatedEst} ET`,
      weatherBasis: {
        source: 'WeatherAPI.com',
        location: 'Toronto, ON (city point forecast)',
        observedAt: risk.observedAt,
        forecastDate: risk.forecastDate,
        activeHazards: risk.activeHazards,
        note: 'Same city forecast applied to every corridor; snow is the forecast total for today, not a measurement.',
      },
      provenance: { sourceKind: 'verified-live', sourceName: 'WeatherAPI.com (Toronto forecast)', verifiedAt: nowIso },
    },
  }));
  if (corridorUpserts.length) {
    const { error } = await admin.from('corridors').upsert(corridorUpserts, { onConflict: 'id' });
    if (error) return json({ error: `corridors: ${error.message}` }, 500);
  }

  // 5) Weather alerts: create missing, update changed, resolve cleared. Only source 'weather' rows are considered.
  const { data: liveRows, error: lErr } = await admin
    .from('alerts')
    .select('id,status,data')
    .in('status', ['Open', 'Acknowledged']);
  if (lErr) return json({ error: `alerts: ${lErr.message}` }, 500);
  const liveAll = (liveRows ?? []) as { id: string; status: 'Open' | 'Acknowledged'; data: any }[];
  const liveWeather = liveAll.filter((row) => row.data?.source === 'weather');
  const live: LiveWeatherAlert[] = liveWeather.map((row) => ({
    id: row.id,
    corridor: String(row.data.corridor ?? ''),
    title: String(row.data.title ?? ''),
    riskLevel: row.data.riskLevel,
    detail: String(row.data.detail ?? ''),
    status: row.status,
    dedupeKey: String(row.data.dedupeKey ?? ''),
  }));
  const plan = planWeatherAlerts(
    corridorList.map((c) => ({ id: c.id, name: String(c.data?.name ?? c.id) })),
    signals,
    live,
  );

  const counts = { created: 0, updated: 0, resolved: 0, duplicatesSkipped: 0 };
  const errors: string[] = [];

  for (const item of plan.create) {
    const id = `ALR-WX-${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}`;
    const { error } = await admin
      .from('alerts')
      .insert({ id, status: 'Open', data: weatherAlertData(id, item.corridor, item.signal, nowIso) });
    if (!error) {
      counts.created += 1;
    } else if (error.code === '23505' || /alerts_open_dedupe_uidx|duplicate key/i.test(error.message)) {
      // Another sync or an operator already holds this live alert. The unique index prevents a second one.
      counts.duplicatesSkipped += 1;
    } else {
      errors.push(`create ${item.dedupeKey}: ${error.message}`);
    }
  }

  const rowById = new Map(liveWeather.map((row) => [row.id, row]));
  for (const item of plan.update) {
    const row = rowById.get(item.id);
    if (!row) continue;
    const { error } = await admin
      .from('alerts')
      .update({ data: { ...row.data, riskLevel: item.riskLevel, detail: item.detail, updatedAt: nowIso } })
      .eq('id', item.id)
      .in('status', ['Open', 'Acknowledged']);
    if (error) errors.push(`update ${item.id}: ${error.message}`);
    else counts.updated += 1;
  }

  for (const item of plan.resolve) {
    const row = rowById.get(item.id);
    const data = row ? row.data : {};
    const { error } = await admin
      .from('alerts')
      .update({
        status: 'Resolved',
        data: { ...data, resolvedAt: nowIso, resolvedReason: 'Forecast no longer meets the alert threshold' },
      })
      .eq('id', item.id)
      .in('status', ['Open', 'Acknowledged']);
    if (error) errors.push(`resolve ${item.id}: ${error.message}`);
    else counts.resolved += 1;
  }

  if (errors.length) return json({ error: 'weather alerts partly applied', details: errors, counts }, 500);

  return json({
    ok: true,
    location: `${forecast.location.name}, ${forecast.location.region}`,
    updatedAt: nowIso,
    forecastDays: points.length,
    alerts: alertRows.length,
    corridors: corridorUpserts.length,
    activeHazards: signals.map((s) => s.hazard),
    weatherAlerts: counts,
  });
});
