import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Building2,
  Check,
  Compass,
  Copy,
  Crosshair,
  ExternalLink,
  Focus,
  GraduationCap,
  HeartPulse,
  List,
  Loader2,
  Move,
  Radar,
  RotateCcw,
  Satellite,
  Save,
  Star,
  Store,
  Utensils,
  X,
} from 'lucide-react';
import {
  HOUSE_POLYGON_FT,
  PARK_POLYGON_FT,
  PLOTS,
  ROAD_POLYGONS_FT,
  SITE_METADATA,
} from '../data/layoutData';
import type { Language, LivePlotRecord, PlotDefinition, PlotStatus } from '../types';
import { STATUS_LABELS, TRANSLATIONS } from '../i18n/translations';
import { useSitePlacement } from '../hooks/useSitePlacement';
import {
  circleBounds,
  DEFAULT_SITE_PLACEMENT,
  formatLatLngLabel,
  haversineDistanceMeters,
  offsetLatLng,
  parseLatLngInput,
  polygonFtToLatLng,
  resetSavedPlacement,
  savePlacement,
  siteFtToLatLng,
  type LatLngPoint,
  type SitePlacement,
} from '../utils/geoProjection';

interface SurroundingGoogleMap700mProps {
  lang: Language;
  theme: 'dark' | 'light';
  inventoryMap: Record<string, LivePlotRecord>;
  overlayEnabled: boolean;
  statusFilter: PlotStatus | 'all';
  selectedPlotNo: string | null;
  focusTrigger: { plotNo: string; nonce: number } | null;
  onSelectPlot: (plot: PlotDefinition) => void;
  controlSignal?: { action: 'zoomIn' | 'zoomOut' | 'reset' | 'north'; nonce: number } | null;
}

const RADIUS_METERS = 700;
const INNER_RINGS = [250, 500, 700] as const;
const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

const STATUS_FILL_HEX: Record<PlotStatus, string> = {
  available: '#10b981',
  booked: '#f59e0b',
  sold: '#f43f5e',
};

const STATUS_STROKE_HEX: Record<PlotStatus, string> = {
  available: '#6ee7b7',
  booked: '#fde68a',
  sold: '#fda4af',
};

type MapStyleMode = 'hybrid' | 'satellite' | 'roadmap';
type PlaceCategory = 'all' | 'shop' | 'food' | 'health' | 'education' | 'service';

interface NearbyPlaceItem {
  id: string;
  name: string;
  type: string;
  category: Exclude<PlaceCategory, 'all'>;
  address: string;
  rating: number | null;
  location: { lat: number; lng: number };
  distanceMeters: number;
  mapsUri: string | null;
}

function classifyPlaceCategory(primaryType?: string | null): Exclude<PlaceCategory, 'all'> {
  const pt = (primaryType || '').toLowerCase();
  if (
    /(store|shop|market|mall|supermarket|grocery|mart|boutique|pharmacy|hardware|clothing|electronics|furniture|convenience|bakery|florist|jewelry|salon|beauty|barber)/.test(
      pt
    )
  ) {
    return 'shop';
  }
  if (/(restaurant|cafe|food|meal|bakery|diner|fast_food|bar|coffee|tea|sweet)/.test(pt)) {
    return 'food';
  }
  if (/(hospital|doctor|clinic|health|dentist|medical|pharmacy|veterinary)/.test(pt)) {
    return 'health';
  }
  if (/(school|university|college|education|preschool|library|academy|coaching)/.test(pt)) {
    return 'education';
  }
  return 'service';
}

const CATEGORY_META: Record<
  Exclude<PlaceCategory, 'all'>,
  { bg: string; ring: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  shop: { bg: 'bg-amber-400', ring: 'border-amber-100', Icon: Store },
  food: { bg: 'bg-rose-400', ring: 'border-rose-100', Icon: Utensils },
  health: { bg: 'bg-emerald-400', ring: 'border-emerald-100', Icon: HeartPulse },
  education: { bg: 'bg-violet-400', ring: 'border-violet-100', Icon: GraduationCap },
  service: { bg: 'bg-sky-400', ring: 'border-sky-100', Icon: Building2 },
};

const NearbyPlaceMarker: React.FC<{
  place: NearbyPlaceItem;
  isOpen: boolean;
  onOpen: (id: string) => void;
  onClose: () => void;
  openMapsLabel: string;
}> = ({ place, isOpen, onOpen, onClose, openMapsLabel }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const meta = CATEGORY_META[place.category];
  const Icon = meta.Icon;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={place.location}
        title={`${place.name} (${place.distanceMeters}m)`}
        zIndex={isOpen ? 60 : 40}
        onClick={() => onOpen(place.id)}
      >
        <div className="flex flex-col items-center cursor-pointer group">
          <div
            className={`px-1.5 py-0.5 mb-0.5 rounded bg-[#040914]/90 border border-white/25 text-[10px] font-medium text-white shadow whitespace-nowrap max-w-[130px] truncate transition-opacity ${
              isOpen ? 'opacity-100' : 'opacity-90 group-hover:opacity-100'
            }`}
          >
            {place.name}
          </div>
          <div
            className={`w-7 h-7 rounded-full ${meta.bg} border-2 ${meta.ring} text-slate-950 shadow-xl flex items-center justify-center transition-transform ${
              isOpen ? 'scale-125' : 'group-hover:scale-110'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
          </div>
          <div className="w-1 h-2 bg-white/80 shadow" />
        </div>
      </AdvancedMarker>

      {isOpen && marker && (
        <InfoWindow anchor={marker} onCloseClick={onClose}>
          <div className="max-w-[235px] p-1 text-slate-900">
            <div className="font-bold text-xs leading-snug">{place.name}</div>
            <div className="text-[11px] text-slate-600 mt-0.5 flex items-center flex-wrap gap-1.5">
              <span>{place.type}</span>
              <span>·</span>
              <span className="font-mono font-semibold text-emerald-700">
                {place.distanceMeters}m
              </span>
              {place.rating !== null && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-0.5 font-mono font-semibold text-amber-600">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                    {place.rating.toFixed(1)}
                  </span>
                </>
              )}
            </div>
            {place.address && (
              <div className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                {place.address}
              </div>
            )}
            {place.mapsUri && (
              <a
                href={place.mapsUri}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline mt-1.5"
              >
                {openMapsLabel}
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface InnerSceneProps {
  lang: Language;
  mapStyle: MapStyleMode;
  placement: SitePlacement;
  alignOpen: boolean;
  onPlacementDrag: (coords: LatLngPoint) => void;
  inventoryMap: Record<string, LivePlotRecord>;
  overlayEnabled: boolean;
  statusFilter: PlotStatus | 'all';
  selectedPlotNo: string | null;
  focusTrigger: { plotNo: string; nonce: number } | null;
  onSelectPlot: (plot: PlotDefinition) => void;
  tiltEnabled: boolean;
  controlSignal?: { action: 'zoomIn' | 'zoomOut' | 'reset' | 'north'; nonce: number } | null;
  visiblePlaces: NearbyPlaceItem[];
  activePlaceId: string | null;
  onSetActivePlaceId: (id: string | null) => void;
  focusPlaceTrigger: { location: { lat: number; lng: number }; nonce: number } | null;
  onNearbyLoaded: (places: NearbyPlaceItem[]) => void;
  onNearbyError: (msg: string | null) => void;
  onNearbyLoading: (loading: boolean) => void;
  onPlotHover: (
    info: { plot: PlotDefinition; status: PlotStatus; x: number; y: number } | null
  ) => void;
}

const DewadaMapOverlayController: React.FC<InnerSceneProps> = ({
  lang,
  mapStyle,
  placement,
  alignOpen,
  onPlacementDrag,
  inventoryMap,
  overlayEnabled,
  statusFilter,
  selectedPlotNo,
  focusTrigger,
  onSelectPlot,
  tiltEnabled,
  controlSignal,
  visiblePlaces,
  activePlaceId,
  onSetActivePlaceId,
  focusPlaceTrigger,
  onNearbyLoaded,
  onNearbyError,
  onNearbyLoading,
  onPlotHover,
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const loadingStatus = useApiLoadingStatus();
  const t = TRANSLATIONS[lang];

  const [currentZoom, setCurrentZoom] = useState<number>(16);

  const circlesRef = useRef<google.maps.Circle[]>([]);
  const staticPolysRef = useRef<
    { poly: google.maps.Polygon; polyFt: [number, number][] }[]
  >([]);
  const plotPolysRef = useRef<Record<string, google.maps.Polygon>>({});
  const listenersRef = useRef<google.maps.MapsEventListener[]>([]);
  const hoveredPlotNoRef = useRef<string | null>(null);
  const lastNearbyKeyRef = useRef<string | null>(null);
  const nearbyRequestIdRef = useRef(0);
  const placementRef = useRef<SitePlacement>(placement);
  placementRef.current = placement;

  const callbacksRef = useRef({
    onSelectPlot,
    onPlotHover,
    inventoryMap,
    onNearbyLoaded,
    onNearbyError,
    onNearbyLoading,
    nearbyEmptyMsg: t.mapSection.nearbyEmpty,
    nearbyErrorMsg: t.mapSection.nearbyError,
  });
  callbacksRef.current = {
    onSelectPlot,
    onPlotHover,
    inventoryMap,
    onNearbyLoaded,
    onNearbyError,
    onNearbyLoading,
    nearbyEmptyMsg: t.mapSection.nearbyEmpty,
    nearbyErrorMsg: t.mapSection.nearbyError,
  };

  useEffect(() => {
    if (!map) return;
    map.setMapTypeId(mapStyle);
  }, [map, mapStyle]);

  useEffect(() => {
    if (!map) return;
    map.setTilt(tiltEnabled ? 45 : 0);
    if (!tiltEnabled) map.setHeading(0);
  }, [map, tiltEnabled]);

  useEffect(() => {
    if (!map) return;
    const z = map.getZoom();
    if (typeof z === 'number') setCurrentZoom(z);
    const l = map.addListener('zoom_changed', () => {
      const next = map.getZoom();
      if (typeof next === 'number') setCurrentZoom(next);
    });
    return () => {
      google.maps.event.removeListener(l);
    };
  }, [map]);

  // Mount radius rings + Dewada Green roads, park, house, and 36 interactive plot polygons
  useEffect(() => {
    if (!map) return;

    const p0 = placementRef.current;
    const origin0: LatLngPoint = { lat: p0.lat, lng: p0.lng };
    map.fitBounds(circleBounds(origin0, RADIUS_METERS), 32);

    const createdCircles: google.maps.Circle[] = INNER_RINGS.map((radius) => {
      const isOuter = radius === RADIUS_METERS;
      return new google.maps.Circle({
        map,
        center: origin0,
        radius,
        clickable: false,
        strokeColor: isOuter ? '#10b981' : radius === 500 ? '#f59e0b' : '#38bdf8',
        strokeOpacity: isOuter ? 0.92 : 0.55,
        strokeWeight: isOuter ? 2.8 : 1.4,
        fillColor: isOuter ? '#10b981' : '#000000',
        fillOpacity: isOuter ? 0.045 : 0,
        zIndex: 1,
      });
    });
    circlesRef.current = createdCircles;

    const createdStatic: { poly: google.maps.Polygon; polyFt: [number, number][] }[] = [];
    ROAD_POLYGONS_FT.forEach((road) => {
      const poly = new google.maps.Polygon({
        map,
        paths: polygonFtToLatLng(road.poly, origin0, p0.rotationDeg, p0.scale),
        clickable: false,
        fillColor: '#0f172a',
        fillOpacity: 0.78,
        strokeColor: '#94a3b8',
        strokeOpacity: 0.65,
        strokeWeight: 1.1,
        zIndex: 4,
      });
      createdStatic.push({ poly, polyFt: road.poly });
    });

    createdStatic.push(
      {
        poly: new google.maps.Polygon({
          map,
          paths: polygonFtToLatLng(PARK_POLYGON_FT, origin0, p0.rotationDeg, p0.scale),
          clickable: false,
          fillColor: '#16a34a',
          fillOpacity: 0.68,
          strokeColor: '#86efac',
          strokeOpacity: 0.92,
          strokeWeight: 1.6,
          zIndex: 5,
        }),
        polyFt: PARK_POLYGON_FT,
      },
      {
        poly: new google.maps.Polygon({
          map,
          paths: polygonFtToLatLng(HOUSE_POLYGON_FT, origin0, p0.rotationDeg, p0.scale),
          clickable: false,
          fillColor: '#475569',
          fillOpacity: 0.8,
          strokeColor: '#fde68a',
          strokeOpacity: 0.92,
          strokeWeight: 1.6,
          zIndex: 5,
        }),
        polyFt: HOUSE_POLYGON_FT,
      }
    );
    staticPolysRef.current = createdStatic;

    const polyMap: Record<string, google.maps.Polygon> = {};
    const createdListeners: google.maps.MapsEventListener[] = [];

    PLOTS.forEach((plot) => {
      const status = callbacksRef.current.inventoryMap[plot.plotNo]?.status || plot.defaultStatus;
      const poly = new google.maps.Polygon({
        map,
        paths: polygonFtToLatLng(plot.polygonFt, origin0, p0.rotationDeg, p0.scale),
        fillColor: STATUS_FILL_HEX[status],
        fillOpacity: 0.74,
        strokeColor: plot.isScheduleRef ? '#38bdf8' : STATUS_STROKE_HEX[status],
        strokeOpacity: 0.96,
        strokeWeight: 1.5,
        zIndex: 10,
      });

      createdListeners.push(
        poly.addListener('click', () => {
          callbacksRef.current.onSelectPlot(plot);
        }),
        poly.addListener('mouseover', (ev: google.maps.PolyMouseEvent) => {
          hoveredPlotNoRef.current = plot.plotNo;
          poly.setOptions({ strokeWeight: 2.6, strokeColor: '#fef08a', fillOpacity: 0.9 });
          const domEv = ev.domEvent as MouseEvent | undefined;
          const liveStatus =
            callbacksRef.current.inventoryMap[plot.plotNo]?.status || plot.defaultStatus;
          callbacksRef.current.onPlotHover({
            plot,
            status: liveStatus,
            x: domEv?.clientX ?? 160,
            y: domEv?.clientY ?? 160,
          });
        }),
        poly.addListener('mouseout', () => {
          if (hoveredPlotNoRef.current === plot.plotNo) hoveredPlotNoRef.current = null;
          poly.setOptions({
            strokeWeight: 1.5,
            strokeColor: plot.isScheduleRef
              ? '#38bdf8'
              : STATUS_STROKE_HEX[
                  callbacksRef.current.inventoryMap[plot.plotNo]?.status || plot.defaultStatus
                ],
            fillOpacity: 0.74,
          });
          callbacksRef.current.onPlotHover(null);
        })
      );

      polyMap[plot.plotNo] = poly;
    });

    plotPolysRef.current = polyMap;
    listenersRef.current = createdListeners;

    return () => {
      createdListeners.forEach((l) => google.maps.event.removeListener(l));
      createdCircles.forEach((c) => c.setMap(null));
      createdStatic.forEach(({ poly }) => poly.setMap(null));
      Object.values(polyMap).forEach((p) => p.setMap(null));
      circlesRef.current = [];
      staticPolysRef.current = [];
      plotPolysRef.current = {};
      listenersRef.current = [];
    };
  }, [map]);

  const updateGeometryAt = useCallback(
    (origin: LatLngPoint, rotationDeg: number, scale: number) => {
      circlesRef.current.forEach((circle) => circle.setCenter(origin));
      staticPolysRef.current.forEach(({ poly, polyFt }) => {
        poly.setPaths(polygonFtToLatLng(polyFt, origin, rotationDeg, scale));
      });
      const polyMap = plotPolysRef.current;
      PLOTS.forEach((plot) => {
        const poly = polyMap[plot.plotNo];
        if (poly) {
          poly.setPaths(polygonFtToLatLng(plot.polygonFt, origin, rotationDeg, scale));
        }
      });
    },
    []
  );

  // Smoothly update rings, roads, park, house, and plot polygons in-place when placement changes
  useEffect(() => {
    updateGeometryAt(
      { lat: placement.lat, lng: placement.lng },
      placement.rotationDeg,
      placement.scale
    );
  }, [placement.lat, placement.lng, placement.rotationDeg, placement.scale, updateGeometryAt]);

  useEffect(() => {
    const polyMap = plotPolysRef.current;
    PLOTS.forEach((plot) => {
      const poly = polyMap[plot.plotNo];
      if (!poly) return;
      const status: PlotStatus = inventoryMap[plot.plotNo]?.status || plot.defaultStatus;
      const matches = statusFilter === 'all' || statusFilter === status;
      const isSelected = selectedPlotNo === plot.plotNo;

      poly.setOptions({
        fillColor: overlayEnabled ? STATUS_FILL_HEX[status] : '#334155',
        fillOpacity: !matches ? 0.14 : isSelected ? 0.92 : 0.74,
        strokeColor: isSelected
          ? '#ffffff'
          : plot.isScheduleRef
          ? '#38bdf8'
          : overlayEnabled
          ? STATUS_STROKE_HEX[status]
          : '#94a3b8',
        strokeOpacity: matches ? 0.96 : 0.25,
        strokeWeight: isSelected ? 2.8 : 1.5,
        zIndex: isSelected ? 20 : 10,
      });
    });
  }, [inventoryMap, overlayEnabled, statusFilter, selectedPlotNo]);

  useEffect(() => {
    if (!map || !focusTrigger) return;
    const plot = PLOTS.find((p) => p.plotNo.toLowerCase() === focusTrigger.plotNo.toLowerCase());
    if (!plot) return;
    const p = placementRef.current;
    map.panTo(
      siteFtToLatLng(
        plot.centerFt[0],
        plot.centerFt[1],
        { lat: p.lat, lng: p.lng },
        p.rotationDeg,
        p.scale
      )
    );
    map.setZoom(19);
  }, [map, focusTrigger]);

  useEffect(() => {
    if (!map || !focusPlaceTrigger) return;
    map.panTo(focusPlaceTrigger.location);
    map.setZoom(18);
  }, [map, focusPlaceTrigger]);

  useEffect(() => {
    if (!map || !controlSignal) return;
    const p = placementRef.current;
    if (controlSignal.action === 'zoomIn') {
      map.setZoom(Math.min(21, (map.getZoom() || 17) + 1));
    } else if (controlSignal.action === 'zoomOut') {
      map.setZoom(Math.max(12, (map.getZoom() || 17) - 1));
    } else if (controlSignal.action === 'reset') {
      map.fitBounds(circleBounds({ lat: p.lat, lng: p.lng }, RADIUS_METERS), 32);
      map.setTilt(0);
      map.setHeading(0);
    } else if (controlSignal.action === 'north') {
      map.setHeading(0);
      map.setTilt(0);
    }
  }, [map, controlSignal]);

  // Auto-load real surrounding buildings & shops within 700m (rounded ~100m grid so fine dragging won't spam Places API)
  const searchLatKey = placement.lat.toFixed(3);
  const searchLngKey = placement.lng.toFixed(3);
  useEffect(() => {
    if (!placesLib || loadingStatus !== APILoadingStatus.LOADED) return;

    const requestKey = `${searchLatKey},${searchLngKey}:700:${lang}`;
    if (lastNearbyKeyRef.current === requestKey) return;
    lastNearbyKeyRef.current = requestKey;
    const requestId = ++nearbyRequestIdRef.current;
    const searchOrigin: LatLngPoint = {
      lat: placementRef.current.lat,
      lng: placementRef.current.lng,
    };

    callbacksRef.current.onNearbyLoading(true);
    callbacksRef.current.onNearbyError(null);

    placesLib.Place.searchNearby({
      fields: [
        'id',
        'displayName',
        'location',
        'primaryType',
        'primaryTypeDisplayName',
        'formattedAddress',
        'googleMapsURI',
        'rating',
      ],
      locationRestriction: {
        center: searchOrigin,
        radius: RADIUS_METERS,
      },
      maxResultCount: 20,
      rankPreference: placesLib.SearchNearbyRankPreference.DISTANCE,
    })
      .then(({ places }) => {
        if (requestId !== nearbyRequestIdRef.current) return;
        const parsed: NearbyPlaceItem[] = (places || [])
          .filter((p) => Boolean(p.location))
          .map((p, idx) => {
            const lat = p.location!.lat();
            const lng = p.location!.lng();
            return {
              id: p.id || `nearby-${idx}`,
              name: p.displayName || (lang === 'or' ? 'ସ୍ଥାନୀୟ ସ୍ଥାନ' : 'Nearby Place'),
              type: p.primaryTypeDisplayName || (lang === 'or' ? 'ସ୍ଥାନ' : 'Landmark'),
              category: classifyPlaceCategory(p.primaryType),
              address: p.formattedAddress || '',
              rating: typeof p.rating === 'number' ? p.rating : null,
              location: { lat, lng },
              distanceMeters: Math.round(haversineDistanceMeters(searchOrigin, { lat, lng })),
              mapsUri: p.googleMapsURI || null,
            };
          });
        callbacksRef.current.onNearbyLoaded(parsed);
        if (parsed.length === 0) {
          callbacksRef.current.onNearbyError(callbacksRef.current.nearbyEmptyMsg);
        }
      })
      .catch((err: unknown) => {
        if (requestId !== nearbyRequestIdRef.current) return;
        const msg = String(err || '');
        if (
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('429') ||
          msg.includes('Quota')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        callbacksRef.current.onNearbyError(callbacksRef.current.nearbyErrorMsg);
      })
      .finally(() => {
        if (requestId === nearbyRequestIdRef.current) {
          callbacksRef.current.onNearbyLoading(false);
        }
      });
  }, [placesLib, loadingStatus, lang, searchLatKey, searchLngKey]);

  const origin = useMemo(
    () => ({ lat: placement.lat, lng: placement.lng }),
    [placement.lat, placement.lng]
  );

  const ringLabelPositions = useMemo(
    () =>
      INNER_RINGS.map((r) => ({
        radius: r,
        position: offsetLatLng(origin, r, 0),
      })),
    [origin]
  );

  const roadLabelMarkers = useMemo(() => {
    const keyRoadIds = new Set(['main-east-40ft', 'north-25ft', 'west-25ft', 'center-25ft']);
    return ROAD_POLYGONS_FT.filter((r) => keyRoadIds.has(r.id)).map((road) => {
      const avgX = road.poly.reduce((acc, pt) => acc + pt[0], 0) / road.poly.length;
      const avgZ = road.poly.reduce((acc, pt) => acc + pt[1], 0) / road.poly.length;
      return {
        id: road.id,
        label: road.id === 'main-east-40ft' ? "40' ROAD" : "25' ROAD",
        position: siteFtToLatLng(avgX, avgZ, origin, placement.rotationDeg, placement.scale),
      };
    });
  }, [origin, placement.rotationDeg, placement.scale]);

  // Update polygons/circles imperatively during drag so React never fights AdvancedMarker's drag position
  const handleAnchorDrag = useCallback(
    (e: google.maps.MapMouseEvent) => {
      if (!e.latLng) return;
      const p = placementRef.current;
      updateGeometryAt({ lat: e.latLng.lat(), lng: e.latLng.lng() }, p.rotationDeg, p.scale);
    },
    [updateGeometryAt]
  );

  const handleAnchorDragEnd = useCallback(
    (e: google.maps.MapMouseEvent) => {
      if (!e.latLng) return;
      onPlacementDrag({ lat: e.latLng.lat(), lng: e.latLng.lng() });
    },
    [onPlacementDrag]
  );

  return (
    <>
      <AdvancedMarker
        position={origin}
        title={alignOpen ? t.mapSection.alignTitle : SITE_METADATA.projectName}
        zIndex={alignOpen ? 75 : 55}
        draggable={alignOpen}
        onDrag={alignOpen ? handleAnchorDrag : undefined}
        onDragEnd={alignOpen ? handleAnchorDragEnd : undefined}
      >
        <div
          className={`px-2.5 py-1 rounded-md shadow-xl flex items-center gap-1.5 whitespace-nowrap transition-colors ${
            alignOpen
              ? 'bg-amber-400 border-2 border-white text-slate-950 cursor-grab active:cursor-grabbing ring-4 ring-amber-400/35'
              : 'bg-[#040914]/95 border border-emerald-400 text-white'
          }`}
        >
          {alignOpen ? (
            <Move className="w-3 h-3 shrink-0" />
          ) : (
            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
          )}
          <span className="font-display font-bold text-[11px] leading-none">
            {alignOpen ? (lang === 'or' ? 'ଟାଣନ୍ତୁ' : 'Drag Pin') : SITE_METADATA.projectName}
          </span>
        </div>
      </AdvancedMarker>

      {ringLabelPositions.map(({ radius, position }) => (
        <AdvancedMarker key={radius} position={position} zIndex={15}>
          <div
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold tabular-nums shadow border whitespace-nowrap ${
              radius === RADIUS_METERS
                ? 'bg-emerald-950/90 border-emerald-400/80 text-emerald-200'
                : radius === 500
                ? 'bg-amber-950/85 border-amber-400/60 text-amber-200'
                : 'bg-sky-950/85 border-sky-400/60 text-sky-200'
            }`}
          >
            {radius}m
          </div>
        </AdvancedMarker>
      ))}

      {currentZoom >= 17 &&
        roadLabelMarkers.map((road) => (
          <AdvancedMarker key={road.id} position={road.position} zIndex={22}>
            <div className="px-1.5 py-0.5 rounded bg-[#040914]/88 border border-slate-400/55 text-slate-200 font-mono font-bold text-[9px] leading-none tracking-wide whitespace-nowrap shadow">
              {road.label}
            </div>
          </AdvancedMarker>
        ))}

      {currentZoom >= 17 &&
        PLOTS.map((plot) => {
          const status = inventoryMap[plot.plotNo]?.status || plot.defaultStatus;
          if (statusFilter !== 'all' && statusFilter !== status) return null;
          const pos = siteFtToLatLng(
            plot.centerFt[0],
            plot.centerFt[1],
            origin,
            placement.rotationDeg,
            placement.scale
          );
          return (
            <AdvancedMarker
              key={plot.plotNo}
              position={pos}
              zIndex={30}
              onClick={() => onSelectPlot(plot)}
            >
              <div className="px-1 py-0.5 rounded bg-slate-950/90 border border-white/40 text-white font-mono font-bold text-[10px] leading-none shadow cursor-pointer hover:bg-emerald-500 hover:text-slate-950">
                {plot.plotNo}
              </div>
            </AdvancedMarker>
          );
        })}

      {visiblePlaces.map((place) => (
        <NearbyPlaceMarker
          key={place.id}
          place={place}
          isOpen={activePlaceId === place.id}
          onOpen={(id) => onSetActivePlaceId(id)}
          onClose={() => onSetActivePlaceId(null)}
          openMapsLabel={t.location.openMapsBtn}
        />
      ))}
    </>
  );
};

const MapsLoadStatusGuard: React.FC<{
  mapsLinkUrl: string;
  openMapsLabel: string;
  fallbackTitle: string;
  fallbackDesc: string;
}> = ({ mapsLinkUrl, openMapsLabel, fallbackTitle, fallbackDesc }) => {
  const status = useApiLoadingStatus();
  if (status !== APILoadingStatus.FAILED && status !== APILoadingStatus.AUTH_FAILURE) {
    return null;
  }
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060d1b]/95 text-slate-100 p-6 text-center">
      <div className="max-w-md space-y-3 border border-amber-500/40 bg-amber-950/30 rounded-xl p-5 shadow-2xl">
        <Satellite className="w-7 h-7 text-amber-400 mx-auto" />
        <div className="font-display font-bold text-base">{fallbackTitle}</div>
        <p className="text-xs text-slate-300 leading-relaxed">{fallbackDesc}</p>
        <a
          href={mapsLinkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
        >
          {openMapsLabel}
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
};

const MapActionBridge: React.FC<{
  center: LatLngPoint;
  fit700Nonce: number;
  fitSiteNonce: number;
  focusCustom: { center: LatLngPoint; zoom: number; nonce: number } | null;
}> = ({ center, fit700Nonce, fitSiteNonce, focusCustom }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || fit700Nonce === 0) return;
    map.fitBounds(circleBounds(center, RADIUS_METERS), 32);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, fit700Nonce]);

  useEffect(() => {
    if (!map || fitSiteNonce === 0) return;
    map.fitBounds(circleBounds(center, 65), 40);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, fitSiteNonce]);

  useEffect(() => {
    if (!map || !focusCustom) return;
    map.panTo(focusCustom.center);
    map.setZoom(focusCustom.zoom);
  }, [map, focusCustom]);

  return null;
};

export const SurroundingGoogleMap700m: React.FC<SurroundingGoogleMap700mProps> = ({
  lang,
  theme,
  inventoryMap,
  overlayEnabled,
  statusFilter,
  selectedPlotNo,
  focusTrigger,
  onSelectPlot,
  controlSignal,
}) => {
  const t = TRANSLATIONS[lang];
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  const savedPlacement = useSitePlacement();
  const [draftPlacement, setDraftPlacement] = useState<SitePlacement>(savedPlacement);

  useEffect(() => {
    setDraftPlacement(savedPlacement);
  }, [savedPlacement]);

  const [mapStyle, setMapStyle] = useState<MapStyleMode>('hybrid');
  const [tiltEnabled, setTiltEnabled] = useState(false);
  const [fit700Nonce, setFit700Nonce] = useState(0);
  const [fitSiteNonce, setFitSiteNonce] = useState(0);
  const [focusCustom, setFocusCustom] = useState<{
    center: LatLngPoint;
    zoom: number;
    nonce: number;
  } | null>(null);

  const [alignOpen, setAlignOpen] = useState(false);
  const [coordInput, setCoordInput] = useState('');
  const [coordError, setCoordError] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState(false);

  const [nearbyPlaces, setNearbyPlaces] = useState<NearbyPlaceItem[]>([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyError, setNearbyError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<PlaceCategory>('all');
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [activePlaceId, setActivePlaceId] = useState<string | null>(null);
  const [focusPlaceTrigger, setFocusPlaceTrigger] = useState<{
    location: { lat: number; lng: number };
    nonce: number;
  } | null>(null);

  const [hoverInfo, setHoverInfo] = useState<{
    plot: PlotDefinition;
    status: PlotStatus;
    x: number;
    y: number;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);

  const activeOrigin = useMemo(
    () => ({ lat: draftPlacement.lat, lng: draftPlacement.lng }),
    [draftPlacement.lat, draftPlacement.lng]
  );

  const visiblePlaces = useMemo(() => {
    if (categoryFilter === 'all') return nearbyPlaces;
    return nearbyPlaces.filter((p) => p.category === categoryFilter);
  }, [nearbyPlaces, categoryFilter]);

  const handlePlacementDrag = useCallback((coords: LatLngPoint) => {
    setDraftPlacement((prev) => ({
      ...prev,
      lat: coords.lat,
      lng: coords.lng,
    }));
    setCoordError(null);
  }, []);

  const handleApplyCoordInput = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const parsed = parseLatLngInput(coordInput);
      if (!parsed) {
        setCoordError(t.mapSection.alignInvalid);
        return;
      }
      setCoordError(null);
      setDraftPlacement((prev) => ({
        ...prev,
        lat: parsed.lat,
        lng: parsed.lng,
      }));
      setFocusCustom({ center: parsed, zoom: 18, nonce: Date.now() });
    },
    [coordInput, t.mapSection.alignInvalid]
  );

  const handleSavePlacement = useCallback(() => {
    savePlacement(draftPlacement);
    setSaveFeedback(true);
    window.setTimeout(() => setSaveFeedback(false), 1800);
  }, [draftPlacement]);

  const handleResetPlacement = useCallback(() => {
    resetSavedPlacement();
    setDraftPlacement(DEFAULT_SITE_PLACEMENT);
    setCoordInput('');
    setCoordError(null);
    setFocusCustom({
      center: { lat: DEFAULT_SITE_PLACEMENT.lat, lng: DEFAULT_SITE_PLACEMENT.lng },
      zoom: 17,
      nonce: Date.now(),
    });
  }, []);

  const handleCopyPin = useCallback(() => {
    const text = `${draftPlacement.lat.toFixed(6)}, ${draftPlacement.lng.toFixed(6)}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopyFeedback(true);
    window.setTimeout(() => setCopyFeedback(false), 1800);
  }, [draftPlacement.lat, draftPlacement.lng]);

  const handlePlotHover = useCallback(
    (info: { plot: PlotDefinition; status: PlotStatus; x: number; y: number } | null) => {
      if (!info || !containerRef.current) {
        setHoverInfo(null);
        return;
      }
      const rect = containerRef.current.getBoundingClientRect();
      setHoverInfo({
        plot: info.plot,
        status: info.status,
        x: info.x - rect.left,
        y: info.y - rect.top,
      });
    },
    []
  );

  if (!apiKey) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#060d1b] text-slate-200 p-6 text-center">
        <div className="max-w-md space-y-2 border border-amber-500/40 bg-amber-950/30 rounded-xl p-5">
          <Satellite className="w-7 h-7 text-amber-400 mx-auto" />
          <div className="font-display font-bold text-base">{t.mapSection.mapsKeyMissingTitle}</div>
          <p className="text-xs text-slate-300">{t.mapSection.mapsKeyMissingDesc}</p>
        </div>
      </div>
    );
  }

  const isDark = theme === 'dark';
  const barClass = isDark
    ? 'bg-[#08101f]/95 border border-slate-700/70 text-slate-100'
    : 'bg-white/95 border border-slate-300 text-slate-900';

  const categoryTabs: { id: PlaceCategory; label: string }[] = [
    { id: 'all', label: t.mapSection.catAll },
    { id: 'shop', label: t.mapSection.catShop },
    { id: 'food', label: t.mapSection.catFood },
    { id: 'health', label: t.mapSection.catHealth },
    { id: 'education', label: t.mapSection.catEducation },
    { id: 'service', label: t.mapSection.catService },
  ];

  const mapsLinkUrl = `https://www.google.com/maps?q=${draftPlacement.lat.toFixed(6)},${draftPlacement.lng.toFixed(6)}`;

  return (
    <div ref={containerRef} className="relative w-full h-full">
      <APIProvider apiKey={apiKey} language={lang} region="IN">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={ATTRIBUTION_IDS}
          defaultCenter={activeOrigin}
          defaultZoom={16}
          defaultTilt={0}
          mapTypeId={mapStyle}
          gestureHandling="greedy"
          disableDefaultUI={true}
          style={{ width: '100%', height: '100%' }}
        >
          <DewadaMapOverlayController
            lang={lang}
            mapStyle={mapStyle}
            placement={draftPlacement}
            alignOpen={alignOpen}
            onPlacementDrag={handlePlacementDrag}
            inventoryMap={inventoryMap}
            overlayEnabled={overlayEnabled}
            statusFilter={statusFilter}
            selectedPlotNo={selectedPlotNo}
            focusTrigger={focusTrigger}
            onSelectPlot={onSelectPlot}
            tiltEnabled={tiltEnabled}
            controlSignal={controlSignal}
            visiblePlaces={visiblePlaces}
            activePlaceId={activePlaceId}
            onSetActivePlaceId={setActivePlaceId}
            focusPlaceTrigger={focusPlaceTrigger}
            onNearbyLoaded={setNearbyPlaces}
            onNearbyError={setNearbyError}
            onNearbyLoading={setNearbyLoading}
            onPlotHover={handlePlotHover}
          />
          <MapActionBridge
            center={activeOrigin}
            fit700Nonce={fit700Nonce}
            fitSiteNonce={fitSiteNonce}
            focusCustom={focusCustom}
          />
          <MapsLoadStatusGuard
            mapsLinkUrl={mapsLinkUrl}
            openMapsLabel={t.location.openMapsBtn}
            fallbackTitle={t.mapSection.mapsKeyMissingTitle}
            fallbackDesc={t.mapSection.nearbyError}
          />
        </GoogleMap>
      </APIProvider>

      {/* Top-Right Layer Controls, Camera Buttons, Align Plot Tool & Live Buildings/Shops Directory */}
      <div className="absolute top-4 right-4 z-10 flex flex-col items-end gap-2 max-w-[92vw]">
        <div className={`flex flex-wrap items-center gap-1 p-1 rounded-lg shadow-lg ${barClass}`}>
          {(
            [
              { id: 'hybrid' as MapStyleMode, label: t.mapSection.layerHybrid },
              { id: 'satellite' as MapStyleMode, label: t.mapSection.layerSatellite },
              { id: 'roadmap' as MapStyleMode, label: t.mapSection.layerRoadmap },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setMapStyle(opt.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                mapStyle === opt.id
                  ? 'bg-emerald-500 text-slate-950'
                  : isDark
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => setFit700Nonce((n) => n + 1)}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold shadow-lg flex items-center gap-1 cursor-pointer whitespace-nowrap ${barClass} hover:border-emerald-400`}
          >
            <Radar className="w-3.5 h-3.5 text-emerald-400" />
            {t.mapSection.fit700mBtn}
          </button>
          <button
            type="button"
            onClick={() => setFitSiteNonce((n) => n + 1)}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold shadow-lg flex items-center gap-1 cursor-pointer whitespace-nowrap ${barClass} hover:border-emerald-400`}
          >
            <Focus className="w-3.5 h-3.5 text-emerald-400" />
            {t.mapSection.fitSiteBtn}
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !alignOpen;
              setAlignOpen(next);
              if (next) {
                setDirectoryOpen(false);
                setTiltEnabled(false);
                setFitSiteNonce((n) => n + 1);
              }
            }}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold shadow-lg flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              alignOpen
                ? 'bg-amber-400 text-slate-950 border border-amber-300'
                : `${barClass} hover:border-amber-400`
            }`}
          >
            <Crosshair className={`w-3.5 h-3.5 ${alignOpen ? 'text-slate-950' : 'text-amber-400'}`} />
            {t.mapSection.alignBtn}
          </button>
          <button
            type="button"
            onClick={() => setTiltEnabled((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold shadow-lg flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              tiltEnabled
                ? 'bg-sky-500 text-slate-950 border border-sky-400'
                : `${barClass} hover:border-sky-400`
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            {t.mapSection.tiltBtn}
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !directoryOpen;
              setDirectoryOpen(next);
              if (next) setAlignOpen(false);
            }}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold shadow-lg flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              directoryOpen
                ? 'bg-emerald-400 text-slate-950 border border-emerald-300'
                : `${barClass} hover:border-emerald-400`
            }`}
          >
            {nearbyLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <List className={`w-3.5 h-3.5 ${directoryOpen ? 'text-slate-950' : 'text-emerald-400'}`} />
            )}
            <span>{t.mapSection.directoryBtn}</span>
            {nearbyPlaces.length > 0 && (
              <span className="font-mono text-[10px] px-1 rounded bg-slate-950/20">
                {visiblePlaces.length}
              </span>
            )}
          </button>
        </div>

        {/* Interactive Align Plot Calibration Panel */}
        {alignOpen && (
          <div className={`w-80 max-w-[90vw] rounded-xl shadow-2xl overflow-hidden ${barClass}`}>
            <div className="px-3 py-2 border-b border-slate-500/25 flex items-center justify-between gap-2">
              <div className="text-xs font-display font-bold flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5 text-amber-400" />
                {t.mapSection.alignTitle}
              </div>
              <button
                type="button"
                onClick={() => setAlignOpen(false)}
                className="p-0.5 rounded hover:bg-slate-500/20 cursor-pointer"
                aria-label="Close alignment panel"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="p-3 space-y-3 text-xs">
              <p className="text-[11px] opacity-80 leading-relaxed">{t.mapSection.alignHint}</p>

              <form onSubmit={handleApplyCoordInput} className="flex gap-1.5">
                <input
                  type="text"
                  value={coordInput}
                  onChange={(e) => {
                    setCoordInput(e.target.value);
                    if (coordError) setCoordError(null);
                  }}
                  placeholder={t.mapSection.alignInputPlaceholder}
                  className={`flex-1 min-w-0 px-2 py-1.5 rounded-md text-[11px] font-mono border outline-none ${
                    isDark
                      ? 'bg-[#040914] border-slate-700 text-white placeholder:text-slate-500 focus:border-amber-400'
                      : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-amber-500'
                  }`}
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-[11px] cursor-pointer whitespace-nowrap"
                >
                  {t.mapSection.alignApply}
                </button>
              </form>
              {coordError && <div className="text-[11px] text-rose-400">{coordError}</div>}

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold opacity-85">{t.mapSection.alignRotation}</span>
                  <span className="font-mono tabular-nums text-amber-400">
                    {draftPlacement.rotationDeg.toFixed(1)}°
                  </span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={0.5}
                  value={draftPlacement.rotationDeg}
                  onChange={(e) =>
                    setDraftPlacement((prev) => ({
                      ...prev,
                      rotationDeg: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold opacity-85">{t.mapSection.alignScale}</span>
                  <span className="font-mono tabular-nums text-emerald-400">
                    {draftPlacement.scale.toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.35}
                  step={0.01}
                  value={draftPlacement.scale}
                  onChange={(e) =>
                    setDraftPlacement((prev) => ({
                      ...prev,
                      scale: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-emerald-400 cursor-pointer"
                />
              </div>

              <div
                className={`px-2 py-1.5 rounded-md font-mono text-[10px] tabular-nums flex items-center justify-between gap-2 border ${
                  isDark
                    ? 'bg-[#040914] border-slate-700/80 text-slate-300'
                    : 'bg-slate-100 border-slate-300 text-slate-700'
                }`}
              >
                <span className="truncate">
                  {formatLatLngLabel(draftPlacement.lat, draftPlacement.lng)}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyPin}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-500/20 hover:bg-slate-500/35 cursor-pointer"
                    title={t.mapSection.alignCopy}
                  >
                    {copyFeedback ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copyFeedback ? t.mapSection.alignCopied : t.mapSection.alignCopy}</span>
                  </button>
                  <a
                    href={mapsLinkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-0.5 rounded bg-slate-500/20 hover:bg-slate-500/35"
                    title={t.location.openMapsBtn}
                  >
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleSavePlacement}
                  className="flex-1 py-1.5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  {saveFeedback ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  {saveFeedback ? t.mapSection.alignSaved : t.mapSection.alignSave}
                </button>
                <button
                  type="button"
                  onClick={handleResetPlacement}
                  className={`px-2.5 py-1.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    isDark
                      ? 'border-slate-600 text-slate-300 hover:bg-slate-800'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <RotateCcw className="w-3 h-3" />
                  {t.mapSection.alignReset}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Category Filter Strip */}
        {nearbyPlaces.length > 0 && !alignOpen && (
          <div className={`flex flex-wrap items-center justify-end gap-1 p-1 rounded-lg shadow-lg ${barClass}`}>
            {categoryTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  categoryFilter === tab.id
                    ? 'bg-amber-400 text-slate-950'
                    : isDark
                    ? 'text-slate-300 hover:bg-slate-800'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* Collapsible Directory Drawer of real nearby buildings & shops within 700m */}
        {directoryOpen && (
          <div
            className={`w-72 max-h-[48vh] flex flex-col rounded-xl shadow-2xl overflow-hidden ${barClass}`}
          >
            <div className="px-3 py-2 border-b border-slate-500/25 flex items-center justify-between gap-2">
              <div className="text-[11px] font-semibold truncate">
                <span className="font-mono text-emerald-400 mr-1">{visiblePlaces.length}</span>
                {t.mapSection.nearbyCountLabel}
              </div>
              <button
                type="button"
                onClick={() => setDirectoryOpen(false)}
                className="p-0.5 rounded hover:bg-slate-500/20 cursor-pointer"
                aria-label="Close list"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="overflow-y-auto divide-y divide-slate-500/15">
              {nearbyLoading && (
                <div className="p-4 text-center text-xs opacity-80 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                  {t.mapSection.searchingNearby}
                </div>
              )}
              {!nearbyLoading && visiblePlaces.length === 0 && (
                <div className="p-4 text-center text-xs opacity-75">{t.mapSection.nearbyEmpty}</div>
              )}
              {!nearbyLoading &&
                visiblePlaces.map((place) => {
                  const meta = CATEGORY_META[place.category];
                  const Icon = meta.Icon;
                  const active = activePlaceId === place.id;
                  return (
                    <button
                      key={place.id}
                      type="button"
                      onClick={() => {
                        setActivePlaceId(place.id);
                        setFocusPlaceTrigger({ location: place.location, nonce: Date.now() });
                      }}
                      className={`w-full text-left px-3 py-2 flex items-start gap-2.5 transition-colors cursor-pointer ${
                        active
                          ? isDark
                            ? 'bg-emerald-500/15'
                            : 'bg-emerald-50'
                          : isDark
                          ? 'hover:bg-slate-800/70'
                          : 'hover:bg-slate-100'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 mt-0.5 rounded-full ${meta.bg} text-slate-950 flex items-center justify-center shrink-0`}
                      >
                        <Icon className="w-3 h-3" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-semibold truncate">{place.name}</span>
                        <span className="flex items-center gap-1.5 text-[10px] opacity-75 mt-0.5">
                          <span className="truncate">{place.type}</span>
                          <span>·</span>
                          <span className="font-mono font-semibold text-emerald-400">
                            {place.distanceMeters}m
                          </span>
                          {place.rating !== null && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-0.5 font-mono text-amber-400">
                                ★ {place.rating.toFixed(1)}
                              </span>
                            </>
                          )}
                        </span>
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        <div
          className={`px-2.5 py-1 rounded-md text-[10px] font-mono tabular-nums shadow border ${
            draftPlacement.isCalibrated
              ? isDark
                ? 'bg-emerald-950/90 border-emerald-500/60 text-emerald-200'
                : 'bg-emerald-50 border-emerald-400 text-emerald-800'
              : isDark
              ? 'bg-[#040914]/90 border-slate-700/80 text-slate-300'
              : 'bg-white/95 border-slate-300 text-slate-700'
          }`}
        >
          {draftPlacement.isCalibrated
            ? t.mapSection.calibratedNote
            : t.mapSection.radius700mNote}{' '}
          · {formatLatLngLabel(draftPlacement.lat, draftPlacement.lng)}
          {nearbyPlaces.length > 0 && ` · ${nearbyPlaces.length} ${t.mapSection.placesFoundSuffix}`}
        </div>

        {nearbyError && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] bg-amber-950/95 border border-amber-500/40 text-amber-200 shadow">
            <span>{nearbyError}</span>
            <button
              type="button"
              onClick={() => setNearbyError(null)}
              className="hover:text-white cursor-pointer"
              aria-label="Dismiss"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      {hoverInfo && (
        <div
          className={`pointer-events-none absolute z-20 px-3 py-2 rounded-lg shadow-lg text-xs border ${
            isDark
              ? 'bg-[#060d1b]/95 border-slate-600/80 text-slate-100'
              : 'bg-white/95 border-slate-300 text-slate-900'
          }`}
          style={{
            left: Math.min(
              Math.max(12, hoverInfo.x + 14),
              Math.max(12, (containerRef.current?.clientWidth ?? 700) - 180)
            ),
            top: Math.max(12, hoverInfo.y - 54),
          }}
        >
          <div className="font-display font-semibold text-sm leading-tight">
            {lang === 'or' ? `ପ୍ଲଟ୍ ନଂ ${hoverInfo.plot.plotNo}` : `Plot ${hoverInfo.plot.plotNo}`}
          </div>
          <div className="font-mono text-[11px] opacity-85 mt-0.5 tabular-nums">
            {hoverInfo.plot.areaSqFt.toLocaleString('en-IN')} sq.ft. ·{' '}
            {STATUS_LABELS[hoverInfo.status][lang]}
          </div>
        </div>
      )}
    </div>
  );
};
