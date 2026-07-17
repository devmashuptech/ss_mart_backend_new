<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class GoogleMapsService
{
    /**
     * Driving road distance in kilometres (Google Directions API).
     * Falls back to haversine when the API is unavailable.
     */
    public function drivingDistanceKm(
        float $originLat,
        float $originLng,
        float $destLat,
        float $destLng,
    ): ?float {
        $cacheKey = sprintf(
            'maps_driving_km:%.4f,%.4f:%.4f,%.4f',
            $originLat,
            $originLng,
            $destLat,
            $destLng,
        );

        return Cache::remember($cacheKey, now()->addHours(24), function () use (
            $originLat,
            $originLng,
            $destLat,
            $destLng,
        ) {
            $apiKey = config('maps.google_api_key');
            if (! $apiKey) {
                return $this->haversineKm($originLat, $originLng, $destLat, $destLng);
            }

            try {
                $response = Http::timeout(12)->get('https://maps.googleapis.com/maps/api/directions/json', [
                    'origin' => "{$originLat},{$originLng}",
                    'destination' => "{$destLat},{$destLng}",
                    'mode' => 'driving',
                    'key' => $apiKey,
                ]);

                if (! $response->successful()) {
                    return $this->haversineKm($originLat, $originLng, $destLat, $destLng);
                }

                $body = $response->json();
                if (($body['status'] ?? '') !== 'OK') {
                    return $this->haversineKm($originLat, $originLng, $destLat, $destLng);
                }

                $legs = $body['routes'][0]['legs'] ?? [];
                $meters = 0;
                foreach ($legs as $leg) {
                    $meters += (int) ($leg['distance']['value'] ?? 0);
                }

                if ($meters <= 0) {
                    return $this->haversineKm($originLat, $originLng, $destLat, $destLng);
                }

                return round($meters / 1000, 2);
            } catch (\Throwable $e) {
                Log::warning('Google driving distance failed, using haversine fallback', [
                    'error' => $e->getMessage(),
                ]);

                return $this->haversineKm($originLat, $originLng, $destLat, $destLng);
            }
        });
    }

    public function haversineKm(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $earthRadius = 6371.0;
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $a = sin($dLat / 2) ** 2
            + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;

        return round($earthRadius * 2 * atan2(sqrt($a), sqrt(1 - $a)), 2);
    }

    /**
     * Extra driving km to deliver both stops from the store vs delivering only stop A.
     * Considers Store→B→A and Store→A→B; returns the lower extra distance.
     */
    public function batchDetourKm(
        float $storeLat,
        float $storeLng,
        float $aLat,
        float $aLng,
        float $bLat,
        float $bLng,
    ): float {
        $storeToA = $this->drivingDistanceKm($storeLat, $storeLng, $aLat, $aLng) ?? 0.0;
        $storeToB = $this->drivingDistanceKm($storeLat, $storeLng, $bLat, $bLng) ?? 0.0;
        $bToA = $this->drivingDistanceKm($bLat, $bLng, $aLat, $aLng) ?? 0.0;
        $aToB = $this->drivingDistanceKm($aLat, $aLng, $bLat, $bLng) ?? 0.0;

        $viaBFirst = ($storeToB + $bToA) - $storeToA;
        $viaAFirst = $aToB;

        return round(max(0, min($viaBFirst, $viaAFirst)), 2);
    }
}
