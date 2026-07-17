import { useCallback, useState } from 'react';
import { LocateFixed, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import CustomerAddressSearchField from '@/components/customer/CustomerAddressSearchField';
import CustomerAddressMapPicker from '@/components/customer/CustomerAddressMapPicker';
import { loadGoogleMaps, parseGeocoderResult, type ParsedAddress } from '@/lib/google-maps-loader';

type Props = {
    apiKey: string;
    latitude: number | null;
    longitude: number | null;
    addressQuery: string;
    pinError?: string | null;
    onAddressChange: (data: ParsedAddress, options?: { updateAddressFields?: boolean }) => void;
    onUserFieldEdit?: () => void;
};

export default function CustomerAddressEntry({
    apiKey,
    latitude,
    longitude,
    addressQuery,
    pinError,
    onAddressChange,
    onUserFieldEdit,
}: Props) {
    const [searchText, setSearchText] = useState('');
    const [pauseSuggestions, setPauseSuggestions] = useState(false);
    const [isResolving, setIsResolving] = useState(false);
    const [fetchingLocation, setFetchingLocation] = useState(false);
    const [skipMapQueryGeocode, setSkipMapQueryGeocode] = useState(false);
    const [locationError, setLocationError] = useState<string | null>(null);

    const applyResolvedLocation = useCallback(
        (parsed: ParsedAddress, description?: string) => {
            setSkipMapQueryGeocode(true);
            if (description) {
                setSearchText(description);
            }
            onAddressChange(parsed, { updateAddressFields: true });
        },
        [onAddressChange],
    );

    const geocodeSearchQuery = useCallback(
        async (query: string) => {
            if (query.length < 3) return;

            setIsResolving(true);
            setLocationError(null);

            try {
                const google = await loadGoogleMaps(apiKey);
                const geocoder = new google.maps.Geocoder();
                geocoder.geocode({ address: query }, (results, status) => {
                    setIsResolving(false);
                    if (status !== google.maps.GeocoderStatus.OK || !results?.[0]?.geometry?.location) {
                        setLocationError('Could not find that address on the map.');
                        return;
                    }

                    const location = results[0].geometry!.location!;
                    const lat = location.lat();
                    const lng = location.lng();
                    applyResolvedLocation(parseGeocoderResult(results[0], lat, lng), query);
                });
            } catch (error) {
                setIsResolving(false);
                setLocationError(error instanceof Error ? error.message : 'Could not search that address.');
            }
        },
        [apiKey, applyResolvedLocation],
    );

    const fetchCurrentLocation = useCallback(async () => {
        if (!navigator.geolocation) {
            setLocationError('Geolocation is not supported in this browser.');
            return;
        }

        setFetchingLocation(true);
        setPauseSuggestions(true);
        setSkipMapQueryGeocode(true);
        setLocationError(null);

        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;

                try {
                    const google = await loadGoogleMaps(apiKey);
                    const geocoder = new google.maps.Geocoder();
                    geocoder.geocode({ location: { lat, lng } }, (results, status) => {
                        setFetchingLocation(false);
                        setPauseSuggestions(false);

                        if (status === google.maps.GeocoderStatus.OK && results?.[0]) {
                            const parsed = parseGeocoderResult(results[0], lat, lng);
                            applyResolvedLocation(parsed, results[0].formatted_address || searchText);
                        } else {
                            applyResolvedLocation(
                                {
                                    address: '',
                                    city: '',
                                    state: '',
                                    pincode: '',
                                    latitude: lat,
                                    longitude: lng,
                                },
                                searchText,
                            );
                        }
                    });
                } catch (error) {
                    setFetchingLocation(false);
                    setPauseSuggestions(false);
                    setLocationError(error instanceof Error ? error.message : 'Could not load map services.');
                }
            },
            (geoError) => {
                setFetchingLocation(false);
                setPauseSuggestions(false);
                setLocationError(
                    geoError.message ||
                        'Unable to fetch your current location. Allow location access for this site in your browser.',
                );
            },
            { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
        );
    }, [apiKey, applyResolvedLocation, searchText]);

    return (
        <div className="space-y-3">
            <p className="text-sm font-medium text-foreground">Search your delivery location</p>

            <CustomerAddressSearchField
                apiKey={apiKey}
                value={searchText}
                onChange={(next) => {
                    setSearchText(next);
                    setSkipMapQueryGeocode(false);
                    onUserFieldEdit?.();
                }}
                pauseSuggestions={pauseSuggestions}
                isResolving={isResolving}
                onPlaceSelected={(parsed, description) => {
                    setPauseSuggestions(true);
                    applyResolvedLocation(parsed, description);
                    setPauseSuggestions(false);
                }}
                onSearchSubmitted={geocodeSearchQuery}
            />

            <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={fetchCurrentLocation}
                disabled={fetchingLocation || isResolving}
            >
                {fetchingLocation ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                    <LocateFixed className="mr-2 h-4 w-4" />
                )}
                {fetchingLocation ? 'Getting current location...' : 'Use current location'}
            </Button>

            {locationError && (
                <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md p-3">{locationError}</p>
            )}

            <CustomerAddressMapPicker
                apiKey={apiKey}
                latitude={latitude}
                longitude={longitude}
                addressQuery={skipMapQueryGeocode ? '' : addressQuery}
                showCurrentLocationButton={false}
                onAddressChange={(parsed, options) => {
                    if (options?.updateAddressFields !== false) {
                        setSkipMapQueryGeocode(true);
                    }
                    onAddressChange(parsed, options);
                }}
            />

            {pinError && <p className="text-sm text-red-600">{pinError}</p>}
        </div>
    );
}
