<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Active Store ID
    |--------------------------------------------------------------------------
    |
    | The ID of the store that is currently active for this installation.
    | In a single-store setup this will always be 1.
    |
    | When moving to multi-tenancy, replace this with dynamic resolution
    | (e.g. subdomain lookup, custom domain mapping, header-based) inside
    | App\Services\StoreService without touching any other code.
    |
    */
    'active_store_id' => (int) env('ACTIVE_STORE_ID', 1),
];
