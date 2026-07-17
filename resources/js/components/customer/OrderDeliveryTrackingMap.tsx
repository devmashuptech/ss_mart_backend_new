import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { loadGoogleMaps } from '@/lib/google-maps-loader';
import { buildEtaLabel, fetchDrivingRoute } from '@/lib/google-directions';
import {
    computeBearing,
    distanceMeters,
    loadOrderTrackingMarkerIcons,
    TRACKING_MAP_COLORS,
} from '@/lib/order-tracking-map-markers';
import { Loader2, MapPin, Navigation, Radio } from 'lucide-react';
import DeliveryPartnerCard, { type DeliveryPartnerInfo } from '@/components/customer/DeliveryPartnerCard';

type TrackingPayload = {
    order_id: number;
    order_no: string;
    status: string;
    status_label: string;
    assignment_status?: string | null;
    route_mode?: string | null;
    show_eta?: boolean;
    multiple_orders_message?: string | null;
    rider_nearby?: boolean;
    nearby_radius_meters?: number;
    delivery_partner?: DeliveryPartnerInfo | null;
    store: {
        lat: number | null;
        lng: number | null;
        name: string;
        address: string;
    };
    destination: {
        lat: number | null;
        lng: number | null;
        address: string;
    };
    rider: {
        lat: number;
        lng: number;
        updated_at?: string | null;
    } | null;
};

type Props = {
    orderId: number;
    orderStatus: string;
    fulfillmentType?: string;
    customDeliveryChargeMode?: boolean;
    apiKey: string;
};

const TRACKABLE = new Set([
    'NEW',
    'CONFIRMED',
    'PROCESSING',
    'RIDER_ASSIGNED',
    'ORDER_PICKED_UP',
    'OUT_FOR_DELIVERY',
]);

const POLL_MS = 5000;
const ANIMATION_MS = 5000;

function lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
}

function normalizeRouteMode(routeMode?: string | null): string {
    if (!routeMode || routeMode === 'planned') return 'planned';
    if (routeMode === 'live') return 'live_delivery';
    return routeMode;
}

function isLiveRouteMode(routeMode: string): boolean {
    return routeMode === 'live_pickup' || routeMode === 'live_delivery' || routeMode === 'at_store';
}

function buildRouteWaypoints(data: TrackingPayload): google.maps.LatLngLiteral[] {
    const store =
        data.store.lat != null && data.store.lng != null
            ? { lat: data.store.lat, lng: data.store.lng }
            : null;
    const destination =
        data.destination.lat != null && data.destination.lng != null
            ? { lat: data.destination.lat, lng: data.destination.lng }
            : null;
    const rider = data.rider ? { lat: data.rider.lat, lng: data.rider.lng } : null;
    const routeMode = normalizeRouteMode(data.route_mode);

    switch (routeMode) {
        case 'live_pickup':
            if (rider && store && destination) return [rider, store, destination];
            if (store && destination) return [store, destination];
            return [];
        case 'at_store':
            return store && destination ? [store, destination] : [];
        case 'live_delivery':
            if (rider && destination) return [rider, destination];
            if (store && destination) return [store, destination];
            return [];
        default:
            return store && destination ? [store, destination] : [];
    }
}

export default function OrderDeliveryTrackingMap({
    orderId,
    orderStatus,
    fulfillmentType = 'courier',
    customDeliveryChargeMode = false,
    apiKey,
}: Props) {
    const mapRef = useRef<HTMLDivElement | null>(null);
    const mapInstanceRef = useRef<google.maps.Map | null>(null);
    const directionsServiceRef = useRef<google.maps.DirectionsService | null>(null);
    const storeMarkerRef = useRef<google.maps.Marker | null>(null);
    const destinationMarkerRef = useRef<google.maps.Marker | null>(null);
    const riderMarkerRef = useRef<google.maps.Marker | null>(null);
    const nearbyCircleRef = useRef<google.maps.Circle | null>(null);
    const routePolylineRef = useRef<google.maps.Polyline | null>(null);
    const markerIconsRef = useRef<Awaited<ReturnType<typeof loadOrderTrackingMarkerIcons>> | null>(null);
    const riderDisplayRef = useRef<{ lat: number; lng: number } | null>(null);
    const previousRiderRef = useRef<google.maps.LatLngLiteral | null>(null);
    const riderBearingRef = useRef(0);
    const lastRouteKeyRef = useRef<string | null>(null);
    const animationFrameRef = useRef<number | null>(null);
    const animationStartRef = useRef<number | null>(null);
    const animationFromRef = useRef<{ lat: number; lng: number } | null>(null);

    const [loading, setLoading] = useState(true);
    const [routeLoading, setRouteLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [tracking, setTracking] = useState<TrackingPayload | null>(null);
    const [statusMessage, setStatusMessage] = useState<string | null>(null);
    const [deliveryOtp, setDeliveryOtp] = useState<string | null>(null);
    const [etaLabel, setEtaLabel] = useState('');
    const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);

    const isTrackable =
        customDeliveryChargeMode &&
        fulfillmentType === 'rider' &&
        TRACKABLE.has(orderStatus);

    const stopAnimation = () => {
        if (animationFrameRef.current != null) {
            cancelAnimationFrame(animationFrameRef.current);
            animationFrameRef.current = null;
        }
    };

    const updateRiderBearing = (position: google.maps.LatLngLiteral) => {
        const previous = previousRiderRef.current;
        if (!previous) {
            previousRiderRef.current = position;
            return;
        }

        if (distanceMeters(previous, position) < 3) return;

        riderBearingRef.current = computeBearing(previous, position);
        previousRiderRef.current = position;
        riderMarkerRef.current?.setRotation(riderBearingRef.current);
    };

    const setRiderPosition = useCallback((lat: number, lng: number, animate: boolean) => {
        const marker = riderMarkerRef.current;
        if (!marker) return;

        const next = { lat, lng };

        if (!animate || riderDisplayRef.current == null) {
            stopAnimation();
            riderDisplayRef.current = next;
            marker.setPosition(next);
            updateRiderBearing(next);
            return;
        }

        const from = riderDisplayRef.current;
        if (from.lat === lat && from.lng === lng) return;

        stopAnimation();
        animationFromRef.current = from;
        animationStartRef.current = performance.now();
        const segmentBearing = computeBearing(from, next);
        const startBearing = riderBearingRef.current;

        const step = (now: number) => {
            const start = animationStartRef.current ?? now;
            const progress = Math.min(1, (now - start) / ANIMATION_MS);
            const fromPos = animationFromRef.current ?? from;
            const displayLat = lerp(fromPos.lat, lat, progress);
            const displayLng = lerp(fromPos.lng, lng, progress);
            riderDisplayRef.current = { lat: displayLat, lng: displayLng };
            marker.setPosition({ lat: displayLat, lng: displayLng });

            let delta = ((segmentBearing - startBearing + 540) % 360) - 180;
            marker.setRotation((startBearing + delta * progress + 360) % 360);

            if (progress < 1) {
                animationFrameRef.current = requestAnimationFrame(step);
            } else {
                riderDisplayRef.current = next;
                riderBearingRef.current = segmentBearing;
                marker.setRotation(segmentBearing);
                previousRiderRef.current = next;
                animationFrameRef.current = null;
            }
        };

        animationFrameRef.current = requestAnimationFrame(step);
    }, []);

    const updateNearbyCircle = (data: TrackingPayload) => {
        const map = mapInstanceRef.current;
        if (!map || data.destination.lat == null || data.destination.lng == null) {
            nearbyCircleRef.current?.setMap(null);
            return;
        }

        const radius = data.nearby_radius_meters ?? 100;
        const center = { lat: data.destination.lat, lng: data.destination.lng };

        if (!nearbyCircleRef.current) {
            nearbyCircleRef.current = new google.maps.Circle({
                map,
                center,
                radius,
                fillColor: TRACKING_MAP_COLORS.nearbyFill,
                fillOpacity: 0.3,
                strokeColor: TRACKING_MAP_COLORS.nearbyStroke,
                strokeOpacity: 1,
                strokeWeight: 2,
                clickable: false,
                zIndex: 0,
            });
        } else {
            nearbyCircleRef.current.setMap(map);
            nearbyCircleRef.current.setCenter(center);
            nearbyCircleRef.current.setRadius(radius);
        }
    };

    const drawRoutePolyline = (path: google.maps.LatLngLiteral[], live: boolean) => {
        const map = mapInstanceRef.current;
        if (!map || path.length < 2) {
            routePolylineRef.current?.setMap(null);
            routePolylineRef.current = null;
            return;
        }

        routePolylineRef.current?.setMap(null);

        routePolylineRef.current = new google.maps.Polyline({
            map,
            path,
            geodesic: true,
            strokeColor: live ? TRACKING_MAP_COLORS.liveRoute : TRACKING_MAP_COLORS.plannedRoute,
            strokeOpacity: live ? 1 : 0.85,
            strokeWeight: live ? 5 : 4,
            icons: live
                ? undefined
                : [
                      {
                          icon: {
                              path: 'M 0,-1 0,1',
                              strokeOpacity: 1,
                              scale: 3,
                              strokeColor: TRACKING_MAP_COLORS.plannedRoute,
                          },
                          offset: '0',
                          repeat: '16px',
                      },
                  ],
            zIndex: 1,
        });
    };

    const updateDrivingRoute = async (data: TrackingPayload) => {
        const waypoints = buildRouteWaypoints(data);
        if (waypoints.length < 2) {
            lastRouteKeyRef.current = null;
            drawRoutePolyline([], false);
            setEtaLabel('');
            return;
        }

        const routeKey = waypoints
            .map((point) => `${point.lat.toFixed(4)},${point.lng.toFixed(4)}`)
            .join('|');
        const routeMode = normalizeRouteMode(data.route_mode);
        const live = isLiveRouteMode(routeMode);

        if (routeKey === lastRouteKeyRef.current && routePolylineRef.current) {
            return;
        }

        setRouteLoading(true);

        const directionsService = directionsServiceRef.current;
        const routed =
            directionsService != null
                ? await fetchDrivingRoute(directionsService, waypoints)
                : null;

        const path = routed?.points?.length ? routed.points : waypoints;
        lastRouteKeyRef.current = routeKey;
        drawRoutePolyline(path, live);

        if (data.show_eta) {
            setEtaLabel(buildEtaLabel(routeMode, routed?.durationSeconds));
        } else {
            setEtaLabel('');
        }

        setRouteLoading(false);
    };

    const fitMapBounds = (data: TrackingPayload) => {
        const map = mapInstanceRef.current;
        if (!map) return;

        const bounds = new google.maps.LatLngBounds();
        let hasPoint = false;

        if (data.store.lat != null && data.store.lng != null) {
            bounds.extend({ lat: data.store.lat, lng: data.store.lng });
            hasPoint = true;
        }
        if (data.destination.lat != null && data.destination.lng != null) {
            bounds.extend({ lat: data.destination.lat, lng: data.destination.lng });
            hasPoint = true;
        }
        if (data.rider) {
            bounds.extend({ lat: data.rider.lat, lng: data.rider.lng });
            hasPoint = true;
        }

        if (hasPoint) {
            map.fitBounds(bounds, 72);
        }
    };

    const renderTracking = useCallback(
        async (data: TrackingPayload, animateRider: boolean) => {
            const map = mapInstanceRef.current;
            const icons = markerIconsRef.current;
            if (!map || !icons) return;

            if (data.store.lat != null && data.store.lng != null) {
                const position = { lat: data.store.lat, lng: data.store.lng };
                if (!storeMarkerRef.current) {
                    storeMarkerRef.current = new google.maps.Marker({
                        map,
                        position,
                        icon: icons.store,
                        title: data.store.name || 'Store',
                        zIndex: 2,
                    });
                } else {
                    storeMarkerRef.current.setPosition(position);
                    storeMarkerRef.current.setIcon(icons.store);
                }
            }

            if (data.destination.lat != null && data.destination.lng != null) {
                const position = { lat: data.destination.lat, lng: data.destination.lng };
                if (!destinationMarkerRef.current) {
                    destinationMarkerRef.current = new google.maps.Marker({
                        map,
                        position,
                        icon: icons.destination,
                        title: 'Delivery address',
                        zIndex: 2,
                    });
                } else {
                    destinationMarkerRef.current.setPosition(position);
                    destinationMarkerRef.current.setIcon(icons.destination);
                }
            }

            updateNearbyCircle(data);

            if (data.rider) {
                const position = { lat: data.rider.lat, lng: data.rider.lng };
                if (!riderMarkerRef.current) {
                    riderMarkerRef.current = new google.maps.Marker({
                        map,
                        position,
                        icon: icons.rider,
                        title: 'Delivery partner',
                        zIndex: 3,
                        optimized: false,
                    });
                    riderDisplayRef.current = position;
                    previousRiderRef.current = position;
                }
                setRiderPosition(data.rider.lat, data.rider.lng, animateRider);
            } else {
                previousRiderRef.current = null;
                riderBearingRef.current = 0;
                if (riderMarkerRef.current) {
                    riderMarkerRef.current.setMap(null);
                    riderMarkerRef.current = null;
                }
                riderDisplayRef.current = null;
            }

            await updateDrivingRoute(data);
            fitMapBounds(data);
        },
        [setRiderPosition],
    );

    const fetchDeliveryOtp = useCallback(async () => {
        try {
            const response = await axios.get(`/customer/orders/${orderId}/delivery-otp`);
            if (response.data.success) {
                setDeliveryOtp(response.data.data?.otp ?? null);
            }
        } catch {
            setDeliveryOtp(null);
        }
    }, [orderId]);

    const fetchTracking = useCallback(
        async (animateRider = false) => {
            try {
                const response = await axios.get(`/customer/orders/${orderId}/tracking`);
                if (!response.data.success) {
                    setStatusMessage(response.data.message || 'Tracking unavailable.');
                    return;
                }

                const data = response.data.data as TrackingPayload;
                setTracking(data);
                setStatusMessage(null);
                setLastUpdatedAt(new Date());
                await renderTracking(data, animateRider);

                const routeMode = normalizeRouteMode(data.route_mode);
                if (routeMode === 'live_delivery' || routeMode === 'at_store') {
                    await fetchDeliveryOtp();
                } else {
                    setDeliveryOtp(null);
                }
            } catch (err: any) {
                const message = err.response?.data?.message || 'Unable to load tracking.';
                setStatusMessage(message);
            }
        },
        [fetchDeliveryOtp, orderId, renderTracking],
    );

    useEffect(() => {
        if (!isTrackable || !apiKey?.trim()) {
            setLoading(false);
            return;
        }

        let cancelled = false;
        let pollTimer: number | null = null;

        loadGoogleMaps(apiKey)
            .then(async (googleMaps) => {
                if (cancelled || !mapRef.current) return;

                markerIconsRef.current = await loadOrderTrackingMarkerIcons();
                directionsServiceRef.current = new googleMaps.maps.DirectionsService();

                mapInstanceRef.current = new googleMaps.maps.Map(mapRef.current, {
                    center: { lat: 9.9312, lng: 76.2673 },
                    zoom: 14,
                    mapTypeControl: false,
                    streetViewControl: false,
                    fullscreenControl: true,
                });

                setLoading(false);
                await fetchTracking(false);

                pollTimer = window.setInterval(() => {
                    fetchTracking(true);
                }, POLL_MS);
            })
            .catch((loadError: Error) => {
                if (!cancelled) {
                    setError(loadError.message);
                    setLoading(false);
                }
            });

        return () => {
            cancelled = true;
            stopAnimation();
            if (pollTimer) window.clearInterval(pollTimer);
            nearbyCircleRef.current?.setMap(null);
            routePolylineRef.current?.setMap(null);
        };
    }, [apiKey, fetchTracking, isTrackable, orderId]);

    if (!isTrackable) {
        return null;
    }

    if (!apiKey?.trim()) {
        return (
            <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-3">
                Live tracking map requires a Google Maps API key.
            </p>
        );
    }

    const routeMode = normalizeRouteMode(tracking?.route_mode);
    const nearbyRadius = tracking?.nearby_radius_meters ?? 100;

    return (
        <div className="mb-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <MapPin className="h-4 w-4 text-primary" />
                    Live delivery tracking
                </div>
                {tracking && (
                    <span className="text-xs text-muted-foreground">{tracking.status_label}</span>
                )}
            </div>

            <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-xs">
                <span className="inline-flex h-2.5 w-2.5 rounded-full bg-green-500" />
                <span className="font-semibold text-green-700">Live updates</span>
                {(loading || routeLoading) && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
                {lastUpdatedAt && (
                    <span className="text-muted-foreground">
                        · Updated {lastUpdatedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                )}
                {etaLabel && (
                    <span className="ml-auto font-semibold text-green-700">{etaLabel}</span>
                )}
            </div>

            {tracking?.multiple_orders_message && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                    {tracking.multiple_orders_message}
                </p>
            )}

            {statusMessage && (
                <p className="text-xs text-muted-foreground bg-muted/40 border rounded-md px-3 py-2">{statusMessage}</p>
            )}

            {error && (
                <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md p-3">{error}</p>
            )}

            <div className="relative h-80 w-full overflow-hidden rounded-lg border">
                {loading && (
                    <div className="absolute inset-0 z-10 flex items-center justify-center bg-muted/40 text-sm gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Loading map...
                    </div>
                )}
                <div ref={mapRef} className="h-full w-full" />
            </div>

            <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                    <span
                        className="inline-block h-3 w-3 rounded-full border-2 border-white shadow"
                        style={{ backgroundColor: TRACKING_MAP_COLORS.store }}
                    />
                    Store
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span
                        className="inline-block h-3 w-3 rounded-full border-2 border-white shadow"
                        style={{ backgroundColor: TRACKING_MAP_COLORS.destination }}
                    />
                    Your address
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span
                        className="inline-block h-3 w-3 rounded-full border-2 border-white shadow"
                        style={{ backgroundColor: TRACKING_MAP_COLORS.rider }}
                    />
                    Delivery partner
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span
                        className="inline-block h-3 w-3 rounded-full border"
                        style={{
                            backgroundColor: `${TRACKING_MAP_COLORS.nearbyFill}99`,
                            borderColor: TRACKING_MAP_COLORS.nearbyStroke,
                        }}
                    />
                    {nearbyRadius} m zone
                </span>
            </div>

            {tracking?.rider_nearby && (
                <div
                    className="flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm font-semibold text-green-800"
                    style={{ backgroundColor: 'rgba(184, 230, 184, 0.35)', borderColor: TRACKING_MAP_COLORS.nearbyStroke }}
                >
                    <Navigation className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>Your delivery partner is within {nearbyRadius} m of your address.</span>
                </div>
            )}

            <DeliveryPartnerCard partner={tracking?.delivery_partner} />

            {deliveryOtp && (routeMode === 'live_delivery' || routeMode === 'at_store') && (
                <div className="rounded-lg border border-green-200 bg-green-50 p-4">
                    <p className="text-sm font-bold text-green-900">Delivery OTP</p>
                    <p className="mt-1 text-3xl font-bold tracking-[0.35em] text-green-900">{deliveryOtp}</p>
                    <p className="mt-2 text-xs text-green-800">
                        Share this OTP with your delivery partner when they arrive.
                    </p>
                </div>
            )}

            {!tracking?.delivery_partner?.name && tracking?.rider && (
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Radio className="h-3.5 w-3.5" />
                    Delivery partner is on the way — location updating on map.
                </p>
            )}
        </div>
    );
}
