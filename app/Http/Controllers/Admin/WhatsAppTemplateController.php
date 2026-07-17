<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Models\WhatsappTemplateMapping;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;

class WhatsAppTemplateController extends Controller
{
    protected string $authKey;

    protected string $integratedNumber;

    public function __construct()
    {
        $user = auth()->user();

        if ($user && ! $user->is_super_admin) {
            // Non-super-admins MUST use their own personal credentials.
            // They must NOT inherit ENV/global credentials for security.
            $creds = self::resolveUserCredentials($user->id);
        } else {
            $creds = self::resolveCredentials();
        }

        $this->authKey = $creds['auth_key'];
        $this->integratedNumber = $creds['integrated_number'];
    }

    //  Super-admin / env-level credentials
    public static function resolveCredentials(): array
    {
        $dbKey = Setting::get('msg91_auth_key', '');
        $dbNumber = Setting::get('msg91_integrated_number', '');
        $dbTpl = Setting::get('msg91_otp_template_name', '');
        $dbNs = Setting::get('msg91_namespace', '');
        $usingCustom = ! empty($dbKey) && ! empty($dbNumber);

        return [
            'auth_key' => $usingCustom ? $dbKey : config('services.msg91.auth_key', ''),
            'integrated_number' => $usingCustom ? $dbNumber : config('services.msg91.integrated_number', ''),
            'otp_template_name' => ($usingCustom && $dbTpl) ? $dbTpl : config('services.msg91.otp_template_name', 'raintech_otp'),
            'namespace' => ($usingCustom && $dbNs) ? $dbNs : config('services.msg91.namespace', ''),
            'using_custom' => $usingCustom,
        ];
    }

    //  Per-user credentials (settings keys: user_{id}_msg91_*)
    public static function resolveUserCredentials(int $userId): array
    {
        $dbKey = Setting::get("user_{$userId}_msg91_auth_key", '');
        $dbNumber = Setting::get("user_{$userId}_msg91_integrated_number", '');
        $dbTpl = Setting::get("user_{$userId}_msg91_otp_template_name", '');
        $dbNs = Setting::get("user_{$userId}_msg91_namespace", '');

        return [
            'auth_key' => $dbKey,
            'integrated_number' => $dbNumber,
            'otp_template_name' => $dbTpl ?: 'raintech_otp',
            'namespace' => $dbNs,
            'using_custom' => ! empty($dbKey) && ! empty($dbNumber),
        ];
    }

    //  Page
    public function index()
    {
        /** @var \App\Models\User $user */
        $user = auth()->user();
        $isSuperAdmin = (bool) $user->is_super_admin;

        if ($isSuperAdmin) {
            $creds = self::resolveCredentials();
            $rawKey = $creds['auth_key'];
            $masked = strlen($rawKey) > 8
                ? substr($rawKey, 0, 4).str_repeat('*', max(0, strlen($rawKey) - 8)).substr($rawKey, -4)
                : (empty($rawKey) ? '' : str_repeat('*', strlen($rawKey)));

            $credentialsPayload = [
                'using_custom' => $creds['using_custom'],
                'auth_key_masked' => $masked,
                'integrated_number' => $creds['integrated_number'],
                'otp_template_name' => $creds['otp_template_name'],
                'namespace' => $creds['namespace'],
                'env_integrated_number' => config('services.msg91.integrated_number', ''),
                'env_otp_template_name' => config('services.msg91.otp_template_name', 'raintech_otp'),
                'env_namespace' => config('services.msg91.namespace', ''),
            ];

            $rawMappings = WhatsappTemplateMapping::whereNull('user_id')
                ->get()->keyBy('trigger_key')
                ->map(fn ($m) => [
                    'template_name' => $m->template_name,
                    'language' => $m->language,
                    'variable_mappings' => $m->variable_mappings ?? [],
                ])->toArray();
        } else {
            $userCreds = self::resolveUserCredentials($user->id);
            $hasPersonal = ! empty($userCreds['auth_key']) && ! empty($userCreds['integrated_number']);

            // Use personal creds if set, otherwise fall back to global ENV creds for sending
            $activeCreds = $hasPersonal ? $userCreds : self::resolveCredentials();

            $rawKey = $userCreds['auth_key'];
            $masked = strlen($rawKey) > 8
                ? substr($rawKey, 0, 4).str_repeat('*', max(0, strlen($rawKey) - 8)).substr($rawKey, -4)
                : (empty($rawKey) ? '' : str_repeat('*', strlen($rawKey)));

            $credentialsPayload = [
                'using_custom' => $userCreds['using_custom'],
                'auth_key_masked' => $masked,
                'integrated_number' => $userCreds['integrated_number'],
                'otp_template_name' => $userCreds['otp_template_name'],
                'namespace' => $userCreds['namespace'],
                'env_integrated_number' => '',
                'env_otp_template_name' => '',
                'env_namespace' => '',
                'using_env_fallback' => ! $hasPersonal, // hint for the UI
            ];

            // Only show personal mappings — never expose global ENV/seeded mappings to non-super-admins.
            // If no personal credentials are set up, return empty mappings and let the
            // frontend show a "set up credentials" prompt.
            if (! $hasPersonal) {
                $rawMappings = [];
                $creds = ['auth_key' => '', 'integrated_number' => ''];
            } else {
                $rawMappings = WhatsappTemplateMapping::where('user_id', $user->id)
                    ->get()->keyBy('trigger_key')
                    ->map(fn ($m) => [
                        'template_name' => $m->template_name,
                        'language' => $m->language,
                        'variable_mappings' => $m->variable_mappings ?? [],
                    ])->toArray();
                $creds = $userCreds;
            }
        }

        return Inertia::render('Admin/WhatsAppTemplates/Index', [
            'isSuperAdmin' => $isSuperAdmin,
            'integratedNumber' => $creds['integrated_number'],
            'configured' => ! empty($creds['auth_key']) && ! empty($creds['integrated_number']),
            'credentials' => $credentialsPayload,
            'triggers' => MessageSettingsController::TRIGGERS,
            'triggerMappings' => $rawMappings,
        ]);
    }

    //  Save / Clear credentials
    public function saveCredentials(Request $request)
    {
        /** @var \App\Models\User $user */
        $user = auth()->user();
        $isSuperAdmin = (bool) $user->is_super_admin;
        $prefix = $isSuperAdmin ? '' : "user_{$user->id}_";
        $existingKey = Setting::get("{$prefix}msg91_auth_key", '');
        $hasExisting = ! empty($existingKey);

        $data = $request->validate([
            'auth_key' => $hasExisting ? 'nullable|string|min:10|max:200' : 'required|string|min:10|max:200',
            'integrated_number' => 'required|string|min:5|max:30',
            'otp_template_name' => 'nullable|string|max:100',
            'namespace' => 'nullable|string|max:200',
        ]);

        if (! empty($data['auth_key'])) {
            Setting::set("{$prefix}msg91_auth_key", $data['auth_key']);
        }
        Setting::set("{$prefix}msg91_integrated_number", $data['integrated_number']);
        Setting::set("{$prefix}msg91_otp_template_name", $data['otp_template_name'] ?? '');
        Setting::set("{$prefix}msg91_namespace", $data['namespace'] ?? '');

        return response()->json(['type' => 'success', 'message' => 'MSG91 credentials saved.']);
    }

    public function clearCredentials()
    {
        /** @var \App\Models\User $user */
        $user = auth()->user();
        $isSuperAdmin = (bool) $user->is_super_admin;
        $prefix = $isSuperAdmin ? '' : "user_{$user->id}_";

        Setting::set("{$prefix}msg91_auth_key", '');
        Setting::set("{$prefix}msg91_integrated_number", '');
        Setting::set("{$prefix}msg91_otp_template_name", '');
        Setting::set("{$prefix}msg91_namespace", '');

        $msg = $isSuperAdmin ? 'Custom credentials cleared. Reverted to ENV defaults.' : 'MSG91 credentials removed.';

        return response()->json(['type' => 'success', 'message' => $msg]);
    }

    //  Template proxy
    public function list(Request $request)
    {
        if (empty($this->authKey) || empty($this->integratedNumber)) {
            return response()->json(['status' => 'error', 'message' => 'MSG91 authkey or integrated number not configured.'], 422);
        }
        $params = array_filter([
            'template_name' => $request->query('template_name'),
            'template_status' => $request->query('template_status'),
            'template_language' => $request->query('template_language'),
        ], fn ($v) => ! is_null($v) && $v !== '');

        $response = Http::withHeaders(['authkey' => $this->authKey, 'accept' => 'application/json'])
            ->get("https://control.msg91.com/api/v5/whatsapp/get-template-client/{$this->integratedNumber}", $params);

        return response()->json($response->json(), $response->status());
    }

    public function store(Request $request)
    {
        $request->validate([
            'template_name' => ['required', 'string', 'regex:/^[a-z0-9_]+$/', 'max:100'],
            'language' => 'required|string|max:20',
            'category' => 'required|in:MARKETING,UTILITY,AUTHENTICATION',
            'components' => 'required|array|min:1',
        ]);

        if (empty($this->authKey) || empty($this->integratedNumber)) {
            return response()->json(['status' => 'error', 'message' => 'MSG91 authkey or integrated number not configured.'], 422);
        }

        $hasUrlButton = false;
        foreach ($request->components as $comp) {
            if (($comp['type'] ?? '') === 'BUTTONS') {
                foreach ($comp['buttons'] ?? [] as $btn) {
                    if (($btn['type'] ?? '') === 'URL') {
                        $hasUrlButton = true;
                    }
                }
            }
        }

        $payload = [
            'integrated_number' => $this->integratedNumber,
            'template_name' => $request->template_name,
            'language' => $request->language,
            'category' => $request->category,
            'button_url' => $hasUrlButton ? 'true' : 'false',
            'components' => $request->components,
        ];

        $response = Http::withHeaders(['authkey' => $this->authKey, 'content-type' => 'application/json'])
            ->post('https://api.msg91.com/api/v5/whatsapp/client-panel-template/', $payload);

        return response()->json($response->json(), $response->status());
    }

    public function destroy(string $templateId)
    {
        if (empty($this->authKey)) {
            return response()->json(['status' => 'error', 'message' => 'MSG91 authkey not configured.'], 422);
        }
        $response = Http::withHeaders(['authkey' => $this->authKey, 'content-type' => 'application/json'])
            ->delete("https://control.msg91.com/api/v5/whatsapp/client-panel-template/{$templateId}/");

        return response()->json($response->json(), $response->status());
    }

    //  Trigger mappings
    public function saveTriggerMapping(Request $request)
    {
        $data = $request->validate([
            'trigger_key' => ['required', 'string', 'in:'.implode(',', array_keys(MessageSettingsController::TRIGGERS))],
            'template_name' => 'required|string|max:100',
            'language' => 'required|string|max:20',
            'variable_mappings' => 'nullable|array',
            'variable_mappings.*.position' => 'required|integer|min:1',
            'variable_mappings.*.variable_key' => 'required|string|max:60',
        ]);

        /** @var \App\Models\User $user */
        $user = auth()->user();
        $userId = $user->is_super_admin ? null : $user->id;

        WhatsappTemplateMapping::updateOrCreate(
            ['user_id' => $userId, 'trigger_key' => $data['trigger_key']],
            [
                'template_name' => $data['template_name'],
                'language' => $data['language'],
                'variable_mappings' => $data['variable_mappings'] ?? [],
            ]
        );

        // Sync global Message Settings flags for super admin only
        if ($userId === null) {
            Setting::set("wa_trigger_{$data['trigger_key']}_enabled", '1');
            Setting::set("wa_trigger_{$data['trigger_key']}_template", $data['template_name']);
        }

        return response()->json(['type' => 'success', 'message' => 'Trigger mapping saved.']);
    }

    public function deleteTriggerMapping(string $triggerKey)
    {
        if (! array_key_exists($triggerKey, MessageSettingsController::TRIGGERS)) {
            return response()->json(['message' => 'Invalid trigger key.'], 422);
        }

        /** @var \App\Models\User $user */
        $user = auth()->user();
        $userId = $user->is_super_admin ? null : $user->id;

        WhatsappTemplateMapping::where('trigger_key', $triggerKey)
            ->where('user_id', $userId)
            ->delete();

        return response()->json(['type' => 'success', 'message' => 'Trigger mapping removed.']);
    }

    //  Send test
    public function sendTest(Request $request)
    {
        $data = $request->validate([
            'trigger_key' => ['required', 'string', 'in:'.implode(',', array_keys(MessageSettingsController::TRIGGERS))],
            'phone' => 'required|string|min:5|max:20',
            'sample_values' => 'nullable|array',
            'sample_values.*' => 'nullable|string|max:500',
        ]);

        if (empty($this->authKey) || empty($this->integratedNumber)) {
            return response()->json(['type' => 'error', 'message' => 'MSG91 authkey or integrated number not configured.'], 422);
        }

        /** @var \App\Models\User $user */
        $user = auth()->user();

        // Look up user-specific mapping first, then fall back to global seeded mapping
        $mapping = null;
        if (! $user->is_super_admin) {
            $mapping = WhatsappTemplateMapping::where('trigger_key', $data['trigger_key'])
                ->where('user_id', $user->id)
                ->first();
        }
        if (! $mapping) {
            $mapping = WhatsappTemplateMapping::where('trigger_key', $data['trigger_key'])
                ->whereNull('user_id')
                ->first();
        }

        if (! $mapping) {
            return response()->json(['type' => 'error', 'message' => 'No template mapped for this trigger yet.'], 422);
        }

        $phone = ltrim($data['phone'], '+');
        $sampleValues = array_values($data['sample_values'] ?? []);
        $components = [];
        // MSG91 uses 1-based body variable keys: body_1, body_2, ...
        foreach ($sampleValues as $idx => $val) {
            if ($val !== null && $val !== '') {
                $components['body_'.($idx + 1)] = ['type' => 'text', 'value' => (string) $val];
            }
        }

        // Use personal creds if available, otherwise fall back to global ENV creds
        if ($user->is_super_admin) {
            $creds = self::resolveCredentials();
        } else {
            $userCreds = self::resolveUserCredentials($user->id);
            $creds = (! empty($userCreds['auth_key']) && ! empty($userCreds['integrated_number']))
                ? $userCreds
                : self::resolveCredentials();
        }

        $payload = [
            'integrated_number' => $this->integratedNumber,
            'content_type' => 'template',
            'payload' => [
                'messaging_product' => 'whatsapp',
                'type' => 'template',
                'template' => [
                    'name' => $mapping->template_name,
                    'language' => ['code' => $mapping->language ?? 'en', 'policy' => 'deterministic'],
                    'namespace' => $creds['namespace'],
                    'to_and_components' => [['to' => [$phone], 'components' => (object) $components]],
                ],
            ],
        ];

        Log::info('MSG91 sendTest payload', ['payload' => $payload]);

        $response = Http::withHeaders(['Content-Type' => 'application/json', 'authkey' => $this->authKey])
            ->post('https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/', $payload);

        $responseBody = $response->json();

        Log::info('MSG91 sendTest response', ['status' => $response->status(), 'body' => $responseBody]);

        // MSG91 returns HTTP 200 even for errors — check response body for actual success
        // Success shape: {"status":"success","hasError":false,...}
        $isSuccess = $response->successful()
            && (($responseBody['status'] ?? '') === 'success' || ($responseBody['hasError'] ?? true) === false);

        if ($isSuccess) {
            return response()->json(['type' => 'success', 'message' => "Test message sent to +{$phone} successfully."]);
        }

        $errorMsg = $responseBody['message'] ?? ($responseBody['error'] ?? $responseBody['data'] ?? 'MSG91 returned an error.');

        return response()->json(['type' => 'error', 'message' => $errorMsg, 'detail' => $responseBody], 422);
    }
}
