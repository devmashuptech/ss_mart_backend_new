# India Pincode Integration — Implementation Plan

## Overview

Integrate all India Post pincodes (~30,000 unique entries) into the application to auto-fill **state** and **district** when a user types a pincode in any address form. No delivery restriction — purely for address auto-fill convenience.

---

## Current Address Form State

**Existing `addresses` table columns:**

- `full_address`, `city`, `pincode`, `landmark`, `state` (state added via 2026_02_22 migration)

**Missing:** `district` column — needs to be added.

**Forms that collect addresses:**

1. `resources/js/components/AddressForm.tsx` — used in checkout & profile
2. `resources/js/pages/Checkout/Index.tsx` — guest registration inline form
3. `resources/js/pages/Customer/Profile.tsx` — profile address management

---

## Implementation Steps

### Step 1 — Create `india_pincodes` table

**File:** `database/migrations/XXXX_create_india_pincodes_table.php`

```php
Schema::create('india_pincodes', function (Blueprint $table) {
    $table->char('pincode', 6)->primary();
    $table->string('state', 100);
    $table->string('district', 100);
    // No timestamps (static reference data)
});
```

> **Note:** This is separate from the existing `delivery_pincodes` table (which is the admin-managed delivery zone table). `india_pincodes` is a read-only reference dataset.

---

### Step 2 — Add `district` column to `addresses` table

**File:** `database/migrations/XXXX_add_district_to_addresses_table.php`

```php
Schema::table('addresses', function (Blueprint $table) {
    $table->string('district', 100)->nullable()->after('city');
});
```

Nullable so existing addresses without a district are not broken.

---

### Step 3 — Seeder

**File:** `database/seeders/IndiaPincodeSeeder.php`

- Source: India Post dataset (CSV), deduplicated to one row per pincode
- ~30,000 rows
- Insert in chunks of 1,000 using `DB::table('india_pincodes')->insertOrIgnore($chunk)`
- Register in `DatabaseSeeder.php` but **do not** call it from the default `db:seed` — run explicitly:

```bash
php artisan db:seed --class=IndiaPincodeSeeder
```

- The raw data file goes at `database/data/india_pincodes.csv`

**CSV format expected:**

```
pincode,state,district
110001,Delhi,Central Delhi
400001,Maharashtra,Mumbai
...
```

---

### Step 4 — Eloquent Model

**File:** `app/Models/IndiaPostPincode.php`

```php
class IndiaPostPincode extends Model
{
    protected $table = 'india_pincodes';
    protected $primaryKey = 'pincode';
    public $incrementing = false;
    protected $keyType = 'string';
    public $timestamps = false;
}
```

---

### Step 5 — API Endpoint

**Route** (add to `routes/api.php`):

```php
Route::get('pincode/{pincode}', [PincodeController::class, 'lookup']);
```

**File:** `app/Http/Controllers/Api/PincodeController.php`

```php
public function lookup(string $pincode)
{
    if (!preg_match('/^\d{6}$/', $pincode)) {
        return response()->json(['found' => false, 'message' => 'Invalid pincode format'], 422);
    }
    $record = IndiaPostPincode::find($pincode);
    if (!$record) {
        return response()->json(['found' => false, 'message' => 'Pincode not found']);
    }
    return response()->json([
        'found'    => true,
        'state'    => $record->state,
        'district' => $record->district,
    ]);
}
```

**Response examples:**

```json
// Found
{ "found": true, "state": "Maharashtra", "district": "Mumbai" }

// Not found
{ "found": false, "message": "Pincode not found" }

// Invalid
{ "found": false, "message": "Invalid pincode format" }
```

This endpoint is also usable by the Flutter mobile app.

---

### Step 6 — Shared React Hook

**File:** `resources/js/hooks/usePincodeLookup.ts`

```ts
import { useState, useCallback } from 'react';
import axios from 'axios';

interface PincodeResult {
    found: boolean;
    state?: string;
    district?: string;
    message?: string;
}

export function usePincodeLookup() {
    const [isLookingUp, setIsLookingUp] = useState(false);
    const [pincodeInfo, setPincodeInfo] = useState<PincodeResult | null>(null);

    const lookup = useCallback(async (pincode: string) => {
        if (pincode.length !== 6 || !/^\d{6}$/.test(pincode)) {
            setPincodeInfo(null);
            return null;
        }
        setIsLookingUp(true);
        try {
            const { data } = await axios.get<PincodeResult>(
                `/api/pincode/${pincode}`,
            );
            setPincodeInfo(data);
            return data;
        } catch {
            setPincodeInfo(null);
            return null;
        } finally {
            setIsLookingUp(false);
        }
    }, []);

    const reset = useCallback(() => setPincodeInfo(null), []);

    return { lookup, isLookingUp, pincodeInfo, reset };
}
```

---

### Step 7 — Update Address Forms

All three address forms need the same changes:

#### 7a. `AddressForm.tsx`

1. Import `usePincodeLookup`
2. Add `district` field to `AddressFormData` interface
3. On pincode input change when length hits 6:
    - Call `lookup(pincode)`
    - If `found`, auto-set `state` and `district` in `formData`
    - Show "✓ Auto-filled from pincode" indicator beneath the state/district fields
4. Add `district` input field between `city` and `state`:
    ```tsx
    <input
        type="text"
        value={formData.district}
        onChange={(e) => setFormData({ ...formData, district: e.target.value })}
        placeholder="District (auto-filled)"
        className="..."
    />
    ```
5. State field: keep as manual select (auto-fill sets the value, user can override)
6. Show spinner next to pincode label when `isLookingUp`

#### 7b. `Checkout/Index.tsx` (guest registration form)

Same as above — update `registrationData` state to include `district`, wire the same auto-fill on the pincode field.

#### 7c. `Customer/Profile.tsx` (address management)

Same as above — update `addressData` state to include `district`, wire the auto-fill.

---

### Step 8 — Update Backend Address Controller

**Files to update:**

- `app/Http/Controllers/Api/AddressController.php` (or wherever addresses are stored)
- Any user address store/update validation

Add `district` to:

1. Validation rules: `'district' => 'nullable|string|max:100'`
2. `$fillable` on the `Address` model
3. API response serialization (wherever addresses are returned for Flutter)

---

### Step 9 — Update Address Display

Anywhere addresses are displayed, include district between city and state:

**Pattern:** `{full_address}, {city}, {district}, {state} - {pincode}`

Affected:

- Checkout saved address cards
- Order detail views (admin + customer)
- Profile address cards
- Invoice/order confirmation views
- Flutter API responses

---

## Data Source

**India Post Office Data** (publicly available):

- URL: https://data.gov.in/resource/all-india-pincode-directory
- Format: CSV with columns: `CircleName, RegionName, DivisionName, OfficeName, Pincode, OfficeType, Delivery, District, StateName`
- Processing: Group by `Pincode`, take first `StateName` + `District`, deduplicate
- Expected output: ~29,000–31,000 unique pincodes

**Processing script** (`database/data/process_pincodes.php` — run once locally):

```php
// Read raw CSV → deduplicate by pincode → write clean CSV
// Then seed from clean CSV
```

---

## Migration Order

```
1. create_india_pincodes_table
2. add_district_to_addresses_table
3. (run seeder separately: php artisan db:seed --class=IndiaPincodeSeeder)
```

---

## Testing Checklist

- [ ] `GET /api/pincode/110001` returns `{ found: true, state: "Delhi", district: "Central Delhi" }`
- [ ] `GET /api/pincode/999999` returns `{ found: false }`
- [ ] `GET /api/pincode/abc` returns 422
- [ ] Checkout form: typing `400001` auto-fills state = "Maharashtra", district = "Mumbai"
- [ ] Auto-filled fields remain editable (user can override)
- [ ] Existing addresses without district display correctly (district is blank/null gracefully)
- [ ] Flutter API address response includes `district` field
- [ ] Seeder runs cleanly: `php artisan db:seed --class=IndiaPincodeSeeder`
- [ ] `india_pincodes` table has ~30k rows after seeding

---

## Estimated Effort

| Step                               | Effort         |
| ---------------------------------- | -------------- |
| Migrations (2)                     | ~15 min        |
| Seeder + data processing           | ~1–2 hours     |
| Model + API controller             | ~20 min        |
| React hook                         | ~15 min        |
| Update 3 address forms             | ~1.5 hours     |
| Backend address controller updates | ~30 min        |
| Address display updates            | ~30 min        |
| Testing                            | ~1 hour        |
| **Total**                          | **~5–6 hours** |
