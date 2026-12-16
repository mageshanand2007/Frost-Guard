import type { FleetDepotOption } from '@/data/fleetData';
import type { DataProvenance, FleetPosition, WinterCorridor } from '@/types/corridor';
import type {
  FleetPositionHistoryEntry,
  FleetRegistrationInput,
  FleetRoute,
  FleetRouteInput,
  FleetVehicle,
  FleetVehicleEditInput,
  VehicleType,
} from '@/types/fleet';
import { formatTorontoTime, getPolylineLengthKm } from '@/services/fleetSimulator';

/**
 * Pure fleet business rules. Every action takes a snapshot of the current
 * records and returns the exact rows to write, or an error message.
 * Nothing here touches React or Supabase, so the rules can be tested directly.
 */

export interface FleetSnapshot {
  vehicles: FleetVehicle[];
  routes: FleetRoute[];
  corridors: WinterCorridor[];
  depots: FleetDepotOption[];
}

export interface FleetPlan {
  message: string;
  /** Existing rows to replace by id. */
  vehicles: FleetVehicle[];
  routes: FleetRoute[];
  /** New rows. The write fails if the id is already taken. */
  newVehicles: FleetVehicle[];
  newRoutes: FleetRoute[];
  removedVehicleIds: string[];
  removedPositionIds: string[];
  selectVehicleId: string | null;
  selectRouteId: string | null;
}

export type PlanOutcome = FleetPlan | { error: string };

export function isPlanError(outcome: PlanOutcome): outcome is { error: string } {
  return 'error' in outcome;
}

const TYPE_ID_PREFIX: Record<VehicleType, string> = {
  Snowplow: 'PLW',
  'Salt Truck': 'SLT',
  'Brine Tanker': 'BRN',
  Maintenance: 'MNT',
};

/** Provenance for every simulated position and movement sample. Never claims live GPS. */
export const SIMULATED_PROVENANCE: DataProvenance = {
  sourceKind: 'sample',
  sourceName: 'SIMULATED GPS feed (FrostGuard simulator, not live telemetry)',
  verifiedAt: null,
};

const SERVICE_INTERVAL_KM = 12000;
const SERVICE_INTERVAL_DAYS = 90;
const PREVENTIVE_WORK_ORDER = 'Preventive maintenance scheduled';

function fail(message: string): { error: string } {
  return { error: message };
}

function emptyPlan(message: string): FleetPlan {
  return {
    message,
    vehicles: [],
    routes: [],
    newVehicles: [],
    newRoutes: [],
    removedVehicleIds: [],
    removedPositionIds: [],
    selectVehicleId: null,
    selectRouteId: null,
  };
}

/** Keep only the objects that differ from the snapshot, so writes touch only what changed. */
function changedOnly<T extends { id: string }>(before: T[], after: T[]): T[] {
  const prior = new Map(before.map((item) => [item.id, item]));
  return after.filter((item) => prior.get(item.id) !== item);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function findVehicle(snap: FleetSnapshot, id: string): FleetVehicle | undefined {
  return snap.vehicles.find((vehicle) => vehicle.id === id);
}

function findRoute(snap: FleetSnapshot, id: string): FleetRoute | undefined {
  return snap.routes.find((route) => route.id === id);
}

function validateSaltCapacity(value: number): string | null {
  if (!Number.isFinite(value) || value < 0 || value > 20) {
    return 'Salt capacity must be between 0 and 20 t.';
  }
  return null;
}

function validateYear(value: number): string | null {
  if (!Number.isInteger(value) || value < 1990 || value > 2035) {
    return 'Model year must be between 1990 and 2035.';
  }
  return null;
}

function validatePercent(value: number, label: string): string | null {
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    return `${label} must be between 0 and 100.`;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Vehicles
// ---------------------------------------------------------------------------

export function planRegisterVehicle(
  snap: FleetSnapshot,
  input: FleetRegistrationInput,
  now: Date,
): PlanOutcome {
  const callSign = input.callSign.trim();
  const plate = input.plate.trim().toUpperCase();
  const operator = input.operator.trim();
  if (!callSign) return fail('Call sign is required.');
  if (!plate) return fail('Plate / asset tag is required.');
  if (!operator) return fail('Assigned operator is required.');
  const yearError = validateYear(input.year);
  if (yearError) return fail(yearError);
  const capacityError = validateSaltCapacity(input.saltCapacityT);
  if (capacityError) return fail(capacityError);

  const depot = snap.depots.find((option) => option.name === input.depot);
  if (!depot) return fail('Choose a depot from the list.');

  const prefix = TYPE_ID_PREFIX[input.type];
  const usedNumbers = snap.vehicles
    .filter((vehicle) => vehicle.id.startsWith(`${prefix}-`))
    .map((vehicle) => Number.parseInt(vehicle.id.slice(prefix.length + 1), 10))
    .filter((value) => Number.isFinite(value));
  const id = `${prefix}-${String(Math.max(0, ...usedNumbers) + 1).padStart(3, '0')}`;
  const nowLabel = formatTorontoTime(now);

  const vehicle: FleetVehicle = {
    id,
    callSign,
    type: input.type,
    bodyModel: input.bodyModel.trim() || 'Municipal winter unit',
    year: input.year,
    plate,
    depot: depot.name,
    area: depot.area,
    status: input.status,
    operator,
    assignedRouteId: null,
    saltCapacityT: round2(input.saltCapacityT),
    saltLoadPct: 100,
    fuelPct: 95,
    odometerKm: 0,
    engineHours: 0,
    distanceTodayKm: 0,
    saltUsedTodayT: 0,
    healthPct: 100,
    maintenance: {
      lastServiceEst: toIsoDate(now),
      lastServiceKm: 0,
      nextServiceKm: SERVICE_INTERVAL_KM,
      nextServiceEst: toIsoDate(addDays(now, SERVICE_INTERVAL_DAYS)),
      openWorkOrders: [],
    },
    telemetry: {
      lat: depot.lat,
      lng: depot.lng,
      headingDeg: 0,
      speedKmh: 0,
      lastPingEst: nowLabel,
    },
    provenance: {
      sourceKind: 'sample',
      sourceName: 'Fleet registration form (saved to fleet_vehicles)',
      verifiedAt: null,
    },
  };

  return {
    ...emptyPlan(`${callSign} registered at ${depot.name}.`),
    newVehicles: [vehicle],
    selectVehicleId: id,
  };
}

export function planUpdateVehicle(
  snap: FleetSnapshot,
  vehicleId: string,
  input: FleetVehicleEditInput,
): PlanOutcome {
  const vehicle = findVehicle(snap, vehicleId);
  if (!vehicle) return fail('Vehicle not found. It may have been removed.');
  const callSign = input.callSign.trim();
  const plate = input.plate.trim().toUpperCase();
  const operator = input.operator.trim();
  if (!callSign) return fail('Call sign is required.');
  if (!plate) return fail('Plate / asset tag is required.');
  if (!operator) return fail('Assigned operator is required.');
  const yearError = validateYear(input.year);
  if (yearError) return fail(yearError);
  const capacityError = validateSaltCapacity(input.saltCapacityT);
  if (capacityError) return fail(capacityError);
  const saltError = validatePercent(input.saltLoadPct, 'Salt load');
  if (saltError) return fail(saltError);
  const fuelError = validatePercent(input.fuelPct, 'Fuel level');
  if (fuelError) return fail(fuelError);
  if (!Number.isFinite(input.odometerKm) || input.odometerKm < 0) {
    return fail('Odometer must be zero or more.');
  }
  const depot = snap.depots.find((option) => option.name === input.depot);
  if (!depot) return fail('Choose a depot from the list.');

  const updated: FleetVehicle = {
    ...vehicle,
    callSign,
    type: input.type,
    bodyModel: input.bodyModel.trim() || 'Municipal winter unit',
    year: input.year,
    plate,
    depot: depot.name,
    area: depot.area,
    operator,
    saltCapacityT: round2(input.saltCapacityT),
    saltLoadPct: round1(input.saltLoadPct),
    fuelPct: round1(input.fuelPct),
    odometerKm: round1(input.odometerKm),
  };

  return {
    ...emptyPlan(`${callSign} details saved.`),
    vehicles: [updated],
    selectVehicleId: vehicleId,
  };
}

export function planDeleteVehicle(snap: FleetSnapshot, vehicleId: string): PlanOutcome {
  const vehicle = findVehicle(snap, vehicleId);
  if (!vehicle) return fail('Vehicle not found. It may have been removed.');
  if (vehicle.status === 'Active') {
    return fail(
      `${vehicle.callSign} is on an active route. Complete the route before removing the unit.`,
    );
  }
  const inProgress = snap.routes.find(
    (route) => route.assignedVehicleId === vehicleId && route.status === 'In Progress',
  );
  if (inProgress) {
    return fail(`${vehicle.callSign} is still running ${inProgress.code}. Complete the route first.`);
  }

  // Assigned (not yet started) routes go back to the pool. Completed routes keep their log entry.
  const released = snap.routes
    .filter((route) => route.assignedVehicleId === vehicleId && route.status === 'Assigned')
    .map((route) => ({ ...route, assignedVehicleId: null, status: 'Unassigned' as const }));

  const releaseNote =
    released.length > 0
      ? ` ${released.length} assigned route${released.length === 1 ? '' : 's'} returned to unassigned.`
      : '';

  return {
    ...emptyPlan(`${vehicle.callSign} removed from the fleet.${releaseNote}`),
    routes: released,
    removedVehicleIds: [vehicleId],
    removedPositionIds: [vehicleId],
  };
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

export function planCreateRoute(snap: FleetSnapshot, input: FleetRouteInput): PlanOutcome {
  const code = input.code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!code) return fail('Route code is required (letters and numbers).');
  const name = input.name.trim();
  if (!name) return fail('Route name is required.');

  const corridor = snap.corridors.find((candidate) => candidate.id === input.corridorId);
  if (!corridor) return fail('Choose a corridor for the route.');

  const id = `RTE-${code}`;
  if (snap.routes.some((route) => route.id === id || route.code === code)) {
    return fail(`Route code ${code} already exists.`);
  }

  const waypoints = corridor.coordinates.map(([lat, lng]) => ({ lat, lng }));
  if (waypoints.length < 2) return fail(`${corridor.shortName} has no drawable geometry.`);
  const totalKm = round2(getPolylineLengthKm(waypoints));
  if (totalKm <= 0) return fail(`${corridor.shortName} has zero length.`);

  const route: FleetRoute = {
    id,
    code,
    name,
    corridorId: corridor.id,
    area: corridor.area,
    waypoints,
    totalKm,
    completedKm: 0,
    status: 'Unassigned',
    assignedVehicleId: null,
    priority: input.priority,
    startedAtEst: null,
    closedAtEst: null,
    saltUsedT: 0,
    notes: input.notes.trim(),
  };

  return {
    ...emptyPlan(`${code} created on ${corridor.shortName} (${totalKm.toFixed(1)} km).`),
    newRoutes: [route],
    selectRouteId: id,
  };
}

// ---------------------------------------------------------------------------
// Trip lifecycle: Unassigned -> Assigned -> In Progress -> Completed
// ---------------------------------------------------------------------------

export function planAssignRoute(snap: FleetSnapshot, routeId: string, vehicleId: string): PlanOutcome {
  const route = findRoute(snap, routeId);
  const vehicle = findVehicle(snap, vehicleId);
  if (!route || !vehicle) return fail('Route assignment failed: record not found.');
  if (route.status === 'In Progress' || route.status === 'Completed') {
    return fail(`${route.code} cannot be reassigned while ${route.status.toLowerCase()}.`);
  }
  if (vehicle.status === 'Maintenance' || vehicle.status === 'Offline') {
    return fail(`${vehicle.callSign} is ${vehicle.status.toLowerCase()} and cannot take a route.`);
  }
  if (vehicle.status === 'Active') {
    return fail(`${vehicle.callSign} is already deployed on another route.`);
  }

  const previousVehicleId = route.assignedVehicleId;

  const routes = snap.routes.map((candidate) => {
    if (candidate.id === routeId) {
      return {
        ...candidate,
        assignedVehicleId: vehicleId,
        status: 'Assigned' as const,
        completedKm: 0,
        startedAtEst: null,
        closedAtEst: null,
        saltUsedT: 0,
      };
    }
    // A unit can hold one assigned route: release any other assignment it has.
    if (candidate.assignedVehicleId === vehicleId && candidate.status === 'Assigned') {
      return { ...candidate, assignedVehicleId: null, status: 'Unassigned' as const };
    }
    return candidate;
  });

  const vehicles = snap.vehicles.map((candidate) => {
    if (candidate.id === vehicleId) return { ...candidate, assignedRouteId: routeId };
    // The unit that held this route before is no longer on it.
    if (candidate.id === previousVehicleId && candidate.assignedRouteId === routeId) {
      return { ...candidate, assignedRouteId: null };
    }
    return candidate;
  });

  return {
    ...emptyPlan(`${route.code} assigned to ${vehicle.callSign} (${vehicle.operator}).`),
    routes: changedOnly(snap.routes, routes),
    vehicles: changedOnly(snap.vehicles, vehicles),
    selectRouteId: routeId,
    selectVehicleId: vehicleId,
  };
}

export function planStartRoute(snap: FleetSnapshot, routeId: string, now: Date): PlanOutcome {
  const route = findRoute(snap, routeId);
  if (!route) return fail('Route not found. It may have been removed.');
  const vehicle = route.assignedVehicleId ? findVehicle(snap, route.assignedVehicleId) : undefined;
  if (!vehicle) return fail(`${route.code} has no assigned vehicle yet.`);
  if (route.status !== 'Assigned') {
    return fail(`${route.code} is already ${route.status.toLowerCase()}.`);
  }
  if (vehicle.status !== 'Available') {
    return fail(`${vehicle.callSign} is ${vehicle.status.toLowerCase()} and cannot start a route.`);
  }

  const startedAtEst = formatTorontoTime(now);
  const startedRoute: FleetRoute = {
    ...route,
    status: 'In Progress',
    startedAtEst,
    completedKm: 0,
    saltUsedT: 0,
  };
  const activeVehicle: FleetVehicle = {
    ...vehicle,
    status: 'Active',
    assignedRouteId: routeId,
    telemetry: { ...vehicle.telemetry, speedKmh: 34, lastPingEst: startedAtEst },
  };

  return {
    ...emptyPlan(`${route.code} started by ${vehicle.callSign}. Simulated GPS movement active.`),
    routes: [startedRoute],
    vehicles: [activeVehicle],
    selectRouteId: routeId,
    selectVehicleId: vehicle.id,
  };
}

export function planCompleteRoute(snap: FleetSnapshot, routeId: string, now: Date): PlanOutcome {
  const route = findRoute(snap, routeId);
  if (!route) return fail('Route not found. It may have been removed.');
  if (route.status === 'Completed') return fail(`${route.code} is already completed.`);

  const vehicle = route.assignedVehicleId ? findVehicle(snap, route.assignedVehicleId) : undefined;
  const remainingKm = Math.max(0, route.totalKm - route.completedKm);
  const closedAtEst = formatTorontoTime(now);

  const closedRoute: FleetRoute = {
    ...route,
    status: 'Completed',
    completedKm: route.totalKm,
    closedAtEst,
  };
  const releasedVehicle: FleetVehicle | null = vehicle
    ? {
        ...vehicle,
        status: 'Available',
        assignedRouteId: null,
        odometerKm: round1(vehicle.odometerKm + remainingKm),
        distanceTodayKm: round1(vehicle.distanceTodayKm + remainingKm),
        telemetry: { ...vehicle.telemetry, speedKmh: 0, lastPingEst: closedAtEst },
      }
    : null;

  return {
    ...emptyPlan(
      `${route.code} closed${vehicle ? ` by ${vehicle.callSign}` : ''}. Route moved to completed log.`,
    ),
    routes: [closedRoute],
    vehicles: releasedVehicle ? [releasedVehicle] : [],
    selectRouteId: routeId,
    selectVehicleId: vehicle?.id ?? null,
  };
}

// ---------------------------------------------------------------------------
// Maintenance
// ---------------------------------------------------------------------------

export function planScheduleService(snap: FleetSnapshot, vehicleId: string, now: Date): PlanOutcome {
  const vehicle = findVehicle(snap, vehicleId);
  if (!vehicle) return fail('Vehicle not found. It may have been removed.');
  if (vehicle.status === 'Active') {
    return fail(`${vehicle.callSign} is on an active route. Complete the route before scheduling service.`);
  }
  const scheduledEst = toIsoDate(addDays(now, 1));

  const serviced: FleetVehicle = {
    ...vehicle,
    status: 'Maintenance',
    assignedRouteId: null,
    telemetry: { ...vehicle.telemetry, speedKmh: 0 },
    maintenance: {
      ...vehicle.maintenance,
      nextServiceEst: scheduledEst,
      openWorkOrders: vehicle.maintenance.openWorkOrders.includes(PREVENTIVE_WORK_ORDER)
        ? vehicle.maintenance.openWorkOrders
        : [...vehicle.maintenance.openWorkOrders, PREVENTIVE_WORK_ORDER],
    },
  };
  const releasedRoutes = snap.routes
    .filter(
      (route) =>
        route.assignedVehicleId === vehicleId &&
        (route.status === 'Assigned' || route.status === 'In Progress'),
    )
    .map((route) => ({
      ...route,
      assignedVehicleId: null,
      status: 'Unassigned' as const,
      completedKm: route.status === 'In Progress' ? route.completedKm : 0,
    }));

  return {
    ...emptyPlan(`${vehicle.callSign} moved to maintenance bay for ${scheduledEst}.`),
    vehicles: [serviced],
    routes: releasedRoutes,
    selectVehicleId: vehicleId,
  };
}

export function planCompleteService(snap: FleetSnapshot, vehicleId: string, now: Date): PlanOutcome {
  const vehicle = findVehicle(snap, vehicleId);
  if (!vehicle) return fail('Vehicle not found. It may have been removed.');

  const restored: FleetVehicle = {
    ...vehicle,
    status: 'Available',
    healthPct: 100,
    maintenance: {
      ...vehicle.maintenance,
      lastServiceEst: toIsoDate(now),
      lastServiceKm: vehicle.odometerKm,
      nextServiceKm: vehicle.odometerKm + SERVICE_INTERVAL_KM,
      nextServiceEst: toIsoDate(addDays(now, SERVICE_INTERVAL_DAYS)),
      openWorkOrders: [],
    },
    telemetry: { ...vehicle.telemetry, speedKmh: 0, lastPingEst: formatTorontoTime(now) },
  };

  return {
    ...emptyPlan(`${vehicle.callSign} service closed and returned to available.`),
    vehicles: [restored],
    selectVehicleId: vehicleId,
  };
}

// ---------------------------------------------------------------------------
// Position samples (simulated)
// ---------------------------------------------------------------------------

/**
 * Builds the latest-position row and one immutable history row for a vehicle.
 * Both are labelled SIMULATED through SIMULATED_PROVENANCE.
 */
export function buildPositionSample(
  vehicle: FleetVehicle,
  route: FleetRoute | undefined,
  recordedAt: string,
): { position: FleetPosition; history: FleetPositionHistoryEntry } {
  const t = vehicle.telemetry;
  const position: FleetPosition = {
    unitId: vehicle.id,
    corridorId: route?.corridorId ?? '',
    lat: t.lat,
    lng: t.lng,
    speedKmh: t.speedKmh,
    headingDeg: t.headingDeg,
    lastPingEst: t.lastPingEst,
    provenance: SIMULATED_PROVENANCE,
  };
  const history: FleetPositionHistoryEntry = {
    id: `${vehicle.id}@${recordedAt}`,
    unitId: vehicle.id,
    routeId: route?.id ?? null,
    lat: t.lat,
    lng: t.lng,
    speedKmh: t.speedKmh,
    headingDeg: t.headingDeg,
    recordedAt,
    provenance: SIMULATED_PROVENANCE,
  };
  return { position, history };
}
