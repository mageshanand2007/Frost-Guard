// FrostGuard AI — Toronto weather sync.
// Calls WeatherAPI.com (current + 7-day forecast + alerts) with the server-side
// secret WEATHERAPI_KEY, then writes the results to Supabase. The key never
// reaches the browser. Invoked by signed-in users (JWT verified by default).
import { createClient } from 'jsr:@supabase/supabase-js@2';

const API_BASE = 'https://api.weatherapi.com/v1';
const LOCATION = 'Toronto';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface HourLike {
  time: string;
  temp_c: number;
  wind_kph: number;
  snow_cm: number;
  windchill_c: number;
  feelslike_c: number;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

/** Heuristic winter risk level from current conditions (documented in the dashboard). */
function currentRiskLevel(snowCmHr: number, windKph: number, feelsLikeC: number) {
  if (snowCmHr >= 5 || windKph >= 60 || feelsLikeC <= -30) return 'Critical';
  if (snowCmHr >= 2.5 || windKph >= 40 || feelsLikeC <= -20) return 'High';
  if (snowCmHr > 0 || windKph >= 25 || feelsLikeC <= -10) return 'Moderate';
  return 'Low';
}

/** 0..0.98 risk index for a forecast day from snow, wind and wind chill. */
function dayRiskIndex(snowCm: number, maxWindKph: number, minWindChillC: number) {
  const snow = Math.min(0.45, snowCm * 0.05);
  const wind = Math.min(0.25, Math.max(0, maxWindKph - 25) * 0.01);
  const cold = Math.min(0.2, Math.max(0, -minWindChillC - 10) * 0.02);
  return round1(clamp(0.1 + snow + wind + cold, 0, 0.98) * 100) / 100;
}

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
  const cur = current.current;
  const days: any[] = forecast.forecast.forecastday;
  const localHour = Number(String(forecast.location.localtime).slice(11, 13));
  const todayHours: HourLike[] = days[0].hour;
  const nowHour = todayHours[localHour] ?? todayHours[0];
  const snowNow = Number(nowHour.snow_cm ?? 0);

  // 1) Current conditions -> weather_current (singleton 'toronto')
  const weather = {
    temperatureC: round1(cur.temp_c),
    locationLabel: 'Toronto, ON',
    windKmh: Math.round(cur.wind_kph),
    humidityPct: Math.round(cur.humidity),
    snowfallCmHr: round1(snowNow),
    riskLevel: currentRiskLevel(snowNow, cur.wind_kph, cur.feelslike_c),
    conditionLabel: `${cur.condition.text} · Wind chill ${round1(cur.feelslike_c)} °C`,
  };
  const { error: wErr } = await admin
    .from('weather_current')
    .upsert({ id: 'toronto', status: weather.riskLevel, data: weather });
  if (wErr) return json({ error: `weather_current: ${wErr.message}` }, 500);

  // 2) 7-day forecast -> forecast_points (one point per day, hourOffset = day * 24)
  const points = days.map((d, i) => {
    const minWindChill = Math.min(...d.hour.map((h: HourLike) => h.windchill_c));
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

  return json({
    ok: true,
    location: `${forecast.location.name}, ${forecast.location.region}`,
    updatedAt: new Date().toISOString(),
    forecastDays: points.length,
    alerts: alertRows.length,
  });
});
