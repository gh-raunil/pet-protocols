"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  Truck,
  MapPin,
  Phone,
  AlertTriangle,
  RefreshCw,
  Gauge,
  Navigation,
  Maximize2,
  Minimize2,
  CheckCircle2,
  Info,
  Crosshair,
  Layers,
  Check,
  ChevronDown,
  ExternalLink,
} from "lucide-react";
import "leaflet/dist/leaflet.css";
import { buildMapplsDirectionUrl } from "@/lib/geoDistance";

const TRACKING_POLL_INTERVAL_MS = 8000; // 8 seconds poll interval

// Map tile layers matching delivery workspace layer options (Esri basemaps - high availability, free, no API key required)
const MAP_STYLES = [
  {
    id: "default",
    name: "Default Map",
    subtext: "Standard Street View",
    icon: "🗺️",
    base: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
    overlay: null,
    attribution: "Tiles &copy; Esri &mdash; Source: Esri, DeLorme, NAVTEQ, USGS",
    maxZoom: 19,
  },
  {
    id: "hybrid",
    name: "Hybrid Map",
    subtext: "Satellite Imagery & Roads",
    icon: "🛰️",
    base: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    overlay: "https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri &mdash; National Geographic, Esri, DeLorme, NAVTEQ",
    maxZoom: 19,
  },
  {
    id: "terrain",
    name: "Topo & Terrain",
    subtext: "Elevation & Natural Relief",
    icon: "⛰️",
    base: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",
    overlay: null,
    attribution: "Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ",
    maxZoom: 19,
  },
  {
    id: "night",
    name: "Night Mode",
    subtext: "Dark High-Contrast",
    icon: "🌙",
    base: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    overlay: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ",
    maxZoom: 16,
  },
  {
    id: "grey",
    name: "Grey Mode",
    subtext: "Sublime Minimal Grey",
    icon: "🏙️",
    base: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    overlay: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ",
    maxZoom: 16,
  },
];

// Coordinate sanity validator
function isValidCoordinate(lat, lng) {
  if (
    lat === null ||
    lat === undefined ||
    lat === "" ||
    lng === null ||
    lng === undefined ||
    lng === ""
  ) {
    return false;
  }
  const nLat = Number(lat);
  const nLng = Number(lng);
  return (
    Number.isFinite(nLat) &&
    Number.isFinite(nLng) &&
    nLat >= -90 &&
    nLat <= 90 &&
    nLng >= -180 &&
    nLng <= 180 &&
    !(nLat === 0 && nLng === 0)
  );
}

// Haversine distance calculator in kilometers
function haversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatRelativeTime(dateString) {
  if (!dateString) return "";
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return "";
    const secondsAgo = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
    if (secondsAgo < 10) return "Just now";
    if (secondsAgo < 60) return `${secondsAgo}s ago`;
    const minutesAgo = Math.floor(secondsAgo / 60);
    if (minutesAgo < 60) return `${minutesAgo}m ago`;
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export default function LiveDeliveryMap({
  orderId,
  initialStatus = "pending",
  isPickup = false,
  restaurant = null,
  destination = null,
  customerLocation = null,
  deliveryTracking = null,
  origin = null, // live staff transmitter location
  recipientName = "",
  isStaffView = false,
  isManagerView = false,
  compact = false,
  isEnlarged = false,
  onFullscreenChange = null,
  onStatusUpdate = null,
}) {
  const [tracking, setTracking] = useState(deliveryTracking || null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState("");
  const [isFullscreenInternal, setIsFullscreenInternal] = useState(false);
  const isFullscreen = Boolean(isEnlarged || isFullscreenInternal);
  const [mapReady, setMapReady] = useState(0);

  useEffect(() => {
    setIsFullscreenInternal(Boolean(isEnlarged));
  }, [isEnlarged]);

  const setIsFullscreen = useCallback(
    (val) => {
      setIsFullscreenInternal(val);
      if (typeof onFullscreenChange === "function") {
        onFullscreenChange(val);
      }
    },
    [onFullscreenChange]
  );

  const isCompactMode = compact && !isFullscreen;

  // Layer style state — default to Esri World Street Map
  const [activeStyle, setActiveStyle] = useState("default");
  const [styleMenuOpen, setStyleMenuOpen] = useState(false);

  useEffect(() => {
    setStyleMenuOpen(false);
  }, [isFullscreen]);

  // Route statistics state
  const [routeStats, setRouteStats] = useState({ distanceKm: null, etaMins: null });

  // Escape key listener to exit full screen mode
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    if (typeof window !== "undefined") {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("keydown", handleKeyDown);
      }
    };
  }, [isFullscreen, setIsFullscreen]);

  // Lock body scroll when in fullscreen enlarged view
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (isFullscreen) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [isFullscreen]);

  // Map and layer references
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const zoomControlRef = useRef(null);
  const baseLayerRef = useRef(null);
  const overlayLayerRef = useRef(null);
  const driverMarkerRef = useRef(null);
  const restaurantMarkerRef = useRef(null);
  const destinationMarkerRef = useRef(null);
  const customerMarkerRef = useRef(null);
  const routeLineRef = useRef(null);
  const customerAccuracyCircleRef = useRef(null);

  // Lifecycle & polling refs
  const isMountedRef = useRef(true);
  const activeOrderIdRef = useRef(orderId);
  const onStatusUpdateRef = useRef(onStatusUpdate);
  const deliveryTrackingRef = useRef(deliveryTracking);
  useEffect(() => {
    activeOrderIdRef.current = orderId;
    onStatusUpdateRef.current = onStatusUpdate;
    deliveryTrackingRef.current = deliveryTracking;
  }, [orderId, onStatusUpdate, deliveryTracking]);
  const prevOrderIdRef = useRef(orderId);
  const isFetchingRef = useRef(false);
  const trackingAbortRef = useRef(null);
  const pollTimerRef = useRef(null);
  const recenterReqRef = useRef(0);

  // Track mounted state cleanly (StrictMode-safe)
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (trackingAbortRef.current) {
        trackingAbortRef.current.abort();
        trackingAbortRef.current = null;
      }
      isFetchingRef.current = false;
    };
  }, []);

  // Reset tracking state when orderId changes
  useEffect(() => {
    if (prevOrderIdRef.current !== orderId) {
      prevOrderIdRef.current = orderId;
      if (trackingAbortRef.current) {
        trackingAbortRef.current.abort();
        trackingAbortRef.current = null;
      }
      isFetchingRef.current = false;
      setIsRefreshing(false);
      setTracking(deliveryTrackingRef.current || null);
      setFetchError("");
      setRouteStats({ distanceKm: null, etaMins: null });
    }
  }, [orderId]);

  // Sync deliveryTracking prop changes cleanly without clobbering newer polled data
  const propTrackingLat =
    deliveryTracking?.currentLocation?.latitude ??
    deliveryTracking?.location?.latitude ??
    null;
  const propTrackingLng =
    deliveryTracking?.currentLocation?.longitude ??
    deliveryTracking?.location?.longitude ??
    null;
  const propTrackingRecordedAt =
    deliveryTracking?.currentLocation?.recordedAt ??
    deliveryTracking?.location?.recordedAt ??
    deliveryTracking?.lastUpdatedAt ??
    null;
  const propTrackingStatus = deliveryTracking?.status ?? null;
  const propTrackingIsStale = deliveryTracking?.isStale;
  const propTrackingDriverName = deliveryTracking?.driver?.name ?? null;
  const propTrackingDriverPhone = deliveryTracking?.driver?.phone ?? null;

  useEffect(() => {
    const incoming = deliveryTrackingRef.current;
    if (!incoming) return;
    setTracking((prev) => {
      if (!prev) return incoming;
      const prevTime = new Date(
        prev?.location?.recordedAt ||
          prev?.currentLocation?.recordedAt ||
          prev?.lastUpdatedAt ||
          0
      ).getTime();
      const nextTime = new Date(propTrackingRecordedAt || 0).getTime();
      if (
        Number.isFinite(nextTime) &&
        Number.isFinite(prevTime) &&
        nextTime > 0 &&
        prevTime > 0 &&
        nextTime < prevTime
      ) {
        return prev;
      }
      const nextLoc = incoming.location || incoming.currentLocation || prev.location || null;
      const nextStatus = incoming.status || prev.status;
      const nextIsStale =
        typeof incoming.isStale === "boolean" ? incoming.isStale : prev.isStale;
      const nextDriver = incoming.driver || prev.driver;
      if (
        prev.status === nextStatus &&
        prev.isStale === nextIsStale &&
        prev.driver?.name === nextDriver?.name &&
        prev.driver?.phone === nextDriver?.phone &&
        prev.location?.latitude === nextLoc?.latitude &&
        prev.location?.longitude === nextLoc?.longitude &&
        prev.location?.recordedAt === nextLoc?.recordedAt &&
        prev.location?.accuracy === nextLoc?.accuracy &&
        prev.location?.speed === nextLoc?.speed
      ) {
        return prev;
      }
      return {
        ...prev,
        ...incoming,
        ...(nextLoc ? { location: nextLoc } : {}),
        ...(nextStatus ? { status: nextStatus } : {}),
        ...(typeof nextIsStale === "boolean" ? { isStale: nextIsStale } : {}),
        ...(nextDriver ? { driver: nextDriver } : {}),
      };
    });
  }, [
    orderId,
    propTrackingLat,
    propTrackingLng,
    propTrackingRecordedAt,
    propTrackingStatus,
    propTrackingIsStale,
    propTrackingDriverName,
    propTrackingDriverPhone,
  ]);

  /**
   * Fetch live tracking data from authenticated endpoint
   */
  const fetchTracking = useCallback(
    async (isManual = false) => {
      if (!orderId) return;
      if (
        !isManual &&
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      ) {
        return;
      }
      if (!isManual && isFetchingRef.current) return;

      if (isManual && trackingAbortRef.current) {
        trackingAbortRef.current.abort();
        trackingAbortRef.current = null;
      }

      const controller = new AbortController();
      trackingAbortRef.current = controller;
      const reqOrderId = orderId;
      isFetchingRef.current = true;
      if (isManual && isMountedRef.current) setIsRefreshing(true);

      try {
        const res = await fetch(`/api/orders/${encodeURIComponent(reqOrderId)}/tracking`, {
          signal: controller.signal,
        });
        const data = await res.json().catch(() => ({}));

        if (
          controller.signal.aborted ||
          !isMountedRef.current ||
          activeOrderIdRef.current !== reqOrderId
        ) {
          return;
        }

        if (res.ok && data.success) {
          setTracking(data);
          setFetchError("");
          if (typeof onStatusUpdateRef.current === "function" && data.status) {
            onStatusUpdateRef.current(data.status, data);
          }
        } else if (res.status === 401) {
          setFetchError("Please sign in to view live delivery tracking.");
        } else if (res.status === 404) {
          setFetchError("Order tracking not found or unauthorized.");
        } else {
          setFetchError(data.message || "Unable to fetch live delivery tracking.");
        }
      } catch (err) {
        if (err?.name === "AbortError") return;
        console.warn("Live tracking fetch failed:", err?.message);
        if (
          isManual &&
          isMountedRef.current &&
          activeOrderIdRef.current === reqOrderId &&
          !controller.signal.aborted
        ) {
          setFetchError("Network connection issue while refreshing tracking.");
        }
      } finally {
        if (trackingAbortRef.current === controller) {
          trackingAbortRef.current = null;
          isFetchingRef.current = false;
          if (isManual && isMountedRef.current) setIsRefreshing(false);
        }
      }
    },
    [orderId]
  );

  const currentStatus = tracking?.status || initialStatus;
  const isDelivered = currentStatus === "delivered";

  /**
   * Initial tracking fetch & visibility-aware polling
   */
  useEffect(() => {
    const isHidden = () =>
      typeof document !== "undefined" && document.visibilityState === "hidden";

    function stopPolling() {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    }

    function startPolling() {
      stopPolling();
      if (isDelivered || isHidden()) return;
      pollTimerRef.current = setInterval(() => {
        if (isHidden()) {
          stopPolling();
          return;
        }
        fetchTracking(false);
      }, TRACKING_POLL_INTERVAL_MS);
    }

    if (!isHidden() && !isDelivered) {
      fetchTracking(false);
      startPolling();
    }

    function handleVisibilityChange() {
      if (typeof document !== "undefined") {
        if (document.visibilityState === "visible") {
          if (!isDelivered) {
            fetchTracking(false);
            startPolling();
          }
        } else {
          stopPolling();
          if (trackingAbortRef.current) {
            trackingAbortRef.current.abort();
            trackingAbortRef.current = null;
            isFetchingRef.current = false;
            if (isMountedRef.current) setIsRefreshing(false);
          }
        }
      }
    }

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }

    return () => {
      stopPolling();
      if (trackingAbortRef.current) {
        trackingAbortRef.current.abort();
        trackingAbortRef.current = null;
        isFetchingRef.current = false;
      }
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      }
    };
  }, [fetchTracking, isDelivered]);

  // Staff device geolocation state
  const [deviceCoords, setDeviceCoords] = useState(null);

  // Auto-acquire staff device geolocation if in staff view, not in manager view, and origin is not explicitly transmitting
  useEffect(() => {
    if (!isStaffView || isManagerView || typeof window === "undefined" || !navigator.geolocation) return;

    let isCancelled = false;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!isCancelled && pos?.coords) {
          setDeviceCoords({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            heading: pos.coords.heading,
            speed: pos.coords.speed,
          });
        }
      },
      (err) => console.warn("Staff map device GPS prompt warning:", err?.message),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 }
    );

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (!isCancelled && pos?.coords) {
          setDeviceCoords({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            heading: pos.coords.heading,
            speed: pos.coords.speed,
          });
        }
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000 }
    );

    return () => {
      isCancelled = true;
      if (watchId !== null) {
        try {
          navigator.geolocation.clearWatch(watchId);
        } catch {}
      }
    };
  }, [isStaffView, isManagerView]);

  /**
   * Coordinate resolution
   */
  // Restaurant kitchen coordinates
  const restAddress = tracking?.restaurant?.address || restaurant?.address;
  let restLat = restAddress?.latitude;
  let restLng = restAddress?.longitude;

  // Customer destination doorstep coordinates
  const destObj = tracking?.destination || destination;
  const destLat = destObj?.latitude ?? destObj?.lat;
  const destLng = destObj?.longitude ?? destObj?.lng;
  const hasValidDestCoords = isValidCoordinate(destLat, destLng);

  // Customer live location coordinates
  const custLoc = tracking?.customerLocation || customerLocation;
  const custLat = custLoc?.latitude ?? custLoc?.lat;
  const custLng = custLoc?.longitude ?? custLoc?.lng;
  const hasValidCustomerCoords = isValidCoordinate(custLat, custLng);

  const effectiveDestLat = hasValidDestCoords ? destLat : (hasValidCustomerCoords ? custLat : null);
  const effectiveDestLng = hasValidDestCoords ? destLng : (hasValidCustomerCoords ? custLng : null);
  const hasEffectiveDest = isValidCoordinate(effectiveDestLat, effectiveDestLng);

  const hasValidRestaurantCoords = isValidCoordinate(restLat, restLng);

  // Driver location resolution:
  // Priority 1: live transmitter on this device (if current staff is rider)
  // Priority 2: tracking.location from backend polling
  // Priority 3: deliveryTracking from props
  // Priority 4: deviceCoords (if isStaffView and device GPS active)
  const rawDriverLat =
    origin?.latitude ??
    origin?.lat ??
    tracking?.location?.latitude ??
    deliveryTracking?.currentLocation?.latitude ??
    (isStaffView && !isManagerView ? deviceCoords?.latitude : null);

  const rawDriverLng =
    origin?.longitude ??
    origin?.lng ??
    tracking?.location?.longitude ??
    deliveryTracking?.currentLocation?.longitude ??
    (isStaffView && !isManagerView ? deviceCoords?.longitude : null);

  const hasRawDriverCoords = isValidCoordinate(rawDriverLat, rawDriverLng);

  // Keep driver coordinates strictly to actual reported driver GPS.
  // NEVER fall back to restaurant coordinates as driver location!
  let driverLat = hasRawDriverCoords ? rawDriverLat : null;
  let driverLng = hasRawDriverCoords ? rawDriverLng : null;

  const hasValidDriverCoords = isValidCoordinate(driverLat, driverLng);

  const renderPolyline = useCallback((latlngs, L, map) => {
    if (!map || mapInstanceRef.current !== map) return;
    if (routeLineRef.current) {
      try {
        map.removeLayer(routeLineRef.current);
      } catch {}
      routeLineRef.current = null;
    }
    routeLineRef.current = L.polyline(latlngs, {
      color: "#2563EB",
      weight: 5,
      opacity: 0.88,
      lineCap: "round",
      lineJoin: "round",
    }).addTo(map);
  }, []);

  /**
   * Initialize Leaflet Map Instance
   */
  useEffect(() => {
    if (!mapContainerRef.current || typeof window === "undefined") {
      return;
    }

    let isCancelled = false;
    let handleResize = null;
    const invalidateTimers = [];

    async function initLeaflet() {
      const L = (await import("leaflet")).default;
      if (isCancelled || !mapContainerRef.current) return;

      // Clean up any stale leaflet ID or instance
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch {}
        mapInstanceRef.current = null;
      }

      if (mapContainerRef.current._leaflet_id) {
        delete mapContainerRef.current._leaflet_id;
      }

      const initialCenter = [
        driverLat || effectiveDestLat || restLat || 12.97,
        driverLng || effectiveDestLng || restLng || 79.15,
      ];

      const map = L.map(mapContainerRef.current, {
        center: initialCenter,
        zoom: hasValidDriverCoords ? 15 : 14,
        zoomControl: false,
        attributionControl: true,
      });

      if (!isCompactMode) {
        zoomControlRef.current = L.control.zoom({ position: "bottomright" }).addTo(map);
      }

      // Base tile layer
      const styleConfig = MAP_STYLES.find((s) => s.id === activeStyle) || MAP_STYLES[0];
      baseLayerRef.current = L.tileLayer(styleConfig.base, {
        maxZoom: styleConfig.maxZoom,
        attribution: styleConfig.attribution || "",
        ...(styleConfig.subdomains ? { subdomains: styleConfig.subdomains } : {}),
      }).addTo(map);

      if (styleConfig.overlay) {
        overlayLayerRef.current = L.tileLayer(styleConfig.overlay, {
          maxZoom: styleConfig.maxZoom,
          ...(styleConfig.subdomains ? { subdomains: styleConfig.subdomains } : {}),
        }).addTo(map);
      }

      mapInstanceRef.current = map;
      setMapReady((c) => c + 1);

      handleResize = () => {
        if (!isCancelled && mapInstanceRef.current === map) {
          try {
            map.invalidateSize();
          } catch {}
        }
      };
      window.addEventListener("resize", handleResize);

      [100, 250, 450, 750, 1200].forEach((delay) => {
        const timerId = setTimeout(() => {
          if (!isCancelled && mapInstanceRef.current === map) {
            try {
              map.invalidateSize();
            } catch {}
          }
        }, delay);
        invalidateTimers.push(timerId);
      });
    }

    initLeaflet();

    return () => {
      isCancelled = true;
      invalidateTimers.forEach((timerId) => clearTimeout(timerId));
      if (typeof window !== "undefined" && handleResize) {
        window.removeEventListener("resize", handleResize);
      }
      if (zoomControlRef.current && mapInstanceRef.current) {
        try {
          mapInstanceRef.current.removeControl(zoomControlRef.current);
        } catch {}
      }
      zoomControlRef.current = null;
      driverMarkerRef.current = null;
      restaurantMarkerRef.current = null;
      destinationMarkerRef.current = null;
      customerMarkerRef.current = null;
      routeLineRef.current = null;
      customerAccuracyCircleRef.current = null;
      baseLayerRef.current = null;
      overlayLayerRef.current = null;
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch {}
        mapInstanceRef.current = null;
      }
    };
  }, [isFullscreen, orderId]);

  /**
   * Update Tile Layer when activeStyle changes
   */
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || typeof window === "undefined") return;

    let isCancelled = false;
    import("leaflet").then(({ default: L }) => {
      if (isCancelled || mapInstanceRef.current !== map) return;

      if (baseLayerRef.current) {
        try {
          map.removeLayer(baseLayerRef.current);
        } catch {}
        baseLayerRef.current = null;
      }
      if (overlayLayerRef.current) {
        try {
          map.removeLayer(overlayLayerRef.current);
        } catch {}
        overlayLayerRef.current = null;
      }

      const styleConfig = MAP_STYLES.find((s) => s.id === activeStyle) || MAP_STYLES[0];
      baseLayerRef.current = L.tileLayer(styleConfig.base, {
        maxZoom: styleConfig.maxZoom,
        attribution: styleConfig.attribution || "",
        ...(styleConfig.subdomains ? { subdomains: styleConfig.subdomains } : {}),
      }).addTo(map);

      if (styleConfig.overlay) {
        overlayLayerRef.current = L.tileLayer(styleConfig.overlay, {
          maxZoom: styleConfig.maxZoom,
          ...(styleConfig.subdomains ? { subdomains: styleConfig.subdomains } : {}),
        }).addTo(map);
      }
    });

    return () => {
      isCancelled = true;
    };
  }, [activeStyle, mapReady]);

  /**
   * Invalidate map size on fullscreen/compact toggle and sync zoom control
   */
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    let isCancelled = false;
    const timers = [0, 50, 150, 300, 600, 1000].map((delay) =>
      setTimeout(() => {
        if (!isCancelled && mapInstanceRef.current === map) {
          try {
            map.invalidateSize();
          } catch {}
        }
      }, delay)
    );

    if (isCompactMode && zoomControlRef.current) {
      try {
        map.removeControl(zoomControlRef.current);
      } catch {}
      zoomControlRef.current = null;
    } else if (!isCompactMode && !zoomControlRef.current) {
      import("leaflet").then(({ default: L }) => {
        if (isCancelled || mapInstanceRef.current !== map || zoomControlRef.current) return;
        zoomControlRef.current = L.control.zoom({ position: "bottomright" }).addTo(map);
      });
    }

    return () => {
      isCancelled = true;
      timers.forEach((timerId) => clearTimeout(timerId));
    };
  }, [isFullscreen, compact, isCompactMode, mapReady]);

  /**
   * Update Markers & Turn-by-Turn Road Route Polyline
   */
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || typeof window === "undefined") return;

    let isCancelled = false;
    let osrmController = null;

    import("leaflet").then(({ default: L }) => {
      if (isCancelled || mapInstanceRef.current !== map) return;

      const boundsPoints = [];

      // 1. Staff / Driver Marker (Scooter with pulse)
      if (hasValidDriverCoords) {
        const staffPos = [driverLat, driverLng];
        boundsPoints.push(staffPos);
        const driverName = tracking?.driver?.name || "Delivery Staff (You)";
        const speedKmh =
          typeof tracking?.location?.speed === "number" && tracking.location.speed > 0
            ? `${Math.round(tracking.location.speed * 3.6)} km/h`
            : "In Transit";
        const driverPopupHtml = `<div style="font-family:sans-serif;font-size:12px;padding:2px;"><strong>${escapeHtml(driverName)} (Live)</strong><br/><span style="color:#2563EB;font-weight:bold;">${escapeHtml(speedKmh)}</span></div>`;

        const staffIcon = L.divIcon({
          className: "delivery-staff-marker",
          html: `
            <div style="position:relative; width:46px; height:46px; display:flex; align-items:center; justify-content:center;">
              <span style="position:absolute; width:44px; height:44px; border-radius:50%; background:rgba(37,99,235,0.22); animation:ping 2.4s cubic-bezier(0,0,0.2,1) infinite;"></span>
              <div style="position:relative; width:34px; height:34px; border-radius:50%; background:linear-gradient(135deg, #2563EB, #1D4ED8); border:2.5px solid #FFFFFF; box-shadow:0 4px 12px rgba(37,99,235,0.45); display:flex; align-items:center; justify-content:center; color:#FFFFFF;">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="18.5" cy="17.5" r="3.5"/>
                  <circle cx="5.5" cy="17.5" r="3.5"/>
                  <circle cx="15" cy="5" r="1"/>
                  <path d="M12 17.5V14l-3-3 4-3 2 3h2"/>
                </svg>
              </div>
            </div>
          `,
          iconSize: [46, 46],
          iconAnchor: [23, 23],
        });

        if (!driverMarkerRef.current) {
          driverMarkerRef.current = L.marker(staffPos, { icon: staffIcon })
            .addTo(map)
            .bindPopup(driverPopupHtml);
        } else {
          driverMarkerRef.current.setIcon(staffIcon);
          driverMarkerRef.current.setLatLng(staffPos);
          driverMarkerRef.current.setPopupContent(driverPopupHtml);
        }
      } else {
        if (driverMarkerRef.current) {
          try {
            map.removeLayer(driverMarkerRef.current);
          } catch {}
          driverMarkerRef.current = null;
        }
      }

      // Check if doorstep destination pin and live customer GPS are virtually identical (< 35m)
      const isCustLiveSameAsDest =
        hasValidDestCoords &&
        hasValidCustomerCoords &&
        haversineDistance(destLat, destLng, custLat, custLng) < 0.035;

      // 2. Doorstep Destination Marker (House Pin)
      // Only render separate House Pin if live customer marker is not already placed at the exact same doorstep
      if (hasValidDestCoords && (!hasValidCustomerCoords || !isCustLiveSameAsDest)) {
        const destPos = [destLat, destLng];
        boundsPoints.push(destPos);
        const destPopupHtml = `<div style="font-family:sans-serif;font-size:12px;padding:2px;"><strong>Delivery Destination</strong><br/>${escapeHtml(destObj?.street || "Customer Doorstep")}<br/><span style="color:#666;">${escapeHtml(recipientName || destObj?.recipientName || "Customer")}</span></div>`;

        const destIcon = L.divIcon({
          className: "delivery-dest-marker",
          html: `
            <div style="position:relative; width:42px; height:50px; display:flex; flex-direction:column; align-items:center;">
              <div style="width:34px; height:34px; border-radius:50%; background:linear-gradient(135deg, #EF4444, #DC2626); border:2.5px solid #FFFFFF; box-shadow:0 4px 12px rgba(239,68,68,0.45); display:flex; align-items:center; justify-content:center; color:#FFFFFF; z-index:2;">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                  <polyline points="9 22 9 12 15 12 15 22"/>
                </svg>
              </div>
              <div style="width:0; height:0; border-left:6px solid transparent; border-right:6px solid transparent; border-top:10px solid #DC2626; margin-top:-2px; z-index:2; filter:drop-shadow(0 2px 3px rgba(0,0,0,0.25));"></div>
            </div>
          `,
          iconSize: [42, 50],
          iconAnchor: [21, 48],
        });

        if (!destinationMarkerRef.current) {
          destinationMarkerRef.current = L.marker(destPos, { icon: destIcon })
            .addTo(map)
            .bindPopup(destPopupHtml);
        } else {
          destinationMarkerRef.current.setIcon(destIcon);
          destinationMarkerRef.current.setLatLng(destPos);
          destinationMarkerRef.current.setPopupContent(destPopupHtml);
        }
      } else {
        if (destinationMarkerRef.current) {
          try {
            map.removeLayer(destinationMarkerRef.current);
          } catch {}
          destinationMarkerRef.current = null;
        }
      }

      // 3. Customer Live Shared Location Marker
      if (hasValidCustomerCoords) {
        // Offset customer pin slightly (by ~15m) if driver and customer pins are at the exact identical coordinates
        let effectiveCustLat = custLat;
        let effectiveCustLng = custLng;
        if (hasValidDriverCoords && haversineDistance(driverLat, driverLng, custLat, custLng) < 0.02) {
          effectiveCustLat += 0.00015;
          effectiveCustLng += 0.00012;
        }
        const custPos = [effectiveCustLat, effectiveCustLng];
        boundsPoints.push(custPos);

        const custMarkerHtml = isCustLiveSameAsDest
          ? `
            <div style="position:relative; width:46px; height:52px; display:flex; flex-direction:column; align-items:center;">
              <span style="position:absolute; top:2px; width:42px; height:42px; border-radius:50%; background:rgba(16,185,129,0.25); animation:ping 2.2s cubic-bezier(0,0,0.2,1) infinite;"></span>
              <div style="width:36px; height:36px; border-radius:50%; background:linear-gradient(135deg, #10B981, #059669); border:2.5px solid #FFFFFF; box-shadow:0 4px 12px rgba(16,185,129,0.45); display:flex; align-items:center; justify-content:center; color:#FFFFFF; z-index:2;">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="22" y1="12" x2="18" y2="12"/>
                  <line x1="6" y1="12" x2="2" y2="12"/>
                  <line x1="12" y1="6" x2="12" y2="2"/>
                  <line x1="12" y1="22" x2="12" y2="18"/>
                </svg>
              </div>
              <div style="width:0; height:0; border-left:6px solid transparent; border-right:6px solid transparent; border-top:10px solid #059669; margin-top:-2px; z-index:2; filter:drop-shadow(0 2px 3px rgba(0,0,0,0.25));"></div>
            </div>
          `
          : `
            <div style="position:relative; width:40px; height:40px; display:flex; align-items:center; justify-content:center;">
              <span style="position:absolute; width:40px; height:40px; border-radius:50%; background:rgba(139,92,246,0.25); animation:pulse 1.8s infinite;"></span>
              <div style="width:30px; height:30px; border-radius:50%; background:linear-gradient(135deg, #8B5CF6, #7C3AED); border:2.5px solid #FFFFFF; box-shadow:0 3px 10px rgba(139,92,246,0.45); display:flex; align-items:center; justify-content:center; color:#FFFFFF;">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="22" y1="12" x2="18" y2="12"/>
                  <line x1="6" y1="12" x2="2" y2="12"/>
                  <line x1="12" y1="6" x2="12" y2="2"/>
                  <line x1="12" y1="22" x2="12" y2="18"/>
                </svg>
              </div>
            </div>
          `;

        const custIcon = L.divIcon({
          className: "customer-live-marker",
          html: custMarkerHtml,
          iconSize: isCustLiveSameAsDest ? [46, 52] : [40, 40],
          iconAnchor: isCustLiveSameAsDest ? [23, 50] : [20, 20],
        });

        const popupText = isCustLiveSameAsDest
          ? `<div style="font-family:sans-serif;font-size:12px;padding:3px;"><strong>Verified Customer Doorstep 🎯</strong><br/>${escapeHtml(destObj?.street || "Doorstep Address")}<br/><span style="color:#10B981;font-weight:bold;">● Live Handshake Pin Confirmed</span></div>`
          : `<div style="font-family:sans-serif;font-size:12px;padding:3px;"><strong>Customer Live Doorstep GPS</strong><br/><span style="color:#8B5CF6;font-weight:bold;">Active Handshake Pin</span></div>`;

        if (!customerMarkerRef.current) {
          customerMarkerRef.current = L.marker(custPos, { icon: custIcon })
            .addTo(map)
            .bindPopup(popupText);
        } else {
          customerMarkerRef.current.setIcon(custIcon);
          customerMarkerRef.current.setLatLng(custPos);
          customerMarkerRef.current.setPopupContent(popupText);
        }

        if (custLoc?.accuracy && custLoc.accuracy > 0 && custLoc.accuracy < 250) {
          const circleColor = isCustLiveSameAsDest ? "#10B981" : "#8B5CF6";
          if (customerAccuracyCircleRef.current) {
            customerAccuracyCircleRef.current.setLatLng(custPos);
            customerAccuracyCircleRef.current.setRadius(custLoc.accuracy);
            customerAccuracyCircleRef.current.setStyle({
              color: circleColor,
              fillColor: circleColor,
            });
          } else {
            customerAccuracyCircleRef.current = L.circle(custPos, {
              radius: custLoc.accuracy,
              color: circleColor,
              fillColor: circleColor,
              fillOpacity: 0.12,
              weight: 1.5,
            }).addTo(map);
          }
        } else if (customerAccuracyCircleRef.current) {
          try {
            map.removeLayer(customerAccuracyCircleRef.current);
          } catch {}
          customerAccuracyCircleRef.current = null;
        }
      } else {
        if (customerMarkerRef.current) {
          try {
            map.removeLayer(customerMarkerRef.current);
          } catch {}
          customerMarkerRef.current = null;
        }
        if (customerAccuracyCircleRef.current) {
          try {
            map.removeLayer(customerAccuracyCircleRef.current);
          } catch {}
          customerAccuracyCircleRef.current = null;
        }
      }

      // 4. Restaurant Location Marker (Static Kitchen / Dispatch Gate)
      if (hasValidRestaurantCoords) {
        const restPos = [restLat, restLng];
        boundsPoints.push(restPos);
        const restName = tracking?.restaurant?.name || restaurant?.name || "Restaurant";
        const restPopupHtml = `<div style="font-family:sans-serif;font-size:12px;padding:2px;"><strong>${escapeHtml(restName)}</strong><br/><span style="color:#F97316;font-weight:600;">Restaurant Pickup Location</span></div>`;
        const restIcon = L.divIcon({
          className: "restaurant-kitchen-marker",
          html: `
            <div style="position:relative; width:44px; height:48px; display:flex; flex-direction:column; align-items:center;">
              <div style="width:34px; height:34px; border-radius:50%; background:#F97316; border:3px solid #FFFFFF; box-shadow:0 4px 12px rgba(249,115,22,0.45); display:flex; align-items:center; justify-content:center; color:#FFFFFF; font-size:16px;">
                🏪
              </div>
              <div style="width:0; height:0; border-left:6px solid transparent; border-right:6px solid transparent; border-top:10px solid #F97316; margin-top:-2px;"></div>
            </div>
          `,
          iconSize: [44, 48],
          iconAnchor: [22, 46],
        });

        if (!restaurantMarkerRef.current) {
          restaurantMarkerRef.current = L.marker(restPos, { icon: restIcon })
            .addTo(map)
            .bindPopup(restPopupHtml);
        } else {
          restaurantMarkerRef.current.setIcon(restIcon);
          restaurantMarkerRef.current.setLatLng(restPos);
          restaurantMarkerRef.current.setPopupContent(restPopupHtml);
        }
      } else {
        if (restaurantMarkerRef.current) {
          try {
            map.removeLayer(restaurantMarkerRef.current);
          } catch {}
          restaurantMarkerRef.current = null;
        }
      }

      // 5. Turn-by-Turn Road Route Polyline: Strictly from Delivery Staff to Customer Location
      // In every map (user, restaurant, staff), route MUST originate from delivery staff, never restaurant.
      if (hasValidDriverCoords && hasEffectiveDest) {
        const directDist = haversineDistance(driverLat, driverLng, effectiveDestLat, effectiveDestLng);
        const estMinutes = Math.max(1, Math.round((directDist / 22) * 60 + 2));
        setRouteStats({ distanceKm: directDist.toFixed(1), etaMins: estMinutes });

        // Immediate straight line fallback
        const fallbackLine = [
          [driverLat, driverLng],
          [effectiveDestLat, effectiveDestLng],
        ];
        renderPolyline(fallbackLine, L, map);

        // Query OSRM driving route for turn-by-turn road polyline
        const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${driverLng},${driverLat};${effectiveDestLng},${effectiveDestLat}?overview=full&geometries=geojson`;
        osrmController = new AbortController();
        const activeOsrmController = osrmController;

        fetch(osrmUrl, { signal: activeOsrmController.signal })
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (
              isCancelled ||
              activeOsrmController.signal.aborted ||
              !isMountedRef.current ||
              mapInstanceRef.current !== map
            ) {
              return;
            }
            if (data?.routes?.[0]?.geometry?.coordinates) {
              const roadCoords = data.routes[0].geometry.coordinates.map(([lng, lat]) => [lat, lng]);
              if (data.routes[0].distance) {
                const roadDist = data.routes[0].distance / 1000;
                const roadDuration = Math.round(data.routes[0].duration / 60);
                setRouteStats({
                  distanceKm: roadDist.toFixed(1),
                  etaMins: Math.max(1, roadDuration),
                });
              }
              renderPolyline(roadCoords, L, map);
            }
          })
          .catch((err) => {
            if (err?.name === "AbortError") return;
            // Keep fallbackLine
          });
      } else {
        if (routeLineRef.current) {
          try {
            map.removeLayer(routeLineRef.current);
          } catch {}
          routeLineRef.current = null;
        }
        setRouteStats({ distanceKm: null, etaMins: null });
      }

      // 6. Viewport fitting: Focus on delivery boy and destination
      const validPoints = boundsPoints.filter(
        (p) => Array.isArray(p) && p.length === 2 && !isNaN(p[0]) && !isNaN(p[1])
      );
      if (validPoints.length > 0) {
        const isVirtuallySame =
          validPoints.length > 1 &&
          Math.abs(validPoints[0][0] - validPoints[1][0]) < 0.0005 &&
          Math.abs(validPoints[0][1] - validPoints[1][1]) < 0.0005;

        if (isVirtuallySame || validPoints.length === 1) {
          map.setView(validPoints[0], 15);
        } else {
          try {
            map.fitBounds(L.latLngBounds(validPoints), {
              padding: isFullscreen ? [80, 80] : [50, 50],
              maxZoom: 16,
            });
          } catch {}
        }
      }
    });

    return () => {
      isCancelled = true;
      if (osrmController) {
        osrmController.abort();
      }
    };
  }, [
    driverLat,
    driverLng,
    hasValidDriverCoords,
    destLat,
    destLng,
    hasValidDestCoords,
    custLat,
    custLng,
    custLoc?.accuracy,
    hasValidCustomerCoords,
    effectiveDestLat,
    effectiveDestLng,
    hasEffectiveDest,
    restLat,
    restLng,
    hasValidRestaurantCoords,
    tracking?.driver?.name,
    tracking?.restaurant?.name,
    restaurant?.name,
    destObj?.street,
    destObj?.recipientName,
    recipientName,
    isFullscreen,
    mapReady,
    renderPolyline,
  ]);

  /**
   * Recenter Map
   */
  const handleRecenter = useCallback(() => {
    const map = mapInstanceRef.current;
    if (!map || typeof window === "undefined") return;

    const reqId = ++recenterReqRef.current;
    import("leaflet").then(({ default: L }) => {
      if (
        !isMountedRef.current ||
        recenterReqRef.current !== reqId ||
        mapInstanceRef.current !== map
      ) {
        return;
      }
      const points = [];
      if (hasValidDriverCoords) points.push([driverLat, driverLng]);
      if (hasEffectiveDest) points.push([effectiveDestLat, effectiveDestLng]);

      if (points.length === 0) return;

      const isVirtuallyIdentical =
        points.length > 1 &&
        Math.abs(points[0][0] - points[1][0]) < 0.0005 &&
        Math.abs(points[0][1] - points[1][1]) < 0.0005;

      try {
        if (isVirtuallyIdentical || points.length === 1) {
          map.setView(points[0], 15);
        } else {
          map.fitBounds(L.latLngBounds(points), {
            padding: isFullscreen ? [80, 80] : [50, 50],
            maxZoom: 16,
          });
        }
      } catch {}
    });
  }, [hasValidDriverCoords, driverLat, driverLng, hasEffectiveDest, effectiveDestLat, effectiveDestLng, isFullscreen]);

  // Auto-recenter whenever fullscreen state toggles or map is freshly initialized
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const timer = setTimeout(() => {
      handleRecenter();
    }, 180);
    return () => {
      clearTimeout(timer);
      recenterReqRef.current += 1;
    };
  }, [isFullscreen, handleRecenter, mapReady]);

  // Terminal state
  if (currentStatus === "delivered" && !isFullscreen) {
    return (
      <div className="bg-[var(--bg-card)] border border-emerald-500/30 rounded-3xl p-5 sm:p-6 shadow-sm flex items-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0 border border-emerald-500/30">
          <CheckCircle2 size={24} />
        </div>
        <div className="space-y-1">
          <span className="inline-block text-[11px] font-extrabold uppercase tracking-wider bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
            Order Delivered
          </span>
          <h4 className="text-base font-bold text-[var(--text-main)]">
            Handed Over Successfully at Doorstep
          </h4>
          <p className="text-xs text-[var(--text-muted)]">
            Live delivery tracking session completed for order #{orderId}.
          </p>
        </div>
      </div>
    );
  }

  const isStale = Boolean(tracking?.isStale);
  const driver = tracking?.driver;
  const lastRecordedAt = tracking?.location?.recordedAt || tracking?.lastUpdatedAt;

  return (
    <div
      className={`w-full transition-all ${
        isFullscreen
          ? "fixed inset-0 z-[99999] w-screen h-screen flex flex-col bg-white dark:bg-stone-950"
          : compact
          ? "h-full w-full relative overflow-hidden"
          : "bg-[var(--bg-card)] border border-[var(--border-color)] shadow-md rounded-3xl overflow-hidden"
      }`}
    >
      {/* ── TOP HEADER BAR ────────────────────────────────────────────── */}
      {!isCompactMode && (
        <div className={`p-3 sm:px-5 border-b border-[var(--border-color)] ${isFullscreen ? "bg-white dark:bg-stone-900 shadow-xs" : "bg-[var(--bg-sub)]/50"} shrink-0`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Left Block: Icon + Tracking Status & Order ID */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-500/20 relative">
                <Truck size={18} className="animate-pulse" />
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-500 rounded-full animate-ping" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  <span className="text-[11px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400 shrink-0">
                    {currentStatus === "out_for_delivery" ? "Live Delivery in Transit" : "Live Route to Doorstep"}
                  </span>
                  <span className="text-[var(--text-muted)] text-xs shrink-0">•</span>
                  <span
                    className="font-bold text-xs sm:text-sm text-[var(--text-main)] truncate max-w-[160px] sm:max-w-[220px]"
                    title={`Order #${orderId}`}
                  >
                    Order #{orderId}
                  </span>
                </div>

                {/* Status Badge & Timestamp */}
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold border ${
                      isStale
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30"
                        : hasValidDriverCoords
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                        : "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/30 animate-pulse"
                    }`}
                  >
                    {isStale
                      ? "⚠️ GPS Signal Stale"
                      : hasValidDriverCoords
                      ? "● Live GPS Connected"
                      : currentStatus === "out_for_delivery"
                      ? "📡 Awaiting Delivery Staff Live GPS"
                      : "⏳ Ready for Driver Dispatch"}
                  </span>

                  {lastRecordedAt && (
                    <span className="text-[10px] sm:text-[11px] text-[var(--text-muted)] font-mono">
                      {formatRelativeTime(lastRecordedAt)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Right Block: External Maps App Link + Action Buttons */}
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center flex-wrap">
              {hasEffectiveDest && (() => {
                const effectiveOriginLat = driverLat ?? deviceCoords?.latitude;
                const effectiveOriginLng = driverLng ?? deviceCoords?.longitude;
                const originLabel = "Delivery Staff Location";
                const destLabel = recipientName || destObj?.street || "Customer Destination";

                const mapplsNavUrl = isValidCoordinate(effectiveOriginLat, effectiveOriginLng)
                  ? buildMapplsDirectionUrl({
                      startLat: effectiveOriginLat,
                      startLng: effectiveOriginLng,
                      startLabel: originLabel,
                      destLat: effectiveDestLat,
                      destLng: effectiveDestLng,
                      destLabel: destLabel,
                      mode: "driving",
                    })
                  : `https://www.mappls.com/search?q=${encodeURIComponent(destLabel)}&lat=${effectiveDestLat}&lng=${effectiveDestLng}`;

                const handleMapplsClick = (e) => {
                  if (mapplsNavUrl && isValidCoordinate(effectiveOriginLat, effectiveOriginLng)) return;

                  if (!isManagerView && typeof window !== "undefined" && navigator.geolocation) {
                    e.preventDefault();
                    const openSafeUrl = (targetUrl) => {
                      if (!isMountedRef.current || !targetUrl) return;
                      const opened = window.open(targetUrl, "_blank", "noopener,noreferrer");
                      if (!opened) {
                        window.location.href = targetUrl;
                      }
                    };
                    navigator.geolocation.getCurrentPosition(
                      (pos) => {
                        if (!isMountedRef.current) return;
                        const sLat = pos.coords.latitude;
                        const sLng = pos.coords.longitude;
                        setDeviceCoords({
                          latitude: sLat,
                          longitude: sLng,
                          accuracy: pos.coords.accuracy,
                        });
                        const freshUrl = buildMapplsDirectionUrl({
                          startLat: sLat,
                          startLng: sLng,
                          startLabel: "Staff Location",
                          destLat: effectiveDestLat,
                          destLng: effectiveDestLng,
                          destLabel: destLabel,
                          mode: "driving",
                        });
                        openSafeUrl(freshUrl || mapplsNavUrl);
                      },
                      () => {
                        openSafeUrl(mapplsNavUrl);
                      },
                      { enableHighAccuracy: true, timeout: 4000, maximumAge: 10000 }
                    );
                  }
                };

                return (
                  <a
                    href={mapplsNavUrl}
                    onClick={handleMapplsClick}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-8.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition cursor-pointer text-xs font-bold flex items-center gap-1.5 shadow-xs"
                    title="Open turn-by-turn voice driving directions directly in Mappls app"
                  >
                    <Navigation size={13} />
                    <span>Mappls Navigation</span>
                    <ExternalLink size={10} />
                  </a>
                );
              })()}

              <button
                type="button"
                onClick={() => {
                  fetchTracking(true);
                  if (mapInstanceRef.current) {
                    try {
                      mapInstanceRef.current.invalidateSize({ animate: false });
                      if (baseLayerRef.current) baseLayerRef.current.redraw();
                      handleRecenter();
                    } catch {}
                  }
                }}
                disabled={isRefreshing}
                className="h-8.5 px-2.5 rounded-lg bg-[var(--bg-card)] hover:bg-[var(--border-color)]/50 text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer border border-[var(--border-color)] disabled:opacity-50 flex items-center justify-center gap-1.5 text-xs font-semibold"
                title="Refresh live position and redraw map"
              >
                <RefreshCw size={13} className={isRefreshing ? "animate-spin" : ""} />
                <span className="hidden sm:inline">Refresh</span>
              </button>

              {/* Fullscreen 100% Screen Toggle */}
              <button
                type="button"
                onClick={() => setIsFullscreen(!isFullscreen)}
                className={`h-8.5 px-2.5 rounded-lg transition cursor-pointer border flex items-center gap-1.5 text-xs font-bold ${
                  isFullscreen
                    ? "bg-rose-600 hover:bg-rose-700 text-white border-rose-500"
                    : "bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-500 shadow-xs"
                }`}
                title={isFullscreen ? "Exit Fullscreen (or press Esc)" : "Take 100% full width and height of the screen"}
              >
                {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                <span>{isFullscreen ? "Exit Fullscreen" : "Fullscreen View"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── CUSTOMER STATUS BAR ─────────────────────────────────────── */}
      {!isCompactMode && (
        <div className="bg-[var(--bg-sub)]/90 border-b border-[var(--border-color)] px-3.5 py-2 sm:px-4 flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 text-xs">
            <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${hasValidCustomerCoords ? "bg-emerald-500 animate-pulse" : "bg-blue-500"}`} />
            {hasValidCustomerCoords ? (
              <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 flex-wrap">
                <span>● Customer Live Doorstep GPS Verified</span>
                {custLoc?.accuracy && (
                  <span className="text-[10px] text-[var(--text-muted)] font-normal font-mono">
                    (±{Math.round(custLoc.accuracy)}m accuracy)
                  </span>
                )}
              </span>
            ) : hasValidDestCoords ? (
              <span className="text-[var(--text-muted)]">
                Doorstep Pin geocoded ({Number(destLat).toFixed(4)}, {Number(destLng).toFixed(4)})
              </span>
            ) : (
              <span className="text-[var(--text-muted)]">
                Doorstep pin pending
              </span>
            )}
          </div>

          {hasEffectiveDest && (
            <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20 shrink-0">
              {Number(effectiveDestLat).toFixed(5)}, {Number(effectiveDestLng).toFixed(5)}
            </span>
          )}
        </div>
      )}

      {/* ── STALE WARNING BANNER ──────────────────────────────────────── */}
      {!isCompactMode && isStale && (
        <div className="bg-amber-500/10 border-b border-amber-500/30 p-2.5 sm:px-4 flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300 shrink-0">
          <AlertTriangle size={14} className="shrink-0 text-amber-500" />
          <span>
            <strong>Signal Stale:</strong> Delivery location has not updated in over 3 minutes.
          </span>
        </div>
      )}

      {/* ── FETCH ERROR BANNER ────────────────────────────────────────── */}
      {!isCompactMode && fetchError && (
        <div className="bg-rose-500/10 border-b border-rose-500/30 p-2.5 sm:px-4 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300 shrink-0">
          <AlertTriangle size={14} className="shrink-0 text-rose-500" />
          <span>{fetchError}</span>
        </div>
      )}

      {/* ── INTERACTIVE LEAFLET MAP CANVAS CONTAINER ─────────────────── */}
      <div
        className={`relative w-full overflow-hidden bg-stone-100 dark:bg-stone-900 ${
          isFullscreen
            ? "flex-1 min-h-0 w-full h-full"
            : isCompactMode
            ? "h-[220px] [&_.leaflet-control-zoom]:!hidden [&_.leaflet-control-attribution]:!hidden"
            : "min-h-[500px]"
        }`}
      >
        <div
          key={`canvas-${orderId || "preview"}-${isFullscreen ? "fs" : "compact"}`}
          id={`mappls-live-delivery-map-canvas-${orderId || "preview"}-${isFullscreen ? "fs" : "compact"}`}
          ref={mapContainerRef}
          className={`w-full z-10 ${
            isFullscreen
              ? "absolute inset-0 w-full h-full"
              : isCompactMode
              ? "h-[220px] w-full"
              : "h-[500px] sm:h-[600px]"
          }`}
          style={
            isFullscreen
              ? { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, width: "100%", height: "100%" }
              : { height: isCompactMode ? "220px" : undefined, minHeight: isCompactMode ? "220px" : "460px", width: "100%" }
          }
        />

        {/* Floating Controls: When compact, render clean stacked buttons at bottom right */}
        {isCompactMode ? (
          <div className="absolute bottom-3 right-3 z-[1001] flex flex-col gap-2">
            {/* Target / Recenter Button */}
            <button
              type="button"
              onClick={handleRecenter}
              className="w-9 h-9 rounded-xl bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200/90 dark:border-white/15 shadow-md flex items-center justify-center transition cursor-pointer"
              title="Recenter Map View"
            >
              <Crosshair size={17} />
            </button>

            {/* Layer Switcher Button */}
            <button
              type="button"
              onClick={() => setStyleMenuOpen(!styleMenuOpen)}
              className="w-9 h-9 rounded-xl bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200/90 dark:border-white/15 shadow-md flex items-center justify-center transition cursor-pointer"
              title="Change Map Style"
            >
              <Layers size={17} />
            </button>

            {/* Enlarge / Fullscreen Button */}
            <button
              type="button"
              onClick={() => setIsFullscreen(true)}
              className="w-9 h-9 rounded-xl bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200/90 dark:border-white/15 shadow-md flex items-center justify-center transition cursor-pointer"
              title="Enlarge Map View"
            >
              <Maximize2 size={17} />
            </button>

            {/* Layer Switcher Popover anchored to stack bottom to avoid clipping inside 220px map */}
            {styleMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={(e) => {
                    e.stopPropagation();
                    setStyleMenuOpen(false);
                  }}
                />
                <div className="absolute right-11 bottom-0 w-44 max-h-[196px] overflow-y-auto rounded-xl bg-white/95 dark:bg-stone-900/95 backdrop-blur-md border border-stone-200 dark:border-white/15 p-1.5 shadow-xl z-50">
                  <div className="px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-stone-500 dark:text-stone-400 border-b border-stone-200/80 dark:border-white/10 mb-1">
                    Map Style
                  </div>
                  {MAP_STYLES.map((style) => (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => {
                        setActiveStyle(style.id);
                        setStyleMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-2 py-1 rounded-lg text-xs font-semibold transition text-left cursor-pointer ${
                        activeStyle === style.id
                          ? "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 font-bold"
                          : "text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/5"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-sm shrink-0">{style.icon}</span>
                        <span className="truncate">{style.name}</span>
                      </div>
                      {activeStyle === style.id && <Check size={12} className="text-blue-600 dark:text-blue-400 shrink-0" />}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="absolute top-3 right-3 z-30 flex flex-col gap-2">
            {/* Layer Switcher Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setStyleMenuOpen(!styleMenuOpen)}
                className="h-9 px-3 rounded-xl bg-white/95 dark:bg-stone-900/90 hover:bg-stone-50 dark:hover:bg-stone-900 text-stone-800 dark:text-white border border-stone-200/90 dark:border-white/20 shadow-xl flex items-center gap-1.5 text-xs font-bold transition cursor-pointer backdrop-blur-xs"
                title="Change Map Style"
              >
                <Layers size={14} className="text-blue-600 dark:text-blue-400" />
                <span>Layers</span>
                <ChevronDown size={12} className="text-stone-500 dark:text-stone-400" />
              </button>

              {/* Layer Switcher Popover */}
              {styleMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={(e) => {
                      e.stopPropagation();
                      setStyleMenuOpen(false);
                    }}
                  />
                  <div className="absolute right-0 top-full mt-2 w-56 rounded-2xl bg-white/95 dark:bg-stone-900/95 backdrop-blur-md border border-stone-200/90 dark:border-white/15 p-2 shadow-2xl z-50">
                    <div className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-stone-500 dark:text-stone-400 border-b border-stone-200/80 dark:border-white/10 mb-1">
                      Map Style
                    </div>
                    {MAP_STYLES.map((style) => (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => {
                          setActiveStyle(style.id);
                          setStyleMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-bold transition text-left cursor-pointer ${
                          activeStyle === style.id
                            ? "bg-blue-50 dark:bg-blue-600/20 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-500/30"
                            : "text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/5"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="text-base">{style.icon}</span>
                          <div>
                            <div className="leading-tight">{style.name}</div>
                            <div className="text-[10px] text-stone-500 dark:text-stone-400 font-normal">{style.subtext}</div>
                          </div>
                        </div>
                        {activeStyle === style.id && <Check size={13} className="text-blue-600 dark:text-blue-400" />}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Recenter Button */}
            <button
              type="button"
              onClick={handleRecenter}
              className="w-9 h-9 rounded-xl bg-white/95 dark:bg-stone-900/90 hover:bg-stone-50 dark:hover:bg-stone-900 text-stone-800 dark:text-white border border-stone-200/90 dark:border-white/20 shadow-xl flex items-center justify-center transition cursor-pointer backdrop-blur-xs self-end"
              title="Recenter Map View"
            >
              <Crosshair size={15} className="text-emerald-600 dark:text-emerald-400" />
            </button>
          </div>
        )}

        {/* Floating Route Distance & ETA Speech Bubble in compact mode (matches design) */}
        {isCompactMode ? (
          (routeStats.etaMins || routeStats.distanceKm) && (
            <div className="absolute top-[35%] left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none">
              <div className="relative bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-white/15 shadow-md rounded-xl px-3 py-1.5 text-center min-w-[76px]">
                <div className="text-[11px] font-bold text-blue-600 dark:text-blue-400 leading-tight flex items-center justify-center gap-1">
                  <span>✦</span>
                  <span>{routeStats.etaMins ? `${routeStats.etaMins} min` : "Live ETA"}</span>
                </div>
                {routeStats.distanceKm && (
                  <div className="text-[11px] font-extrabold text-stone-900 dark:text-white leading-tight mt-0.5">
                    {routeStats.distanceKm} km
                  </div>
                )}
                {/* Downward pointer arrow */}
                <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-white dark:bg-stone-900 border-b border-r border-stone-200/90 dark:border-white/15 rotate-45" />
              </div>
            </div>
          )
        ) : (
          hasValidDriverCoords && hasEffectiveDest && routeStats.distanceKm && (
            <div className="absolute top-3 left-3 z-30 pointer-events-none">
              <div className="px-3.5 py-2 rounded-full bg-white/95 dark:bg-stone-900/95 backdrop-blur-md border border-blue-500/30 dark:border-blue-500/40 shadow-2xl flex items-center gap-2 text-xs font-bold text-stone-900 dark:text-white">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-ping" />
                <span>🛵 {routeStats.distanceKm ? `${routeStats.distanceKm} km route` : "En route"}</span>
                {routeStats.etaMins && (
                  <>
                    <span className="text-stone-400 dark:text-stone-500">•</span>
                    <span className="text-emerald-600 dark:text-emerald-400">~{routeStats.etaMins} mins ETA</span>
                  </>
                )}
              </div>
            </div>
          )
        )}

        {/* Floating Campus / Destination Hint Pill at bottom-left (Customer view only) */}
        {!isCompactMode && !isStaffView && (
          <div className="absolute bottom-3 left-3 bg-white/95 dark:bg-stone-900/95 border border-stone-200/90 dark:border-white/20 rounded-xl px-3 py-2 shadow-2xl backdrop-blur-md flex items-center gap-2.5 z-20 max-w-sm">
            <MapPin size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div className="text-[11px] text-stone-700 dark:text-stone-200 leading-tight">
              <span className="font-bold text-stone-900 dark:text-white block">
                {destObj?.street ? destObj.street.slice(0, 36) : "Customer Destination"}
              </span>
              <span className="text-stone-500 dark:text-stone-400 text-[10px]">
                Tap "Mappls Navigation" to launch live voice turn-by-turn guidance
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ── DRIVER & DESTINATION TELEMETRY FOOTER ───────────────────────── */}
      {!isCompactMode && (
        <div className={`p-3 sm:p-3.5 space-y-2 shrink-0 border-t border-[var(--border-color)] ${isFullscreen ? "bg-white dark:bg-stone-900 shadow-md" : "bg-[var(--bg-sub)]/30"}`}>
          {!isStaffView ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
              {/* Driver Information Card */}
              <div className="bg-[var(--bg-card)] p-3.5 sm:p-4 rounded-xl border border-[var(--border-color)] flex items-center justify-between gap-3 shadow-2xs h-full">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 font-bold text-base border border-blue-500/15">
                    🛵
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider block">
                      Delivery Partner
                    </span>
                    <p
                      className="text-xs sm:text-sm font-bold text-[var(--text-main)] truncate"
                      title={driver?.name || "Assigned Driver"}
                    >
                      {driver?.name || "Active Delivery Staff"}
                    </p>
                    {typeof tracking?.location?.speed === "number" && tracking.location.speed > 0 ? (
                      <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium flex items-center gap-1 mt-0.5">
                        <Gauge size={11} />
                        <span>In Motion ({Math.round(tracking.location.speed * 3.6)} km/h)</span>
                      </span>
                    ) : (
                      <span className="text-[10px] text-[var(--text-muted)] block mt-0.5">
                        Active Delivery Transit
                      </span>
                    )}
                  </div>
                </div>

                {driver?.phone && (
                  <a
                    href={`tel:${driver.phone}`}
                    className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold transition shrink-0 border border-emerald-500/20"
                    title={`Call driver: ${driver.phone}`}
                  >
                    <Phone size={13} />
                    <span>Call Driver</span>
                  </a>
                )}
              </div>

              {/* Destination Notice Card */}
              {(() => {
                const streetText = destObj?.street || "Customer Address";
                const cityPinText = destObj?.city ? `${destObj.city}${destObj.pincode ? ` - ${destObj.pincode}` : ""}` : "Destination on file";
                const fullAddress = [destObj?.street, destObj?.city, destObj?.pincode].filter(Boolean).join(", ") || "Customer Address";

                return (
                  <div className="bg-[var(--bg-card)] p-3.5 sm:p-4 rounded-xl border border-[var(--border-color)] flex items-start gap-3 shadow-2xs h-full">
                    <div className="w-10 h-10 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5 border border-emerald-500/15">
                      <MapPin size={18} />
                    </div>
                    <div className="min-w-0 flex-1 text-xs">
                      <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider block">
                        Delivering To
                      </span>
                      <p
                        className="font-bold text-xs sm:text-sm text-[var(--text-main)] line-clamp-1 break-words"
                        title={fullAddress}
                      >
                        {streetText}
                      </p>
                      <p
                        className="text-[11px] text-[var(--text-muted)] line-clamp-1 break-words mt-0.5"
                        title={fullAddress}
                      >
                        {cityPinText}
                      </p>
                      {hasValidDestCoords ? (
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1 flex items-center gap-1">
                          <CheckCircle2 size={11} className="shrink-0" />
                          <span>Doorstep GPS Pin Set ({Number(destLat).toFixed(4)}, {Number(destLng).toFixed(4)})</span>
                        </div>
                      ) : (
                        <div className="text-[10px] text-[var(--text-muted)] mt-1 flex items-center gap-1">
                          <Info size={11} className="shrink-0 text-stone-400" />
                          <span>Destination pin pending</span>
                        </div>
                      )}

                      {(destObj?.recipientPhone || destObj?.phone) && (
                        <div className="mt-1.5 pt-1.5 border-t border-[var(--border-color)]/60 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--brand-accent)] flex-wrap">
                          <span>Recipient: {recipientName || destObj.recipientName || destObj.fullName || "Customer"}</span>
                          <span>•</span>
                          <a
                            href={`tel:${destObj.recipientPhone || destObj.phone}`}
                            className="hover:underline flex items-center gap-1 font-mono"
                          >
                            <Phone size={10} />
                            <span>{destObj.recipientPhone || destObj.phone}</span>
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : (
            /* Staff View: Clean telemetry row without repetitive customer/driver cards */
            <div className="flex items-center justify-between gap-3 flex-wrap bg-[var(--bg-card)] p-2.5 sm:p-3 rounded-xl border border-[var(--border-color)] text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                {typeof tracking?.location?.speed === "number" && tracking.location.speed > 0 ? (
                  <span className="font-bold text-blue-600 dark:text-blue-400 bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 rounded-lg flex items-center gap-1">
                    <Gauge size={12} />
                    <span>In Motion ({Math.round(tracking.location.speed * 3.6)} km/h)</span>
                  </span>
                ) : (
                  <span className="font-semibold text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-white/10 px-2 py-0.5 rounded-lg flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span>Vehicle Ready</span>
                  </span>
                )}

                {hasValidDestCoords && (
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-lg flex items-center gap-1">
                    <CheckCircle2 size={11} />
                    <span>Doorstep GPS Active</span>
                  </span>
                )}
              </div>

              {routeStats.distanceKm && (
                <span className="font-bold text-stone-700 dark:text-stone-200">
                  Route: {routeStats.distanceKm} km {routeStats.etaMins ? `(~${routeStats.etaMins} mins ETA)` : ""}
                </span>
              )}
            </div>
          )}

          {/* Real GPS Telemetry Chips */}
          <div className="flex items-center gap-2 flex-wrap text-xs pt-2 border-t border-[var(--border-color)]/60">
            {hasValidDriverCoords && (
              <span className="font-mono text-[11px] text-[var(--text-muted)] bg-[var(--bg-card)] px-2.5 py-1 rounded-lg border border-[var(--border-color)]">
                📍 Driver: {Number(driverLat).toFixed(5)}, {Number(driverLng).toFixed(5)}
              </span>
            )}

            {typeof tracking?.location?.accuracy === "number" && (
              <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-lg">
                🎯 ±{Math.round(tracking.location.accuracy)}m accuracy
              </span>
            )}

            <span className="text-[11px] text-blue-600 dark:text-blue-400 ml-auto font-semibold flex items-center gap-1 font-mono">
              🛵 Rider: {driver?.name || tracking?.assignedDeliveryStaff?.name || "Delivery Staff"}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
