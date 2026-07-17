import { useEffect, useRef, useState } from 'react';
import { loadGoogleMaps, parseGeocoderResult, type ParsedAddress } from '@/lib/google-maps-loader';
import { Button } from '@/components/ui/button';
import { LocateFixed } from 'lucide-react';

type Props = {
    apiKey: string;
    latitude: number | null;
    longitude: number | null;
    addressQuery?: string;
    onAddressChange: (data: ParsedAddress, options?: { updateAddressFields?: boolean }) => void;
};

const DEFAULT_CENTER = { lat: 9.9312, lng: 76.2673 };

export default function StoreAddressMapPicker({
    apiKey,
    latitude,
    longitude,
    addressQuery = '',
    onAddressChange,
}: Props) {
    const mapRef = useRef<HTMLDivElement | null>(null);
    const mapInstanceRef = useRef<google.maps.Map | null>(null);
    const markerRef = useRef<google.maps.Marker | null>(null);
    const geocoderRef = useRef<google.maps.Geocoder | null>(null);
    const debounceRef = useRef<number | null>(null);
    const addressGeocodeDebounceRef = useRef<number | null>(null);
    const initialLookupDoneRef = useRef(false);
    const pinUpdatedAddressRef = useRef(false);
    const lastSyncedAddressQueryRef = useRef('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [resolving, setResolving] = useState(false);
    const [lookupMessage, setLookupMessage] = useState<string | null>(null);
    const [fetchingLocation, setFetchingLocation] = useState(false);

    const reverseGeocode = (lat: number, lng: number, updateAddressFields = true) => {
        if (!geocoderRef.current) return;

        setResolving(true);
        geocoderRef.current.geocode({ location: { lat, lng } }, (results, status) => {
            setResolving(false);
            if (status !== google.maps.GeocoderStatus.OK || !results?.[0]) {
                onAddressChange(
                    {
                        address: '',
                        city: '',
                        state: '',
                        pincode: '',
                        latitude: lat,
                        longitude: lng,
                    },
                    { updateAddressFields: false },
                );
                return;
            }

            if (updateAddressFields) {
                pinUpdatedAddressRef.current = true;
            }

            onAddressChange(parseGeocoderResult(results[0], lat, lng), {
                updateAddressFields,
            });
        });
    };

    const placeMarker = (lat: number, lng: number, moveCamera = false) => {
        const map = mapInstanceRef.current;
        if (!map) return;

        if (!markerRef.current) {
            markerRef.current = new google.maps.Marker({
                map,
                position: { lat, lng },
                draggable: true,
                title: 'Store location',
            });

            markerRef.current.addListener('dragend', () => {
                const position = markerRef.current?.getPosition();
                if (!position) return;
                scheduleReverseGeocode(position.lat(), position.lng());
            });
        } else {
            markerRef.current.setPosition({ lat, lng });
        }

        if (moveCamera) {
            map.panTo({ lat, lng });
            map.setZoom(16);
        }
    };

    const scheduleReverseGeocode = (lat: number, lng: number) => {
        if (debounceRef.current) {
            window.clearTimeout(debounceRef.current);
        }

        debounceRef.current = window.setTimeout(() => reverseGeocode(lat, lng, true), 400);
    };

    const lookupAddressQuery = (query: string, moveCamera = true) => {
        if (!geocoderRef.current || !query.trim()) return;

        setLookupMessage('Locating store from address...');
        geocoderRef.current.geocode({ address: query }, (results, status) => {
            setLookupMessage(null);
            if (status !== google.maps.GeocoderStatus.OK || !results?.[0]?.geometry?.location) {
                if (status === google.maps.GeocoderStatus.REQUEST_DENIED) {
                    setError('Geocoding API is not enabled or allowed for this key.');
                }
                return;
            }

            const location = results[0].geometry.location;
            const lat = location.lat();
            const lng = location.lng();
            placeMarker(lat, lng, moveCamera);
            onAddressChange(parseGeocoderResult(results[0], lat, lng), {
                updateAddressFields: false,
            });
            lastSyncedAddressQueryRef.current = query.trim();
        });
    };

    const fetchCurrentLocation = () => {
        if (!navigator.geolocation) {
            setError('Geolocation is not supported in this browser.');
            return;
        }

        if (!mapInstanceRef.current) {
            setError('Map is still loading. Please try again in a moment.');
            return;
        }

        setFetchingLocation(true);
        setError(null);

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;
                placeMarker(lat, lng, true);
                reverseGeocode(lat, lng, true);
                setFetchingLocation(false);
            },
            (geoError) => {
                setFetchingLocation(false);
                setError(
                    geoError.message ||
                        'Unable to fetch your current location. Allow location access for this site in your browser.',
                );
            },
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
        );
    };

    useEffect(() => {
        let cancelled = false;

        loadGoogleMaps(apiKey)
            .then((googleMaps) => {
                if (cancelled || !mapRef.current) return;

                geocoderRef.current = new googleMaps.maps.Geocoder();

                const initialLat = latitude ?? DEFAULT_CENTER.lat;
                const initialLng = longitude ?? DEFAULT_CENTER.lng;
                const hasCoords = latitude != null && longitude != null;

                mapInstanceRef.current = new googleMaps.maps.Map(mapRef.current, {
                    center: { lat: initialLat, lng: initialLng },
                    zoom: hasCoords ? 16 : 12,
                    mapTypeControl: false,
                    streetViewControl: false,
                    fullscreenControl: true,
                });

                mapInstanceRef.current.addListener('click', (event: google.maps.MapMouseEvent) => {
                    if (!event.latLng) return;
                    const lat = event.latLng.lat();
                    const lng = event.latLng.lng();
                    placeMarker(lat, lng);
                    scheduleReverseGeocode(lat, lng);
                });

                if (hasCoords) {
                    placeMarker(initialLat, initialLng);
                    lastSyncedAddressQueryRef.current = addressQuery.trim();
                } else if (addressQuery.trim() && !initialLookupDoneRef.current) {
                    initialLookupDoneRef.current = true;
                    lookupAddressQuery(addressQuery);
                }

                setLoading(false);
            })
            .catch((loadError: Error) => {
                if (!cancelled) {
                    setError(loadError.message);
                    setLoading(false);
                }
            });

        return () => {
            cancelled = true;
            if (debounceRef.current) {
                window.clearTimeout(debounceRef.current);
            }
        };
    }, [apiKey]);

    useEffect(() => {
        if (latitude == null || longitude == null || !mapInstanceRef.current) return;
        placeMarker(latitude, longitude, true);
    }, [latitude, longitude]);

    useEffect(() => {
        if (!mapInstanceRef.current || !geocoderRef.current) return;

        const trimmedQuery = addressQuery.trim();
        if (!trimmedQuery || trimmedQuery === lastSyncedAddressQueryRef.current) return;

        if (pinUpdatedAddressRef.current) {
            pinUpdatedAddressRef.current = false;
            lastSyncedAddressQueryRef.current = trimmedQuery;
            return;
        }

        if (addressGeocodeDebounceRef.current) {
            window.clearTimeout(addressGeocodeDebounceRef.current);
        }

        addressGeocodeDebounceRef.current = window.setTimeout(() => {
            lookupAddressQuery(trimmedQuery);
        }, 900);

        return () => {
            if (addressGeocodeDebounceRef.current) {
                window.clearTimeout(addressGeocodeDebounceRef.current);
            }
        };
    }, [addressQuery]);

    if (!apiKey?.trim()) {
        return (
            <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-3">
                Google Maps API key is missing. Add <code>GOOGLE_MAPS_API_KEY</code> to your <code>.env</code> file,
                then restart the backend.
            </p>
        );
    }

    return (
        <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
                Pin your store on the map for accurate delivery tracking. Drag the marker or tap the map — saved
                coordinates are used as the store pin on customer order maps. Editing the address fields updates the pin
                automatically.
            </p>
            {error && (
                <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md p-3">{error}</p>
            )}
            <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={fetchCurrentLocation}
                disabled={loading || fetchingLocation}
            >
                <LocateFixed className="mr-2 h-4 w-4" />
                {fetchingLocation ? 'Fetching current location...' : 'Use current location'}
            </Button>
            <div className="relative h-72 w-full overflow-hidden rounded-lg border">
                {loading && (
                    <div className="absolute inset-0 z-10 flex items-center justify-center bg-muted/40 text-sm">
                        Loading map...
                    </div>
                )}
                {lookupMessage && !loading && (
                    <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/20 text-sm text-white font-medium">
                        {lookupMessage}
                    </div>
                )}
                <div ref={mapRef} className="h-full w-full" />
            </div>
            {resolving && <p className="text-xs text-muted-foreground">Updating address from map pin...</p>}
            {latitude != null && longitude != null && (
                <p className="text-xs text-muted-foreground">
                    Saved coordinates: {latitude.toFixed(5)}, {longitude.toFixed(5)}
                </p>
            )}
        </div>
    );
}

export type { ParsedAddress };
