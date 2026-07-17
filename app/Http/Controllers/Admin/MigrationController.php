<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;

class MigrationController extends Controller
{
    public function run(Request $request): JsonResponse
    {
        try {
            Artisan::call('migrate', ['--force' => true]);
            $output = Artisan::output();

            return response()->json(['status' => $output ?: 'Migration completed successfully.']);
        } catch (\Exception $e) {
            return response()->json(['status' => 'Migration failed: '.$e->getMessage()], 500);
        }
    }
}
