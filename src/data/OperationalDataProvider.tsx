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
  alertDedupeKey,
  buildAlertRecord,
  findLiveDuplicate,
  planAlertTransition,
  type AlertTransition,
  type NewAlertInput,
} from '@/services/alertService';
import {
  deleteEntityRows,
  fetchEntityRows,
  insertEntityRows,
  subscribeToTable,
  updateEntityRowIfStatus,
  upsertEntityRow,
  upsertEntityRows,
  type EntityTable,
  type EntityWrite,
  type RealtimeChannelStatus,
} from '@/services/supabaseRepository';
import type { FleetPositionHistoryEntry, FleetRoute, FleetVehicle } from '@/types/fleet';
import type {
  CriticalInfrastructure,
  FleetPosition,
  WarmingCentre,
  WeatherRiskZone,
  WinterCorridor,
} from '@/types/corridor';
import type {
  AlertRecord,
  WeatherAlertRecord,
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
  weatherAlerts: WeatherAlertRecord;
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
  alerts: { table: 'alerts', key: (a) => a.id, status: (a) => a.status },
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
  weatherAlerts: { table: 'weather_alerts', key: (a) => a.id, status: (a) => a.severity },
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
  weatherAlerts: WeatherAlertRecord[];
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
  weatherAlerts: [],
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
  weatherAlerts: 'weatherAlerts',
};

export type DataSource = 'supabase' | 'seed';

/** Outcome of a write. `persisted` is false in seed mode, where changes stay in memory only. */
export interface PersistResult {
  ok: boolean;
  persisted: boolean;
  message: string | null;
}

/** One batch entry for a single collection. Rows are applied locally first, then written. */
export interface RecordChange<K extends CollectionKey = CollectionKey> {
  key: K;
  /** New rows. The write fails if an id already exists, so concurrent creates cannot overwrite each other. */
  insert?: CollectionTypes[K][];
  /** Rows inserted or replaced by id. */
  upsert?: CollectionTypes[K][];
  /** Ids to delete. */
  remove?: string[];
}

const WEATHER_SYNC_MS = 15 * 60 * 1000;

const REALTIME_TABLES: EntityTable[] = [
  'weather_current',
  'forecast_points',
  'system_status',
  'incidents',
  'fleet_units',
  'rwis_sensors',
  'alerts',
  'fleet_vehicles',
  'fleet_routes',
  'fleet_positions',
  'weather_alerts',
  'corridors',
  'risk_zones',
  'critical_infrastructure',
  'warming_centres',
];

/** Load phase of one table: 'idle' when Supabase is not configured, otherwise loading, ready or error. */
export type TablePhase = 'idle' | 'loading' | 'ready' | 'error';

export interface TableLoadState {
  phase: TablePhase;
  error: string | null;
}

/** Aggregate Realtime health: 'live' only when every table channel is subscribed. */
export type RealtimeHealth = 'idle' | 'connecting' | 'live' | 'degraded';

function initialTableStatus(): Record<EntityTable, TableLoadState> {
  const phase: TablePhase = SUPABASE_CONFIGURED ? 'loading' : 'idle';
  return Object.fromEntries(
    (Object.keys(TABLE_TO_KEY) as EntityTable[]).map((t) => [t, { phase, error: null }]),
  ) as Record<EntityTable, TableLoadState>;
}

/** Mark tables loading, keeping tables that already loaded as ready so refreshes do not blank the UI. */
function markTablesLoading(
  prev: Record<EntityTable, TableLoadState>,
  tables: EntityTable[],
): Record<EntityTable, TableLoadState> {
  const next = { ...prev };
  for (const t of tables) {
    if (next[t].phase !== 'ready') next[t] = { phase: 'loading', error: null };
  }
  return next;
}

function settleTables(
  prev: Record<EntityTable, TableLoadState>,
  tables: EntityTable[],
  results: PromiseSettledResult<unknown>[],
): Record<EntityTable, TableLoadState> {
  const next = { ...prev };
  tables.forEach((t, i) => {
    const result = results[i];
    next[t] =
      result.status === 'fulfilled'
        ? { phase: 'ready', error: null }
        : {
            phase: 'error',
            error: result.reason instanceof Error ? result.reason.message : String(result.reason),
          };
  });
  return next;
}

/** Result of raising an alert. A duplicate is not an error; it names the live alert that already exists. */
export interface RaiseAlertResult extends PersistResult {
  duplicateOf: string | null;
}

export interface OperationalDataContextValue extends OperationalState {
  /** 'supabase' once rows have been loaded from the project, otherwise 'seed'. */
  source: DataSource;
  /** True until the first load from Supabase has finished (always false in seed mode). */
  loading: boolean;
  /** Latest load/write/realtime problem, or null. */
  error: string | null;
  /** Load state per table, so a view can tell "not loaded yet" or "failed" apart from "empty". */
  tableStatus: Record<EntityTable, TableLoadState>;
  /** Realtime channel health across all subscribed tables. */
  realtimeHealth: RealtimeHealth;
  /** Re-read every table from Supabase. */
  refresh: () => Promise<void>;
  /** The newest committed state, readable synchronously (for computing the next change). */
  readLatest: () => OperationalState;
  /** Apply a batch locally, then write it. Rolls back the batch's records if the write fails. */
  saveBatch: (changes: RecordChange[]) => Promise<PersistResult>;
  /** Single-record upsert with the same optimistic and rollback behaviour as saveBatch. */
  saveRecord: <K extends CollectionKey>(key: K, item: CollectionTypes[K]) => Promise<PersistResult>;
  /** Update local state only, without a write. Used for simulated GPS ticks that are persisted in batches. */
  patchLocal: <K extends CollectionKey>(key: K, items: CollectionTypes[K][]) => void;
  /** Log an operational alert, unless a live alert with the same corridor and title already exists. */
  raiseAlert: (input: NewAlertInput) => Promise<RaiseAlertResult>;
  /** Move an alert along its lifecycle (Open -> Acknowledged -> Resolved). Conditional on the stored status. */
  transitionAlert: (id: string, to: AlertTransition) => Promise<PersistResult>;
  /** Append movement history rows. Insert-only: history is never updated or deleted. */
  appendPositionHistory: (entries: FleetPositionHistoryEntry[]) => Promise<PersistResult>;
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

/** Replace one table's rows in state with a fetched result. */
function withFetched(prev: OperationalState, target: CollectionKey | 'weather', value: unknown): OperationalState {
  if (target === 'weather') {
    return value ? { ...prev, weather: value as WeatherSummary } : prev;
  }
  const spec = SPECS[target] as CollectionSpec<CollectionKey>;
  const list = value as unknown[];
  const sort = spec.sort as ((a: unknown, b: unknown) => number) | undefined;
  return { ...prev, [STATE_KEY_BY_COLLECTION[target]]: sort ? [...list].sort(sort) : list };
}

/** Apply a batch to state in memory (inserts, upserts, then removals). */
function applyChanges(state: OperationalState, changes: RecordChange[]): OperationalState {
  let next = state;
  for (const change of changes) {
    const spec = SPECS[change.key] as CollectionSpec<CollectionKey>;
    const stateKey = STATE_KEY_BY_COLLECTION[change.key];
    let list = next[stateKey] as unknown[];
    if (change.remove && change.remove.length > 0) {
      const gone = new Set(change.remove);
      list = list.filter((x) => !gone.has(spec.key(x as never)));
    }
    for (const item of [...(change.insert ?? []), ...(change.upsert ?? [])]) {
      list = withRecord(list as never[], change.key, item as never);
    }
    next = { ...next, [stateKey]: list };
  }
  return next;
}

interface UndoEntry {
  key: CollectionKey;
  id: string;
  /** The record as it was before the batch, or null if it did not exist. */
  prev: unknown | null;
}

/** Snapshot every affected record so a failed write can be reverted record by record. */
function captureUndo(state: OperationalState, changes: RecordChange[]): UndoEntry[] {
  const undo: UndoEntry[] = [];
  for (const change of changes) {
    const spec = SPECS[change.key] as CollectionSpec<CollectionKey>;
    const list = state[STATE_KEY_BY_COLLECTION[change.key]] as unknown[];
    const written = [...(change.insert ?? []), ...(change.upsert ?? [])].map((item) =>
      spec.key(item as never),
    );
    const ids = [...written, ...(change.remove ?? [])];
    for (const id of ids) {
      undo.push({
        key: change.key,
        id,
        prev: list.find((x) => spec.key(x as never) === id) ?? null,
      });
    }
  }
  return undo;
}

function revertChanges(state: OperationalState, undo: UndoEntry[]): OperationalState {
  let next = state;
  for (const entry of [...undo].reverse()) {
    const spec = SPECS[entry.key] as CollectionSpec<CollectionKey>;
    const stateKey = STATE_KEY_BY_COLLECTION[entry.key];
    const list = (next[stateKey] as unknown[]).filter((x) => spec.key(x as never) !== entry.id);
    const restored = entry.prev
      ? withRecord(list as never[], entry.key, entry.prev as never)
      : list;
    next = { ...next, [stateKey]: restored };
  }
  return next;
}

function toWrites(spec: CollectionSpec<CollectionKey>, items: unknown[]): EntityWrite<unknown>[] {
  return items.map((item) => ({
    id: spec.key(item as never),
    status: spec.status(item as never),
    data: item,
  }));
}

/** Turns raw database errors into messages an operator can act on. */
function describeWriteError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (/alerts_open_dedupe_uidx/.test(raw)) return 'an open alert for this corridor and title already exists';
  const transition = raw.match(/invalid alert transition [^\n]*/);
  if (transition) return transition[0];
  if (/duplicate key|already exists/i.test(raw)) return 'that ID already exists, please retry';
  if (/row-level security|42501/i.test(raw)) return 'not permitted, sign in again and retry';
  return raw;
}

export function OperationalDataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<OperationalState>(SEED_STATE);
  const stateRef = useRef<OperationalState>(SEED_STATE);
  const [source, setSource] = useState<DataSource>('seed');
  const [loading, setLoading] = useState<boolean>(SUPABASE_CONFIGURED);
  const [error, setError] = useState<string | null>(
    SUPABASE_CONFIGURED ? null : 'Offline seed data: Supabase environment variables are not set.',
  );
  const [tableStatus, setTableStatus] = useState<Record<EntityTable, TableLoadState>>(initialTableStatus);
  const [realtimeHealth, setRealtimeHealth] = useState<RealtimeHealth>(
    SUPABASE_CONFIGURED ? 'connecting' : 'idle',
  );
  const mounted = useRef(true);

  // Every state change goes through commit, which updates the ref synchronously.
  // readLatest() and rollbacks therefore see the newest state even before React re-renders.
  const commit = useCallback((updater: (prev: OperationalState) => OperationalState) => {
    const next = updater(stateRef.current);
    stateRef.current = next;
    setState(next);
  }, []);

  const readLatest = useCallback(() => stateRef.current, []);

  const reportError = useCallback((message: string) => {
    if (mounted.current) setError(message);
  }, []);

  const fetchTable = useCallback(async (table: EntityTable) => {
    const target = TABLE_TO_KEY[table];
    if (target === 'weather') {
      const rows = await fetchEntityRows<WeatherSummary>(table);
      return { target, value: rows[0] ?? null };
    }
    const rows = await fetchEntityRows<CollectionTypes[CollectionKey]>(table);
    return { target, value: rows };
  }, []);

  /** Re-read tables from the database, replacing local rows with the stored truth. */
  const reloadTables = useCallback(
    async (tables: EntityTable[]) => {
      await Promise.allSettled(
        [...new Set(tables)].map(async (table) => {
          const { target, value } = await fetchTable(table);
          commit((prev) => withFetched(prev, target, value));
        }),
      );
    },
    [commit, fetchTable],
  );

  /**
   * Read every table from Supabase and replace local rows with the stored truth.
   * Tables that already loaded stay 'ready' while refreshing, so the map does not blank out.
   */
  const loadAllTables = useCallback(
    async (isCancelled: () => boolean = () => false) => {
      const tables = Object.keys(TABLE_TO_KEY) as EntityTable[];
      setTableStatus((prev) => markTablesLoading(prev, tables));
      const results = await Promise.allSettled(tables.map(fetchTable));
      if (isCancelled()) return;

      const failures = results
        .filter((r): r is PromiseRejectedResult => r.status === 'rejected')
        .map((r) => (r.reason instanceof Error ? r.reason.message : String(r.reason)));
      commit((prev) =>
        results.reduce<OperationalState>((acc, result) => {
          if (result.status === 'rejected') return acc;
          return withFetched(acc, result.value.target, result.value.value);
        }, prev),
      );
      setTableStatus((prev) => settleTables(prev, tables, results));
      setSource(failures.length === results.length ? 'seed' : 'supabase');
      setError(
        failures.length > 0
          ? `Some tables could not be loaded; showing seed data for them. ${failures[0]}`
          : null,
      );
    },
    [commit, fetchTable],
  );

  /** Re-read all tables on demand (used by the Live Map retry action). */
  const refresh = useCallback(async () => {
    if (!supabase) return;
    await loadAllTables();
  }, [loadAllTables]);

  // Initial load + realtime subscriptions (skipped when not configured).
  useEffect(() => {
    mounted.current = true;
    const client = supabase;
    if (!client) return () => undefined;

    let cancelled = false;
    let weatherTimer: number | undefined;
    const unsubscribers: Array<() => void> = [];

    // Realtime health per table; the aggregate is 'live' only when every channel is subscribed.
    const channelStatus = new Map<EntityTable, RealtimeChannelStatus | 'PENDING'>();
    const recomputeRealtime = () => {
      const statuses = [...channelStatus.values()];
      if (statuses.some((s) => s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED')) {
        setRealtimeHealth('degraded');
      } else if (statuses.length === REALTIME_TABLES.length && statuses.every((s) => s === 'SUBSCRIBED')) {
        setRealtimeHealth('live');
      } else {
        setRealtimeHealth('connecting');
      }
    };

    const syncWeather = async () => {
      const { error: fnError } = await client.functions.invoke('weather-sync', { body: {} });
      if (cancelled) return;
      if (fnError) reportError(`Weather update failed: ${fnError.message}`);
    };

    const start = async () => {
      await loadAllTables(() => cancelled);
      if (cancelled) return;
      setLoading(false);

      REALTIME_TABLES.forEach((table) => {
        channelStatus.set(table, 'PENDING');
        unsubscribers.push(
          subscribeToTable(
            table,
            (change) => {
              commit((prev) => applyRealtime(prev, table, change));
            },
            (status) => {
              channelStatus.set(table, status);
              recomputeRealtime();
            },
          ),
        );
      });

      // Weather: the Edge Function holds the WeatherAPI key server-side and
      // writes current conditions, the 7-day forecast and alerts to Supabase.
      // The dashboard receives those rows through the realtime subscriptions.
      await syncWeather();
      weatherTimer = window.setInterval(() => void syncWeather(), WEATHER_SYNC_MS);
    };

    start()
      .catch((err: unknown) => {
        reportError(`Database unavailable, showing seed data: ${err instanceof Error ? err.message : String(err)}`);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      mounted.current = false;
      if (weatherTimer !== undefined) window.clearInterval(weatherTimer);
      unsubscribers.forEach((fn) => fn());
    };
  }, [commit, loadAllTables, reportError]);

  const persist = useCallback(
    async (table: EntityTable, id: string, status: string | null, data: unknown) => {
      if (!supabase) return; // seed mode: local state only
      try {
        await upsertEntityRow(table, id, status, data);
      } catch (err) {
        reportError(`Saved locally only: ${describeWriteError(err)}.`);
      }
    },
    [reportError],
  );

  const saveBatch = useCallback(
    async (changes: RecordChange[]): Promise<PersistResult> => {
      if (changes.length === 0) return { ok: true, persisted: false, message: null };
      const undo = captureUndo(stateRef.current, changes);
      commit((prev) => applyChanges(prev, changes));
      if (!supabase) return { ok: true, persisted: false, message: null };

      try {
        for (const change of changes) {
          const spec = SPECS[change.key] as CollectionSpec<CollectionKey>;
          await insertEntityRows(spec.table, toWrites(spec, change.insert ?? []));
          await upsertEntityRows(spec.table, toWrites(spec, change.upsert ?? []));
          await deleteEntityRows(spec.table, change.remove ?? []);
        }
        return { ok: true, persisted: true, message: null };
      } catch (err) {
        const message = describeWriteError(err);
        commit((prev) => revertChanges(prev, undo));
        // A multi-table batch can partly succeed; re-reading makes local state match the database.
        void reloadTables(changes.map((change) => SPECS[change.key].table));
        return { ok: false, persisted: false, message };
      }
    },
    [commit, reloadTables],
  );

  const saveRecord = useCallback(
    <K extends CollectionKey>(key: K, item: CollectionTypes[K]) =>
      saveBatch([{ key, upsert: [item] } as RecordChange]),
    [saveBatch],
  );

  const patchLocal = useCallback(
    <K extends CollectionKey>(key: K, items: CollectionTypes[K][]) => {
      if (items.length === 0) return;
      commit((prev) => applyChanges(prev, [{ key, upsert: items } as RecordChange]));
    },
    [commit],
  );

  const appendPositionHistory = useCallback(
    async (entries: FleetPositionHistoryEntry[]): Promise<PersistResult> => {
      if (!supabase || entries.length === 0) return { ok: true, persisted: false, message: null };
      try {
        // Insert, not upsert: the history table has no update policy, so an upsert would be rejected.
        await insertEntityRows(
          'fleet_position_history',
          entries.map((entry) => ({ id: entry.id, status: null, data: entry })),
        );
        return { ok: true, persisted: true, message: null };
      } catch (err) {
        return { ok: false, persisted: false, message: describeWriteError(err) };
      }
    },
    [],
  );

  const raiseAlert = useCallback(
    async (input: NewAlertInput): Promise<RaiseAlertResult> => {
      // Fast path: a friendly duplicate message from local state. The unique index is the guarantee.
      const key = alertDedupeKey(input.corridor, input.title);
      const existing = findLiveDuplicate(stateRef.current.alerts, key);
      if (existing) {
        return {
          ok: false,
          persisted: false,
          duplicateOf: existing.id,
          message: `An open alert for ${existing.corridor} already exists (${existing.id}).`,
        };
      }
      const record = buildAlertRecord(input, new Date().toISOString());
      // A race with another operator surfaces here as the database duplicate message.
      const result = await saveBatch([{ key: 'alerts', insert: [record] }]);
      return { ...result, duplicateOf: null };
    },
    [saveBatch],
  );

  const transitionAlert = useCallback(
    async (id: string, to: AlertTransition): Promise<PersistResult> => {
      const current = stateRef.current.alerts.find((alert) => alert.id === id);
      if (!current) {
        return { ok: false, persisted: false, message: `${id} was not found. The list may be out of date.` };
      }
      const plan = planAlertTransition(current, to, new Date().toISOString());
      if (!plan.ok) return { ok: false, persisted: false, message: plan.error };

      commit((prev) => applyChanges(prev, [{ key: 'alerts', upsert: [plan.next] }]));
      if (!supabase) return { ok: true, persisted: false, message: null };

      const revert = () =>
        commit((prev) => applyChanges(prev, [{ key: 'alerts', upsert: [current] }]));
      try {
        // Conditional on the stored status: a stale view cannot overwrite a newer change.
        const applied = await updateEntityRowIfStatus('alerts', id, current.status, plan.next.status, plan.next);
        if (!applied) {
          revert();
          void reloadTables(['alerts']);
          return {
            ok: false,
            persisted: false,
            message: `${id} was changed by another operator. The list has been refreshed.`,
          };
        }
        return { ok: true, persisted: true, message: null };
      } catch (err) {
        revert();
        void reloadTables(['alerts']);
        return { ok: false, persisted: false, message: describeWriteError(err) };
      }
    },
    [commit, reloadTables],
  );

  const saveWeather = useCallback(
    async (weather: WeatherSummary) => {
      commit((prev) => ({ ...prev, weather }));
      await persist('weather_current', 'toronto', null, weather);
    },
    [commit, persist],
  );

  const saveForecast = useCallback(
    async (points: ForecastPoint[]) => {
      commit((prev) => ({ ...prev, forecast: points }));
      await Promise.all(points.map((p) => persist('forecast_points', `h${p.hourOffset}`, null, p)));
    },
    [commit, persist],
  );

  const value = useMemo<OperationalDataContextValue>(
    () => ({
      ...state,
      source,
      loading,
      error,
      tableStatus,
      realtimeHealth,
      refresh,
      readLatest,
      saveBatch,
      saveRecord,
      patchLocal,
      appendPositionHistory,
      raiseAlert,
      transitionAlert,
      saveWeather,
      saveForecast,
    }),
    [
      state,
      source,
      loading,
      error,
      tableStatus,
      realtimeHealth,
      refresh,
      readLatest,
      saveBatch,
      saveRecord,
      patchLocal,
      appendPositionHistory,
      raiseAlert,
      transitionAlert,
      saveWeather,
      saveForecast,
    ],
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
