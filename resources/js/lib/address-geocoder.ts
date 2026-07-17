export type ParsedAddress = {
    address: string;
    city: string;
    state: string;
    pincode: string;
    latitude: number;
    longitude: number;
};

const NOMINATIM_HEADERS = {
    Accept: 'application/json',
    'Accept-Language': 'en',
    'User-Agent': 'ZaptaAdmin/1.0 (store settings map picker)',
};

function pickAddressPart(address: Record<string, string | undefined>, keys: string[]): string {
    for (const key of keys) {
        const value = address[key]?.trim();
        if (value) return value;
    }
    return '';
}

function toParsedAddress(result: Record<string, unknown>, latitude: number, longitude: number): ParsedAddress {
    const address = (result.address as Record<string, string | undefined> | undefined) ?? {};

    const streetLine = [
        pickAddressPart(address, ['house_number']),
        pickAddressPart(address, ['road', 'pedestrian', 'footway', 'residential']),
    ]
        .filter(Boolean)
        .join(' ');

    const locality = pickAddressPart(address, [
        'suburb',
        'neighbourhood',
        'city_district',
        'town',
        'village',
        'city',
        'county',
    ]);

    const addressParts = [streetLine, locality].filter(Boolean);

    return {
        address: addressParts.join(', ') || String(result.display_name ?? ''),
        city: locality,
        state: pickAddressPart(address, ['state', 'state_district', 'region']),
        pincode: pickAddressPart(address, ['postcode']),
        latitude,
        longitude,
    };
}

export async function geocodeAddressQuery(query: string): Promise<ParsedAddress | null> {
    const trimmed = query.trim();
    if (!trimmed) return null;

    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('format', 'json');
    url.searchParams.set('limit', '1');
    url.searchParams.set('q', trimmed);

    const response = await fetch(url.toString(), { headers: NOMINATIM_HEADERS });
    if (!response.ok) return null;

    const results = (await response.json()) as Array<Record<string, unknown>>;
    const first = results[0];
    if (!first?.lat || !first?.lon) return null;

    return toParsedAddress(first, Number(first.lat), Number(first.lon));
}

export async function reverseGeocodeCoordinates(
    latitude: number,
    longitude: number,
): Promise<ParsedAddress | null> {
    const url = new URL('https://nominatim.openstreetmap.org/reverse');
    url.searchParams.set('format', 'json');
    url.searchParams.set('lat', latitude.toString());
    url.searchParams.set('lon', longitude.toString());
    url.searchParams.set('addressdetails', '1');

    const response = await fetch(url.toString(), { headers: NOMINATIM_HEADERS });
    if (!response.ok) return null;

    const result = (await response.json()) as Record<string, unknown>;
    if (result.error) return null;

    return toParsedAddress(result, latitude, longitude);
}
