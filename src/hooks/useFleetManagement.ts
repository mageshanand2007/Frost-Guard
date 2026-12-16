import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useOperationalData, type PersistResult } from '@/data/OperationalDataProvider';
import { FLEET_DEPOT_OPTIONS } from '@/data/fleetData';
import {
  computeFleetSummary,
  filterFleetVehicles,
  getMaintenanceQueue,
  getVehiclePerformance,
  getVehicleRoute,
} from '@/services/fleetAnalytics';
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
import {
  advanceRouteTick,
  formatTorontoTime,
  SIMULATION_TICK_MS,
} from '@/services/fleetSimulator';
import type {
  FleetFilterState,
  FleetRegistrationInput,
  FleetRoute,
  FleetRouteInput,
  FleetVehicle,
  FleetVehicleEditInput,
  FleetVehicleStatus,
  VehicleType,
} from '@/types/fleet';

/** Simulated movement is written to Supabase in batches of this interval (and on pause/unmount). */
export const FLEET_FLUSH_INTERVAL_MS = 15_000;

const INITIAL_FILTERS: FleetFilterState = {
  statuses: [],
  types: [],
  area: 'All',
  searchQuery: '',
};

function toggleArrayItem<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((i) => i !== item) : [...list, item];
}

/**
 * Owns fleet filters, selection, dispatch actions and the SIMULATED GPS tick.
 *
 * Records come from the shared OperationalDataProvider, which mirrors the
 * Supabase tables and Realtime. Actions compute the new rows with the pure
 * planners in services/fleetOperations and persist them as one batch.
 * Simulated movement updates local state every tick and is flushed to the
 * database in batches, so positions and movement history survive a refresh.
 */
export function useFleetManagement() {
  const ops = useOperationalData();
  const {
    vehicles,
    routes,
    loading,
    source,
    error: dataError,
    readLatest,
    saveBatch,
    patchLocal,
    appendPositionHistory,
  } = ops;

  const [filters, setFilters] = useState<FleetFilterState>(INITIAL_FILTERS);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>('PLW-104');
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>('RTE-GAR-W');
  const [simulating, setSimulating] = useState(true);
  const [lastTickEst, setLastTickEst] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionIsError, setActionIsError] = useState(false);

  // Simulated movement not yet written to the database, keyed by record id.
  const dirtyVehicles = useRef(new Map<string, FleetVehicle>());
  const dirtyRoutes = useRef(new Map<string, FleetRoute>());

  const notify = useCallback((text: string, isError = false) => {
    setActionMessage(text);
    setActionIsError(isError);
  }, []);

  const snapshot = useCallback((): FleetSnapshot => {
    const latest = readLatest();
    return {
      vehicles: latest.vehicles,
      routes: latest.routes,
      corridors: latest.corridors,
      depots: FLEET_DEPOT_OPTIONS,
    };
  }, [readLatest]);

  /** Write a plan as one batch. Queued simulation writes for the same records are dropped first. */
  const commitPlan = useCallback(
    (plan: FleetPlan): Promise<PersistResult> => {
      for (const vehicle of [...plan.vehicles, ...plan.newVehicles]) {
        dirtyVehicles.current.delete(vehicle.id);
      }
      for (const id of plan.removedVehicleIds) dirtyVehicles.current.delete(id);
      for (const route of [...plan.routes, ...plan.newRoutes]) dirtyRoutes.current.delete(route.id);

      return saveBatch([
        {
          key: 'vehicles',
          insert: plan.newVehicles,
          upsert: plan.vehicles,
          remove: plan.removedVehicleIds,
        },
        { key: 'routes', insert: plan.newRoutes, upsert: plan.routes },
        { key: 'fleetPositions', remove: plan.removedPositionIds },
      ]);
    },
    [saveBatch],
  );

  const runPlan = useCallback(
    async (outcome: PlanOutcome) => {
      if (isPlanError(outcome)) {
        notify(outcome.error, true);
        return;
      }
      const result = await commitPlan(outcome);
      if (!result.ok) {
        notify(`Not saved, change reverted: ${result.message ?? 'unknown error'}`, true);
        return;
      }
      if (outcome.selectVehicleId) setSelectedVehicleId(outcome.selectVehicleId);
      if (outcome.selectRouteId) setSelectedRouteId(outcome.selectRouteId);
      if (outcome.removedVehicleIds.length > 0) {
        setSelectedVehicleId((current) =>
          current && outcome.removedVehicleIds.includes(current) ? null : current,
        );
      }
      notify(
        result.persisted
          ? outcome.message
          : `${outcome.message} Offline seed mode: not saved to Supabase.`,
      );
    },
    [commitPlan, notify],
  );

  const dispatch = useCallback(
    (build: (snap: FleetSnapshot, now: Date) => PlanOutcome) => {
      void runPlan(build(snapshot(), new Date()));
    },
    [runPlan, snapshot],
  );

  // Simulated GPS tick (SIMULATED, never live telemetry). Updates local state and queues the write.
  useEffect(() => {
    if (!simulating) return;
    const interval = window.setInterval(() => {
      const current = readLatest();
      const vehicleUpdates = new Map<string, FleetVehicle>();
      const routeUpdates: FleetRoute[] = [];

      for (const route of current.routes) {
        if (route.status !== 'In Progress' || !route.assignedVehicleId) continue;
        const vehicle = current.vehicles.find((candidate) => candidate.id === route.assignedVehicleId);
        if (!vehicle || vehicle.status !== 'Active') continue;
        const result = advanceRouteTick(route, vehicle, SIMULATION_TICK_MS);
        if (result.route === route && result.vehicle === vehicle) continue;
        vehicleUpdates.set(vehicle.id, result.vehicle);
        routeUpdates.push(result.route);
      }

      if (routeUpdates.length > 0 || vehicleUpdates.size > 0) {
        patchLocal('routes', routeUpdates);
        patchLocal('vehicles', [...vehicleUpdates.values()]);
        routeUpdates.forEach((route) => dirtyRoutes.current.set(route.id, route));
        vehicleUpdates.forEach((vehicle, id) => dirtyVehicles.current.set(id, vehicle));
      }
      setLastTickEst(formatTorontoTime());
    }, SIMULATION_TICK_MS);

    return () => window.clearInterval(interval);
  }, [simulating, readLatest, patchLocal]);

  /** Write queued simulated movement plus position samples and movement history. */
  const flush = useCallback(async () => {
    const vehiclesToSave = [...dirtyVehicles.current.values()];
    const routesToSave = [...dirtyRoutes.current.values()];
    if (vehiclesToSave.length === 0 && routesToSave.length === 0) return;

    const recordedAt = new Date().toISOString();
    const latest = readLatest();
    const samples = vehiclesToSave.map((vehicle) =>
      buildPositionSample(
        vehicle,
        latest.routes.find((route) => route.id === vehicle.assignedRouteId),
        recordedAt,
      ),
    );

    const result = await saveBatch([
      { key: 'vehicles', upsert: vehiclesToSave },
      { key: 'routes', upsert: routesToSave },
      { key: 'fleetPositions', upsert: samples.map((sample) => sample.position) },
    ]);
    if (!result.ok) {
      // Entries stay queued, so the next flush retries them.
      notify(`Simulated GPS sync failed, will retry: ${result.message ?? 'unknown error'}`, true);
      return;
    }

    vehiclesToSave.forEach((vehicle) => {
      if (dirtyVehicles.current.get(vehicle.id) === vehicle) dirtyVehicles.current.delete(vehicle.id);
    });
    routesToSave.forEach((route) => {
      if (dirtyRoutes.current.get(route.id) === route) dirtyRoutes.current.delete(route.id);
    });

    if (samples.length > 0) {
      const history = await appendPositionHistory(samples.map((sample) => sample.history));
      if (!history.ok) {
        notify(`Simulated movement history not saved: ${history.message ?? 'unknown error'}`, true);
      }
    }
  }, [readLatest, saveBatch, appendPositionHistory, notify]);

  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  // Flush on an interval, and once more on unmount so leaving the page keeps the latest movement.
  useEffect(() => {
    const interval = window.setInterval(() => void flushRef.current(), FLEET_FLUSH_INTERVAL_MS);
    return () => {
      window.clearInterval(interval);
      void flushRef.current();
    };
  }, []);

  // Pausing the feed is a natural checkpoint: write what has moved so far.
  const setSimulatingAndSave = useCallback((next: boolean) => {
    setSimulating(next);
    if (!next) void flushRef.current();
  }, []);

  useEffect(() => {
    if (!actionMessage) return;
    const timeout = window.setTimeout(() => setActionMessage(null), 5000);
    return () => window.clearTimeout(timeout);
  }, [actionMessage]);

  const filteredVehicles = useMemo(
    () => filterFleetVehicles(vehicles, routes, filters),
    [vehicles, routes, filters],
  );

  const summary = useMemo(() => computeFleetSummary(vehicles, routes), [vehicles, routes]);

  const performance = useMemo(() => getVehiclePerformance(vehicles, routes), [vehicles, routes]);

  const maintenanceQueue = useMemo(() => getMaintenanceQueue(vehicles), [vehicles]);

  const selectedVehicle =
    vehicles.find((vehicle) => vehicle.id === selectedVehicleId) ??
    filteredVehicles[0] ??
    null;

  const selectedRoute =
    routes.find((route) => route.id === selectedRouteId) ??
    (selectedVehicle ? getVehicleRoute(selectedVehicle, routes) : null);

  const selectVehicle = useCallback(
    (id: string | null) => {
      setSelectedVehicleId(id);
      if (!id) return;
      const vehicle = vehicles.find((candidate) => candidate.id === id);
      if (vehicle?.assignedRouteId) setSelectedRouteId(vehicle.assignedRouteId);
    },
    [vehicles],
  );

  const selectRoute = useCallback(
    (id: string | null) => {
      setSelectedRouteId(id);
      if (!id) return;
      const route = routes.find((candidate) => candidate.id === id);
      if (route?.assignedVehicleId) setSelectedVehicleId(route.assignedVehicleId);
    },
    [routes],
  );

  const toggleStatus = useCallback((status: FleetVehicleStatus) => {
    setFilters((prev) => ({ ...prev, statuses: toggleArrayItem(prev.statuses, status) }));
  }, []);

  const toggleType = useCallback((type: VehicleType) => {
    setFilters((prev) => ({ ...prev, types: toggleArrayItem(prev.types, type) }));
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
    (input: FleetRegistrationInput) => dispatch((snap, now) => planRegisterVehicle(snap, input, now)),
    [dispatch],
  );

  const updateVehicle = useCallback(
    (vehicleId: string, input: FleetVehicleEditInput) =>
      dispatch((snap) => planUpdateVehicle(snap, vehicleId, input)),
    [dispatch],
  );

  const deleteVehicle = useCallback(
    (vehicleId: string) => dispatch((snap) => planDeleteVehicle(snap, vehicleId)),
    [dispatch],
  );

  const createRoute = useCallback(
    (input: FleetRouteInput) => dispatch((snap) => planCreateRoute(snap, input)),
    [dispatch],
  );

  const assignRoute = useCallback(
    (routeId: string, vehicleId: string) =>
      dispatch((snap) => planAssignRoute(snap, routeId, vehicleId)),
    [dispatch],
  );

  const startRoute = useCallback(
    (routeId: string) => dispatch((snap, now) => planStartRoute(snap, routeId, now)),
    [dispatch],
  );

  const completeRoute = useCallback(
    (routeId: string) => dispatch((snap, now) => planCompleteRoute(snap, routeId, now)),
    [dispatch],
  );

  const scheduleService = useCallback(
    (vehicleId: string) => dispatch((snap, now) => planScheduleService(snap, vehicleId, now)),
    [dispatch],
  );

  const completeService = useCallback(
    (vehicleId: string) => dispatch((snap, now) => planCompleteService(snap, vehicleId, now)),
    [dispatch],
  );

  const activeFilterCount =
    filters.statuses.length +
    filters.types.length +
    (filters.area !== 'All' ? 1 : 0) +
    (filters.searchQuery.trim() ? 1 : 0);

  return {
    vehicles,
    routes,
    loading,
    source,
    dataError,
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
    actionIsError,
    activeFilterCount,
    selectVehicle,
    selectRoute,
    toggleStatus,
    toggleType,
    setArea,
    setSearchQuery,
    resetFilters,
    setSimulating: setSimulatingAndSave,
    registerVehicle,
    updateVehicle,
    deleteVehicle,
    createRoute,
    assignRoute,
    startRoute,
    completeRoute,
    scheduleService,
    completeService,
    dismissActionMessage: () => setActionMessage(null),
  };
}

export type FleetManagementController = ReturnType<typeof useFleetManagement>;
