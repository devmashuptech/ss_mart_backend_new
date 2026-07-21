<?php

return [
    'google_api_key' => env('GOOGLE_MAPS_API_KEY')
        ?: env('VITE_GOOGLE_MAPS_API_KEY')
        ?: 'AIzaSyDHfwHC7VmyzuCgdU5CJPCnfY3l5w62NYU',
];
