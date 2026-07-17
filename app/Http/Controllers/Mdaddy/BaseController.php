<?php

namespace App\Http\Controllers\Mdaddy;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Support\Facades\Auth;

/**
 * Base controller for all MDaddy Flutter API controllers.
 */
abstract class BaseController extends Controller
{
    protected function mdaddyStoreId(): int
    {
        return $this->storeIdForAuthUser();
    }

    protected function mdaddyUser(): User
    {
        $user = Auth::user();

        if (! $user instanceof User) {
            abort(401, 'Unauthenticated.');
        }

        return $user;
    }

    protected function authorizeMdaddyOwner(): void
    {
        $user = $this->mdaddyUser();

        if (! $user->is_super_admin && $user->role !== 'admin') {
            abort(403, 'Only the store owner or a super-admin can perform this action.');
        }
    }
}
