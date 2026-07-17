# WhatsApp Feature Implementation Guide

## Using MSG91 + Laravel + Inertia/React

> This document explains how WhatsApp template management, automated trigger notifications,
> and bulk campaign sending were implemented in this project. Use it as a reference to
> replicate the same feature in any other Laravel application.

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Prerequisites & Configuration](#2-prerequisites--configuration)
3. [Database Schema](#3-database-schema)
4. [MSG91Service — Core Sending Logic](#4-msg91service--core-sending-logic)
5. [Page 1 — WhatsApp Templates (`/admin/whatsapp-templates`)](#5-page-1--whatsapp-templates)
6. [Page 2 — WhatsApp Campaign (`/admin/whatsapp-campaign`)](#6-page-2--whatsapp-campaign)
7. [Page 3 — Message Settings (`/admin/message-settings`)](#7-page-3--message-settings)
8. [Multi-Tenant Credential Resolution](#8-multi-tenant-credential-resolution)
9. [Trigger → Template Mappings (Seeded Defaults)](#9-trigger--template-mappings-seeded-defaults)
10. [Queued Campaign Job](#10-queued-campaign-job)
11. [Routes Reference](#11-routes-reference)
12. [End-to-End Flow Diagrams](#12-end-to-end-flow-diagrams)
13. [Replication Checklist](#13-replication-checklist)

---

## 1. Architecture Overview

```
Admin Panel (React/Inertia)
        │
        ├── /admin/whatsapp-templates   → WhatsAppTemplateController
        │       • Manage MSG91 credentials per admin
        │       • Browse / create / delete templates via MSG91 API proxy
        │       • Map each order-event trigger to a template + variables
        │
        ├── /admin/whatsapp-campaign    → WhatsAppCampaignController
        │       • Create reusable campaign templates (local DB + MSG91 approval)
        │       • Build bulk campaigns (upload phone list, pick template)
        │       • Launch / resend / delete campaigns
        │
        └── /admin/message-settings     → MessageSettingsController
                • Toggle each trigger on/off
                • Override template name per trigger
                • Also manages email (SMTP) triggers


Backend Services
        ├── MSG91Service          → all WhatsApp HTTP calls (OTP, order events)
        ├── ProcessWhatsAppCampaignJob → bulk send via Laravel Queue
        └── WhatsAppTemplateController::resolveCredentials() (static helper)


External
        └── MSG91 REST API (api.msg91.com / control.msg91.com)
```

---

## 2. Prerequisites & Configuration

### 2.1 MSG91 Account Setup

1. Sign up at [msg91.com](https://msg91.com) and enable the **WhatsApp Business API**.
2. Get your **Auth Key** from the MSG91 dashboard.
3. Note your **Integrated Number** (the WhatsApp Business number you registered, with country code, e.g. `919876543210`).
4. Note your **Namespace** (a UUID tied to your WhatsApp Business Account — found in the MSG91 template section).

### 2.2 Laravel `.env` Variables

```dotenv
MSG91_AUTH_KEY=your_authkey_here
MSG91_INTEGRATED_NUMBER=919876543210
MSG91_OTP_TEMPLATE_NAME=raintech_otp
MSG91_NAMESPACE=916ca05b_dcf4_47c7_a91d_1aa72b71c94c
```

### 2.3 `config/services.php`

```php
'msg91' => [
    'auth_key'                   => env('MSG91_AUTH_KEY'),
    'integrated_number'          => env('MSG91_INTEGRATED_NUMBER', ''),
    'otp_template_name'          => env('MSG91_OTP_TEMPLATE_NAME', 'my_otp'),
    'order_status_template_name' => env('MSG91_ORDER_STATUS_TEMPLATE_NAME', 'order_status_notification'),
    'namespace'                  => env('MSG91_NAMESPACE', ''),
],
```

### 2.4 Queue Driver

Bulk campaigns use Laravel Queue. For production, set `QUEUE_CONNECTION=database` (or Redis).
Run the worker:

```bash
php artisan queue:work --sleep=3 --tries=3
```

---

## 3. Database Schema

Four migrations were added:

### 3.1 `whatsapp_template_mappings`

Maps each order-event trigger to a MSG91 template name. Supports per-user overrides.

```php
Schema::create('whatsapp_template_mappings', function (Blueprint $table) {
    $table->id();
    $table->unsignedBigInteger('user_id')->nullable(); // null = global / super-admin
    $table->foreign('user_id')->references('id')->on('users')->nullOnDelete();
    $table->string('trigger_key', 60);   // e.g. 'order_placed', 'delivered'
    $table->string('template_name', 100); // MSG91 template identifier (snake_case)
    $table->string('language', 20)->default('en');
    $table->json('variable_mappings')->nullable(); // [{"position":1,"variable_key":"order_number"}]
    $table->unique(['user_id', 'trigger_key'], 'wtm_user_trigger_unique');
    $table->timestamps();
});
```

### 3.2 `whatsapp_campaigns`

Stores bulk campaigns (one row per campaign).

```php
Schema::create('whatsapp_campaigns', function (Blueprint $table) {
    $table->id();
    $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
    $table->string('name', 200);
    $table->string('template_name', 100);
    $table->string('language', 20)->default('en');
    $table->string('namespace', 500)->nullable();
    $table->json('variable_values')->nullable(); // {"1": "Hello", "2": "World"}
    $table->enum('status', ['draft', 'queued', 'running', 'completed', 'failed'])->default('draft');
    $table->unsignedInteger('total_count')->default(0);
    $table->unsignedInteger('sent_count')->default(0);
    $table->unsignedInteger('failed_count')->default(0);
    $table->timestamps();
});
```

### 3.3 `whatsapp_campaign_contacts`

One row per phone number per campaign.

```php
Schema::create('whatsapp_campaign_contacts', function (Blueprint $table) {
    $table->id();
    $table->foreignId('campaign_id')->constrained('whatsapp_campaigns')->cascadeOnDelete();
    $table->string('phone', 25);
    $table->enum('status', ['pending', 'sent', 'failed'])->default('pending');
    $table->string('error', 500)->nullable();
    $table->timestamp('sent_at')->nullable();
});
```

### 3.4 `wacampaign_templates`

Local mirror of campaign templates (before Meta/MSG91 approval).

```php
Schema::create('wacampaign_templates', function (Blueprint $table) {
    $table->id();
    $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
    $table->string('name', 200);           // friendly display name
    $table->string('template_name', 100);  // snake_case identifier for MSG91
    $table->string('language', 20)->default('en');
    $table->string('namespace', 500)->nullable();
    $table->enum('category', ['MARKETING', 'UTILITY', 'AUTHENTICATION'])->default('MARKETING');
    $table->text('body_text');             // body with {{1}} {{2}} placeholders
    $table->string('header_image_url', 2048)->nullable();
    $table->json('variable_samples')->nullable(); // sample values for approval
    $table->unsignedTinyInteger('variable_count')->default(0);
    $table->string('approval_status', 30)->nullable(); // PENDING, APPROVED, REJECTED
    $table->timestamp('status_synced_at')->nullable();
    $table->string('rejection_reason', 500)->nullable();
    $table->timestamps();
});
```

---

## 4. MSG91Service — Core Sending Logic

**File:** `app/Services/MSG91Service.php`

This service is the single point of contact for all outgoing WhatsApp messages.

### 4.1 Constructor — Credential Resolution

```php
public function __construct(CreditService $creditService)
{
    $dbKey    = Setting::get('msg91_auth_key', '');
    $dbNumber = Setting::get('msg91_integrated_number', '');
    $usingCustom = !empty($dbKey) && !empty($dbNumber);

    // DB settings override .env/config
    $this->authKey          = $usingCustom ? $dbKey    : config('services.msg91.auth_key');
    $this->integratedNumber = $usingCustom ? $dbNumber : config('services.msg91.integrated_number');
    // ...
}
```

### 4.2 Trigger Enable/Disable Check

Every trigger method calls `isTriggerEnabled()` before sending. This allows the admin to
turn off individual notifications from the Message Settings page.

```php
public function isTriggerEnabled(string $key): bool
{
    $val = Setting::get("wa_trigger_{$key}_enabled", null);
    if ($val === '0') return false;
    if ($val === '1') return true;

    // Default: enabled if a seeded global mapping exists
    return WhatsappTemplateMapping::whereNull('user_id')
        ->where('trigger_key', $key)
        ->exists();
}
```

### 4.3 Template Resolution

```php
public function getTriggerTemplate(string $key, string $fallback = ''): string
{
    // 1. Explicit override from Message Settings UI
    $tpl = Setting::get("wa_trigger_{$key}_template", '');
    if ($tpl !== '') return $tpl;

    // 2. Seeded global mapping (user_id IS NULL)
    $seeded = WhatsappTemplateMapping::whereNull('user_id')
        ->where('trigger_key', $key)->value('template_name');
    if ($seeded) return $seeded;

    // 3. Hard-coded fallback (only when using ENV credentials)
    return $this->usingCustomCredentials ? '' : $fallback;
}
```

### 4.4 Sending a WhatsApp Message (MSG91 Bulk API)

All messages — OTP, order events — use the same MSG91 endpoint:

```
POST https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/
Headers:
  Content-Type: application/json
  authkey: <MSG91_AUTH_KEY>
```

**Payload structure:**

```json
{
    "integrated_number": "919876543210",
    "content_type": "template",
    "payload": {
        "messaging_product": "whatsapp",
        "type": "template",
        "template": {
            "name": "your_template_name",
            "language": { "code": "en", "policy": "deterministic" },
            "namespace": "your-namespace-uuid",
            "to_and_components": [
                {
                    "to": ["919876543210"],
                    "components": {
                        "body_1": { "type": "text", "value": "ORDER-123" },
                        "body_2": {
                            "type": "text",
                            "value": "Tomorrow 10am–12pm"
                        }
                    }
                }
            ]
        }
    }
}
```

**Key rules:**

- Variable keys are `body_1`, `body_2`, … (1-based, matching `{{1}}`, `{{2}}` in the template body).
- For image headers, use `header_1` with `"type": "image"`.
- For URL button variables, use `button_1` with `"subtype": "url"`.
- Strip the `+` from phone numbers before sending.
- `namespace` is required if your account uses it.

### 4.5 Supported Trigger Methods in MSG91Service

| Method                         | Trigger Key                                                                 | Variables Sent                                                     |
| ------------------------------ | --------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `sendWhatsAppOTP()`            | _(no trigger toggle)_                                                       | `body_1` = OTP                                                     |
| `sendOrderConfirmation()`      | `order_placed`                                                              | order_id, delivery_time, contact                                   |
| `sendAdminOrderNotification()` | `admin_order_notification`                                                  | order_id, amount, payment_mode, address, time_slot, customer_phone |
| `sendOrderStatusUpdate()`      | `order_confirmed`, `out_for_delivery`, `delivered`, `order_cancelled`, etc. | order_id, status                                                   |
| `sendReturnNotification()`     | `return_scheduled`, `return_picked_up`, `return_rejected`                   | order_id, status                                                   |
| `sendCodToPrepaidLink()`       | `cod_to_prepaid`                                                            | link                                                               |

---

## 5. Page 1 — WhatsApp Templates

**URL:** `/admin/whatsapp-templates`  
**Controller:** `app/Http/Controllers/Admin/WhatsAppTemplateController.php`  
**Frontend:** `resources/js/pages/Admin/WhatsAppTemplates/Index.tsx`

This page has **three sections**:

### 5.1 MSG91 Credentials Panel

Allows each admin (or super-admin) to configure their own MSG91 credentials
stored in the `settings` table.

**Save endpoint:**

```
POST /admin/whatsapp-credentials
Body: { auth_key, integrated_number, otp_template_name, namespace }
```

**Clear endpoint:**

```
DELETE /admin/whatsapp-credentials
```

**How credentials are stored:**

- Super-admin: keys `msg91_auth_key`, `msg91_integrated_number`, `msg91_namespace`, `msg91_otp_template_name`
- Regular admin (user_id = 5): keys `user_5_msg91_auth_key`, `user_5_msg91_integrated_number`, etc.

The `auth_key` is masked in the UI (only first 4 and last 4 characters shown).

### 5.2 Template Manager (MSG91 API Proxy)

Allows admins to **browse**, **create**, and **delete** Meta-approved templates directly
through the MSG91 API — no need to visit the MSG91 dashboard.

**List templates** (proxy to MSG91):

```
GET /admin/whatsapp-templates/list
Query params (optional): template_name, template_status, template_language

Proxied to:
GET https://control.msg91.com/api/v5/whatsapp/get-template-client/{integratedNumber}
Headers: authkey: <auth_key>
```

**Create template** (proxy to MSG91):

```
POST /admin/whatsapp-templates
Body:
{
  "template_name": "order_status_notification",  // snake_case only
  "language": "en",
  "category": "UTILITY",                          // MARKETING | UTILITY | AUTHENTICATION
  "components": [
    { "type": "BODY", "text": "Your order {{1}} is now {{2}}." },
    { "type": "BUTTONS", "buttons": [{ "type": "QUICK_REPLY", "text": "Track Order" }] }
  ]
}

Proxied to:
POST https://api.msg91.com/api/v5/whatsapp/client-panel-template/
```

**Delete template:**

```
DELETE /admin/whatsapp-templates/{templateId}

Proxied to:
DELETE https://control.msg91.com/api/v5/whatsapp/client-panel-template/{templateId}/
```

### 5.3 Trigger → Template Mapping

Maps each order-event trigger (e.g., `order_placed`) to a specific MSG91 template name,
plus defines which variable positions carry which runtime values.

**Save mapping:**

```
POST /admin/whatsapp-trigger-mappings
Body:
{
  "trigger_key": "order_placed",
  "template_name": "formal_order_confirmation_with_contact",
  "language": "en",
  "variable_mappings": [
    { "position": 1, "variable_key": "order_number" },
    { "position": 2, "variable_key": "eta" },
    { "position": 3, "variable_key": "store_phone" }
  ]
}
```

**Delete mapping:**

```
DELETE /admin/whatsapp-trigger-mappings/{triggerKey}
```

**Send test message:**

```
POST /admin/whatsapp-test-message
Body:
{
  "trigger_key": "order_placed",
  "phone": "919876543210",
  "sample_values": ["ORDER-001", "Tomorrow 10–12am", "+91 98765 43210"]
}
```

The `variable_key` values are informational labels shown in the UI. At runtime, `MSG91Service`
fills `body_1`, `body_2`, `body_3`, … with actual runtime values (order ID, ETA, etc.).

---

## 6. Page 2 — WhatsApp Campaign

**URL:** `/admin/whatsapp-campaign`  
**Controller:** `app/Http/Controllers/Admin/WhatsAppCampaignController.php`  
**Frontend:** `resources/js/pages/Admin/WhatsappCampaign/Index.tsx`

This page has **two sub-sections**: Campaign Templates and Campaigns.

### 6.1 Campaign Templates (local DB + MSG91 approval)

Campaign templates are stored locally in `wacampaign_templates` AND submitted to MSG91 for
Meta approval — because WhatsApp requires every template to be pre-approved before bulk use.

**Create campaign template:**

```
POST /admin/whatsapp-campaign/templates
Body:
{
  "name": "Welcome Offer",                      // display name
  "template_name": "welcome_offer_jan",         // snake_case, used in MSG91
  "language": "en",
  "namespace": "optional-uuid",
  "category": "MARKETING",
  "body_text": "Hi {{1}}, get 20% off with code {{2}}!",
  "header_image_url": "https://example.com/banner.jpg",  // optional
  "variable_samples": { "1": "Rahul", "2": "WELCOME20" } // sample values for Meta approval
}
```

**What happens on create:**

1. `variable_count` is auto-detected by counting `{{n}}` placeholders in `body_text`.
2. Record is saved locally with `approval_status = null`.
3. If a `header_image_url` is provided, the image is downloaded server-side and uploaded to MSG91's sample-media-upload API to get a `header_handle` token (required by Meta).
4. The full template is submitted to MSG91 for Meta approval.
5. On success, `approval_status` is set to `PENDING`.

**Sync approval status:**

```
POST /admin/whatsapp-campaign/templates/{id}/sync-status
```

Calls `GET https://control.msg91.com/api/v5/whatsapp/get-template-client/{integratedNumber}`
and updates the local `approval_status` to `APPROVED`, `REJECTED`, or `PENDING`.

**Test a template:**

```
POST /admin/whatsapp-campaign/templates/{id}/test
Body: { "phone": "919876543210" }
```

Sends a real message using the stored `variable_samples` values.

**Delete campaign template:**

```
DELETE /admin/whatsapp-campaign/templates/{id}
```

Only deletes the local record. The template on MSG91/Meta side must be deleted separately
from the MSG91 dashboard or via the WhatsApp Templates page.

### 6.2 Campaigns (Bulk Sending)

**Create campaign (saves as draft):**

```
POST /admin/whatsapp-campaign
Body:
{
  "name": "January Sale Blast",
  "template_name": "welcome_offer_jan",
  "language": "en",
  "namespace": "optional-uuid",
  "variable_values": { "1": "Friend", "2": "SALE30" },
  "phones": ["919876543210", "918765432109", ...]   // up to 10,000 numbers
}
```

The phones list is batch-inserted into `whatsapp_campaign_contacts` (500 rows per INSERT).
The campaign is saved with `status = 'draft'`.

**Launch campaign:**

```
POST /admin/whatsapp-campaign/{id}/launch
```

Sets `status = 'queued'` and dispatches `ProcessWhatsAppCampaignJob`.

**Resend completed campaign:**

```
POST /admin/whatsapp-campaign/{id}/resend
```

Resets all contacts to `pending` and re-dispatches the job.

**Delete campaign:**

```
DELETE /admin/whatsapp-campaign/{id}
```

Only allowed for `draft`, `failed`, or `completed` campaigns. Contacts are cascade-deleted.

**Campaign status lifecycle:**

```
draft → queued → running → completed
                         ↘ failed
```

---

## 7. Page 3 — Message Settings

**URL:** `/admin/message-settings`  
**Controller:** `app/Http/Controllers/Admin/MessageSettingsController.php`  
**Frontend:** `resources/js/pages/Admin/MessageSettings/Index.tsx`

This page lets admins control **which automated WhatsApp notifications are active**.

### 7.1 Supported Triggers

Defined as a constant in `MessageSettingsController::TRIGGERS`:

| Key                        | Label                    |
| -------------------------- | ------------------------ |
| `order_placed`             | Order Placed             |
| `admin_order_notification` | Admin Order Notification |
| `order_confirmed`          | Order Confirmed          |
| `order_assigned`           | Order Assigned           |
| `picked_up`                | Picked Up                |
| `out_for_delivery`         | Out for Delivery         |
| `arriving_early`           | Arriving Early           |
| `delivery_delayed`         | Delivery Delayed         |
| `delivered`                | Delivered                |
| `order_cancelled`          | Order Cancelled          |
| `order_completed`          | Order Completed          |
| `return_scheduled`         | Return Scheduled         |
| `return_picked_up`         | Return Picked Up         |
| `return_rejected`          | Return Rejected          |
| `cod_to_prepaid`           | COD to Prepaid Link      |

### 7.2 Settings Stored

Each trigger stores two keys in the `settings` table:

| Setting Key                 | Description                       |
| --------------------------- | --------------------------------- |
| `wa_trigger_{key}_enabled`  | `'1'` (on) or `'0'` (off)         |
| `wa_trigger_{key}_template` | Override template name (optional) |

### 7.3 Update WhatsApp Triggers

```
POST /admin/message-settings/whatsapp
Body:
{
  "triggers": {
    "order_placed":   { "enabled": true,  "template": "formal_order_confirmation_with_contact" },
    "delivered":      { "enabled": true,  "template": "" },
    "order_cancelled":{ "enabled": false, "template": "" }
  }
}
```

### 7.4 Email & SMTP (also on this page)

Email triggers and SMTP configuration are handled by the same controller:

```
POST /admin/message-settings/mail    → updateMail()
POST /admin/message-settings/smtp   → updateSmtp()
```

---

## 8. Multi-Tenant Credential Resolution

The system supports two admin tiers:

```
Super-Admin
  └── Uses global ENV/DB credentials
      Settings keys: msg91_auth_key, msg91_integrated_number, msg91_namespace

Regular Admin (user_id = N)
  └── Primary:  user_N_msg91_auth_key, user_N_msg91_integrated_number
  └── Fallback: global ENV credentials (if personal creds not set)
```

**Resolution logic (used everywhere — service, controllers, job):**

```php
// WhatsAppTemplateController (static helpers)
public static function resolveCredentials(): array        // global (super-admin / ENV)
public static function resolveUserCredentials(int $userId): array  // per-user

// Pattern used in every method:
if ($user->is_super_admin) {
    $creds = WhatsAppTemplateController::resolveCredentials();
} else {
    $userCreds = WhatsAppTemplateController::resolveUserCredentials($user->id);
    $creds = (!empty($userCreds['auth_key']) && !empty($userCreds['integrated_number']))
        ? $userCreds
        : WhatsAppTemplateController::resolveCredentials(); // ENV fallback
}
```

Similarly, `WhatsappTemplateMapping` rows are scoped:

- `user_id IS NULL` → global defaults (apply to all admins without personal mappings)
- `user_id = N` → personal overrides for that admin

---

## 9. Trigger → Template Mappings (Seeded Defaults)

**File:** `database/seeders/WhatsappTemplateMappingSeeder.php`

Run this seeder to populate the global defaults so the system works out-of-the-box:

```bash
php artisan db:seed --class=WhatsappTemplateMappingSeeder
```

Default mappings seeded:

| Trigger Key                | Template Name                            | Variables                                                                                |
| -------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------- |
| `order_placed`             | `formal_order_confirmation_with_contact` | order_number, eta, store_phone                                                           |
| `admin_order_notification` | `order_placed_notification_admin`        | order_number, order_total, payment_mode, delivery_address, delivery_date, customer_phone |
| `order_confirmed`          | `order_status_notification`              | order_number, order_status                                                               |
| `out_for_delivery`         | `order_status_notification`              | order_number, order_status                                                               |
| `delivered`                | `order_status_notification`              | order_number, order_status                                                               |
| `order_cancelled`          | `order_status_notification`              | order_number, order_status                                                               |
| `order_completed`          | `order_status_notification`              | order_number, order_status                                                               |
| `return_scheduled`         | `order_status_notification`              | order_number, order_status                                                               |
| `return_picked_up`         | `order_status_notification`              | order_number, order_status                                                               |

You must create these templates in MSG91 with the exact `template_name` values above and get
them approved by Meta before the notifications will work.

---

## 10. Queued Campaign Job

**File:** `app/Jobs/ProcessWhatsAppCampaignJob.php`

```php
class ProcessWhatsAppCampaignJob implements ShouldQueue
{
    public int $timeout = 600; // 10 minutes max

    public function handle(): void
    {
        // 1. Load campaign and set status = 'running'
        // 2. Resolve MSG91 credentials for campaign owner
        // 3. Build static body components from variable_values
        // 4. ChunkById(50) through pending contacts
        //    → For each batch: send bulk to MSG91, update contact statuses
        // 5. After all batches: set final status = 'completed' or 'failed'
    }
}
```

**Key implementation details:**

- Contacts are processed in **batches of 50** to respect MSG91 rate limits.
- Phone numbers are validated with `preg_match('/^\d{10,15}$/', $p)` before sending.
- Failed batches are individually recorded with error messages.
- If `queue.default === 'sync'` (local dev), the job is dispatched synchronously.
- A failed campaign can be **retried** via the Resend button — all contacts are reset to `pending`.

**MSG91 batch payload pattern:**

```json
{
    "integrated_number": "919876543210",
    "content_type": "template",
    "payload": {
        "messaging_product": "whatsapp",
        "type": "template",
        "template": {
            "name": "welcome_offer_jan",
            "language": { "code": "en", "policy": "deterministic" },
            "namespace": "uuid-here",
            "to_and_components": [
                {
                    "to": ["919876543210", "918765432109", "917654321098"],
                    "components": {
                        "body_1": { "type": "text", "value": "Friend" },
                        "body_2": { "type": "text", "value": "SALE30" }
                    }
                }
            ]
        }
    }
}
```

Note: All recipients in a single batch share the **same variable values**. For personalized
variables per recipient, you would need one `to_and_components` entry per recipient.

---

## 11. Routes Reference

All routes are under the `auth:admin` + subscription middleware group in `routes/admin.php`.

### Message Settings

| Method | URL                                | Action                        |
| ------ | ---------------------------------- | ----------------------------- |
| GET    | `/admin/message-settings`          | Show settings page            |
| POST   | `/admin/message-settings/whatsapp` | Save WhatsApp trigger toggles |
| POST   | `/admin/message-settings/mail`     | Save email trigger settings   |
| POST   | `/admin/message-settings/smtp`     | Save SMTP configuration       |

### WhatsApp Templates

| Method | URL                                             | Action                          |
| ------ | ----------------------------------------------- | ------------------------------- |
| GET    | `/admin/whatsapp-templates`                     | Show templates page             |
| GET    | `/admin/whatsapp-templates/list`                | Proxy list from MSG91           |
| POST   | `/admin/whatsapp-templates`                     | Create template via MSG91       |
| DELETE | `/admin/whatsapp-templates/{templateId}`        | Delete template via MSG91       |
| POST   | `/admin/whatsapp-trigger-mappings`              | Save trigger → template mapping |
| DELETE | `/admin/whatsapp-trigger-mappings/{triggerKey}` | Remove trigger mapping          |
| POST   | `/admin/whatsapp-test-message`                  | Send test message for a trigger |
| POST   | `/admin/whatsapp-credentials`                   | Save MSG91 credentials          |
| DELETE | `/admin/whatsapp-credentials`                   | Clear MSG91 credentials         |

### WhatsApp Campaigns

| Method | URL                                                   | Action                                 |
| ------ | ----------------------------------------------------- | -------------------------------------- |
| GET    | `/admin/whatsapp-campaign`                            | Show campaigns page                    |
| POST   | `/admin/whatsapp-campaign`                            | Create campaign (draft)                |
| POST   | `/admin/whatsapp-campaign/{id}/launch`                | Queue campaign for sending             |
| POST   | `/admin/whatsapp-campaign/{id}/resend`                | Resend completed campaign              |
| DELETE | `/admin/whatsapp-campaign/{id}`                       | Delete draft/failed/completed campaign |
| POST   | `/admin/whatsapp-campaign/templates`                  | Create campaign template               |
| DELETE | `/admin/whatsapp-campaign/templates/{id}`             | Delete campaign template               |
| POST   | `/admin/whatsapp-campaign/templates/{id}/sync-status` | Sync approval status from MSG91        |
| POST   | `/admin/whatsapp-campaign/templates/{id}/test`        | Send test message                      |

---

## 12. End-to-End Flow Diagrams

### 12.1 Order Placed Notification Flow

```
Customer places order
        │
        ▼
OrderController::store()
        │
        ▼
MSG91Service::sendOrderConfirmation($phone, $orderId, $eta, $contact)
        │
        ├── isTriggerEnabled('order_placed') ──→ false? Return early
        │
        ├── hasCreditFor(4) ──→ false? Return early (insufficient credits)
        │
        ├── getTriggerTemplate('order_placed', 'formal_order_confirmation_with_contact')
        │       └── Checks: settings key → seeded mapping → fallback
        │
        ├── Build MSG91 payload (body_1=orderId, body_2=eta, body_3=contact)
        │
        ├── POST to MSG91 bulk API
        │
        └── On success: deduct 4 credits, log success
            On failure: log error
```

### 12.2 Campaign Launch Flow

```
Admin clicks "Launch Campaign"
        │
        ▼
POST /admin/whatsapp-campaign/{id}/launch
        │
        ▼
WhatsAppCampaignController::launch()
        │
        ├── Update status = 'queued'
        ├── Reset failed contacts to 'pending'
        └── Dispatch ProcessWhatsAppCampaignJob
                │
                ▼
        ProcessWhatsAppCampaignJob::handle()
                │
                ├── status = 'running'
                ├── Resolve MSG91 credentials for campaign owner
                ├── ChunkById(50) pending contacts
                │       │
                │       └── For each batch:
                │               ├── Validate phone formats
                │               ├── POST to MSG91 bulk API
                │               ├── On success: mark contacts 'sent', increment sent_count
                │               └── On failure: mark contacts 'failed', increment failed_count
                │
                └── Final status: 'completed' or 'failed'
```

### 12.3 Campaign Template Approval Flow

```
Admin fills template form (name, body, image, variables)
        │
        ▼
POST /admin/whatsapp-campaign/templates
        │
        ├── Save to wacampaign_templates (approval_status = NULL)
        │
        ├── If header_image_url provided:
        │       ├── Download image server-side
        │       ├── Upload to MSG91 sample-media-upload API
        │       └── Get back header_handle token
        │
        ├── Build components: [HEADER (with handle), BODY (with examples)]
        │
        ├── POST https://api.msg91.com/api/v5/whatsapp/client-panel-template/
        │
        └── On success: update approval_status = 'PENDING'
            On failure: return warning (local record kept)

Admin periodically clicks "Sync Status"
        │
        ▼
POST /admin/whatsapp-campaign/templates/{id}/sync-status
        │
        └── GET MSG91 template list → find matching language → update approval_status
            (PENDING → APPROVED or REJECTED)
```

---

## 13. Replication Checklist

Use this checklist when implementing these features in a new Laravel application:

### Setup

- [ ] Create MSG91 account and register a WhatsApp Business number
- [ ] Add `MSG91_AUTH_KEY`, `MSG91_INTEGRATED_NUMBER`, `MSG91_NAMESPACE` to `.env`
- [ ] Add MSG91 entry to `config/services.php`
- [ ] Set up `QUEUE_CONNECTION` (database or redis) for bulk campaigns
- [ ] Configure a `settings` table with `key`/`value` columns and a `Setting::get/set` helper

### Migrations

- [ ] Create `whatsapp_template_mappings` table
- [ ] Add `user_id` (nullable FK) to `whatsapp_template_mappings` for multi-tenant support
- [ ] Create `whatsapp_campaigns` table
- [ ] Create `whatsapp_campaign_contacts` table
- [ ] Create `wacampaign_templates` table (add `header_image_url`, `variable_samples`, `approval_status`, `rejection_reason`, `status_synced_at` columns)

### Models

- [ ] `WhatsappTemplateMapping` — fillable + JSON cast for `variable_mappings`
- [ ] `WhatsappCampaign` — fillable + JSON cast for `variable_values`, `hasMany contacts()`
- [ ] `WhatsappCampaignContact` — fillable, `timestamps = false`
- [ ] `WacampaignTemplate` — fillable + JSON cast for `variable_samples`, datetime cast for `status_synced_at`

### Services & Jobs

- [ ] Create `MSG91Service` with `sendWhatsAppOTP()` and trigger-specific send methods
- [ ] Implement `isTriggerEnabled()` and `getTriggerTemplate()` helpers
- [ ] Create `ProcessWhatsAppCampaignJob` using `ShouldQueue`, batch contacts 50 at a time

### Controllers

- [ ] `WhatsAppTemplateController` — credentials CRUD, MSG91 proxy (list/create/delete), trigger mappings, test send
- [ ] `WhatsAppCampaignController` — campaign CRUD, launch/resend, campaign template CRUD + sync + test
- [ ] `MessageSettingsController` — define `TRIGGERS` constant, read/write `wa_trigger_*` settings

### Seeder

- [ ] Create `WhatsappTemplateMappingSeeder` with global defaults (user_id = NULL)
- [ ] Run seeder: `php artisan db:seed --class=WhatsappTemplateMappingSeeder`

### Templates in MSG91

- [ ] Create all required templates in MSG91 dashboard
- [ ] Get Meta approval for each template (takes 1–24 hours)
- [ ] Note the exact `template_name` (snake_case) and `namespace`

### Integration Points

- [ ] Call `MSG91Service::sendOrderConfirmation()` from order creation logic
- [ ] Call `MSG91Service::sendOrderStatusUpdate()` from order status change logic
- [ ] Call `MSG91Service::sendWhatsAppOTP()` from OTP generation logic
- [ ] Wire admin notification calls for new order events

### Routes

- [ ] Add all routes under an authenticated admin middleware group
- [ ] Protect with authorization so regular admins only see their own campaigns/templates

---

## Appendix: MSG91 API Reference

| Purpose                                | Method | Endpoint                                                                           |
| -------------------------------------- | ------ | ---------------------------------------------------------------------------------- |
| Send WhatsApp message (bulk)           | POST   | `https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/`            |
| Create template                        | POST   | `https://api.msg91.com/api/v5/whatsapp/client-panel-template/`                     |
| List templates                         | GET    | `https://control.msg91.com/api/v5/whatsapp/get-template-client/{integratedNumber}` |
| Delete template                        | DELETE | `https://control.msg91.com/api/v5/whatsapp/client-panel-template/{templateId}/`    |
| Upload sample media (for header image) | POST   | `https://api.msg91.com/api/v5/whatsapp/sample-media-upload/`                       |

**Authentication:** All MSG91 API calls use the header `authkey: <your_auth_key>`.

**Sample media upload for header image:**

```
POST https://api.msg91.com/api/v5/whatsapp/sample-media-upload/
Headers: authkey: <auth_key>
Form data (multipart):
  media: <binary image data>  (filename e.g. header_image.jpg)
  whatsapp_number: 919876543210

Response:
{
  "hasError": false,
  "data": { "url": "<header_handle_token>" }
}
```

The `url` value from the response is the opaque `header_handle` token to pass in the template HEADER component — **not** the actual image URL.
