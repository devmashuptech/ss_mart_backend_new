export type LatLngLiteral = { lat: number; lng: number };

export type DrivingRouteResult = {
    points: LatLngLiteral[];
    durationSeconds: number | null;
    distanceMeters: number | null;
};

export function fetchDrivingRoute(
    directionsService: google.maps.DirectionsService,
    waypoints: LatLngLiteral[],
): Promise<DrivingRouteResult | null> {
    if (waypoints.length < 2) {
        return Promise.resolve(null);
    }

    const origin = waypoints[0];
    const destination = waypoints[waypoints.length - 1];
    const viaPoints = waypoints.length > 2 ? waypoints.slice(1, -1) : [];

    return new Promise((resolve) => {
        directionsService.route(
            {
                origin,
                destination,
                waypoints: viaPoints.map((point) => ({ location: point, stopover: true })),
                travelMode: google.maps.TravelMode.DRIVING,
            },
            (result, status) => {
                if (status !== google.maps.DirectionsStatus.OK || !result?.routes?.[0]) {
                    resolve(null);
                    return;
                }

                const route = result.routes[0];
                const points = route.overview_path.map((point) => ({
                    lat: point.lat(),
                    lng: point.lng(),
                }));

                let durationSeconds = 0;
                let distanceMeters = 0;
                for (const leg of route.legs ?? []) {
                    durationSeconds += leg.duration?.value ?? 0;
                    distanceMeters += leg.distance?.value ?? 0;
                }

                resolve({
                    points,
                    durationSeconds: durationSeconds > 0 ? durationSeconds : null,
                    distanceMeters: distanceMeters > 0 ? distanceMeters : null,
                });
            },
        );
    });
}

export function formatEtaDuration(durationSeconds: number | null | undefined): string {
    if (!durationSeconds || durationSeconds <= 0) return '';
    const minutes = Math.max(1, Math.round(durationSeconds / 60));
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const remaining = minutes % 60;
    return remaining > 0 ? `${hours} hr ${remaining} min` : `${hours} hr`;
}

export function buildEtaLabel(routeMode: string, durationSeconds: number | null | undefined): string {
    const eta = formatEtaDuration(durationSeconds);
    if (!eta) return '';

    switch (routeMode) {
        case 'live_pickup':
            return `Estimated arrival: ${eta} (via store)`;
        case 'at_store':
            return `Delivery ETA: ${eta}`;
        case 'live_delivery':
            return `Estimated arrival: ${eta}`;
        default:
            return `Estimated route time: ${eta}`;
    }
}
