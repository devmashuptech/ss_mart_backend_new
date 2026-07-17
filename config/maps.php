<?php

return [
    'google_api_key' => env('GOOGLE_MAPS_API_KEY')
        ?: env('VITE_GOOGLE_MAPS_API_KEY')
        ?: 'AIzaSyDXQueNtR9v9VSsoGy43XACucAO9Ij3HO4',
];
