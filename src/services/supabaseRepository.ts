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
  | 'fleet_positions';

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

export async function deleteEntityRow(table: EntityTable, id: string): Promise<void> {
  const { error } = await requireClient().from(table).delete().eq('id', id);
  if (error) throw new Error(`${table}: ${error.message}`);
}

export type RealtimeChange =
  | { type: 'upsert'; row: EntityRow }
  | { type: 'delete'; id: string };

/** Subscribe to INSERT/UPDATE/DELETE on one table. Returns an unsubscribe fn. */
export function subscribeToTable(
  table: EntityTable,
  onChange: (change: RealtimeChange) => void,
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
    .subscribe();
  return () => {
    void client.removeChannel(channel);
  };
}
