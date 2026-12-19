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

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length > 0) {
  console.log(`Failed: ${failures.join('; ')}`);
  process.exit(1);
}
