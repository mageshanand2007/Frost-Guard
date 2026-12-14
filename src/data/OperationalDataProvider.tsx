import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  CRITICAL_INFRASTRUCTURE,
  INITIAL_FLEET_POSITIONS,
  TORONTO_CORRIDORS,
  TORONTO_RISK_ZONES,
  WARMING_CENTRES,
} from '@/data/corridorMonitoringData';
import { INITIAL_FLEET_ROUTES, INITIAL_FLEET_VEHICLES } from '@/data/fleetData';
import {
  BASE_FORECAST_72H,
  INITIAL_FLEET,
  INITIAL_INCIDENTS,
  INITIAL_SENSORS,
  INITIAL_SUBSYSTEMS,
  INITIAL_WEATHER,
} from '@/data/torontoOperations';
import { supabase, SUPABASE_CONFIGURED } from '@/lib/supabase';
import {
  fetchEntityRows,
  subscribeToTable,
  upsertEntityRow,
  type EntityTable,
} from '@/services/supabaseRepository';
import type { FleetRoute, FleetVehicle } from '@/types/fleet';
import type {
  CriticalInfrastructure,
  FleetPosition,
  WarmingCentre,
  WeatherRiskZone,
  WinterCorridor,
} from '@/types/corridor';
import type {
  AlertRecord,
  FleetUnit,
  ForecastPoint,
  SensorNode,
  SubsystemStatus,
  WeatherSummary,
  WinterIncident,
} from '@/types/shell';

/** Shape of each collection in state (weather is a singleton, handled apart). */
interface CollectionTypes {
  incidents: WinterIncident;
  fleetUnits: FleetUnit;
  alerts: AlertRecord;
  forecast: ForecastPoint;
  subsystems: SubsystemStatus;
  sensors: SensorNode;
  vehicles: FleetVehicle;
  routes: FleetRoute;
  corridors: WinterCorridor;
  riskZones: WeatherRiskZone;
  infrastructure: CriticalInfrastructure;
  warmingCentres: WarmingCentre;
  fleetPositions: FleetPosition;
}

export type CollectionKey = keyof CollectionTypes;

interface CollectionSpec<K extends CollectionKey> {
  table: EntityTable;
  key: (item: CollectionTypes[K]) => string;
  status: (item: CollectionTypes[K]) => string | null;
  /** Keep order stable for list views (newest first where relevant). */
  sort?: (a: CollectionTypes[K], b: CollectionTypes[K]) => number;
}

const SPECS: { [K in CollectionKey]: CollectionSpec<K> } = {
  incidents: { table: 'incidents', key: (i) => i.id, status: (i) => i.status },
  fleetUnits: { table: 'fleet_units', key: (u) => u.id, status: (u) => u.status },
  alerts: { table: 'alerts', key: (a) => a.id, status: () => null },
  forecast: {
    table: 'forecast_points',
    key: (p) => `h${p.hourOffset}`,
    status: () => null,
    sort: (a, b) => a.hourOffset - b.hourOffset,
  },
  subsystems: { table: 'system_status', key: (s) => s.id, status: (s) => s.status },
  sensors: { table: 'rwis_sensors', key: (s) => s.id, status: (s) => s.status },
  vehicles: { table: 'fleet_vehicles', key: (v) => v.id, status: (v) => v.status },
  routes: { table: 'fleet_routes', key: (r) => r.id, status: (r) => r.status },
  corridors: { table: 'corridors', key: (c) => c.id, status: () => null },
  riskZones: { table: 'risk_zones', key: (z) => z.id, status: () => null },
  infrastructure: { table: 'critical_infrastructure', key: (x) => x.id, status: () => null },
  warmingCentres: { table: 'warming_centres', key: (x) => x.id, status: () => null },
  fleetPositions: { table: 'fleet_positions', key: (x) => x.unitId, status: () => null },
};

const TABLE_TO_KEY = Object.fromEntries(
  (Object.keys(SPECS) as CollectionKey[]).map((k) => [SPECS[k].table, k]),
) as Record<EntityTable, CollectionKey | 'weather'>;
TABLE_TO_KEY.weather_current = 'weather';

export interface OperationalState {
  weather: WeatherSummary;
  incidents: WinterIncident[];
  fleetUnits: FleetUnit[];
  alerts: AlertRecord[];
  forecast: ForecastPoint[];
  subsystems: SubsystemStatus[];
  sensors: SensorNode[];
  vehicles: FleetVehicle[];
  routes: FleetRoute[];
  corridors: WinterCorridor[];
  riskZones: WeatherRiskZone[];
  infrastructure: CriticalInfrastructure[];
  warmingCentres: WarmingCentre[];
  fleetPositions: FleetPosition[];
}

const SEED_STATE: OperationalState = {
  weather: INITIAL_WEATHER,
  incidents: INITIAL_INCIDENTS,
  fleetUnits: INITIAL_FLEET,
  alerts: [],
  forecast: BASE_FORECAST_72H,
  subsystems: INITIAL_SUBSYSTEMS,
  sensors: INITIAL_SENSORS,
  vehicles: INITIAL_FLEET_VEHICLES,
  routes: INITIAL_FLEET_ROUTES,
  corridors: TORONTO_CORRIDORS,
  riskZones: TORONTO_RISK_ZONES,
  infrastructure: CRITICAL_INFRASTRUCTURE,
  warmingCentres: WARMING_CENTRES,
  fleetPositions: INITIAL_FLEET_POSITIONS,
};

const STATE_KEY_BY_COLLECTION: Record<CollectionKey, keyof OperationalState> = {
  incidents: 'incidents',
  fleetUnits: 'fleetUnits',
  alerts: 'alerts',
  forecast: 'forecast',
  subsystems: 'subsystems',
  sensors: 'sensors',
  vehicles: 'vehicles',
  routes: 'routes',
  corridors: 'corridors',
  riskZones: 'riskZones',
  infrastructure: 'infrastructure',
  warmingCentres: 'warmingCentres',
  fleetPositions: 'fleetPositions',
};

export type DataSource = 'supabase' | 'seed';

const WEATHER_SYNC_MS = 15 * 60 * 1000;

export interface OperationalDataContextValue extends OperationalState {
  /** 'supabase' once rows have been loaded from the project, otherwise 'seed'. */
  source: DataSource;
  /** Latest load/write/realtime problem, or null. */
  error: string | null;
  /** Local optimistic update followed by a database upsert. */
  saveRecord: <K extends CollectionKey>(key: K, item: CollectionTypes[K]) => Promise<void>;
  saveWeather: (weather: WeatherSummary) => Promise<void>;
  /** Replace the whole 72h forecast (one upsert per point). */
  saveForecast: (points: ForecastPoint[]) => Promise<void>;
}

const OperationalDataContext = createContext<OperationalDataContextValue | null>(null);

function withRecord<K extends CollectionKey>(
  list: CollectionTypes[K][],
  key: K,
  item: CollectionTypes[K],
): CollectionTypes[K][] {
  const spec = SPECS[key];
  const id = spec.key(item);
  const exists = list.some((x) => spec.key(x) === id);
  const next = exists
    ? list.map((x) => (spec.key(x) === id ? item : x))
    : [item, ...list];
  const sort = spec.sort as ((a: unknown, b: unknown) => number) | undefined;
  return sort ? [...next].sort(sort) : next;
}

export function OperationalDataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<OperationalState>(SEED_STATE);
  const [source, setSource] = useState<DataSource>('seed');
  const [error, setError] = useState<string | null>(
    SUPABASE_CONFIGURED ? null : 'Offline seed data: Supabase environment variables are not set.',
  );
  const mounted = useRef(true);

  const reportError = useCallback((message: string) => {
    if (mounted.current) setError(message);
  }, []);

  // Initial load + realtime subscriptions (skipped when not configured).
  useEffect(() => {
    mounted.current = true;
    const client = supabase;
    if (!client) return () => undefined;

    let cancelled = false;
    let weatherTimer: number | undefined;
    const unsubscribers: Array<() => void> = [];

    const load = async () => {
      const tables = Object.keys(TABLE_TO_KEY) as EntityTable[];
      const results = await Promise.allSettled(
        tables.map(async (table) => {
          const target = TABLE_TO_KEY[table];
          if (target === 'weather') {
            const rows = await fetchEntityRows<WeatherSummary>(table);
            return { target, value: rows[0] ?? null };
          }
          const rows = await fetchEntityRows<CollectionTypes[CollectionKey]>(table);
          return { target, value: rows };
        }),
      );
      if (cancelled) return;

      const failures: string[] = [];
      setState((prev) => {
        const next: OperationalState = { ...prev };
        results.forEach((result) => {
          if (result.status === 'rejected') {
            failures.push(result.reason instanceof Error ? result.reason.message : String(result.reason));
            return;
          }
          const { target, value } = result.value;
          if (target === 'weather') {
            if (value) next.weather = value as WeatherSummary;
          } else {
            const spec = SPECS[target];
            const list = value as CollectionTypes[typeof target][];
            const sort = spec.sort as ((a: unknown, b: unknown) => number) | undefined;
            const sorted = sort ? [...list].sort(sort) : list;
            (next as unknown as Record<string, unknown>)[STATE_KEY_BY_COLLECTION[target]] = sorted;
          }
        });
        return next;
      });
      setSource(failures.length === results.length ? 'seed' : 'supabase');
      if (failures.length > 0) {
        setError(`Some tables could not be loaded; showing seed data for them. ${failures[0]}`);
      } else {
        setError(null);
      }

      const realtimeTables = [
        'weather_current', 'forecast_points', 'system_status', 'incidents',
        'fleet_units', 'rwis_sensors', 'alerts', 'fleet_vehicles', 'fleet_routes',
      ] as EntityTable[];
      realtimeTables.forEach((table) => {
        unsubscribers.push(
          subscribeToTable(table, (change) => {
            setState((prev) => applyRealtime(prev, table, change));
          }),
        );
      });

      // Weather: the Edge Function holds the WeatherAPI key server-side and
      // writes current conditions, the 7-day forecast and alerts to Supabase.
      // The dashboard receives those rows through the realtime subscriptions.
      await syncWeather();
      weatherTimer = window.setInterval(() => void syncWeather(), WEATHER_SYNC_MS);
    };

    const syncWeather = async () => {
      const { error: fnError } = await client.functions.invoke('weather-sync', { body: {} });
      if (cancelled) return;
      if (fnError) reportError(`Weather update failed: ${fnError.message}`);
    };

    load().catch((err: unknown) => {
      reportError(`Database unavailable, showing seed data: ${err instanceof Error ? err.message : String(err)}`);
    });

    return () => {
      cancelled = true;
      mounted.current = false;
      if (weatherTimer !== undefined) window.clearInterval(weatherTimer);
      unsubscribers.forEach((fn) => fn());
    };
  }, [reportError]);

  const persist = useCallback(
    async (table: EntityTable, id: string, status: string | null, data: unknown) => {
      if (!supabase) return; // seed mode: local state only
      try {
        await upsertEntityRow(table, id, status, data);
      } catch (err) {
        reportError(
          `Saved locally only: ${err instanceof Error ? err.message : String(err)}.`,
        );
      }
    },
    [reportError],
  );

  const saveRecord = useCallback(
    async <K extends CollectionKey>(key: K, item: CollectionTypes[K]) => {
      const spec = SPECS[key];
      const stateKey = STATE_KEY_BY_COLLECTION[key];
      setState((prev) => ({
        ...prev,
        [stateKey]: withRecord(prev[stateKey] as CollectionTypes[K][], key, item),
      }));
      await persist(spec.table, spec.key(item), spec.status(item), item);
    },
    [persist],
  );

  const saveWeather = useCallback(
    async (weather: WeatherSummary) => {
      setState((prev) => ({ ...prev, weather }));
      await persist('weather_current', 'toronto', null, weather);
    },
    [persist],
  );

  const saveForecast = useCallback(
    async (points: ForecastPoint[]) => {
      setState((prev) => ({ ...prev, forecast: points }));
      await Promise.all(points.map((p) => persist('forecast_points', `h${p.hourOffset}`, null, p)));
    },
    [persist],
  );

  const value = useMemo<OperationalDataContextValue>(
    () => ({ ...state, source, error, saveRecord, saveWeather, saveForecast }),
    [state, source, error, saveRecord, saveWeather, saveForecast],
  );

  return (
    <OperationalDataContext.Provider value={value}>{children}</OperationalDataContext.Provider>
  );
}

function applyRealtime(
  prev: OperationalState,
  table: EntityTable,
  change: { type: 'upsert'; row: { id: string; data: unknown } } | { type: 'delete'; id: string },
): OperationalState {
  const target = TABLE_TO_KEY[table];
  if (target === 'weather') {
    return change.type === 'upsert' ? { ...prev, weather: change.row.data as WeatherSummary } : prev;
  }
  const stateKey = STATE_KEY_BY_COLLECTION[target];
  const spec = SPECS[target] as CollectionSpec<CollectionKey>;
  const list = prev[stateKey] as unknown[];
  let nextList: unknown[];
  if (change.type === 'delete') {
    nextList = list.filter((x) => spec.key(x as never) !== change.id);
  } else {
    nextList = withRecord(list as never[], target, change.row.data as never);
  }
  return { ...prev, [stateKey]: nextList };
}

export function useOperationalData(): OperationalDataContextValue {
  const ctx = useContext(OperationalDataContext);
  if (!ctx) throw new Error('useOperationalData must be used inside OperationalDataProvider');
  return ctx;
}
