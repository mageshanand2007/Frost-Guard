// Unit checks for the Live Map model and popup rules (no network, no React).
// Run with:  npm run test:live-map-logic
// Bundled with esbuild so the "@/..." aliases resolve, then run with Node.
import assert from 'node:assert/strict';
import {
  asPlottable,
  buildLiveMapModel,
  describePositionSource,
  emptyLayerMessage,
  GTA_BOUNDS,
  isHighRisk,
  isPlottableLatLng,
  plottablePolyline,
  type LiveMapInput,
} from '@/services/liveMapModel';
import { incidentPopupHtml, vehiclePopupHtml } from '@/components/corridor/mapPopups';
import { TORONTO_CORRIDORS, TORONTO_RISK_ZONES, CRITICAL_INFRASTRUCTURE, WARMING_CENTRES, INITIAL_FLEET_POSITIONS } from '@/data/corridorMonitoringData';
import { INITIAL_FLEET_ROUTES, INITIAL_FLEET_VEHICLES } from '@/data/fleetData';
import { INITIAL_INCIDENTS } from '@/data/torontoOperations';
import type { FleetVehicle } from '@/types/fleet';
import type { WinterIncident } from '@/types/shell';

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

const TORONTO = { lat: 43.65, lng: -79.38 };

test('coordinates: finite values inside the GTA box are plottable', () => {
  assert.equal(isPlottableLatLng(TORONTO.lat, TORONTO.lng), true);
  assert.deepEqual(asPlottable(TORONTO.lat, TORONTO.lng), [TORONTO.lat, TORONTO.lng]);
});

test('coordinates: (0,0), NaN, null, strings and out-of-GTA points are rejected', () => {
  assert.equal(isPlottableLatLng(0, 0), false);
  assert.equal(isPlottableLatLng(Number.NaN, -79.38), false);
  assert.equal(isPlottableLatLng(null, -79.38), false);
  assert.equal(isPlottableLatLng('43.65', '-79.38'), false);
  assert.equal(isPlottableLatLng(GTA_BOUNDS.north + 0.5, -79.38), false);
  assert.equal(isPlottableLatLng(43.65, GTA_BOUNDS.east + 1), false);
  assert.equal(asPlottable(undefined, -79.38), null);
});

test('polylines: invalid points are dropped, the rest kept in order', () => {
  const out = plottablePolyline([
    [43.65, -79.38],
    [0, 0],
    [43.66, -79.39],
  ] as [number, number][]);
  assert.deepEqual(out, [
    [43.65, -79.38],
    [43.66, -79.39],
  ]);
  assert.deepEqual(plottablePolyline(undefined), []);
});

test('risk: High and Critical are high risk, the rest are not', () => {
  assert.equal(isHighRisk('Critical'), true);
  assert.equal(isHighRisk('High'), true);
  assert.equal(isHighRisk('Moderate'), false);
  assert.equal(isHighRisk('Low'), false);
});

test('provenance: only verified-live positions are called live', () => {
  assert.deepEqual(describePositionSource({ sourceKind: 'verified-live', sourceName: 'x', verifiedAt: null }), {
    label: 'Live GPS',
    simulated: false,
  });
  assert.deepEqual(describePositionSource({ sourceKind: 'sample', sourceName: 'x', verifiedAt: null }), {
    label: 'Simulated GPS',
    simulated: true,
  });
  assert.deepEqual(describePositionSource(undefined), { label: 'Simulated GPS', simulated: true });
});

const baseInput = (): LiveMapInput => ({
  corridors: TORONTO_CORRIDORS,
  riskZones: TORONTO_RISK_ZONES,
  infrastructure: CRITICAL_INFRASTRUCTURE,
  warmingCentres: WARMING_CENTRES,
  incidents: INITIAL_INCIDENTS,
  fleetPositions: INITIAL_FLEET_POSITIONS,
  vehicles: INITIAL_FLEET_VEHICLES,
  routes: INITIAL_FLEET_ROUTES,
});

test('model: bundled Toronto seed coordinates are all inside the GTA box', () => {
  const pts: [number, number][] = [];
  TORONTO_CORRIDORS.forEach((c) => pts.push(...c.coordinates));
  TORONTO_RISK_ZONES.forEach((z) => pts.push(...z.polygon));
  CRITICAL_INFRASTRUCTURE.forEach((x) => pts.push([x.lat, x.lng]));
  WARMING_CENTRES.forEach((w) => pts.push([w.lat, w.lng]));
  INITIAL_FLEET_POSITIONS.forEach((p) => pts.push([p.lat, p.lng]));
  INITIAL_INCIDENTS.forEach((i) => {
    if (i.lat !== undefined && i.lng !== undefined) pts.push([i.lat, i.lng]);
  });
  const outside = pts.filter(([lat, lng]) => !isPlottableLatLng(lat, lng));
  assert.deepEqual(outside, []);
});

test('model: warming centres are kept, infrastructure warming duplicates are excluded', () => {
  const model = buildLiveMapModel(baseInput());
  assert.equal(model.warmingCentres.length, WARMING_CENTRES.length);
  assert.equal(
    model.infrastructure.some((x) => x.kind === 'Warming Centre'),
    false,
  );
});

test('model: high-risk corridors are the High and Critical subset of corridors', () => {
  const model = buildLiveMapModel(baseInput());
  assert.equal(model.corridors.length, TORONTO_CORRIDORS.length);
  assert.equal(
    model.highRiskCorridors.length,
    TORONTO_CORRIDORS.filter((c) => isHighRisk(c.riskLevel)).length,
  );
  model.highRiskCorridors.forEach((c) => assert.equal(isHighRisk(c.riskLevel), true));
});

test('model: risk filter narrows corridors, zones and incidents together', () => {
  const model = buildLiveMapModel(baseInput(), 'Critical');
  model.corridors.forEach((c) => assert.equal(c.riskLevel, 'Critical'));
  model.riskZones.forEach((z) => assert.equal(z.riskLevel, 'Critical'));
  model.incidents.forEach((i) => assert.equal(i.riskLevel, 'Critical'));
});

test('model: an open incident without coordinates is listed as unplaced, not drawn', () => {
  const input = baseInput();
  const noFix: WinterIncident = { ...INITIAL_INCIDENTS[0], id: 'TEST-NOFIX', lat: undefined, lng: undefined, status: 'Active' };
  const contained: WinterIncident = { ...INITIAL_INCIDENTS[0], id: 'TEST-DONE', lat: undefined, lng: undefined, status: 'Contained' };
  input.incidents = [noFix, contained];
  const model = buildLiveMapModel(input);
  assert.deepEqual(model.incidents, []);
  assert.deepEqual(model.unplacedIncidents.map((i) => i.id), ['TEST-NOFIX']);
});

test('model: vehicles without a valid telemetry position are excluded and counted', () => {
  const input = baseInput();
  const broken: FleetVehicle = {
    ...INITIAL_FLEET_VEHICLES[0],
    id: 'TEST-BROKEN',
    telemetry: { ...INITIAL_FLEET_VEHICLES[0].telemetry, lat: 0, lng: 0 },
  };
  input.vehicles = [broken, ...INITIAL_FLEET_VEHICLES];
  const model = buildLiveMapModel(input);
  assert.equal(model.vehicles.some((v) => v.id === 'TEST-BROKEN'), false);
  assert.deepEqual(model.unplacedVehicles.map((v) => v.id), ['TEST-BROKEN']);
});

test('model: empty input gives an empty model (no fallback data)', () => {
  const model = buildLiveMapModel({
    corridors: [],
    riskZones: [],
    infrastructure: [],
    warmingCentres: [],
    incidents: [],
    fleetPositions: [],
    vehicles: [],
    routes: [],
  });
  assert.equal(model.corridors.length + model.warmingCentres.length + model.incidents.length, 0);
});

test('empty message: distinguishes an empty database from filters that hide everything', () => {
  assert.equal(emptyLayerMessage('warming centres', 0, 0), 'No warming centres in the database yet.');
  assert.match(emptyLayerMessage('incidents', 4, 0) ?? '', /filters/);
  assert.equal(emptyLayerMessage('incidents', 4, 2), null);
});

test('popups: database text is escaped, never injected as HTML', () => {
  const hostile: WinterIncident = {
    ...INITIAL_INCIDENTS[0],
    title: '<img src=x onerror=alert(1)>',
    summary: '<script>bad()</script>',
  };
  const html = incidentPopupHtml(hostile);
  assert.equal(html.includes('<img src=x'), false);
  assert.equal(html.includes('<script>'), false);
  assert.match(html, /&lt;img/);
});

test('popups: simulated vehicle popup carries the SIMULATED GPS label', () => {
  const html = vehiclePopupHtml(INITIAL_FLEET_VEHICLES[0], undefined);
  assert.match(html, /Simulated GPS/);
  assert.doesNotMatch(html, /Live GPS/);
});

// Geographic checks: every bundled point is a real GTA coordinate in [lat, lng] order,
// and corridor lines follow road geometry instead of long straight jumps.
const haversineKm = (a: [number, number], b: [number, number]) => {
  const R = 6371, t = Math.PI / 180;
  const dA = (b[0] - a[0]) * t, dO = (b[1] - a[1]) * t;
  const h = Math.sin(dA / 2) ** 2 + Math.cos(a[0] * t) * Math.cos(b[0] * t) * Math.sin(dO / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
/** Corridors that still hold approximate straight-line geometry. Remove an entry once its road geometry is stored. */
const KNOWN_STRAIGHT_LINE_CORRIDORS = new Set(['COR-KNG']);

test('geo: every bundled corridor, zone, infrastructure and warming-centre point is inside the GTA box in lat/lng order', () => {
  for (const c of TORONTO_CORRIDORS) {
    assert.equal(isPlottableLatLng(c.center[0], c.center[1]), true, `${c.id} centre`);
    for (const p of c.coordinates) assert.equal(isPlottableLatLng(p[0], p[1]), true, `${c.id} ${p.join(',')}`);
  }
  for (const x of CRITICAL_INFRASTRUCTURE) assert.equal(isPlottableLatLng(x.lat, x.lng), true, x.id);
  for (const w of WARMING_CENTRES) assert.equal(isPlottableLatLng(w.lat, w.lng), true, w.id);
  for (const z of TORONTO_RISK_ZONES) for (const p of z.polygon) assert.equal(isPlottableLatLng(p[0], p[1]), true, z.id);
});

test('geo: corridor lines have no straight segment longer than 4 km, except documented exceptions', () => {
  for (const c of TORONTO_CORRIDORS) {
    if (KNOWN_STRAIGHT_LINE_CORRIDORS.has(c.id)) continue;
    for (let i = 1; i < c.coordinates.length; i++) {
      const d = haversineKm(c.coordinates[i - 1], c.coordinates[i]);
      assert.ok(d <= 4, `${c.id} segment ${i} is ${d.toFixed(2)} km`);
    }
  }
});

test('geo: Mitchell Field warming centre matches its address geocode (89 Church Ave) within 50 m', () => {
  const wc = WARMING_CENTRES.find((w) => w.id === 'WC-03');
  assert.ok(wc, 'WC-03 present');
  assert.ok(haversineKm([wc!.lat, wc!.lng], [43.77455, -79.40835]) * 1000 < 50);
});

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length > 0) {
  console.log(`Failed: ${failures.join('; ')}`);
  process.exit(1);
}
