import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

/** Every entity table shares the shape: id, status, data (jsonb), timestamps. */
export interface EntityRow<T = unknown> {
  id: string;
  status: string | null;
  data: T;
}

export type EntityTable =
  | 'weather_current'
  | 'forecast_points'
  | 'system_status'
  | 'incidents'
  | 'fleet_units'
  | 'rwis_sensors'
  | 'alerts'
  | 'fleet_vehicles'
  | 'fleet_routes'
  | 'corridors'
  | 'risk_zones'
  | 'critical_infrastructure'
  | 'warming_centres'
  | 'fleet_positions'
  | 'fleet_position_history'
  | 'weather_alerts';

function requireClient() {
  if (!supabase) throw new Error('Supabase is not configured (VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY).');
  return supabase;
}

export async function fetchEntityRows<T>(table: EntityTable): Promise<T[]> {
  const { data, error } = await requireClient()
    .from(table)
    .select('id,status,data')
    .order('id', { ascending: false });
  if (error) throw new Error(`${table}: ${error.message}`);
  return ((data ?? []) as EntityRow<T>[]).map((row) => row.data);
}

export async function upsertEntityRow<T>(
  table: EntityTable,
  id: string,
  status: string | null,
  data: T,
): Promise<void> {
  const { error } = await requireClient()
    .from(table)
    .upsert({ id, status, data }, { onConflict: 'id' });
  if (error) throw new Error(`${table}: ${error.message}`);
}

export interface EntityWrite<T = unknown> {
  id: string;
  status: string | null;
  data: T;
}

/** Bulk insert. Fails on a duplicate id, so concurrent creates cannot overwrite each other. */
export async function insertEntityRows<T>(table: EntityTable, rows: EntityWrite<T>[]): Promise<void> {
  if (rows.length === 0) return;
  const { error } = await requireClient().from(table).insert(rows);
  if (error) throw new Error(`${table}: ${error.message}`, { cause: error });
}

/** Bulk upsert by id (one request per table). */
export async function upsertEntityRows<T>(table: EntityTable, rows: EntityWrite<T>[]): Promise<void> {
  if (rows.length === 0) return;
  const { error } = await requireClient().from(table).upsert(rows, { onConflict: 'id' });
  if (error) throw new Error(`${table}: ${error.message}`, { cause: error });
}

/**
 * Status change that applies only while the row still has `expectedStatus`.
 * Returns false when no row matched, which means another operator changed it first.
 */
export async function updateEntityRowIfStatus<T>(
  table: EntityTable,
  id: string,
  expectedStatus: string,
  status: string,
  data: T,
): Promise<boolean> {
  const { data: rows, error } = await requireClient()
    .from(table)
    .update({ status, data })
    .eq('id', id)
    .eq('status', expectedStatus)
    .select('id');
  if (error) throw new Error(`${table}: ${error.message}`, { cause: error });
  return (rows ?? []).length > 0;
}

export async function deleteEntityRows(table: EntityTable, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await requireClient().from(table).delete().in('id', ids);
  if (error) throw new Error(`${table}: ${error.message}`, { cause: error });
}

export async function deleteEntityRow(table: EntityTable, id: string): Promise<void> {
  const { error } = await requireClient().from(table).delete().eq('id', id);
  if (error) throw new Error(`${table}: ${error.message}`);
}

export type RealtimeChange =
  | { type: 'upsert'; row: EntityRow }
  | { type: 'delete'; id: string };

/** Channel health as reported by supabase-js (SUBSCRIBED, CHANNEL_ERROR, TIMED_OUT, CLOSED). */
export type RealtimeChannelStatus = 'SUBSCRIBED' | 'CHANNEL_ERROR' | 'TIMED_OUT' | 'CLOSED';

/**
 * Subscribe to INSERT/UPDATE/DELETE on one table. Returns an unsubscribe fn.
 * `onStatus` reports channel health so the UI can show when live updates are degraded.
 */
export function subscribeToTable(
  table: EntityTable,
  onChange: (change: RealtimeChange) => void,
  onStatus?: (status: RealtimeChannelStatus) => void,
): () => void {
  const client = supabase;
  if (!client) return () => undefined;
  const channel = client
    .channel(`fg-${table}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table },
      (payload: RealtimePostgresChangesPayload<EntityRow>) => {
        if (payload.eventType === 'DELETE') {
          const old = payload.old as Partial<EntityRow>;
          if (old.id) onChange({ type: 'delete', id: old.id });
          return;
        }
        onChange({ type: 'upsert', row: payload.new as EntityRow });
      },
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        onStatus?.(status);
      }
    });
  return () => {
    void client.removeChannel(channel);
  };
}
