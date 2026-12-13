import { useOperationalData } from '@/data/OperationalDataProvider';
import { useCallback, useMemo, useState } from 'react';
import {
  filterCorridors,
  filterIncidentsByCorridorFilters,
  filterRiskZones,
} from '@/services/corridorProcessor';
import type {
  CorridorFilterState,
  GeographicArea,
  MapLayerVisibility,
  RoadCondition,
} from '@/types/corridor';
import type { RiskLevel, WinterIncident } from '@/types/shell';

const INITIAL_FILTERS: CorridorFilterState = {
  riskLevels: [],
  roadConditions: [],
  incidentTypes: [],
  areas: [],
  searchQuery: '',
};

const INITIAL_LAYERS: MapLayerVisibility = {
  corridors: true,
  riskZones: true,
  snowIceAreas: true,
  infrastructure: true,
  incidents: true,
  fleet: true,
  vehicles: false,
  routes: false,
};

function toggleArrayItem<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((i) => i !== item) : [...list, item];
}

export function useCorridorMonitoring(incidents: WinterIncident[]) {
  const ops = useOperationalData();
  const [filters, setFilters] = useState<CorridorFilterState>(INITIAL_FILTERS);
  const [layers, setLayers] = useState<MapLayerVisibility>(INITIAL_LAYERS);
  const [selectedCorridorId, setSelectedCorridorId] = useState<string | null>(
    ops.corridors[0]?.id ?? null,
  );
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);

  const filteredCorridors = useMemo(
    () => filterCorridors(ops.corridors, filters, incidents),
    [ops.corridors, filters, incidents],
  );

  const filteredZones = useMemo(
    () => filterRiskZones(ops.riskZones, filters),
    [ops.riskZones, filters],
  );

  const filteredIncidents = useMemo(
    () => filterIncidentsByCorridorFilters(incidents, filteredCorridors, filters),
    [incidents, filteredCorridors, filters],
  );

  const filteredInfrastructure = useMemo(() => {
    if (filters.areas.length === 0) return ops.infrastructure;
    return ops.infrastructure.filter((inf) =>
      filters.areas.includes(inf.area),
    );
  }, [filters.areas, ops.infrastructure]);

  const selectedCorridor = useMemo(
    () =>
      ops.corridors.find((c) => c.id === selectedCorridorId) ??
      filteredCorridors[0] ??
      null,
    [ops.corridors, selectedCorridorId, filteredCorridors],
  );

  const selectedZone = useMemo(
    () => ops.riskZones.find((z) => z.id === selectedZoneId) ?? null,
    [ops.riskZones, selectedZoneId],
  );

  const selectCorridor = useCallback((id: string | null) => {
    setSelectedCorridorId(id);
    if (id) setSelectedZoneId(null);
  }, []);

  const selectZone = useCallback((id: string | null) => {
    setSelectedZoneId(id);
    if (id) setSelectedCorridorId(null);
  }, []);

  const toggleRiskLevel = useCallback((level: RiskLevel) => {
    setFilters((prev) => ({
      ...prev,
      riskLevels: toggleArrayItem(prev.riskLevels, level),
    }));
  }, []);

  const toggleRoadCondition = useCallback((condition: RoadCondition) => {
    setFilters((prev) => ({
      ...prev,
      roadConditions: toggleArrayItem(prev.roadConditions, condition),
    }));
  }, []);

  const toggleIncidentType = useCallback((category: WinterIncident['category']) => {
    setFilters((prev) => ({
      ...prev,
      incidentTypes: toggleArrayItem(prev.incidentTypes, category),
    }));
  }, []);

  const toggleArea = useCallback((area: GeographicArea) => {
    setFilters((prev) => ({
      ...prev,
      areas: toggleArrayItem(prev.areas, area),
    }));
  }, []);

  const setSearchQuery = useCallback((searchQuery: string) => {
    setFilters((prev) => ({ ...prev, searchQuery }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
  }, []);

  const toggleLayer = useCallback((key: keyof MapLayerVisibility) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const activeFilterCount =
    filters.riskLevels.length +
    filters.roadConditions.length +
    filters.incidentTypes.length +
    filters.areas.length +
    (filters.searchQuery.trim() ? 1 : 0);

  return {
    filters,
    layers,
    filteredCorridors,
    filteredZones,
    filteredIncidents,
    filteredInfrastructure,
    selectedCorridor,
    selectedZone,
    activeFilterCount,
    selectCorridor,
    selectZone,
    toggleRiskLevel,
    toggleRoadCondition,
    toggleIncidentType,
    toggleArea,
    setSearchQuery,
    resetFilters,
    toggleLayer,
  };
}
