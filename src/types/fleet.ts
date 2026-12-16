import type { DataProvenance, GeographicArea, LatLngPoint } from '@/types/corridor';
import type { RiskLevel } from '@/types/shell';

/**
 * Fleet operations domain types.
 *
 * These structures are intentionally transport-agnostic so the simulated
 * telemetry feed can later be replaced by a real AVL/GPS backend without
 * changing the UI layer.
 */

export type VehicleType =
  | 'Snowplow'
  | 'Salt Truck'
  | 'Brine Tanker'
  | 'Maintenance';

export type FleetVehicleStatus =
  | 'Active'
  | 'Available'
  | 'Maintenance'
  | 'Offline';

export type FleetRouteStatus =
  | 'Unassigned'
  | 'Assigned'
  | 'In Progress'
  | 'Completed';

export interface VehicleTelemetry {
  lat: number;
  lng: number;
  headingDeg: number;
  speedKmh: number;
  lastPingEst: string;
}

export interface VehicleMaintenance {
  lastServiceEst: string;
  lastServiceKm: number;
  nextServiceKm: number;
  nextServiceEst: string;
  openWorkOrders: string[];
}

export interface FleetVehicle {
  id: string;
  callSign: string;
  type: VehicleType;
  bodyModel: string;
  year: number;
  plate: string;
  depot: string;
  area: GeographicArea;
  status: FleetVehicleStatus;
  operator: string;
  assignedRouteId: string | null;
  saltCapacityT: number;
  saltLoadPct: number;
  fuelPct: number;
  odometerKm: number;
  engineHours: number;
  distanceTodayKm: number;
  saltUsedTodayT: number;
  healthPct: number;
  maintenance: VehicleMaintenance;
  telemetry: VehicleTelemetry;
  provenance: DataProvenance;
}

export interface FleetRoute {
  id: string;
  code: string;
  name: string;
  corridorId: string;
  area: GeographicArea;
  waypoints: LatLngPoint[];
  totalKm: number;
  completedKm: number;
  status: FleetRouteStatus;
  assignedVehicleId: string | null;
  priority: RiskLevel;
  startedAtEst: string | null;
  closedAtEst: string | null;
  saltUsedT: number;
  notes: string;
}

export interface FleetFilterState {
  statuses: FleetVehicleStatus[];
  types: VehicleType[];
  area: GeographicArea | 'All';
  searchQuery: string;
}

export interface FleetSummary {
  totalVehicles: number;
  activeCount: number;
  availableCount: number;
  maintenanceCount: number;
  offlineCount: number;
  utilizationPct: number;
  avgFuelPct: number;
  avgSaltPct: number;
  avgHealthPct: number;
  distanceTodayKm: number;
  saltUsedTodayT: number;
  overdueServiceCount: number;
  totalRoutes: number;
  inProgressRoutes: number;
  assignedRoutes: number;
  completedRoutes: number;
  unassignedRoutes: number;
  routeCompletionPct: number;
  completedRouteKm: number;
  totalRouteKm: number;
}

export interface VehiclePerformance {
  vehicleId: string;
  callSign: string;
  type: VehicleType;
  distanceTodayKm: number;
  saltUsedTodayT: number;
  healthPct: number;
  fuelPct: number;
  routeProgressPct: number;
}

export interface FleetRegistrationInput {
  callSign: string;
  type: VehicleType;
  bodyModel: string;
  year: number;
  plate: string;
  depot: string;
  area: GeographicArea;
  operator: string;
  saltCapacityT: number;
  status: Extract<FleetVehicleStatus, 'Available' | 'Maintenance'>;
}

export interface SimulatedRouteTickResult {
  route: FleetRoute;
  vehicle: FleetVehicle;
}

/** Operator-entered fields for editing a registered unit. Status is driven by the trip/service lifecycle, not by this form. */
export interface FleetVehicleEditInput {
  callSign: string;
  type: VehicleType;
  bodyModel: string;
  year: number;
  plate: string;
  depot: string;
  operator: string;
  saltCapacityT: number;
  saltLoadPct: number;
  fuelPct: number;
  odometerKm: number;
}

/** Input for creating a route on a Toronto winter corridor. Waypoints come from the corridor geometry. */
export interface FleetRouteInput {
  code: string;
  name: string;
  corridorId: string;
  priority: RiskLevel;
  notes: string;
}

/** One stored position sample. Rows are insert-only (table fleet_position_history). */
export interface FleetPositionHistoryEntry {
  id: string;
  unitId: string;
  routeId: string | null;
  lat: number;
  lng: number;
  speedKmh: number;
  headingDeg: number;
  recordedAt: string;
  provenance: DataProvenance;
}
