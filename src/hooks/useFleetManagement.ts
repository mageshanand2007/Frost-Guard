import { useOperationalData } from '@/data/OperationalDataProvider';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FLEET_DEPOT_OPTIONS } from '@/data/fleetData';
import {
  computeFleetSummary,
  filterFleetVehicles,
  getMaintenanceQueue,
  getVehiclePerformance,
  getVehicleRoute,
} from '@/services/fleetAnalytics';
import {
  advanceRouteTick,
  formatTorontoTime,
  SIMULATION_TICK_MS,
} from '@/services/fleetSimulator';
import type {
  FleetFilterState,
  FleetRegistrationInput,
  FleetRoute,
  FleetVehicle,
  FleetVehicleStatus,
  VehicleType,
} from '@/types/fleet';

interface FleetState {
  vehicles: FleetVehicle[];
  routes: FleetRoute[];
}

const INITIAL_FILTERS: FleetFilterState = {
  statuses: [],
  types: [],
  area: 'All',
  searchQuery: '',
};

const TYPE_ID_PREFIX: Record<VehicleType, string> = {
  Snowplow: 'PLW',
  'Salt Truck': 'SLT',
  'Brine Tanker': 'BRN',
  Maintenance: 'MNT',
};

function toggleArrayItem<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((i) => i !== item) : [...list, item];
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

/**
 * Owns fleet state, filters, route dispatch actions and the simulated
 * GPS tick. UI components stay presentational; swapping the simulator for a
 * live AVL socket only changes this hook.
 */
export function useFleetManagement() {
  const ops = useOperationalData();
  const [state, setState] = useState<FleetState>({
    vehicles: ops.vehicles,
    routes: ops.routes,
  });
  // Keep local simulation state in step with the shared (Supabase-backed) fleet.
  useEffect(() => {
    setState({ vehicles: ops.vehicles, routes: ops.routes });
  }, [ops.vehicles, ops.routes]);
  const [filters, setFilters] = useState<FleetFilterState>(INITIAL_FILTERS);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(
    'PLW-104',
  );
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(
    'RTE-GAR-W',
  );
  const [simulating, setSimulating] = useState(true);
  const [lastTickEst, setLastTickEst] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Simulated GPS movement — clearly exposed as simulated by the UI.
  useEffect(() => {
    if (!simulating) return;
    const interval = window.setInterval(() => {
      setState((prev) => {
        const vehicleUpdates = new Map<string, FleetVehicle>();
        let changed = false;

        const routes = prev.routes.map((route) => {
          if (route.status !== 'In Progress' || !route.assignedVehicleId) {
            return route;
          }
          const vehicle = prev.vehicles.find(
            (candidate) => candidate.id === route.assignedVehicleId,
          );
          if (!vehicle || vehicle.status !== 'Active') return route;

          const result = advanceRouteTick(route, vehicle, SIMULATION_TICK_MS);
          vehicleUpdates.set(vehicle.id, result.vehicle);
          if (result.route !== route || result.vehicle !== vehicle) changed = true;
          return result.route;
        });

        if (!changed) return prev;

        return {
          routes,
          vehicles: prev.vehicles.map(
            (vehicle) => vehicleUpdates.get(vehicle.id) ?? vehicle,
          ),
        };
      });
      setLastTickEst(formatTorontoTime());
    }, SIMULATION_TICK_MS);

    return () => window.clearInterval(interval);
  }, [simulating]);

  useEffect(() => {
    if (!actionMessage) return;
    const timeout = window.setTimeout(() => setActionMessage(null), 5000);
    return () => window.clearTimeout(timeout);
  }, [actionMessage]);

  const filteredVehicles = useMemo(
    () => filterFleetVehicles(state.vehicles, state.routes, filters),
    [state.vehicles, state.routes, filters],
  );

  const summary = useMemo(
    () => computeFleetSummary(state.vehicles, state.routes),
    [state.vehicles, state.routes],
  );

  const performance = useMemo(
    () => getVehiclePerformance(state.vehicles, state.routes),
    [state.vehicles, state.routes],
  );

  const maintenanceQueue = useMemo(
    () => getMaintenanceQueue(state.vehicles),
    [state.vehicles],
  );

  const selectedVehicle =
    state.vehicles.find((vehicle) => vehicle.id === selectedVehicleId) ??
    filteredVehicles[0] ??
    null;

  const selectedRoute =
    state.routes.find((route) => route.id === selectedRouteId) ??
    (selectedVehicle
      ? getVehicleRoute(selectedVehicle, state.routes)
      : null);

  const selectVehicle = useCallback(
    (id: string | null) => {
      setSelectedVehicleId(id);
      if (!id) return;
      const vehicle = state.vehicles.find((candidate) => candidate.id === id);
      if (vehicle?.assignedRouteId) setSelectedRouteId(vehicle.assignedRouteId);
    },
    [state.vehicles],
  );

  const selectRoute = useCallback((id: string | null) => {
    setSelectedRouteId(id);
    if (!id) return;
    const route = state.routes.find((candidate) => candidate.id === id);
    if (route?.assignedVehicleId) setSelectedVehicleId(route.assignedVehicleId);
  }, [state.routes]);

  const toggleStatus = useCallback((status: FleetVehicleStatus) => {
    setFilters((prev) => ({
      ...prev,
      statuses: toggleArrayItem(prev.statuses, status),
    }));
  }, []);

  const toggleType = useCallback((type: VehicleType) => {
    setFilters((prev) => ({
      ...prev,
      types: toggleArrayItem(prev.types, type),
    }));
  }, []);

  const setArea = useCallback((area: FleetFilterState['area']) => {
    setFilters((prev) => ({ ...prev, area }));
  }, []);

  const setSearchQuery = useCallback((searchQuery: string) => {
    setFilters((prev) => ({ ...prev, searchQuery }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
  }, []);

  const registerVehicle = useCallback(
    (input: FleetRegistrationInput) => {
      const prefix = TYPE_ID_PREFIX[input.type];
      const usedNumbers = state.vehicles
        .filter((vehicle) => vehicle.id.startsWith(`${prefix}-`))
        .map((vehicle) => Number.parseInt(vehicle.id.split('-')[1] ?? '0', 10))
        .filter((value) => Number.isFinite(value));
      const nextNumber = Math.max(0, ...usedNumbers) + 1;
      const id = `${prefix}-${String(nextNumber).padStart(3, '0')}`;

      const depot =
        FLEET_DEPOT_OPTIONS.find((option) => option.name === input.depot) ??
        FLEET_DEPOT_OPTIONS[0];
      const now = new Date();
      const nowLabel = formatTorontoTime(now);

      const vehicle: FleetVehicle = {
        id,
        callSign: input.callSign.trim() || `Unit ${id}`,
        type: input.type,
        bodyModel: input.bodyModel.trim() || 'Municipal winter unit',
        year: input.year,
        plate: input.plate.trim().toUpperCase(),
        depot: depot.name,
        area: input.area,
        status: input.status,
        operator: input.operator.trim() || 'Unassigned',
        assignedRouteId: null,
        saltCapacityT: Math.max(0, input.saltCapacityT),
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
          nextServiceKm: 12000,
          nextServiceEst: toIsoDate(addDays(now, 90)),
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
          sourceName: 'Fleet registration form (local session)',
          verifiedAt: null,
        },
      };

      setState((prev) => ({ ...prev, vehicles: [vehicle, ...prev.vehicles] }));
      void ops.saveRecord('vehicles', vehicle);
      setSelectedVehicleId(id);
      setActionMessage(`${vehicle.callSign} registered at ${vehicle.depot}.`);
    },
    [state.vehicles],
  );

  const assignRoute = useCallback(
    (routeId: string, vehicleId: string) => {
      const route = state.routes.find((candidate) => candidate.id === routeId);
      const vehicle = state.vehicles.find(
        (candidate) => candidate.id === vehicleId,
      );

      if (!route || !vehicle) {
        setActionMessage('Route assignment failed: record not found.');
        return;
      }
      if (route.status === 'In Progress' || route.status === 'Completed') {
        setActionMessage(
          `${route.code} cannot be reassigned while ${route.status.toLowerCase()}.`,
        );
        return;
      }
      if (vehicle.status === 'Maintenance' || vehicle.status === 'Offline') {
        setActionMessage(
          `${vehicle.callSign} is ${vehicle.status.toLowerCase()} and cannot take a route.`,
        );
        return;
      }
      if (vehicle.status === 'Active') {
        setActionMessage(`${vehicle.callSign} is already deployed on another route.`);
        return;
      }

      setState((prev) => {
        const routes = prev.routes.map((candidate) => {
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
          if (
            candidate.assignedVehicleId === vehicleId &&
            candidate.status !== 'Assigned'
          ) {
            return candidate;
          }
          if (
            candidate.assignedVehicleId === vehicleId &&
            candidate.status === 'Assigned'
          ) {
            return {
              ...candidate,
              assignedVehicleId: null,
              status: 'Unassigned' as const,
            };
          }
          return candidate;
        });

        const previousVehicleId = route.assignedVehicleId;
        const vehicles = prev.vehicles.map((candidate) => {
          if (candidate.id === vehicleId) {
            return { ...candidate, assignedRouteId: routeId };
          }
          if (
            previousVehicleId &&
            candidate.id === previousVehicleId &&
            candidate.assignedRouteId === routeId
          ) {
            return { ...candidate, assignedRouteId: null };
          }
          return candidate;
        });

        return { routes, vehicles };
      });

      setSelectedRouteId(routeId);
      setSelectedVehicleId(vehicleId);
      setActionMessage(
        `${route.code} assigned to ${vehicle.callSign} (${vehicle.operator}).`,
      );
    },
    [state.routes, state.vehicles],
  );

  const startRoute = useCallback(
    (routeId: string) => {
      const route = state.routes.find((candidate) => candidate.id === routeId);
      if (!route) return;
      const vehicle = state.vehicles.find(
        (candidate) => candidate.id === route.assignedVehicleId,
      );
      if (!vehicle) {
        setActionMessage(`${route.code} has no assigned vehicle yet.`);
        return;
      }
      if (route.status !== 'Assigned') {
        setActionMessage(`${route.code} is already ${route.status.toLowerCase()}.`);
        return;
      }
      if (vehicle.status !== 'Available') {
        setActionMessage(
          `${vehicle.callSign} is ${vehicle.status.toLowerCase()} and cannot start a route.`,
        );
        return;
      }

      const startedAtEst = formatTorontoTime();
      setState((prev) => ({
        routes: prev.routes.map((candidate) =>
          candidate.id === routeId
            ? {
                ...candidate,
                status: 'In Progress' as const,
                startedAtEst,
                completedKm: 0,
                saltUsedT: 0,
              }
            : candidate,
        ),
        vehicles: prev.vehicles.map((candidate) =>
          candidate.id === vehicle.id
            ? {
                ...candidate,
                status: 'Active' as const,
                assignedRouteId: routeId,
                telemetry: {
                  ...candidate.telemetry,
                  speedKmh: 34,
                  lastPingEst: startedAtEst,
                },
              }
            : candidate,
        ),
      }));
      setSelectedRouteId(routeId);
      setSelectedVehicleId(vehicle.id);
      setActionMessage(
        `${route.code} started by ${vehicle.callSign}. Simulated GPS movement active.`,
      );
    },
    [state.routes, state.vehicles],
  );

  const completeRoute = useCallback(
    (routeId: string) => {
      const route = state.routes.find((candidate) => candidate.id === routeId);
      if (!route || route.status === 'Completed') return;
      const vehicle = state.vehicles.find(
        (candidate) => candidate.id === route.assignedVehicleId,
      );
      const remainingKm = Math.max(0, route.totalKm - route.completedKm);
      const closedAtEst = formatTorontoTime();

      setState((prev) => ({
        routes: prev.routes.map((candidate) =>
          candidate.id === routeId
            ? {
                ...candidate,
                status: 'Completed' as const,
                completedKm: candidate.totalKm,
                closedAtEst,
              }
            : candidate,
        ),
        vehicles: prev.vehicles.map((candidate) =>
          vehicle && candidate.id === vehicle.id
            ? {
                ...candidate,
                status: 'Available' as const,
                assignedRouteId: null,
                odometerKm:
                  Math.round((candidate.odometerKm + remainingKm) * 10) / 10,
                distanceTodayKm:
                  Math.round((candidate.distanceTodayKm + remainingKm) * 10) /
                  10,
                telemetry: {
                  ...candidate.telemetry,
                  speedKmh: 0,
                  lastPingEst: closedAtEst,
                },
              }
            : candidate,
        ),
      }));

      setSelectedRouteId(routeId);
      if (vehicle) setSelectedVehicleId(vehicle.id);
      setActionMessage(
        `${route.code} closed${vehicle ? ` by ${vehicle.callSign}` : ''}. Route moved to completed log.`,
      );
    },
    [state.routes, state.vehicles],
  );

  const scheduleService = useCallback((vehicleId: string) => {
    const vehicle = state.vehicles.find((candidate) => candidate.id === vehicleId);
    if (!vehicle) return;
    const scheduledEst = toIsoDate(addDays(new Date(), 1));

    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((candidate) =>
        candidate.id === vehicleId
          ? {
              ...candidate,
              status: 'Maintenance' as const,
              assignedRouteId: null,
              telemetry: { ...candidate.telemetry, speedKmh: 0 },
              maintenance: {
                ...candidate.maintenance,
                nextServiceEst: scheduledEst,
                openWorkOrders: candidate.maintenance.openWorkOrders.includes(
                  'Preventive maintenance scheduled',
                )
                  ? candidate.maintenance.openWorkOrders
                  : [
                      ...candidate.maintenance.openWorkOrders,
                      'Preventive maintenance scheduled',
                    ],
              },
            }
          : candidate,
      ),
      routes: prev.routes.map((route) =>
        route.assignedVehicleId === vehicleId &&
        (route.status === 'Assigned' || route.status === 'In Progress')
          ? {
              ...route,
              assignedVehicleId: null,
              status: 'Unassigned' as const,
              completedKm: route.status === 'In Progress' ? route.completedKm : 0,
            }
          : route,
      ),
    }));

    setActionMessage(
      `${vehicle.callSign} moved to maintenance bay for ${scheduledEst}.`,
    );
  }, [state.vehicles]);

  const completeService = useCallback((vehicleId: string) => {
    const vehicle = state.vehicles.find((candidate) => candidate.id === vehicleId);
    if (!vehicle) return;
    const now = new Date();
    const today = toIsoDate(now);

    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((candidate) =>
        candidate.id === vehicleId
          ? {
              ...candidate,
              status: 'Available' as const,
              healthPct: 100,
              maintenance: {
                ...candidate.maintenance,
                lastServiceEst: today,
                lastServiceKm: candidate.odometerKm,
                nextServiceKm: candidate.odometerKm + 12000,
                nextServiceEst: toIsoDate(addDays(now, 90)),
                openWorkOrders: [],
              },
              telemetry: {
                ...candidate.telemetry,
                speedKmh: 0,
                lastPingEst: formatTorontoTime(now),
              },
            }
          : candidate,
      ),
    }));

    setSelectedVehicleId(vehicleId);
    setActionMessage(`${vehicle.callSign} service closed and returned to available.`);
  }, [state.vehicles]);

  const activeFilterCount =
    filters.statuses.length +
    filters.types.length +
    (filters.area !== 'All' ? 1 : 0) +
    (filters.searchQuery.trim() ? 1 : 0);

  return {
    vehicles: state.vehicles,
    routes: state.routes,
    filters,
    filteredVehicles,
    summary,
    performance,
    maintenanceQueue,
    selectedVehicle,
    selectedRoute,
    selectedVehicleId,
    selectedRouteId,
    simulating,
    lastTickEst,
    actionMessage,
    activeFilterCount,
    selectVehicle,
    selectRoute,
    toggleStatus,
    toggleType,
    setArea,
    setSearchQuery,
    resetFilters,
    setSimulating,
    registerVehicle,
    assignRoute,
    startRoute,
    completeRoute,
    scheduleService,
    completeService,
    dismissActionMessage: () => setActionMessage(null),
  };
}

export type FleetManagementController = ReturnType<typeof useFleetManagement>;
