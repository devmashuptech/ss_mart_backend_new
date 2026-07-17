<?php

namespace App\Http\Controllers;

use App\Models\Subscription;
use App\Models\SubscriptionPlan;
use Database\Seeders\BannerSeeder;
use Database\Seeders\CustomerSeeder;
use Database\Seeders\DeliveryStateSeeder;
use Database\Seeders\ExpenseCategorySeeder;
use Database\Seeders\LayoutSeeder;
use Database\Seeders\SettingsSeeder;
use Database\Seeders\SubscriptionPlanSeeder;
use Database\Seeders\SuperAdminSeeder;
use Database\Seeders\TimeSlotSeeder;
use Database\Seeders\WebSettingSeeder;
use Database\Seeders\WhatsappTemplateMappingSeeder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

class InstallController extends Controller
{
    /**
     * Show installation welcome page
     */
    public function index()
    {
        return Inertia::render('Install/Index', [
            'requirements' => $this->checkRequirements(),
        ]);
    }

    /**
     * Check system requirements
     */
    private function checkRequirements()
    {
        $requirements = [
            'php_version' => [
                'name' => 'PHP Version >= 8.2',
                'met' => version_compare(PHP_VERSION, '8.2.0', '>='),
                'current' => PHP_VERSION,
            ],
            'vendor_exists' => [
                'name' => 'Vendor Directory (run composer install)',
                'met' => file_exists(base_path('vendor/autoload.php')),
                'message' => file_exists(base_path('vendor/autoload.php'))
                    ? 'Dependencies installed'
                    : 'Run: composer install',
            ],
            'database' => [
                'name' => 'Database Connection',
                'met' => false,
                'message' => '',
            ],
            'storage_writable' => [
                'name' => 'Storage Directory Writable',
                'met' => is_writable(storage_path()),
            ],
            'logs_writable' => [
                'name' => 'Logs Directory Writable',
                'met' => is_writable(storage_path('logs')),
            ],
        ];

        // Check database connection
        try {
            DB::connection()->getPdo();
            $requirements['database']['met'] = true;
            $requirements['database']['message'] = 'Connected';
        } catch (\Exception $e) {
            $requirements['database']['met'] = false;
            $requirements['database']['message'] = $e->getMessage();
        }

        return $requirements;
    }

    /**
     * Run SuperAdminSeeder to create default super admin and SettingsSeeder
     */
    public function runSuperAdminSeeder()
    {
        try {
            // Run migrations first to create tables
            Artisan::call('migrate', ['--force' => true]);

            // Run SuperAdminSeeder
            Artisan::call('db:seed', ['--class' => SuperAdminSeeder::class, '--force' => true]);

            // Run SettingsSeeder to create default settings
            Artisan::call('db:seed', ['--class' => SettingsSeeder::class, '--force' => true]);

            return response()->json([
                'type' => 'success',
                'message' => 'Super Admin and default settings created successfully. Please login with the default credentials.',
                'data' => [
                    'email' => 'admin@retaildaddy.com',
                    'password' => 'password',
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'type' => 'error',
                'message' => 'Failed to create super admin: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * Authenticate super admin login
     */
    public function authenticateLogin(Request $request)
    {
        $validated = $request->validate([
            'email' => 'required|email',
            'password' => 'required|string',
        ]);

        try {
            // Find the super admin user
            $user = DB::table('users')
                ->where('email', $validated['email'])
                ->where('is_super_admin', true)
                ->first();

            if (! $user) {
                return response()->json([
                    'type' => 'error',
                    'message' => 'Invalid super admin credentials. Please check your email and password.',
                ], 401);
            }

            // Verify password
            if (! \Illuminate\Support\Facades\Hash::check($validated['password'], $user->password)) {
                return response()->json([
                    'type' => 'error',
                    'message' => 'Invalid super admin credentials. Please check your email and password.',
                ], 401);
            }

            return response()->json([
                'type' => 'success',
                'message' => 'Authentication successful. You can now proceed with the installation.',
                'data' => [
                    'user' => [
                        'name' => $user->name,
                        'email' => $user->email,
                    ],
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'type' => 'error',
                'message' => 'Authentication failed: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * Get current settings from database
     */
    public function getSettings()
    {
        try {
            $settings = DB::table('settings')->where('store_id', 1)->get()->pluck('value', 'key');

            // Map database keys to form keys
            $formData = [
                'app_name' => $settings['app_name'] ?? '',
                'app_email' => $settings['app_email'] ?? '',
                'app_phone' => $settings['app_phone'] ?? '',
                'app_address' => $settings['app_address'] ?? '',
                'app_city' => $settings['app_city'] ?? '',
                'app_state' => $settings['app_state'] ?? '',
                'app_pincode' => $settings['app_pincode'] ?? '',
                'currency_symbol' => $settings['currency_symbol'] ?? '',
                'tax_percentage' => $settings['tax_percentage'] ?? '',
                'min_order_amount' => $settings['min_order_amount'] ?? '',
                'delivery_charge' => $settings['delivery_charge'] ?? '',
                'free_delivery_above' => $settings['free_delivery_above'] ?? '',
                'whatsapp_number' => $settings['whatsapp_number'] ?? '',
                'order_prefix' => $settings['order_prefix'] ?? '',
                'cod_active' => ($settings['enable_cod'] ?? '0') === '1',
                'razorpay_active' => ($settings['enable_online_payment'] ?? '0') === '1',
                'razorpay_key' => $settings['razorpay_key'] ?? '',
                'razorpay_secret' => $settings['razorpay_secret'] ?? '',
            ];

            return response()->json([
                'type' => 'success',
                'data' => $formData,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'type' => 'error',
                'message' => 'Failed to fetch settings: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * Update application settings
     */
    public function updateSettings(Request $request)
    {
        $validated = $request->validate([
            'app_name' => 'required|string|max:255',
            'app_email' => 'required|email',
            'app_phone' => 'required|string|max:20',
            'app_address' => 'nullable|string',
            'app_city' => 'nullable|string|max:100',
            'app_state' => 'nullable|string|max:100',
            'app_pincode' => 'nullable|string|max:10',
            'currency_symbol' => 'required|string|max:10',
            'tax_percentage' => 'required|numeric|min:0',
            'min_order_amount' => 'required|numeric|min:0',
            'delivery_charge' => 'required|numeric|min:0',
            'free_delivery_above' => 'required|numeric|min:0',
            'whatsapp_number' => 'nullable|string|max:20',
            'order_prefix' => 'required|string|max:10',
            'cod_active' => 'required|boolean',
            'razorpay_active' => 'required|boolean',
            'razorpay_key' => 'nullable|string',
            'razorpay_secret' => 'nullable|string',
        ]);

        try {
            // Update settings with user-provided values
            foreach ($validated as $key => $value) {
                // Map form keys to database keys
                $dbKey = $key;
                if ($key === 'cod_active') {
                    $dbKey = 'enable_cod';
                } elseif ($key === 'razorpay_active') {
                    $dbKey = 'enable_online_payment';
                }

                DB::table('settings')->updateOrInsert(
                    ['store_id' => 1, 'key' => $dbKey],
                    ['store_id' => 1, 'value' => is_bool($value) ? ($value ? '1' : '0') : ($value ?? '')]
                );
            }

            // Sync relevant fields to the stores table
            DB::table('stores')->where('id', 1)->update([
                'name' => $validated['app_name'],
                'phone' => $validated['app_phone'],
                'email' => $validated['app_email'],
                'address' => $validated['app_address'] ?? null,
                'city' => $validated['app_city'] ?? null,
                'state' => $validated['app_state'] ?? null,
                'pincode' => $validated['app_pincode'] ?? null,
                'whatsapp_number' => $validated['whatsapp_number'] ?? null,
                'razorpay_key_id' => $validated['razorpay_key'] ?? null,
                'min_order_amount' => isset($validated['min_order_amount']) ? (float) $validated['min_order_amount'] : null,
                'updated_at' => now(),
            ]);

            return response()->json([
                'type' => 'success',
                'message' => 'Settings updated successfully!',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'type' => 'error',
                'message' => 'Failed to update settings: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * Run database seeders (excluding admin and settings)
     */
    public function runSeeders(Request $request)
    {
        try {
            $results = [];

            // Run CustomerSeeder
            $results[] = ['name' => 'Test Customer', 'status' => 'running'];
            Artisan::call('db:seed', ['--class' => CustomerSeeder::class, '--force' => true]);
            $results[0]['status'] = 'completed';

            // Run SubscriptionPlanSeeder
            $results[] = ['name' => 'Subscription Plans', 'status' => 'running'];
            Artisan::call('db:seed', ['--class' => SubscriptionPlanSeeder::class, '--force' => true]);
            $results[1]['status'] = 'completed';

            // Run WebSettingSeeder
            $results[] = ['name' => 'Web Settings', 'status' => 'running'];
            Artisan::call('db:seed', ['--class' => WebSettingSeeder::class, '--force' => true]);
            $results[2]['status'] = 'completed';

            // Run TimeSlotSeeder
            $results[] = ['name' => 'Time Slots', 'status' => 'running'];
            Artisan::call('db:seed', ['--class' => TimeSlotSeeder::class, '--force' => true]);
            $results[3]['status'] = 'completed';

            // Run BannerSeeder
            $results[] = ['name' => 'Banners', 'status' => 'running'];
            Artisan::call('db:seed', ['--class' => BannerSeeder::class, '--force' => true]);
            $results[4]['status'] = 'completed';

            // Run WhatsApp Template Mapping Seeder
            $results[] = ['name' => 'WhatsApp Template Mappings', 'status' => 'running'];
            Artisan::call('db:seed', ['--class' => WhatsappTemplateMappingSeeder::class, '--force' => true]);
            $results[5]['status'] = 'completed';

            // Run LayoutSeeder
            $results[] = ['name' => 'Layouts', 'status' => 'running'];
            Artisan::call('db:seed', ['--class' => LayoutSeeder::class, '--force' => true]);
            $results[6]['status'] = 'completed';

            // Run ExpenseCategorySeeder
            $results[] = ['name' => 'Expense Categories', 'status' => 'running'];
            Artisan::call('db:seed', ['--class' => ExpenseCategorySeeder::class, '--force' => true]);
            $results[7]['status'] = 'completed';

            // Run DeliveryStateSeeder
            $results[] = ['name' => 'Delivery States', 'status' => 'running'];
            Artisan::call('db:seed', ['--class' => DeliveryStateSeeder::class, '--force' => true]);
            $results[8]['status'] = 'completed';

            return response()->json([
                'type' => 'success',
                'message' => 'All seeders completed successfully!',
                'data' => $results,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'type' => 'error',
                'message' => 'Seeder failed: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * Show subscription plan selection
     */
    public function showPlans()
    {
        $plans = SubscriptionPlan::where('is_active', true)
            ->orderBy('price', 'asc')
            ->get();

        return response()->json([
            'type' => 'success',
            'data' => $plans,
        ]);
    }

    /**
     * Create subscription (trial or paid)
     */
    public function createSubscription(Request $request)
    {
        $validated = $request->validate([
            'type' => 'required|in:trial,plan',
            'plan_id' => 'required_if:type,plan|exists:subscription_plans,id',
        ]);

        try {
            DB::beginTransaction();

            if ($validated['type'] === 'trial') {
                // Create trial subscription
                $subscription = \App\Http\Controllers\Admin\SubscriptionController::createTrialSubscription();
            } else {
                // Create paid subscription
                $plan = SubscriptionPlan::findOrFail($validated['plan_id']);

                $endDate = $plan->duration_months
                    ? now()->addMonths($plan->duration_months)
                    : null;

                $subscription = Subscription::create([
                    'store_id' => 1,
                    'plan_id' => $plan->id,
                    'start_date' => now(),
                    'end_date' => $endDate,
                    'status' => 'active',
                    'payment_method' => 'installer',
                    'amount_paid' => 0, // No payment during installation
                    'credits' => $plan->initial_credits ?? 0,
                ]);

                // Add credits if plan has them
                if ($plan->initial_credits > 0) {
                    \App\Models\CreditTransaction::create([
                        'subscription_id' => $subscription->id,
                        'type' => 'earned',
                        'amount' => $plan->initial_credits,
                        'balance_after' => $plan->initial_credits,
                        'service_type' => 'subscription',
                        'description' => "Credits from {$plan->name} plan (Installation)",
                        'metadata' => [
                            'plan_id' => $plan->id,
                            'source' => 'installer',
                        ],
                    ]);
                }
            }

            DB::commit();

            return response()->json([
                'type' => 'success',
                'message' => 'Subscription created successfully!',
                'data' => $subscription,
            ]);
        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'type' => 'error',
                'message' => 'Failed to create subscription: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * Save module selection to the active subscription's plan
     */
    public function savePlanModules(Request $request)
    {
        $validated = $request->validate([
            'modules' => 'required|array',
            'modules.*' => 'string',
        ]);

        try {
            $subscription = Subscription::whereIn('status', ['trial', 'active'])
                ->orderByDesc('id')
                ->first();

            if ($subscription && $subscription->plan_id) {
                $plan = SubscriptionPlan::find($subscription->plan_id);
                if ($plan) {
                    $plan->update(['modules' => $validated['modules']]);
                }
            }
            // For trial (no plan), modules are unconstrained — super admin can set via My Subscription

            return response()->json([
                'type' => 'success',
                'message' => 'Module configuration saved successfully!',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'type' => 'error',
                'message' => 'Failed to save modules: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * Create regular admin user (non-super admin)
     */
    public function createAdmin(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|unique:users,email',
            'phone' => 'required|string|max:20|unique:users,phone',
            'password' => 'required|string|min:8|confirmed',
        ]);

        try {
            $admin = DB::table('users')->insertGetId([
                'store_id' => 1,
                'name' => $validated['name'],
                'phone' => $validated['phone'],
                'email' => $validated['email'],
                'password' => \Illuminate\Support\Facades\Hash::make($validated['password']),
                'role' => 'admin',
                'is_active' => 1,
                'created_at' => now(),
                'updated_at' => now(),
                'is_super_admin' => false,
            ]);

            // Mark this admin as the owner of store 1
            DB::table('stores')->where('id', 1)->update(['owner_user_id' => $admin]);

            return response()->json([
                'type' => 'success',
                'message' => 'Admin user created successfully!',
                'data' => [
                    'name' => $validated['name'],
                    'email' => $validated['email'],
                    'password' => $validated['password'],
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'type' => 'error',
                'message' => 'Failed to create admin: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * Complete installation
     */
    public function complete()
    {
        try {
            // Create installation flag file
            Storage::disk('local')->put('installed', now()->toString());

            return response()->json([
                'type' => 'success',
                'message' => 'Installation completed successfully!',
                'data' => [
                    'super_admin' => [
                        'email' => 'admin@retaildaddy.com',
                        'password' => 'password',
                    ],
                    'login_url' => route('admin.login'),
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'type' => 'error',
                'message' => 'Failed to complete installation: '.$e->getMessage(),
            ], 500);
        }
    }
}
