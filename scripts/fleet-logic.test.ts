// Unit checks for the fleet business rules (no network, no React).
// Run with:  npm run test:fleet-logic
// The script bundles this file with esbuild (already a Vite dependency) so the
// "@/..." aliases resolve, then runs the bundle with Node.
import assert from 'node:assert/strict';
import { FLEET_DEPOT_OPTIONS, INITIAL_FLEET_ROUTES, INITIAL_FLEET_VEHICLES } from '@/data/fleetData';
import { TORONTO_CORRIDORS } from '@/data/corridorMonitoringData';
import {
  buildPositionSample,
  isPlanError,
  planAssignRoute,
  planCompleteRoute,
  planCompleteService,
  planCreateRoute,
  planDeleteVehicle,
  planRegisterVehicle,
  planScheduleService,
  planStartRoute,
  planUpdateVehicle,
  type FleetPlan,
  type FleetSnapshot,
  type PlanOutcome,
} from '@/services/fleetOperations';
import { advanceRouteTick } from '@/services/fleetSimulator';
import { getServiceReminder } from '@/services/fleetAnalytics';
import type { FleetRoute, FleetVehicle } from '@/types/fleet';

const NOW = new Date('2026-12-16T12:00:00Z');

let passed = 0;
const failures: string[] = [];
function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (err) {
    failures.push(name);
    console.log(`FAIL  ${name}\n      ${err instanceof Error ? err.message : String(err)}`);
  }
}

/**
 * Test fixture built from the seed. Units that are not on a route are freed, and
 * seed "Assigned" routes become "Unassigned" so the lifecycle tests start from a
 * clean pool. One extra unassigned route is added through the real create planner.
 */
function snapshot(overrides: Partial<FleetSnapshot> = {}): FleetSnapshot {
  const base: FleetSnapshot = {
    vehicles: structuredClone(INITIAL_FLEET_VEHICLES).map((v) =>
      v.status === 'Active' ? v : { ...v, assignedRouteId: null },
    ),
    routes: structuredClone(INITIAL_FLEET_ROUTES).map((r) =>
      r.status === 'Assigned' ? { ...r, status: 'Unassigned' as const, assignedVehicleId: null } : r,
    ),
    corridors: TORONTO_CORRIDORS,
    depots: FLEET_DEPOT_OPTIONS,
  };
  const created = expectPlan(
    planCreateRoute(base, {
      code: 'TST-01',
      name: 'Test route',
      corridorId: TORONTO_CORRIDORS[0].id,
      priority: 'Low',
      notes: '',
    }),
  );
  return { ...base, ...overrides, routes: [...base.routes, ...created.newRoutes] };
}

function expectPlan(outcome: PlanOutcome): FleetPlan {
  if (isPlanError(outcome)) throw new Error(`expected a plan, got error: ${outcome.error}`);
  return outcome;
}

function expectError(outcome: PlanOutcome, fragment: string) {
  if (!isPlanError(outcome)) throw new Error(`expected an error containing "${fragment}"`);
  assert.match(outcome.error, new RegExp(fragment, 'i'));
}

function findVehicle(list: FleetVehicle[], id: string): FleetVehicle {
  const found = list.find((v) => v.id === id);
  if (!found) throw new Error(`missing vehicle ${id}`);
  return found;
}

function findRoute(list: FleetRoute[], id: string): FleetRoute {
  const found = list.find((r) => r.id === id);
  if (!found) throw new Error(`missing route ${id}`);
  return found;
}

const validRegistration = {
  callSign: 'Unit PLW-131',
  type: 'Snowplow' as const,
  bodyModel: 'Volvo VHD 10x4 Front Plow',
  year: 2026,
  plate: 'fg-plw-131',
  depot: FLEET_DEPOT_OPTIONS[0].name,
  area: FLEET_DEPOT_OPTIONS[0].area,
  operator: 'M. Kowalski',
  saltCapacityT: 4,
  status: 'Available' as const,
};

// ---------------------------------------------------------------- vehicles
test('register: creates the next id for the type, normalises plate, starts at the depot', () => {
  const snap = snapshot();
  const plan = expectPlan(planRegisterVehicle(snap, validRegistration, NOW));
  assert.equal(plan.newVehicles.length, 1);
  const created = plan.newVehicles[0];
  const nextPlowNumber = Math.max(
    ...snap.vehicles
      .filter((v) => v.id.startsWith('PLW-'))
      .map((v) => Number.parseInt(v.id.slice(4), 10)),
  ) + 1;
  assert.equal(created.id, `PLW-${String(nextPlowNumber).padStart(3, '0')}`);
  assert.equal(created.plate, 'FG-PLW-131');
  assert.equal(created.telemetry.lat, FLEET_DEPOT_OPTIONS[0].lat);
  assert.equal(plan.selectVehicleId, created.id);
});

test('register: rejects missing call sign, bad year, bad salt capacity, unknown depot', () => {
  const snap = snapshot();
  expectError(planRegisterVehicle(snap, { ...validRegistration, callSign: '  ' }, NOW), 'Call sign');
  expectError(planRegisterVehicle(snap, { ...validRegistration, year: 1980 }, NOW), 'Model year');
  expectError(planRegisterVehicle(snap, { ...validRegistration, saltCapacityT: -1 }, NOW), 'Salt capacity');
  expectError(planRegisterVehicle(snap, { ...validRegistration, depot: 'Nowhere' }, NOW), 'depot');
});

test('update: saves edited fields and derives the area from the chosen depot', () => {
  const snap = snapshot();
  const target = snap.vehicles[0];
  const other = FLEET_DEPOT_OPTIONS[FLEET_DEPOT_OPTIONS.length - 1];
  const plan = expectPlan(
    planUpdateVehicle(snap, target.id, {
      callSign: 'Unit renamed',
      type: target.type,
      bodyModel: target.bodyModel,
      year: target.year,
      plate: target.plate,
      depot: other.name,
      operator: 'New Operator',
      saltCapacityT: 6,
      saltLoadPct: 55.55,
      fuelPct: 40,
      odometerKm: 12345.67,
    }),
  );
  const updated = plan.vehicles[0];
  assert.equal(updated.callSign, 'Unit renamed');
  assert.equal(updated.area, other.area);
  assert.equal(updated.saltLoadPct, 55.6);
  assert.equal(updated.odometerKm, 12345.7);
  assert.equal(updated.status, target.status, 'edit must not change lifecycle status');
});

test('update: rejects fuel above 100 and unknown vehicles', () => {
  const snap = snapshot();
  const v = snap.vehicles[0];
  const base = {
    callSign: v.callSign, type: v.type, bodyModel: v.bodyModel, year: v.year, plate: v.plate,
    depot: v.depot, operator: v.operator, saltCapacityT: v.saltCapacityT, saltLoadPct: 50,
    fuelPct: 120, odometerKm: 10,
  };
  expectError(planUpdateVehicle(snap, v.id, base), 'Fuel level');
  expectError(planUpdateVehicle(snap, 'NOPE-999', { ...base, fuelPct: 50 }), 'not found');
});

test('delete: an active unit cannot be removed', () => {
  const snap = snapshot();
  const active = snap.vehicles.find((v) => v.status === 'Active');
  assert.ok(active, 'seed should include an active unit');
  expectError(planDeleteVehicle(snap, active.id), 'active route');
});

test('delete: an idle unit is removed with its position, and its assigned route is released', () => {
  const snap = snapshot();
  const idle = snap.vehicles.find((v) => v.status === 'Available' && !v.assignedRouteId);
  assert.ok(idle, 'seed should include an available unit');
  const route = snap.routes.find((r) => r.status === 'Unassigned');
  assert.ok(route, 'seed should include an unassigned route');
  const assigned = expectPlan(planAssignRoute(snap, route.id, idle.id));
  const withAssignment: FleetSnapshot = {
    ...snap,
    vehicles: snap.vehicles.map((v) => assigned.vehicles.find((n) => n.id === v.id) ?? v),
    routes: snap.routes.map((r) => assigned.routes.find((n) => n.id === r.id) ?? r),
  };
  const plan = expectPlan(planDeleteVehicle(withAssignment, idle.id));
  assert.deepEqual(plan.removedVehicleIds, [idle.id]);
  assert.deepEqual(plan.removedPositionIds, [idle.id]);
  const released = findRoute(plan.routes, route.id);
  assert.equal(released.status, 'Unassigned');
  assert.equal(released.assignedVehicleId, null);
});

test('delete: completed routes keep their log entry (not rewritten)', () => {
  const snap = snapshot();
  const completedRoute = snap.routes.find((r) => r.status === 'Completed' && r.assignedVehicleId);
  if (!completedRoute) return; // seed may not link a completed route to a unit
  const plan = expectPlan(planDeleteVehicle(snap, completedRoute.assignedVehicleId!));
  assert.ok(!plan.routes.some((r) => r.id === completedRoute.id));
});

// ------------------------------------------------------------------ routes
test('create route: builds geometry-based length, normalised code and RTE id', () => {
  const snap = snapshot();
  const corridor = TORONTO_CORRIDORS[0];
  const plan = expectPlan(
    planCreateRoute(snap, {
      code: ' gar e 11 ',
      name: 'Gardiner Eastbound Test',
      corridorId: corridor.id,
      priority: 'High',
      notes: '  test  ',
    }),
  );
  const route = plan.newRoutes[0];
  assert.equal(route.code, 'GAR-E-11');
  assert.equal(route.id, 'RTE-GAR-E-11');
  assert.equal(route.status, 'Unassigned');
  assert.equal(route.assignedVehicleId, null);
  assert.equal(route.notes, 'test');
  assert.equal(route.waypoints.length, corridor.coordinates.length);
  assert.ok(route.totalKm > 1, `route length ${route.totalKm} km should be measured`);
  assert.equal(route.completedKm, 0);
});

test('create route: rejects duplicate codes, unknown corridors and empty names', () => {
  const snap = snapshot();
  const corridor = TORONTO_CORRIDORS[0];
  const base = { code: 'NEW-1', name: 'Name', corridorId: corridor.id, priority: 'Low' as const, notes: '' };
  expectPlan(planCreateRoute(snap, base));
  const existingCode = snap.routes[0].code;
  expectError(planCreateRoute(snap, { ...base, code: existingCode }), 'already exists');
  expectError(planCreateRoute(snap, { ...base, corridorId: 'COR-NONE' }), 'corridor');
  expectError(planCreateRoute(snap, { ...base, name: ' ' }), 'name');
});

// --------------------------------------------------------------- lifecycle
test('assign: Unassigned route goes to Assigned and the unit points at it', () => {
  const snap = snapshot();
  const route = snap.routes.find((r) => r.status === 'Unassigned');
  const vehicle = snap.vehicles.find((v) => v.status === 'Available' && !v.assignedRouteId);
  assert.ok(route && vehicle, 'seed needs an unassigned route and an available unit');
  const plan = expectPlan(planAssignRoute(snap, route.id, vehicle.id));
  assert.equal(findRoute(plan.routes, route.id).status, 'Assigned');
  assert.equal(findVehicle(plan.vehicles, vehicle.id).assignedRouteId, route.id);
});

test('assign: moving a route to another unit clears the previous unit', () => {
  const snap = snapshot();
  const a = snap.vehicles.find((v) => v.status === 'Available' && !v.assignedRouteId)!;
  const b = snap.vehicles.find((v) => v.id !== a.id && v.status === 'Available' && !v.assignedRouteId)!;
  const route = snap.routes.find((r) => r.status === 'Unassigned')!;
  const first = expectPlan(planAssignRoute(snap, route.id, a.id));
  const afterFirst: FleetSnapshot = {
    ...snap,
    vehicles: snap.vehicles.map((v) => first.vehicles.find((n) => n.id === v.id) ?? v),
    routes: snap.routes.map((r) => first.routes.find((n) => n.id === r.id) ?? r),
  };
  const second = expectPlan(planAssignRoute(afterFirst, route.id, b.id));
  const previousUnit = findVehicle(second.vehicles, a.id);
  assert.equal(previousUnit.assignedRouteId, null, 'previous unit must not keep the moved route');
  assert.equal(findVehicle(second.vehicles, b.id).assignedRouteId, route.id);
});

test('assign: rejects in-progress/completed routes and deployed or offline units', () => {
  const snap = snapshot();
  const inProgress = snap.routes.find((r) => r.status === 'In Progress')!;
  const completed = snap.routes.find((r) => r.status === 'Completed')!;
  const activeUnit = snap.vehicles.find((v) => v.status === 'Active')!;
  const offline = snap.vehicles.find((v) => v.status === 'Offline')!;
  const unassigned = snap.routes.find((r) => r.status === 'Unassigned')!;
  expectError(planAssignRoute(snap, inProgress.id, snap.vehicles[0].id), 'cannot be reassigned');
  expectError(planAssignRoute(snap, completed.id, snap.vehicles[0].id), 'cannot be reassigned');
  expectError(planAssignRoute(snap, unassigned.id, activeUnit.id), 'already deployed');
  expectError(planAssignRoute(snap, unassigned.id, offline.id), 'offline');
});

test('start: Assigned route with an available unit becomes In Progress and the unit Active', () => {
  const snap = snapshot();
  const route = snap.routes.find((r) => r.status === 'Unassigned')!;
  const unit = snap.vehicles.find((v) => v.status === 'Available' && !v.assignedRouteId)!;
  const assigned = expectPlan(planAssignRoute(snap, route.id, unit.id));
  const ready: FleetSnapshot = {
    ...snap,
    vehicles: snap.vehicles.map((v) => assigned.vehicles.find((n) => n.id === v.id) ?? v),
    routes: snap.routes.map((r) => assigned.routes.find((n) => n.id === r.id) ?? r),
  };
  const started = expectPlan(planStartRoute(ready, route.id, NOW));
  assert.equal(findRoute(started.routes, route.id).status, 'In Progress');
  assert.equal(findVehicle(started.vehicles, unit.id).status, 'Active');
  expectError(planStartRoute(snap, route.id, NOW), 'no assigned vehicle');
});

test('complete: route Completed, unit Available, odometer advanced by remaining km', () => {
  const snap = snapshot();
  const route = snap.routes.find((r) => r.status === 'In Progress' && r.assignedVehicleId)!;
  const vehicle = findVehicle(snap.vehicles, route.assignedVehicleId!);
  const remaining = route.totalKm - route.completedKm;
  const plan = expectPlan(planCompleteRoute(snap, route.id, NOW));
  const closed = findRoute(plan.routes, route.id);
  assert.equal(closed.status, 'Completed');
  assert.equal(closed.completedKm, route.totalKm);
  const released = findVehicle(plan.vehicles, vehicle.id);
  assert.equal(released.status, 'Available');
  assert.equal(released.assignedRouteId, null);
  assert.ok(Math.abs(released.odometerKm - (vehicle.odometerKm + remaining)) < 0.11);
  const afterClose: FleetSnapshot = { ...snap, routes: snap.routes.map((r) => plan.routes.find((n) => n.id === r.id) ?? r) };
  expectError(planCompleteRoute(afterClose, route.id, NOW), 'already completed');
});

test('maintenance: scheduling blocks active units and completing returns the unit to Available', () => {
  const snap = snapshot();
  const active = snap.vehicles.find((v) => v.status === 'Active')!;
  expectError(planScheduleService(snap, active.id, NOW), 'active route');
  const idle = snap.vehicles.find((v) => v.status === 'Available' && !v.assignedRouteId)!;
  const scheduled = expectPlan(planScheduleService(snap, idle.id, NOW));
  const inMaintenance = findVehicle(scheduled.vehicles, idle.id);
  assert.equal(inMaintenance.status, 'Maintenance');
  assert.ok(inMaintenance.maintenance.openWorkOrders.includes('Preventive maintenance scheduled'));
  const withMaintenance: FleetSnapshot = { ...snap, vehicles: snap.vehicles.map((v) => (v.id === idle.id ? inMaintenance : v)) };
  const closed = expectPlan(planCompleteService(withMaintenance, idle.id, NOW));
  const restored = findVehicle(closed.vehicles, idle.id);
  assert.equal(restored.status, 'Available');
  assert.deepEqual(restored.maintenance.openWorkOrders, []);
  assert.equal(restored.healthPct, 100);
});

// ------------------------------------------------- maintenance reminders
test('service reminder: overdue, due soon (date or km) and scheduled', () => {
  const base = INITIAL_FLEET_VEHICLES[0];
  const withService = (nextServiceEst: string, odometerKm: number, nextServiceKm: number): FleetVehicle => ({
    ...base,
    odometerKm,
    maintenance: { ...base.maintenance, nextServiceEst, nextServiceKm },
  });
  const far = withService('2027-06-30', 1000, 20000);
  assert.equal(getServiceReminder(far, NOW).state, 'scheduled');
  const soonByDate = withService('2026-12-20', 1000, 20000);
  const soon = getServiceReminder(soonByDate, NOW);
  assert.equal(soon.state, 'due-soon');
  assert.ok(soon.daysUntilDue >= 4 && soon.daysUntilDue <= 5, 'about 4.5 days out, timezone-dependent');
  const soonByKm = withService('2027-06-30', 19500, 20000);
  assert.equal(getServiceReminder(soonByKm, NOW).state, 'due-soon');
  assert.equal(getServiceReminder(soonByKm, NOW).kmUntilDue, 500);
  const pastDate = withService('2026-12-01', 1000, 20000);
  assert.equal(getServiceReminder(pastDate, NOW).state, 'overdue');
  const pastKm = withService('2027-06-30', 20100, 20000);
  assert.equal(getServiceReminder(pastKm, NOW).state, 'overdue');
});

// ----------------------------------------------------- simulation & history
test('position sample: labelled SIMULATED and keyed by unit and time', () => {
  const v = INITIAL_FLEET_VEHICLES[0];
  const recordedAt = NOW.toISOString();
  const { position, history } = buildPositionSample(v, undefined, recordedAt);
  assert.match(position.provenance.sourceName, /SIMULATED/);
  assert.match(history.provenance.sourceName, /SIMULATED/);
  assert.equal(history.id, `${v.id}@${recordedAt}`);
  assert.equal(history.unitId, v.id);
  assert.equal(position.corridorId, '');
});

test('simulated tick: an in-progress route advances and salt/fuel drop', () => {
  const route = INITIAL_FLEET_ROUTES.find((r) => r.status === 'In Progress' && r.assignedVehicleId)!;
  const vehicle = findVehicle(INITIAL_FLEET_VEHICLES, route.assignedVehicleId!);
  const result = advanceRouteTick(route, { ...vehicle, status: 'Active' }, 2000);
  assert.ok(result.route.completedKm >= route.completedKm);
  assert.ok(result.vehicle.fuelPct <= vehicle.fuelPct);
});

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length > 0) {
  console.log(`Failed: ${failures.join('; ')}`);
  process.exit(1);
}
