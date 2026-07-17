<?php

namespace App\Providers;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureSessionDriver();
        $this->configureDefaults();
    }

    /**
     * Fall back to file sessions when the sessions table doesn't exist yet
     * (e.g. during first-run installation before migrations have been run).
     */
    protected function configureSessionDriver(): void
    {
        if (config('session.driver') !== 'database') {
            return;
        }

        try {
            if (! DB::connection()->getSchemaBuilder()->hasTable('sessions')) {
                config(['session.driver' => 'file']);
            }
        } catch (\Exception $e) {
            config(['session.driver' => 'file']);
        }
    }

    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null
        );
    }
}
