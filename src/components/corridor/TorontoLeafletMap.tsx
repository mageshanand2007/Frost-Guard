import { useEffect, useRef, useState, type ReactNode } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ArrowsOut, Crosshair, Minus, Plus } from '@phosphor-icons/react';
import { getRiskColorConfig } from '@/services/corridorProcessor';
import {
  escapeHtml,
  FLEET_STATUS_VISUALS,
  ROUTE_STATUS_VISUALS,
} from '@/services/fleetPresentation';
import { getRouteProgressPolyline } from '@/services/fleetSimulator';
import {
  asPlottable,
  describePositionSource,
  isHighRisk,
  plottablePolyline,
  VEHICLE_TELEMETRY_SOURCE,
} from '@/services/liveMapModel';
import {
  corridorPopupHtml,
  fleetPositionPopupHtml,
  incidentPopupHtml,
  infrastructurePopupHtml,
  riskZonePopupHtml,
  routePopupHtml,
  vehiclePopupHtml,
  warmingCentrePopupHtml,
} from '@/components/corridor/mapPopups';
import type {
  CriticalInfrastructure,
  FleetPosition,
  MapLayerVisibility,
  WarmingCentre,
  WeatherRiskZone,
  WinterCorridor,
} from '@/types/corridor';
import type { FleetRoute, FleetVehicle } from '@/types/fleet';
import type { FleetUnit, ThemeMode, WinterIncident } from '@/types/shell';

interface TorontoLeafletMapProps {
  theme: ThemeMode;
  corridors: WinterCorridor[];
  zones: WeatherRiskZone[];
  infrastructure: CriticalInfrastructure[];
  incidents: WinterIncident[];
  fleet: FleetUnit[];
  fleetPositions: FleetPosition[];
  layers: MapLayerVisibility;
  selectedCorridorId: string | null;
  selectedZoneId: string | null;
  selectedIncidentId: string | null;
  onSelectCorridor: (id: string) => void;
  onSelectZone: (id: string) => void;
  onSelectIncident: (incident: WinterIncident) => void;
  /** Rich fleet vehicles rendered with their simulated GPS position. */
  vehicles?: FleetVehicle[];
  /** Winter operations routes drawn over the corridor map. */
  routes?: FleetRoute[];
  selectedVehicleId?: string | null;
  selectedRouteId?: string | null;
  onSelectVehicle?: (id: string) => void;
  onSelectRoute?: (id: string) => void;
  /** Warming centres from the warming_centres table (drawn when layers.warmingCentres is on). */
  warmingCentres?: WarmingCentre[];
  /**
   * Show a detail popup when a feature is clicked. Off by default so the dashboard and
   * corridor monitor keep their existing hover-tooltip behaviour.
   */
  richPopups?: boolean;
  /**
   * Pan to a feature and open its popup. `key` uses the popup key format (for example
   * `incident:INC-1`). A new `nonce` makes a repeated request for the same feature count again.
   */
  focusRequest?: { key: string; nonce: number } | null;
  /** Show the symbol legend (collapsible, hidden on small screens). */
  showLegend?: boolean;
  heightClass?: string;
}

const POPUP_OPTIONS: L.PopupOptions = {
  className: 'fg-leaflet-popup',
  maxWidth: 300,
  minWidth: 220,
  autoPanPadding: [40, 40],
};

const TORONTO_CENTER: [number, number] = [43.702, -79.385];
const DEFAULT_ZOOM = 11;

// Approximate Lake Ontario & Toronto shoreline reference polygon for offline resilience
const TORONTO_LAND_OUTLINE: [number, number][] = [
  [43.58, -79.64],
  [43.82, -79.64],
  [43.85, -79.12],
  [43.78, -79.12],
  [43.71, -79.22],
  [43.66, -79.31],
  [43.63, -79.36],
  [43.63, -79.42],
  [43.61, -79.49],
  [43.58, -79.55],
];

export function TorontoLeafletMap({
  theme,
  corridors,
  zones,
  infrastructure,
  incidents,
  fleet,
  fleetPositions,
  layers,
  selectedCorridorId,
  selectedZoneId,
  selectedIncidentId,
  onSelectCorridor,
  onSelectZone,
  onSelectIncident,
  vehicles = [],
  routes = [],
  selectedVehicleId = null,
  selectedRouteId = null,
  onSelectVehicle,
  onSelectRoute,
  warmingCentres = [],
  richPopups = false,
  focusRequest = null,
  showLegend = false,
  heightClass = 'h-[420px] sm:h-[480px]',
}: TorontoLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const baseLandLayerRef = useRef<L.Polygon | null>(null);
  const overlayGroupsRef = useRef<{
    zones: L.LayerGroup;
    snowIce: L.LayerGroup;
    corridors: L.LayerGroup;
    infrastructure: L.LayerGroup;
    warmingCentres: L.LayerGroup;
    incidents: L.LayerGroup;
    fleet: L.LayerGroup;
    routes: L.LayerGroup;
    vehicles: L.LayerGroup;
  } | null>(null);
  // Layers are redrawn on every GPS tick, so the open popup is remembered and reopened after a redraw.
  const openPopupKeyRef = useRef<string | null>(null);
  const rebuildingRef = useRef(false);
  // Every feature drawn in the last redraw, keyed the same way as its popup. Used for focus and fit-to-data.
  const featureIndexRef = useRef<Map<string, L.Layer>>(new Map());
  const lastFocusNonceRef = useRef<number | null>(null);

  const [zoomLevel, setZoomLevel] = useState(DEFAULT_ZOOM);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: TORONTO_CENTER,
      zoom: DEFAULT_ZOOM,
      minZoom: 10,
      maxZoom: 16,
      zoomControl: false,
      attributionControl: true,
    });

    const baseLand = L.polygon(TORONTO_LAND_OUTLINE, {
      color: 'rgba(15, 23, 42, 0.16)',
      weight: 1,
      fillColor: '#EBF2FA',
      fillOpacity: 0.9,
      interactive: false,
    }).addTo(map);

    const groups = {
      zones: L.layerGroup().addTo(map),
      snowIce: L.layerGroup().addTo(map),
      corridors: L.layerGroup().addTo(map),
      infrastructure: L.layerGroup().addTo(map),
      warmingCentres: L.layerGroup().addTo(map),
      incidents: L.layerGroup().addTo(map),
      fleet: L.layerGroup().addTo(map),
      routes: L.layerGroup().addTo(map),
      vehicles: L.layerGroup().addTo(map),
    };

    map.on('zoomend', () => {
      setZoomLevel(map.getZoom());
    });

    mapRef.current = map;
    baseLandLayerRef.current = baseLand;
    overlayGroupsRef.current = groups;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      baseLandLayerRef.current = null;
      overlayGroupsRef.current = null;
    };
  }, []);

  // Sync base tile theme (Command Dark vs Daylight Field)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const tileUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

    const tiles = L.tileLayer(tileUrl, {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    });

    tiles.addTo(map);
    tileLayerRef.current = tiles;

    if (baseLandLayerRef.current) {
      baseLandLayerRef.current.setStyle({
        fillColor: '#EBF2FA',
        color: 'rgba(15, 23, 42, 0.16)',
      });
    }
  }, [theme]);

  // Render dynamic layers
  useEffect(() => {
    const groups = overlayGroupsRef.current;
    const map = mapRef.current;
    if (!groups || !map) return;

    // Popups are bound per feature. Keys let an open popup be reopened after the redraw.
    const reopenKey = openPopupKeyRef.current;
    const byKey = new Map<string, L.Layer>();
    rebuildingRef.current = true;
    Object.values(groups).forEach((g) => g.clearLayers());

    const bindPopup = (layer: L.Layer, html: string, key: string) => {
      byKey.set(key, layer);
      if (!richPopups) return;
      layer.bindPopup(html, POPUP_OPTIONS);
      layer.on('popupopen', () => {
        openPopupKeyRef.current = key;
      });
      layer.on('popupclose', () => {
        if (!rebuildingRef.current && openPopupKeyRef.current === key) {
          openPopupKeyRef.current = null;
        }
      });
    };

    // 1 & 2. Weather Risk Zones & Snow/Ice-Affected Areas
    zones.forEach((zone) => {
      const isSnowIce = zone.kind === 'snow-ice-affected';
      if (isSnowIce && !layers.snowIceAreas) return;
      if (!isSnowIce && !layers.riskZones) return;

      const cfg = getRiskColorConfig(zone.riskLevel);
      const isSelected = zone.id === selectedZoneId;

      const poly = L.polygon(zone.polygon, {
        color: cfg.hex,
        weight: isSelected ? 2.5 : 1.4,
        dashArray: isSnowIce ? '6 4' : undefined,
        fillColor: cfg.fillHex,
        fillOpacity: isSelected ? 0.28 : isSnowIce ? 0.18 : 0.14,
      });

      poly.bindTooltip(
        `<strong>${zone.name}</strong><br/>${cfg.label} · Ice ${zone.iceProbabilityPct}% · ${zone.snowAffectedKm2} km²`,
        { className: 'fg-leaflet-tooltip', sticky: true },
      );

      poly.on('click', () => {
        onSelectZone(zone.id);
      });

      bindPopup(poly, riskZonePopupHtml(zone), `zone:${zone.id}`);
      poly.addTo(isSnowIce ? groups.snowIce : groups.zones);
    });

    // 3. Toronto Road Corridors. Shown all, and/or High & Critical corridors highlighted.
    corridors.forEach((corridor) => {
      const highRisk = isHighRisk(corridor.riskLevel);
      const showAll = Boolean(layers.corridors);
      const showHighRisk = Boolean(layers.highRiskCorridors) && highRisk;
      if (!showAll && !showHighRisk) return;

      const coords = plottablePolyline(corridor.coordinates);
      if (coords.length < 2) return;

      const cfg = getRiskColorConfig(corridor.riskLevel);
      const isSelected = corridor.id === selectedCorridorId;

      if (isSelected) {
        L.polyline(coords, {
          color: '#168BEB',
          weight: 9,
          opacity: 0.22,
          interactive: false,
        }).addTo(groups.corridors);
      }

      if (showHighRisk) {
        // Wide translucent halo marks High/Critical corridors without hiding their risk colour.
        L.polyline(coords, {
          color: cfg.hex,
          weight: 12,
          opacity: 0.2,
          interactive: false,
        }).addTo(groups.corridors);
      }

      const line = L.polyline(coords, {
        color: cfg.hex,
        weight: isSelected ? 5.5 : showHighRisk ? 4.5 : 4,
        opacity: isSelected ? 1 : 0.85,
      });

      line.bindTooltip(
        `<strong>${corridor.shortName}</strong> (${corridor.roadCondition})<br/>${cfg.label} · ${corridor.temperatureC} °C · Snow ${corridor.snowAccumulationCm} cm`,
        { className: 'fg-leaflet-tooltip', sticky: true },
      );

      line.on('click', () => {
        onSelectCorridor(corridor.id);
      });

      bindPopup(line, corridorPopupHtml(corridor), `corridor:${corridor.id}`);
      line.addTo(groups.corridors);
    });

    // 4. Critical Infrastructure Markers
    if (layers.infrastructure) {
      infrastructure.forEach((inf) => {
        const at = asPlottable(inf.lat, inf.lng);
        if (!at) return;
        const color =
          inf.status === 'Icing Watch'
            ? '#F97316'
            : inf.status === 'Elevated Load'
              ? '#D97706'
              : '#168BEB';

        const marker = L.circleMarker(at, {
          radius: 6,
          color: '#FFFFFF',
          weight: 1.5,
          fillColor: color,
          fillOpacity: 0.95,
        });

        marker.bindTooltip(
          `<strong>${inf.name}</strong><br/>${inf.kind} · ${inf.status}`,
          { className: 'fg-leaflet-tooltip' },
        );

        marker.on('click', () => {
          onSelectCorridor(inf.corridorId);
        });

        bindPopup(marker, infrastructurePopupHtml(inf), `infra:${inf.id}`);
        marker.addTo(groups.infrastructure);
      });
    }

    // 4b. Warming centres (warming_centres table, real coordinates)
    if (layers.warmingCentres) {
      warmingCentres.forEach((centre) => {
        const at = asPlottable(centre.lat, centre.lng);
        if (!at) return;
        const color =
          centre.status === 'Open'
            ? '#0E9C70'
            : centre.status === 'Near Capacity'
              ? '#D97706'
              : '#60758D';

        const icon = L.divIcon({
          className: '',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
          html: `<div style="width:26px;height:26px;border-radius:8px;background:${color};border:2px solid #FFFFFF;box-shadow:0 2px 8px rgba(23,43,69,0.25);display:flex;align-items:center;justify-content:center;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M3 11.5 12 4l9 7.5V20h-6v-5H9v5H3v-8.5Z" fill="#FFFFFF"/>
            </svg>
          </div>`,
        });

        const marker = L.marker(at, { icon, zIndexOffset: 200 });
        marker.bindTooltip(
          `<strong>${escapeHtml(centre.name)}</strong><br/>Warming centre · ${escapeHtml(centre.status)} · ${centre.occupied}/${centre.capacity} occupied`,
          { className: 'fg-leaflet-tooltip' },
        );
        bindPopup(marker, warmingCentrePopupHtml(centre), `warming:${centre.id}`);
        marker.addTo(groups.warmingCentres);
      });
    }

    // 5. Incident Locations
    if (layers.incidents) {
      incidents.forEach((inc) => {
        const at = asPlottable(inc.lat, inc.lng);
        if (!at) return;
        const cfg = getRiskColorConfig(inc.riskLevel);
        const isSelected = inc.id === selectedIncidentId;

        const icon = L.divIcon({
          className: '',
          iconSize: [28, 28],
          iconAnchor: [14, 18],
          html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;${
            isSelected ? 'box-shadow:0 0 0 2px #0E9C70;' : ''
          }">
            <svg width="24" height="22" viewBox="0 0 26 24" fill="none">
              <path d="M13 2L24 21H2L13 2Z" fill="${cfg.hex}" stroke="#FFFFFF" stroke-width="1.8" stroke-linejoin="round"/>
              <rect x="12" y="8" width="2" height="6" rx="1" fill="#FFFFFF"/>
              <circle cx="13" cy="17" r="1.2" fill="#FFFFFF"/>
            </svg>
          </div>`,
        });

        const marker = L.marker(at, { icon });
        marker.bindTooltip(
          `<strong>${escapeHtml(inc.id)}</strong> · ${escapeHtml(inc.title)}<br/>${inc.riskLevel} · ${inc.status}`,
          { className: 'fg-leaflet-tooltip' },
        );
        marker.on('click', () => onSelectIncident(inc));
        bindPopup(marker, incidentPopupHtml(inc), `incident:${inc.id}`);
        marker.addTo(groups.incidents);
      });
    }

    // 6. Fleet Positions (dispatch units). Labelled by provenance, never as live unless verified.
    if (layers.fleet) {
      fleetPositions.forEach((pos) => {
        const at = asPlottable(pos.lat, pos.lng);
        if (!at) return;
        const unit = fleet.find((u) => u.id === pos.unitId);
        const isDeployed = unit?.status === 'Deployed';
        const dotColor = isDeployed ? '#0E9C70' : '#168BEB';
        const source = describePositionSource(pos.provenance);

        const icon = L.divIcon({
          className: '',
          iconSize: [74, 22],
          iconAnchor: [37, 11],
          html: `<div style="display:inline-flex;align-items:center;gap:4px;padding:2px 6px;border-radius:9999px;background:rgba(255,255,255,0.96);border:1px solid ${dotColor};color:#172B45;font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:600;white-space:nowrap;box-shadow:0 2px 8px rgba(22,139,235,0.22);">
            <span style="width:6px;height:6px;border-radius:9999px;background:${dotColor};display:inline-block;"></span>
            <span>${escapeHtml(pos.unitId)}</span>
          </div>`,
        });

        const marker = L.marker(at, { icon });
        marker.bindTooltip(
          `<strong>${escapeHtml(unit?.callSign ?? pos.unitId)}</strong> (${escapeHtml(unit?.type ?? 'Fleet')})<br/>${unit?.status ?? 'Active'} · ${Math.round(pos.speedKmh)} km/h · ${source.label} · Ping ${escapeHtml(pos.lastPingEst)}`,
          { className: 'fg-leaflet-tooltip' },
        );
        marker.on('click', () => {
          onSelectCorridor(pos.corridorId);
        });
        bindPopup(
          marker,
          fleetPositionPopupHtml(pos, unit?.callSign ?? null),
          `pos:${pos.unitId}`,
        );
        marker.addTo(groups.fleet);
      });
    }

    // 7. Fleet Operations Routes (assigned, in-progress and completed)
    if (layers.routes) {
      routes.forEach((route) => {
        const latlngs = route.waypoints
          .map((point) => asPlottable(point.lat, point.lng))
          .filter((point): point is [number, number] => point !== null);
        if (latlngs.length < 2) return;
        const visual = ROUTE_STATUS_VISUALS[route.status];
        const isSelected = route.id === selectedRouteId;

        const baseLine = L.polyline(latlngs, {
          color: visual.hex,
          weight: isSelected ? 5 : 3,
          opacity: route.status === 'Completed' ? 0.35 : 0.62,
          dashArray: route.status === 'Assigned' ? '7 6' : undefined,
        });

        baseLine.bindTooltip(
          `<strong>${escapeHtml(route.code)}</strong> · ${escapeHtml(route.name)}<br/>${route.status} · ${route.completedKm.toFixed(1)} / ${route.totalKm.toFixed(1)} km${
            route.assignedVehicleId
              ? ` · ${escapeHtml(route.assignedVehicleId)}`
              : ''
          }`,
          { className: 'fg-leaflet-tooltip', sticky: true },
        );
        baseLine.on('click', () => {
          onSelectRoute?.(route.id);
        });
        bindPopup(baseLine, routePopupHtml(route), `route:${route.id}`);
        baseLine.addTo(groups.routes);

        if (route.completedKm > 0 && route.totalKm > 0) {
          const progress = getRouteProgressPolyline(
            route.waypoints,
            route.completedKm / route.totalKm,
          );
          if (progress.length > 1) {
            L.polyline(
              progress.map(
                (point) => [point.lat, point.lng] as [number, number],
              ),
              {
                color: visual.hex,
                weight: isSelected ? 6.5 : 4.5,
                opacity: 0.95,
                interactive: false,
              },
            ).addTo(groups.routes);
          }
        }
      });
    }

    // 8. Fleet vehicles (AVL-style markers). Telemetry is always simulated in this app.
    if (layers.vehicles) {
      vehicles.forEach((vehicle) => {
        const at = asPlottable(vehicle.telemetry.lat, vehicle.telemetry.lng);
        if (!at) return;
        const visual = FLEET_STATUS_VISUALS[vehicle.status];
        const isSelected = vehicle.id === selectedVehicleId;
        const route = routes.find(
          (candidate) => candidate.id === vehicle.assignedRouteId,
        );

        const icon = L.divIcon({
          className: '',
          iconSize: [34, 34],
          iconAnchor: [17, 17],
          html: `<div style="position:relative;width:34px;height:34px;display:flex;align-items:center;justify-content:center;">
            <span style="position:absolute;top:-5px;left:50%;width:0;height:0;transform:translateX(-50%) rotate(${vehicle.telemetry.headingDeg}deg);border-left:4px solid transparent;border-right:4px solid transparent;border-bottom:7px solid ${visual.hex};opacity:0.9;"></span>
            <div style="width:26px;height:26px;border-radius:8px;background:${visual.hex};border:2px solid #FFFFFF;box-shadow:${
              isSelected
                ? `0 0 0 3px rgba(22,139,235,0.45), 0 0 16px ${visual.hex}`
                : '0 2px 8px rgba(23,43,69,0.25)'
            };display:flex;align-items:center;justify-content:center;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M3 7h9v8H3V7Zm9 3h4l3 3v2h-7v-5Z" fill="#FFFFFF"/>
                <circle cx="7" cy="17" r="1.6" fill="#FFFFFF"/>
                <circle cx="16" cy="17" r="1.6" fill="#FFFFFF"/>
              </svg>
            </div>
          </div>`,
        });

        const marker = L.marker(at, {
          icon,
          zIndexOffset: isSelected ? 1000 : 0,
        });

        marker.bindTooltip(
          `<strong>${escapeHtml(vehicle.callSign)}</strong> · ${escapeHtml(vehicle.type)}<br/>${vehicle.status} · ${Math.round(vehicle.telemetry.speedKmh)} km/h · ${VEHICLE_TELEMETRY_SOURCE.label}${
            route ? `<br/>${escapeHtml(route.code)} · ${route.completedKm.toFixed(1)} / ${route.totalKm.toFixed(1)} km` : ''
          }`,
          { className: 'fg-leaflet-tooltip' },
        );

        marker.on('click', () => {
          onSelectVehicle?.(vehicle.id);
        });
        bindPopup(marker, vehiclePopupHtml(vehicle, route), `vehicle:${vehicle.id}`);
        marker.addTo(groups.vehicles);
      });
    }

    // Reopen the popup the user had open, if its feature is still drawn.
    const reopen = reopenKey ? byKey.get(reopenKey) : undefined;
    if (reopen && richPopups) {
      reopen.openPopup();
      openPopupKeyRef.current = reopenKey;
    } else {
      openPopupKeyRef.current = null;
    }
    rebuildingRef.current = false;

    featureIndexRef.current = byKey;

    // A list click asked for this feature. Runs once per nonce, after the layers it needs are drawn.
    if (focusRequest && focusRequest.nonce !== lastFocusNonceRef.current) {
      lastFocusNonceRef.current = focusRequest.nonce;
      const target = byKey.get(focusRequest.key);
      if (target) focusLayer(map, target, richPopups);
    }
  }, [
    corridors,
    zones,
    infrastructure,
    warmingCentres,
    incidents,
    fleet,
    fleetPositions,
    routes,
    vehicles,
    layers,
    richPopups,
    focusRequest,
    selectedCorridorId,
    selectedZoneId,
    selectedIncidentId,
    selectedVehicleId,
    selectedRouteId,
    onSelectCorridor,
    onSelectZone,
    onSelectIncident,
    onSelectVehicle,
    onSelectRoute,
  ]);

  // Smooth pan when a corridor is selected
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedCorridorId) return;
    const target = corridors.find((c) => c.id === selectedCorridorId);
    if (target) {
      map.panTo(target.center, { animate: true });
    }
  }, [selectedCorridorId, corridors]);

  // Pan to a selected fleet vehicle (only on selection, not on every GPS tick)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedVehicleId) return;
    const target = vehicles.find(
      (vehicle) => vehicle.id === selectedVehicleId,
    );
    if (target) {
      map.panTo([target.telemetry.lat, target.telemetry.lng], {
        animate: true,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedVehicleId]);

  const handleZoomIn = () => mapRef.current?.zoomIn();
  const handleZoomOut = () => mapRef.current?.zoomOut();
  const handleRecenter = () =>
    mapRef.current?.setView(TORONTO_CENTER, DEFAULT_ZOOM, { animate: true });
  const handleFitData = () => {
    const map = mapRef.current;
    if (!map) return;
    const bounds = L.latLngBounds([]);
    featureIndexRef.current.forEach((layer) => {
      if (layer instanceof L.Polyline) bounds.extend(layer.getBounds());
      else if (layer instanceof L.Marker || layer instanceof L.CircleMarker) bounds.extend(layer.getLatLng());
    });
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14, animate: true });
    } else {
      map.setView(TORONTO_CENTER, DEFAULT_ZOOM, { animate: true });
    }
  };

  return (
    <div
      className={`relative w-full overflow-hidden rounded-[var(--radius-md)] border border-subtle ${heightClass}`}
    >
      <div
        ref={containerRef}
        className="fg-leaflet-map h-full w-full"
        aria-label="Interactive Toronto winter corridor risk map"
      />

      {/* Custom Zoom & Recenter Controls */}
      <div
        role="group"
        aria-label="Corridor map zoom controls"
        className="absolute bottom-3 left-3 z-[400] flex flex-col overflow-hidden rounded-[var(--radius-sm)] border border-[#C8E2F5] bg-white/95 shadow-[0_8px_20px_rgb(22_139_235_/_0.14)] backdrop-blur-md"
      >
        <button
          type="button"
          onClick={handleZoomIn}
          aria-label="Zoom in corridor map"
          className="fg-focus-ring flex h-9 w-9 items-center justify-center border-b border-[#C8E2F5] text-[#172B45] transition-colors hover:bg-[#D6ECFF] hover:text-[#0F74CC]"
        >
          <Plus size={14} weight="bold" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={handleZoomOut}
          aria-label="Zoom out corridor map"
          className="fg-focus-ring flex h-9 w-9 items-center justify-center border-b border-[#C8E2F5] text-[#172B45] transition-colors hover:bg-[#D6ECFF] hover:text-[#0F74CC]"
        >
          <Minus size={14} weight="bold" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={handleRecenter}
          aria-label="Recenter map on Toronto GTA"
          className="fg-focus-ring flex h-9 w-9 items-center justify-center text-[#172B45] transition-colors hover:bg-[#D6ECFF] hover:text-[#0F74CC]"
        >
          <Crosshair size={14} weight="regular" aria-hidden="true" />
        </button>
        {richPopups && (
          <button
            type="button"
            onClick={handleFitData}
            aria-label="Fit map to visible data"
            title="Fit to visible data"
            className="fg-focus-ring flex h-9 w-9 items-center justify-center border-t border-[#C8E2F5] text-[#172B45] transition-colors hover:bg-[#D6ECFF] hover:text-[#0F74CC]"
          >
            <ArrowsOut size={14} weight="regular" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Zoom Badge */}
      <div className="pointer-events-none absolute top-3 left-3 z-[400] rounded-[var(--radius-xs)] border border-[#C8E2F5] bg-white/95 px-2 py-0.5 font-mono text-[10px] text-[#172B45] backdrop-blur-md">
        TORONTO GTA · Z{zoomLevel}
      </div>

      {showLegend && <MapLegend />}
    </div>
  );
}

/** Pan to a drawn feature and open its popup. Polylines and polygons are fitted, markers are centred. */
function focusLayer(map: L.Map, layer: L.Layer, openPopup: boolean) {
  let at: L.LatLng;
  if (layer instanceof L.Polyline) {
    const bounds = layer.getBounds();
    map.fitBounds(bounds, { padding: [60, 60], maxZoom: 14, animate: true });
    at = bounds.getCenter();
  } else if (layer instanceof L.Marker || layer instanceof L.CircleMarker) {
    at = layer.getLatLng();
    map.flyTo(at, Math.max(map.getZoom(), 14), { duration: 0.5 });
  } else {
    return;
  }
  if (openPopup) layer.openPopup(at);
}

const LEGEND_ITEMS: { label: string; symbol: ReactNode }[] = [
  {
    label: 'Road corridor (colour = risk)',
    symbol: <span className="block h-1 w-6 rounded-full bg-[#F97316]" />,
  },
  {
    label: 'Weather risk zone',
    symbol: <span className="block h-3.5 w-6 rounded-sm border border-[#F97316] bg-[#F97316]/20" />,
  },
  {
    label: 'Snow & ice affected area',
    symbol: <span className="block h-3.5 w-6 rounded-sm border border-dashed border-[#168BEB] bg-[#168BEB]/15" />,
  },
  {
    label: 'Incident',
    symbol: (
      <svg width="14" height="13" viewBox="0 0 26 24" aria-hidden="true">
        <path d="M13 2L24 21H2L13 2Z" fill="#DC2626" stroke="#FFFFFF" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    label: 'Warming centre',
    symbol: <span className="block h-3.5 w-3.5 rounded-[4px] border border-white bg-[#0E9C70]" />,
  },
  {
    label: 'Fleet vehicle (simulated GPS)',
    symbol: <span className="block h-3.5 w-3.5 rounded-[4px] border border-white bg-[#168BEB]" />,
  },
  {
    label: 'Dispatch unit (simulated GPS)',
    symbol: <span className="block h-2.5 w-2.5 rounded-full border border-[#168BEB] bg-white" />,
  },
  {
    label: 'Fleet route (solid = done, dashed = assigned)',
    symbol: <span className="block h-0.5 w-6 border-t-2 border-dashed border-[#0E9C70]" />,
  },
];

function MapLegend() {
  return (
    <details
      open
      className="absolute top-3 right-3 z-[400] hidden max-w-[220px] rounded-[var(--radius-sm)] border border-[#C8E2F5] bg-white/95 text-[11px] text-[#172B45] shadow-[0_8px_20px_rgb(22_139_235_/_0.14)] md:block"
    >
      <summary className="fg-focus-ring cursor-pointer px-2.5 py-1.5 font-mono text-[10px] font-semibold tracking-[0.06em] uppercase">
        Legend
      </summary>
      <ul className="flex flex-col gap-1.5 border-t border-[#C8E2F5] px-2.5 py-2">
        {LEGEND_ITEMS.map((item) => (
          <li key={item.label} className="flex items-center gap-2">
            <span className="flex w-6 shrink-0 items-center justify-center">{item.symbol}</span>
            <span className="leading-4">{item.label}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
