<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Models\WhatsappTemplateMapping;
use Illuminate\Http\Request;
use Inertia\Inertia;

class MessageSettingsController extends Controller
{
    // All order-event trigger keys
    public const TRIGGERS = [
        'order_placed'              => 'Order Placed',
        'admin_order_notification'  => 'Admin Order Notification',
        'order_confirmed'           => 'Order Confirmed',
        'order_assigned'            => 'Order Assigned',
        'picked_up'                 => 'Picked Up',
        'out_for_delivery'          => 'Out for Delivery',
        'arriving_early'            => 'Arriving Early',
        'delivery_delayed'          => 'Delivery Delayed',
        'delivered'                 => 'Delivered',
        'order_cancelled'           => 'Order Cancelled',
        'order_completed'           => 'Order Completed',
        'return_scheduled'          => 'Return Scheduled',
        'return_picked_up'          => 'Return Picked Up',
        'return_rejected'           => 'Return Rejected',
        'cod_to_prepaid'            => 'COD to Prepaid Link',
    ];

    public function index()
    {
        $all = Setting::allSettings();

        // Build MSG91 trigger config
        $whatsapp = [];
        foreach (self::TRIGGERS as $key => $label) {
            $whatsapp[$key] = [
                'enabled'  => ($all["wa_trigger_{$key}_enabled"]  ?? '0') === '1',
                'template' => $all["wa_trigger_{$key}_template"] ?? '',
            ];
        }

        // Build Mail trigger config
        $mail = [];
        foreach (self::TRIGGERS as $key => $label) {
            $mail[$key] = [
                'enabled' => ($all["mail_trigger_{$key}_enabled"] ?? '0') === '1',
                'subject' => $all["mail_trigger_{$key}_subject"] ?? '',
                'body'    => $all["mail_trigger_{$key}_body"]    ?? '',
            ];
        }

        // SMTP config
        $smtp = [
            'host'       => $all['smtp_host']       ?? '',
            'port'       => $all['smtp_port']       ?? '587',
            'username'   => $all['smtp_username']   ?? '',
            'password'   => $all['smtp_password']   ?? '',
            'from_name'  => $all['smtp_from_name']  ?? '',
            'from_email' => $all['smtp_from_email'] ?? '',
            'encryption' => $all['smtp_encryption'] ?? 'tls',
        ];

        // Load trigger→template mappings scoped to the current user
        /** @var \App\Models\User $authUser */
        $authUser = auth()->user();
        $isSuperAdmin = (bool) ($authUser->is_super_admin ?? false);

        if ($isSuperAdmin) {
            $mappingRows = WhatsappTemplateMapping::whereNull('user_id')->get();
        } else {
            $mappingRows = WhatsappTemplateMapping::where('user_id', $authUser->id)->get();
            // Fall back to global seeded defaults when the admin has no personal mappings
            if ($mappingRows->isEmpty()) {
                $mappingRows = WhatsappTemplateMapping::whereNull('user_id')->get();
            }
        }

        $triggerMappings = [];
        foreach ($mappingRows as $m) {
            $triggerMappings[$m->trigger_key] = [
                'template_name'     => $m->template_name,
                'language'          => $m->language,
                'variable_mappings' => $m->variable_mappings ?? [],
            ];
        }

        // Does this regular admin have their own MSG91 credentials saved?
        $hasCustomCredentials = ! $isSuperAdmin
            && ! empty(Setting::get("user_{$authUser->id}_msg91_auth_key", ''))
            && ! empty(Setting::get("user_{$authUser->id}_msg91_integrated_number", ''));

        return Inertia::render('Admin/MessageSettings/Index', [
            'whatsapp'            => $whatsapp,
            'mail'                => $mail,
            'smtp'                => $smtp,
            'triggers'            => self::TRIGGERS,
            'triggerMappings'     => $triggerMappings,
            'isSuperAdmin'        => $isSuperAdmin,
            'hasCustomCredentials'=> $hasCustomCredentials,
        ]);
    }

    public function updateWhatsapp(Request $request)
    {
        $request->validate([
            'triggers'           => 'required|array',
            'triggers.*.enabled' => 'required|boolean',
            'triggers.*.template'=> 'nullable|string|max:200',
        ]);

        foreach ($request->triggers as $key => $cfg) {
            if (!array_key_exists($key, self::TRIGGERS)) continue;
            Setting::set("wa_trigger_{$key}_enabled",  $cfg['enabled']  ? '1' : '0');
            Setting::set("wa_trigger_{$key}_template", $cfg['template'] ?? '');
        }

        return response()->json([
            'type'    => 'success',
            'message' => 'WhatsApp trigger settings saved.',
        ]);
    }

    public function updateMail(Request $request)
    {
        $request->validate([
            'triggers'          => 'required|array',
            'triggers.*.enabled'=> 'required|boolean',
            'triggers.*.subject'=> 'nullable|string|max:300',
            'triggers.*.body'   => 'nullable|string',
        ]);

        foreach ($request->triggers as $key => $cfg) {
            if (!array_key_exists($key, self::TRIGGERS)) continue;
            Setting::set("mail_trigger_{$key}_enabled", $cfg['enabled']  ? '1' : '0');
            Setting::set("mail_trigger_{$key}_subject", $cfg['subject'] ?? '');
            Setting::set("mail_trigger_{$key}_body",    $cfg['body']    ?? '');
        }

        return response()->json([
            'type'    => 'success',
            'message' => 'Email trigger settings saved.',
        ]);
    }

    public function updateSmtp(Request $request)
    {
        $request->validate([
            'host'       => 'required|string|max:255',
            'port'       => 'required|integer|min:1|max:65535',
            'username'   => 'nullable|string|max:255',
            'password'   => 'nullable|string|max:255',
            'from_name'  => 'nullable|string|max:255',
            'from_email' => 'nullable|email|max:255',
            'encryption' => 'required|in:tls,ssl,none',
        ]);

        foreach (['host', 'port', 'username', 'password', 'from_name', 'from_email', 'encryption'] as $field) {
            Setting::set("smtp_{$field}", $request->input($field, ''));
        }

        return response()->json([
            'type'    => 'success',
            'message' => 'SMTP configuration saved.',
        ]);
    }
}
