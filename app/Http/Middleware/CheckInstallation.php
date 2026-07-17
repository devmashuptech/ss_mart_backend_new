<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

class CheckInstallation
{
    /**
     * Handle an incoming request.
     */
    public function handle(Request $request, Closure $next): Response
    {
        // If accessing install routes, allow access without checks
        if ($request->is('install') || $request->is('install/*')) {
            try {
                // Check if installation flag file exists
                $isInstalled = Storage::disk('local')->exists('installed');
                
                // If already installed, redirect to home
                if ($isInstalled) {
                    return redirect('/')->with('info', 'Application is already installed.');
                }
            } catch (\Exception $e) {
                // If any error occurs (including session/database), allow access to installer
            }
            
            // Allow access to installer
            return $next($request);
        }

        // For all other routes, check if installed
        try {
            $isInstalled = Storage::disk('local')->exists('installed');
            
            if (!$isInstalled) {
                // Redirect to installer
                return redirect('/install');
            }
        } catch (\Exception $e) {
            // If any error occurs (database, session, etc.), redirect to installer
            return redirect('/install');
        }

        return $next($request);
    }
}
