import { useEffect, useRef, useState } from 'react';
import { Search, X, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { loadGoogleMaps, parseGeocoderResult, type ParsedAddress } from '@/lib/google-maps-loader';

type Props = {
    apiKey: string;
    value: string;
    onChange: (value: string) => void;
    pauseSuggestions?: boolean;
    isResolving?: boolean;
    onPlaceSelected: (parsed: ParsedAddress, description: string) => void;
    onSearchSubmitted: (query: string) => void;
};

export default function CustomerAddressSearchField({
    apiKey,
    value,
    onChange,
    pauseSuggestions = false,
    isResolving = false,
    onPlaceSelected,
    onSearchSubmitted,
}: Props) {
    const [suggestions, setSuggestions] = useState<google.maps.places.AutocompletePrediction[]>([]);
    const [loadingSuggestions, setLoadingSuggestions] = useState(false);
    const debounceRef = useRef<number | null>(null);
    const searchGenerationRef = useRef(0);
    const autocompleteRef = useRef<google.maps.places.AutocompleteService | null>(null);
    const placesServiceRef = useRef<google.maps.places.PlacesService | null>(null);

    useEffect(() => {
        if (!apiKey?.trim()) return;

        loadGoogleMaps(apiKey).then((google) => {
            autocompleteRef.current = new google.maps.places.AutocompleteService();
            placesServiceRef.current = new google.maps.places.PlacesService(document.createElement('div'));
        });
    }, [apiKey]);

    useEffect(() => {
        if (pauseSuggestions) {
            if (debounceRef.current) window.clearTimeout(debounceRef.current);
            setSuggestions([]);
            setLoadingSuggestions(false);
        }
    }, [pauseSuggestions]);

    useEffect(() => {
        if (pauseSuggestions || !autocompleteRef.current) {
            return;
        }

        const query = value.trim();
        if (query.length < 3) {
            setSuggestions([]);
            setLoadingSuggestions(false);
            return;
        }

        if (debounceRef.current) window.clearTimeout(debounceRef.current);

        debounceRef.current = window.setTimeout(() => {
            const generation = ++searchGenerationRef.current;
            setLoadingSuggestions(true);

            autocompleteRef.current?.getPlacePredictions(
                {
                    input: query,
                    componentRestrictions: { country: 'in' },
                },
                (predictions, status) => {
                    if (generation !== searchGenerationRef.current) return;
                    setLoadingSuggestions(false);

                    if (status !== google.maps.places.PlacesServiceStatus.OK || !predictions?.length) {
                        setSuggestions([]);
                        return;
                    }

                    setSuggestions(predictions);
                },
            );
        }, 350);

        return () => {
            if (debounceRef.current) window.clearTimeout(debounceRef.current);
        };
    }, [value, pauseSuggestions]);

    const selectPrediction = (prediction: google.maps.places.AutocompletePrediction) => {
        setSuggestions([]);
        onChange(prediction.description);

        placesServiceRef.current?.getDetails(
            {
                placeId: prediction.place_id,
                fields: ['geometry', 'address_components', 'formatted_address'],
            },
            (place, status) => {
                if (status !== google.maps.places.PlacesServiceStatus.OK || !place?.geometry?.location) {
                    onSearchSubmitted(prediction.description);
                    return;
                }

                const lat = place.geometry.location.lat();
                const lng = place.geometry.location.lng();
                onPlaceSelected(
                    parseGeocoderResult(place as google.maps.GeocoderResult, lat, lng),
                    prediction.description,
                );
            },
        );
    };

    return (
        <div className="space-y-2">
            <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            onSearchSubmitted(value.trim());
                        }
                    }}
                    placeholder="Search area, street, city, pincode..."
                    className="pl-9 pr-10"
                />
                <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
                    {(isResolving || loadingSuggestions) && (
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                    )}
                    {value && !isResolving && !loadingSuggestions && (
                        <button
                            type="button"
                            onClick={() => {
                                onChange('');
                                setSuggestions([]);
                            }}
                            className="text-muted-foreground hover:text-foreground"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    )}
                </div>
            </div>

            {suggestions.length > 0 && (
                <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
                    {suggestions.map((item) => (
                        <button
                            key={item.place_id}
                            type="button"
                            onClick={() => selectPrediction(item)}
                            className="flex w-full items-start gap-2 border-b px-3 py-2.5 text-left text-sm last:border-b-0 hover:bg-muted/50"
                        >
                            <Search className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                            <span>{item.description}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
