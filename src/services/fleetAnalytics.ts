import type {
  FleetFilterState,
  FleetRoute,
  FleetSummary,
  FleetVehicle,
  VehiclePerformance,
} from '@/types/fleet';

export function getVehicleRoute(
  vehicle: FleetVehicle,
  routes: FleetRoute[],
): FleetRoute | null {
  if (!vehicle.assignedRouteId) return null;
  return routes.find((route) => route.id === vehicle.assignedRouteId) ?? null;
}

export function isServiceOverdue(
  vehicle: FleetVehicle,
  now: Date = new Date(),
): boolean {
  if (vehicle.odometerKm >= vehicle.maintenance.nextServiceKm) return true;
  const due = new Date(`${vehicle.maintenance.nextServiceEst}T23:59:59`);
  return Number.isFinite(due.getTime()) && due.getTime() < now.getTime();
}

/** A service is "upcoming" when it is due within this many days or km. */
export const SERVICE_DUE_SOON_DAYS = 14;
export const SERVICE_DUE_SOON_KM = 1000;

export type ServiceReminderState = 'overdue' | 'due-soon' | 'scheduled';

export interface ServiceReminder {
  state: ServiceReminderState;
  /** Whole days until the service date. Negative when past due. */
  daysUntilDue: number;
  /** Km left before the odometer threshold. Negative when past due. */
  kmUntilDue: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Maintenance reminder for one unit, using the same overdue rule as
 * isServiceOverdue (date or odometer threshold) plus an upcoming window.
 */
export function getServiceReminder(
  vehicle: FleetVehicle,
  now: Date = new Date(),
): ServiceReminder {
  const due = new Date(`${vehicle.maintenance.nextServiceEst}T23:59:59`);
  const hasDate = Number.isFinite(due.getTime());
  const daysUntilDue = hasDate
    ? Math.ceil((due.getTime() - now.getTime()) / DAY_MS)
    : Number.POSITIVE_INFINITY;
  const kmUntilDue = vehicle.maintenance.nextServiceKm - vehicle.odometerKm;

  let state: ServiceReminderState = 'scheduled';
  if (isServiceOverdue(vehicle, now)) {
    state = 'overdue';
  } else if (daysUntilDue <= SERVICE_DUE_SOON_DAYS || kmUntilDue <= SERVICE_DUE_SOON_KM) {
    state = 'due-soon';
  }
  return { state, daysUntilDue, kmUntilDue };
}

export function computeFleetSummary(
  vehicles: FleetVehicle[],
  routes: FleetRoute[],
  now: Date = new Date(),
): FleetSummary {
  const totalVehicles = vehicles.length;
  const activeCount = vehicles.filter((v) => v.status === 'Active').length;
  const availableCount = vehicles.filter((v) => v.status === 'Available').length;
  const maintenanceCount = vehicles.filter(
    (v) => v.status === 'Maintenance',
  ).length;
  const offlineCount = vehicles.filter((v) => v.status === 'Offline').length;

  const avg = (values: number[]) =>
    values.length === 0
      ? 0
      : values.reduce((sum, value) => sum + value, 0) / values.length;

  const completedRoutes = routes.filter((r) => r.status === 'Completed').length;
  const inProgressRoutes = routes.filter((r) => r.status === 'In Progress').length;
  const assignedRoutes = routes.filter((r) => r.status === 'Assigned').length;
  const unassignedRoutes = routes.filter(
    (r) => r.status === 'Unassigned',
  ).length;

  return {
    totalVehicles,
    activeCount,
    availableCount,
    maintenanceCount,
    offlineCount,
    utilizationPct:
      totalVehicles === 0 ? 0 : Math.round((activeCount / totalVehicles) * 100),
    avgFuelPct: Math.round(avg(vehicles.map((v) => v.fuelPct))),
    avgSaltPct: Math.round(avg(vehicles.map((v) => v.saltLoadPct))),
    avgHealthPct: Math.round(avg(vehicles.map((v) => v.healthPct))),
    distanceTodayKm:
      Math.round(vehicles.reduce((sum, v) => sum + v.distanceTodayKm, 0) * 10) /
      10,
    saltUsedTodayT:
      Math.round(vehicles.reduce((sum, v) => sum + v.saltUsedTodayT, 0) * 100) /
      100,
    overdueServiceCount: vehicles.filter((v) => isServiceOverdue(v, now)).length,
    totalRoutes: routes.length,
    inProgressRoutes,
    assignedRoutes,
    completedRoutes,
    unassignedRoutes,
    routeCompletionPct:
      routes.length === 0
        ? 0
        : Math.round((completedRoutes / routes.length) * 100),
    completedRouteKm:
      Math.round(routes.reduce((sum, r) => sum + r.completedKm, 0) * 10) / 10,
    totalRouteKm:
      Math.round(routes.reduce((sum, r) => sum + r.totalKm, 0) * 10) / 10,
  };
}

export function filterFleetVehicles(
  vehicles: FleetVehicle[],
  routes: FleetRoute[],
  filters: FleetFilterState,
): FleetVehicle[] {
  const query = filters.searchQuery.trim().toLowerCase();

  return vehicles.filter((vehicle) => {
    if (
      filters.statuses.length > 0 &&
      !filters.statuses.includes(vehicle.status)
    ) {
      return false;
    }

    if (filters.types.length > 0 && !filters.types.includes(vehicle.type)) {
      return false;
    }

    if (filters.area !== 'All' && vehicle.area !== filters.area) {
      return false;
    }

    if (query) {
      const route = getVehicleRoute(vehicle, routes);
      const haystack = [
        vehicle.id,
        vehicle.callSign,
        vehicle.type,
        vehicle.operator,
        vehicle.depot,
        vehicle.area,
        vehicle.plate,
        vehicle.bodyModel,
        route?.code ?? '',
        route?.name ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

export function getVehiclePerformance(
  vehicles: FleetVehicle[],
  routes: FleetRoute[],
): VehiclePerformance[] {
  return vehicles.map((vehicle) => {
    const route = getVehicleRoute(vehicle, routes);
    return {
      vehicleId: vehicle.id,
      callSign: vehicle.callSign,
      type: vehicle.type,
      distanceTodayKm: vehicle.distanceTodayKm,
      saltUsedTodayT: vehicle.saltUsedTodayT,
      healthPct: vehicle.healthPct,
      fuelPct: vehicle.fuelPct,
      routeProgressPct: route
        ? Math.round(
            route.totalKm === 0
              ? 0
              : (route.completedKm / route.totalKm) * 100,
          )
        : 0,
    };
  });
}

export function getMaintenanceQueue(vehicles: FleetVehicle[]): FleetVehicle[] {
  return [...vehicles].sort((a, b) => {
    if (a.healthPct !== b.healthPct) return a.healthPct - b.healthPct;
    return b.odometerKm - a.odometerKm;
  });
}

export function getAssignableVehicles(
  vehicles: FleetVehicle[],
  route: FleetRoute,
): FleetVehicle[] {
  return vehicles.filter(
    (vehicle) =>
      vehicle.status === 'Available' ||
      vehicle.id === route.assignedVehicleId ||
      vehicle.status === 'Active',
  );
}
