let loaderPromise: Promise<typeof google> | null = null;
let authFailureMessage: string | null = null;

declare global {
    interface Window {
        __googleMapsInit?: () => void;
        gm_authFailure?: () => void;
    }
}

export function loadGoogleMaps(apiKey: string): Promise<typeof google> {
    if (typeof window === 'undefined') {
        return Promise.reject(new Error('Google Maps can only load in the browser.'));
    }

    if (window.google?.maps) {
        return Promise.resolve(window.google);
    }

    if (!apiKey?.trim()) {
        return Promise.reject(new Error('Google Maps API key is not configured.'));
    }

    if (authFailureMessage) {
        return Promise.reject(new Error(authFailureMessage));
    }

    if (!loaderPromise) {
        loaderPromise = new Promise((resolve, reject) => {
            window.gm_authFailure = () => {
                authFailureMessage =
                    'Google Maps rejected this API key for the browser. Enable Maps JavaScript API and Geocoding API, turn on billing, and add HTTP referrer restrictions for this admin URL (e.g. http://localhost:8000/*).';
                reject(new Error(authFailureMessage));
            };

            window.__googleMapsInit = () => {
                if (window.google?.maps) {
                    resolve(window.google);
                } else {
                    reject(new Error('Google Maps failed to initialize.'));
                }
            };

            const script = document.createElement('script');
            script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places&callback=__googleMapsInit`;
            script.async = true;
            script.defer = true;
            script.onerror = () =>
                reject(new Error('Failed to load Google Maps script. Check your network and API key.'));
            document.head.appendChild(script);
        });
    }

    return loaderPromise;
}

export type ParsedAddress = {
    address: string;
    city: string;
    state: string;
    pincode: string;
    latitude: number;
    longitude: number;
};

export function parseGeocoderResult(
    result: google.maps.GeocoderResult,
    latitude: number,
    longitude: number,
): ParsedAddress {
    const components = result.address_components ?? [];
    const pick = (type: string) =>
        components.find((component) => component.types.includes(type))?.long_name ?? '';

    const streetNumber = pick('street_number');
    const route = pick('route');
    const sublocality = pick('sublocality') || pick('sublocality_level_1');
    const locality = pick('locality') || pick('administrative_area_level_2');
    const streetLine = [streetNumber, route].filter(Boolean).join(' ');
    const addressParts = [streetLine, sublocality, locality].filter(Boolean);

    return {
        address: addressParts.join(', ') || result.formatted_address || '',
        city: locality,
        state: pick('administrative_area_level_1'),
        pincode: pick('postal_code'),
        latitude,
        longitude,
    };
}
