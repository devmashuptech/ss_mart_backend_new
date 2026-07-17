<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Support\Facades\Auth;

abstract class Controller
{
    /**
     * Return the active store ID for the current request.
     * Uses StoreService so both admin and storefront contexts work correctly.
     */
    protected function storeId(): int
    {
        return \App\Services\StoreService::currentId();
    }

    /**
     * Prefer the authenticated user's store on Sanctum API routes where SetActiveStore
     * may resolve before auth.
     */
    protected function storeIdForAuthUser(): int
    {
        $user = Auth::user();

        if ($user instanceof User && ! empty($user->store_id)) {
            return (int) $user->store_id;
        }

        return $this->storeId();
    }
}
