# Layout System Implementation Plan

## Implementation Progress Checklist

### Phase 1 — Backend

- [x] **Step 1** — Create migration `database/migrations/xxxx_create_layouts_table.php`
- [x] **Step 2** — Create model `app/Models/Layout.php`
- [x] **Step 3** — Create seeder `database/seeders/LayoutSeeder.php`
- [x] **Step 4** — Modify `database/seeders/DatabaseSeeder.php` — call LayoutSeeder
- [x] **Step 5** — Create trait `app/Concerns/ResolvesActiveLayout.php`
- [x] **Step 6** — Create `app/Http/Controllers/Admin/LayoutController.php`
- [x] **Step 7** — Modify `routes/admin.php` — add layout routes
- [x] **Step 8** — Modify `app/Http/Middleware/HandleInertiaRequests.php` — share `activeLayout`

### Phase 2 — Update Inertia Render Paths

- [x] **Step 9** — Update `routes/web.php` — all 13 render paths
- [x] **Step 10** — Update `app/Http/Controllers/ProductController.php`
- [x] **Step 11** — Update `app/Http/Controllers/CheckoutController.php`
- [x] **Step 12** — Update `app/Http/Controllers/CustomerController.php`
- [x] **Step 13** — Update `app/Http/Controllers/CategoryController.php`

### Phase 3 — Frontend File Moves

- [x] **Step 14** — Move `pages/Home.tsx` → `pages/layouts/general/`
- [x] **Step 15** — Move `pages/Cart/Index.tsx` → `pages/layouts/general/Cart/`
- [x] **Step 16** — Move `pages/Customer/Profile.tsx` + `Loyalty.tsx` → `pages/layouts/general/Customer/`
- [x] **Step 17** — Move `pages/Products/Index.tsx` + `Featured.tsx` → `pages/layouts/general/Products/`
- [x] **Step 18** — Move `pages/Product/Show.tsx` → `pages/layouts/general/Product/`
- [x] **Step 19** — Move `pages/Category/Show.tsx` → `pages/layouts/general/Category/`
- [x] **Step 20** — Move `pages/Categories/Index.tsx` → `pages/layouts/general/Categories/`
- [x] **Step 21** — Move `pages/Checkout/Index.tsx` → `pages/layouts/general/Checkout/`
- [x] **Step 22** — Move `pages/Order/Confirmation.tsx` → `pages/layouts/general/Order/`
- [x] **Step 23** — Move flat pages (AboutUs, ContactUs, Policies, PrivacyPolicy, TermsAndConditions, RefundPolicy, CancellationPolicy) → `pages/layouts/general/`
- [x] **Step 24** — Move `pages/WebPage.tsx` → `pages/layouts/general/`
- [x] **Step 25** — Move storefront components (Header, Footer, ProductCard, BannerCarousel, + others) → `pages/layouts/general/components/`
- [x] **Step 26** — Fix all internal imports within moved files

### Phase 4 — Admin UI

- [x] **Step 27** — Create `resources/js/pages/Admin/Layouts/Index.tsx`

### Phase 5 — Run & Verify

- [x] **Step 28** — `php artisan migrate`
- [x] **Step 29** — `php artisan db:seed --class=LayoutSeeder`
- [x] **Step 30** — `npm run build` — verify no broken imports or TS errors

---

## Overview

The goal is to allow the admin to manage multiple frontend layout presets and switch between them from the admin panel. Each layout has its own **complete set of pages** — not just different header/footer skins, but entirely independent designs for Home, Cart, Product, etc.

Switching happens **server-side**: every customer-facing controller reads the active layout slug from the database and passes it into `Inertia::render()` as part of the component path. No client-side switching is needed.

---

## Design Decisions

- **Layout type**: Combined preset (structure + theme + component config)
- **Identification**: Slug/key (e.g. `general`, `modern`, `minimal`) that maps to a React component
- **Active layout**: Single global active layout for the whole site
- **Extra fields**: `preview_image`, `description`, `is_default`, `custom_css`, timestamps

---

## Database Schema

### Table: `layouts`

| Column          | Type            | Notes                                    |
| --------------- | --------------- | ---------------------------------------- |
| `id`            | bigint PK       |                                          |
| `name`          | string          | Human-readable, e.g. "General", "Modern" |
| `slug`          | string (unique) | Maps to React layout component           |
| `description`   | text nullable   |                                          |
| `preview_image` | string nullable | Path/URL shown in admin layout picker    |
| `is_active`     | boolean         | Only ONE row true at a time              |
| `is_default`    | boolean         | Marks the built-in default (general)     |
| `custom_css`    | text nullable   | Per-layout CSS overrides                 |
| `created_at`    | timestamp       |                                          |
| `updated_at`    | timestamp       |                                          |

---

## Approved Step-by-Step Implementation Plan

### Phase 1 — Backend

| Step | Action | File                                                | Notes                                                     |
| ---- | ------ | --------------------------------------------------- | --------------------------------------------------------- |
| 1    | Create | `database/migrations/xxxx_create_layouts_table.php` | Schema above                                              |
| 2    | Create | `app/Models/Layout.php`                             | Eloquent model with `getActive()` + `setActive()` helpers |
| 3    | Create | `database/seeders/LayoutSeeder.php`                 | Seeds "General" as default + active                       |
| 4    | Modify | `database/seeders/DatabaseSeeder.php`               | Call `LayoutSeeder`                                       |
| 5    | Create | `app/Concerns/ResolvesActiveLayout.php`             | Trait providing `activeLayout()` to all controllers       |
| 6    | Create | `app/Http/Controllers/Admin/LayoutController.php`   | `index()` + `setActive()` methods                         |
| 7    | Modify | `routes/admin.php`                                  | Add layout routes                                         |
| 8    | Modify | `app/Http/Middleware/HandleInertiaRequests.php`     | Share `activeLayout` slug in shared props                 |

### Phase 2 — Update Inertia Render Paths (Backend)

| Step | File                                          | Renders to update                                                                                                                                                                     |
| ---- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 9    | `routes/web.php`                              | Home, Cart/Index, Order/Confirmation, AboutUs, ContactUs, Policies, PrivacyPolicy, TermsAndConditions, RefundPolicy, CancellationPolicy, Categories/Index, Products/Featured, WebPage |
| 10   | `app/Http/Controllers/ProductController.php`  | Products/Index, Product/Show                                                                                                                                                          |
| 11   | `app/Http/Controllers/CheckoutController.php` | Checkout/Index                                                                                                                                                                        |
| 12   | `app/Http/Controllers/CustomerController.php` | Customer/Profile, Customer/Loyalty                                                                                                                                                    |
| 13   | `app/Http/Controllers/CategoryController.php` | Category/Show                                                                                                                                                                         |

### Phase 3 — Frontend File Moves

| Step | Action | From                                                                                                                                              | To                                             |
| ---- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| 14   | Move   | `pages/Home.tsx`                                                                                                                                  | `pages/layouts/general/Home.tsx`               |
| 15   | Move   | `pages/Cart/Index.tsx`                                                                                                                            | `pages/layouts/general/Cart/Index.tsx`         |
| 16   | Move   | `pages/Customer/Profile.tsx` + `Loyalty.tsx`                                                                                                      | `pages/layouts/general/Customer/`              |
| 17   | Move   | `pages/Products/Index.tsx` + `Featured.tsx`                                                                                                       | `pages/layouts/general/Products/`              |
| 18   | Move   | `pages/Product/Show.tsx`                                                                                                                          | `pages/layouts/general/Product/Show.tsx`       |
| 19   | Move   | `pages/Category/Show.tsx`                                                                                                                         | `pages/layouts/general/Category/Show.tsx`      |
| 20   | Move   | `pages/Categories/Index.tsx`                                                                                                                      | `pages/layouts/general/Categories/Index.tsx`   |
| 21   | Move   | `pages/Checkout/Index.tsx`                                                                                                                        | `pages/layouts/general/Checkout/Index.tsx`     |
| 22   | Move   | `pages/Order/Confirmation.tsx`                                                                                                                    | `pages/layouts/general/Order/Confirmation.tsx` |
| 23   | Move   | `pages/AboutUs.tsx`, `ContactUs.tsx`, `Policies.tsx`, `PrivacyPolicy.tsx`, `TermsAndConditions.tsx`, `RefundPolicy.tsx`, `CancellationPolicy.tsx` | `pages/layouts/general/`                       |
| 24   | Move   | `pages/WebPage.tsx`                                                                                                                               | `pages/layouts/general/WebPage.tsx`            |
| 25   | Move   | `components/Header.tsx`, `Footer.tsx`, `ProductCard.tsx`, `BannerCarousel.tsx` + other storefront-only components                                 | `pages/layouts/general/components/`            |
| 26   | Update | All internal imports within moved files                                                                                                           | Fix relative paths after moves                 |

### Phase 4 — Admin UI

| Step | Action | File                                         | Notes                                             |
| ---- | ------ | -------------------------------------------- | ------------------------------------------------- |
| 27   | Create | `resources/js/pages/Admin/Layouts/Index.tsx` | Layout cards with preview image + Activate button |

### Phase 5 — Run & Verify

| Step | Command                                                 |
| ---- | ------------------------------------------------------- |
| 28   | `php artisan migrate`                                   |
| 29   | `php artisan db:seed --class=LayoutSeeder`              |
| 30   | `npm run build` — verify no broken imports or TS errors |

---

## Files to Create / Modify

### Backend

| #   | Action | File                                                | Notes                                                              |
| --- | ------ | --------------------------------------------------- | ------------------------------------------------------------------ |
| 1   | Create | `database/migrations/xxxx_create_layouts_table.php` | Schema above                                                       |
| 2   | Create | `app/Models/Layout.php`                             | Eloquent model with `setActive()` helper                           |
| 3   | Create | `database/seeders/LayoutSeeder.php`                 | Seeds "General" layout as default + active                         |
| 4   | Modify | `database/seeders/DatabaseSeeder.php`               | Call `LayoutSeeder`                                                |
| 5   | Modify | `app/Http/Middleware/HandleInertiaRequests.php`     | Share `activeLayout` slug so admin UI can highlight current layout |
| 6   | Create | `app/Concerns/ResolvesActiveLayout.php`             | Trait providing `activeLayout()` helper to all controllers         |
| 7   | Create | `app/Http/Controllers/Admin/LayoutController.php`   | `index()` + `setActive()` methods                                  |
| 8   | Modify | `routes/admin.php`                                  | Add layout routes                                                  |

### Frontend — Components to Move into `general/`

Current customer-facing components in `resources/js/components/` that are layout-specific (Header, Footer, ProductCard, BannerCarousel, etc.) move into `resources/js/pages/layouts/general/components/`.

| #   | Action | From (current path)                  | To (new path)                                         |
| --- | ------ | ------------------------------------ | ----------------------------------------------------- |
| -   | Move   | `components/Header.tsx`              | `pages/layouts/general/components/Header.tsx`         |
| -   | Move   | `components/Footer.tsx`              | `pages/layouts/general/components/Footer.tsx`         |
| -   | Move   | `components/ProductCard.tsx`         | `pages/layouts/general/components/ProductCard.tsx`    |
| -   | Move   | `components/BannerCarousel.tsx`      | `pages/layouts/general/components/BannerCarousel.tsx` |
| -   | Move   | Any other layout-specific components | `pages/layouts/general/components/`                   |

> The `modern/` layout (and any future layout) gets its own `components/` folder with completely independent versions of these components.

### Frontend — Pages to Move into `general/`

All current customer-facing pages move into `resources/js/pages/layouts/general/`. The folder structure mirrors what exists today.

| #   | Action | From (current path)            | To (new path under `layouts/general/`)         |
| --- | ------ | ------------------------------ | ---------------------------------------------- |
| 8   | Move   | `pages/Home.tsx`               | `pages/layouts/general/Home.tsx`               |
| 9   | Move   | `pages/Cart/Index.tsx`         | `pages/layouts/general/Cart/Index.tsx`         |
| 10  | Move   | `pages/Customer/Profile.tsx`   | `pages/layouts/general/Customer/Profile.tsx`   |
| 11  | Move   | `pages/Customer/Loyalty.tsx`   | `pages/layouts/general/Customer/Loyalty.tsx`   |
| 12  | Move   | `pages/Products/Index.tsx`     | `pages/layouts/general/Products/Index.tsx`     |
| 13  | Move   | `pages/Products/Featured.tsx`  | `pages/layouts/general/Products/Featured.tsx`  |
| 14  | Move   | `pages/Product/Show.tsx`       | `pages/layouts/general/Product/Show.tsx`       |
| 15  | Move   | `pages/Category/Show.tsx`      | `pages/layouts/general/Category/Show.tsx`      |
| 16  | Move   | `pages/Categories/Index.tsx`   | `pages/layouts/general/Categories/Index.tsx`   |
| 17  | Move   | `pages/Checkout/Index.tsx`     | `pages/layouts/general/Checkout/Index.tsx`     |
| 18  | Move   | `pages/Order/Confirmation.tsx` | `pages/layouts/general/Order/Confirmation.tsx` |
| 19  | Move   | `pages/AboutUs.tsx`            | `pages/layouts/general/AboutUs.tsx`            |
| 20  | Move   | `pages/ContactUs.tsx`          | `pages/layouts/general/ContactUs.tsx`          |
| 21  | Move   | `pages/Policies.tsx`           | `pages/layouts/general/Policies.tsx`           |
| 22  | Move   | `pages/PrivacyPolicy.tsx`      | `pages/layouts/general/PrivacyPolicy.tsx`      |
| 23  | Move   | `pages/TermsAndConditions.tsx` | `pages/layouts/general/TermsAndConditions.tsx` |
| 24  | Move   | `pages/RefundPolicy.tsx`       | `pages/layouts/general/RefundPolicy.tsx`       |
| 25  | Move   | `pages/CancellationPolicy.tsx` | `pages/layouts/general/CancellationPolicy.tsx` |
| 26  | Move   | `pages/WebPage.tsx`            | `pages/layouts/general/WebPage.tsx`            |

### Frontend — Admin & New Layout Pages

| #   | Action | File                                               | Notes                                                  |
| --- | ------ | -------------------------------------------------- | ------------------------------------------------------ |
| 23  | Create | `resources/js/pages/Admin/Layouts/Index.tsx`       | Admin UI — layout cards with preview + Activate button |
| 24  | Create | `resources/js/pages/layouts/modern/Home.tsx`       | Modern layout Home page (new design)                   |
| 25  | Create | `resources/js/pages/layouts/modern/Cart/Index.tsx` | Modern layout Cart page                                |
| 26  | Create | `resources/js/pages/layouts/modern/...`            | All other pages duplicated for modern layout           |

> Pages that are **not** layout-specific (`Admin/`, `Install/`, `Auth/`, settings) stay exactly where they are and are never touched.

---

## Implementation Details

### 1. Migration (`database/migrations/xxxx_create_layouts_table.php`)

```php
Schema::create('layouts', function (Blueprint $table) {
    $table->id();
    $table->string('name');
    $table->string('slug')->unique();
    $table->text('description')->nullable();
    $table->string('preview_image')->nullable();
    $table->boolean('is_active')->default(false);
    $table->boolean('is_default')->default(false);
    $table->text('custom_css')->nullable();
    $table->timestamps();
});
```

---

### 2. Model (`app/Models/Layout.php`)

```php
class Layout extends Model
{
    protected $fillable = [
        'name', 'slug', 'description', 'preview_image',
        'is_active', 'is_default', 'custom_css',
    ];

    protected $casts = [
        'is_active'  => 'boolean',
        'is_default' => 'boolean',
    ];

    public static function getActive(): self
    {
        return self::where('is_active', true)->firstOrFail();
    }

    public function setActive(): void
    {
        DB::transaction(function () {
            self::query()->update(['is_active' => false]);
            $this->update(['is_active' => true]);
        });
    }
}
```

---

### 3. Seeder (`database/seeders/LayoutSeeder.php`)

```php
Layout::create([
    'name'        => 'General',
    'slug'        => 'general',
    'description' => 'The default layout for the storefront.',
    'is_active'   => true,
    'is_default'  => true,
]);
```

---

### 4. Middleware (`app/Http/Middleware/HandleInertiaRequests.php`)

Add to the `share()` return array:

```php
'activeLayout' => Layout::where('is_active', true)->value('slug') ?? 'general',
```

---

### 5. Admin Controller (`app/Http/Controllers/Admin/LayoutController.php`)

```php
public function index()
{
    return Inertia::render('Admin/Layouts/Index', [
        'layouts' => Layout::all(),
    ]);
}

public function setActive(Layout $layout)
{
    $layout->setActive();
    return back()->with('success', 'Layout activated successfully.');
}
```

---

### 6. Admin Routes (`routes/admin.php`)

```php
Route::get('layouts', [LayoutController::class, 'index'])->name('admin.layouts.index');
Route::post('layouts/{layout}/activate', [LayoutController::class, 'setActive'])->name('admin.layouts.activate');
```

---

### 7. Folder Structure

```
resources/js/
├── components/                        ← GLOBAL only (shadcn UI primitives, truly universal)
│   ├── ui/                            ← shadcn components (Button, Input, Badge, etc.)
│   ├── app-header.tsx                 ← admin/app shell components (untouched)
│   └── ...
├── hooks/                             ← shared business logic hooks (useCart, useWishlist, etc.)
├── lib/                               ← utilities, API helpers, toast
└── pages/
    ├── layouts/
    │   ├── general/                   ← all current customer pages + components move here
    │   │   ├── components/            ← general-specific components
    │   │   │   ├── Header.tsx
    │   │   │   ├── Footer.tsx
    │   │   │   ├── ProductCard.tsx
    │   │   │   ├── BannerCarousel.tsx
    │   │   │   └── ...
    │   │   ├── Home.tsx
    │   │   ├── Cart/
    │   │   │   └── Index.tsx
    │   │   ├── Customer/
    │   │   │   ├── Profile.tsx
    │   │   │   └── Loyalty.tsx
    │   │   ├── Products/
    │   │   │   ├── Index.tsx
    │   │   │   └── Featured.tsx
    │   │   ├── Categories/
    │   │   │   └── Index.tsx
    │   │   ├── Product/
    │   │   │   └── Show.tsx
    │   │   ├── Category/
    │   │   │   └── Show.tsx
    │   │   ├── Checkout/
    │   │   │   └── Index.tsx
    │   │   ├── Order/
    │   │   │   └── Confirmation.tsx
    │   │   ├── AboutUs.tsx
    │   │   ├── ContactUs.tsx
    │   │   ├── Policies.tsx
    │   │   ├── PrivacyPolicy.tsx
    │   │   ├── TermsAndConditions.tsx
    │   │   ├── RefundPolicy.tsx
    │   │   ├── CancellationPolicy.tsx
    │   │   └── WebPage.tsx
    │   └── modern/                    ← completely independent, own components + pages
    │       ├── components/
    │       │   ├── Header.tsx         ← different design
    │       │   ├── Footer.tsx         ← different design
    │       │   ├── ProductCard.tsx    ← different design
    │       │   └── ...
    │       ├── Home.tsx
    │       ├── Cart/
    │       │   └── Index.tsx
    │       └── ...
    ├── Admin/                         ← untouched
    ├── Install/                       ← untouched
    └── Auth/                          ← untouched
```

**Rule of thumb:**

- `resources/js/components/ui/` → shadcn primitives, used everywhere
- `resources/js/hooks/` → business logic (cart, wishlist, auth) — shared across all layouts
- `resources/js/lib/` → utilities, toast, API helpers — shared across all layouts
- `pages/layouts/{slug}/components/` → all presentation components unique to that layout

---

### 8. How Server-Side Layout Switching Works

Every customer-facing controller resolves the active layout slug and uses it in `Inertia::render()`:

```php
// Helper — add to base Controller or a trait
private function activeLayout(): string
{
    return Layout::where('is_active', true)->value('slug') ?? 'general';
}
```

**Before (current):**

```php
return Inertia::render('Home', $data);
return Inertia::render('Cart/Index', $data);
return Inertia::render('Products/Index', $data);
```

**After:**

```php
$layout = $this->activeLayout(); // e.g. 'general' or 'modern'

return Inertia::render("layouts/{$layout}/Home", $data);
return Inertia::render("layouts/{$layout}/Cart/Index", $data);
return Inertia::render("layouts/{$layout}/Products/Index", $data);
```

Switching the active layout in the admin panel instantly serves a completely different set of pages to all visitors — no frontend changes needed.

---

### 9. Controllers / Routes to Update

| File                                          | Current render path                    | New render path                          |
| --------------------------------------------- | -------------------------------------- | ---------------------------------------- |
| `routes/web.php` (Home route)                 | `Home`                                 | `layouts/{layout}/Home`                  |
| `routes/web.php` (Cart route)                 | `Cart/Index`                           | `layouts/{layout}/Cart/Index`            |
| `routes/web.php` (Categories)                 | `Categories/Index`                     | `layouts/{layout}/Categories/Index`      |
| `routes/web.php` (Featured products)          | `Products/Featured`                    | `layouts/{layout}/Products/Featured`     |
| `routes/web.php` (Order/Confirmation)         | `Order/Confirmation`                   | `layouts/{layout}/Order/Confirmation`    |
| `routes/web.php` (AboutUs)                    | `AboutUs`                              | `layouts/{layout}/AboutUs`               |
| `routes/web.php` (ContactUs)                  | `ContactUs`                            | `layouts/{layout}/ContactUs`             |
| `routes/web.php` (Policies)                   | `Policies`                             | `layouts/{layout}/Policies`              |
| `routes/web.php` (PrivacyPolicy)              | `PrivacyPolicy`                        | `layouts/{layout}/PrivacyPolicy`         |
| `routes/web.php` (TermsAndConditions)         | `TermsAndConditions`                   | `layouts/{layout}/TermsAndConditions`    |
| `routes/web.php` (RefundPolicy)               | `RefundPolicy`                         | `layouts/{layout}/RefundPolicy`          |
| `routes/web.php` (CancellationPolicy)         | `CancellationPolicy`                   | `layouts/{layout}/CancellationPolicy`    |
| `routes/web.php` (WebPage)                    | `WebPage`                              | `layouts/{layout}/WebPage`               |
| `app/Http/Controllers/ProductController.php`  | `Products/Index`, `Product/Show`       | `layouts/{layout}/Products/Index` etc.   |
| `app/Http/Controllers/CustomerController.php` | `Customer/Profile`, `Customer/Loyalty` | `layouts/{layout}/Customer/Profile` etc. |
| `app/Http/Controllers/CheckoutController.php` | `Checkout/Index`                       | `layouts/{layout}/Checkout/Index`        |
| `app/Http/Controllers/CategoryController.php` | `Category/Show`                        | `layouts/{layout}/Category/Show`         |

> `Auth/`, `Install/`, and Admin routes are **not** affected — they keep their current render paths.

---

### 10. Adding the `activeLayout()` Helper

Add a trait so any controller can call `$this->activeLayout()`:

**`app/Concerns/ResolvesActiveLayout.php`**

```php
namespace App\Concerns;

use App\Models\Layout;

trait ResolvesActiveLayout
{
    protected function activeLayout(): string
    {
        return Layout::where('is_active', true)->value('slug') ?? 'general';
    }
}
```

Then each controller: `use App\Concerns\ResolvesActiveLayout;`

---

## Adding New Layouts in the Future

1. Create `resources/js/pages/layouts/mynewlayout/`
2. Add a `components/` folder inside it with the layout's own Header, Footer, ProductCard, etc.
3. Add all pages (Home, Cart, Product, etc.) inside it, importing from its own `components/`
4. Insert a row in the `layouts` table with `slug = 'mynewlayout'` (via seeder or admin UI)
5. Admin activates it from the Layouts panel
6. All controllers automatically serve the new layout pages — **no controller code changes needed**

---

## Run After Implementation

```bash
php artisan migrate
php artisan db:seed --class=LayoutSeeder
npm run build
```

---

## 🆕 New Layout Creation Checklist

Use this checklist every time you create a brand-new layout (e.g. `modern`, `minimal`, `dark-pro`).
Replace `{slug}` with your layout's slug throughout (e.g. `modern`).

> **Golden rule:** Never touch `Admin/`, `Auth/`, `Install/`, `components/ui/`, `hooks/`, or `lib/`.  
> Your new layout lives **entirely** inside `pages/layouts/{slug}/`.

---

### Phase A — Folder & File Scaffolding

- [ ] **A1** — Create the root folder `resources/js/pages/layouts/{slug}/`
- [ ] **A2** — Create `resources/js/pages/layouts/{slug}/components/` folder
- [ ] **A3** — Create the following component files inside `components/` (copy from `general/components/` as a starting point, then redesign):
  - [ ] `Header.tsx`
  - [ ] `Footer.tsx`
  - [ ] `ProductCard.tsx`
  - [ ] `BannerCarousel.tsx`
  - [ ] Any other layout-specific UI components (e.g. `HeroBanner.tsx`, `MegaMenu.tsx`)
- [ ] **A4** — Ensure all imports inside these component files use **relative paths within the same layout folder** (never import from `general/`)

---

### Phase B — Pages (mirror every page from `general/`)

For each page below, create a new file in `pages/layouts/{slug}/` with the **exact same filename and folder structure** as `general/`.  
The page must accept **the same props** from the backend — only the UI/design may differ.

- [ ] **B1** — `Home.tsx`
- [ ] **B2** — `Cart/Index.tsx`
- [ ] **B3** — `Customer/Profile.tsx`
- [ ] **B4** — `Customer/Loyalty.tsx`
- [ ] **B5** — `Products/Index.tsx`
- [ ] **B6** — `Products/Featured.tsx`
- [ ] **B7** — `Product/Show.tsx`
- [ ] **B8** — `Category/Show.tsx`
- [ ] **B9** — `Categories/Index.tsx`
- [ ] **B10** — `Checkout/Index.tsx`
- [ ] **B11** — `Order/Confirmation.tsx`
- [ ] **B12** — `AboutUs.tsx`
- [ ] **B13** — `ContactUs.tsx`
- [ ] **B14** — `Policies.tsx`
- [ ] **B15** — `PrivacyPolicy.tsx`
- [ ] **B16** — `TermsAndConditions.tsx`
- [ ] **B17** — `RefundPolicy.tsx`
- [ ] **B18** — `CancellationPolicy.tsx`
- [ ] **B19** — `WebPage.tsx`

> **Tip:** Copy each page from `general/`, swap out component imports to point at `{slug}/components/`, and then redesign.

---

### Phase C — Props & Shared Logic Compatibility

These checks ensure you don't accidentally break data flow:

- [ ] **C1** — Each page accepts the **same TypeScript prop types** as the corresponding `general/` page (do not remove or rename props)
- [ ] **C2** — `usePage().props` access (e.g. `auth`, `cart`, `activeLayout`, `flash`) matches what `HandleInertiaRequests` shares — no new keys required
- [ ] **C3** — All shared hooks (`useCart`, `useWishlist`, `useAuth` from `hooks/`) are imported from `@/hooks/` — **never copy them** into the layout folder
- [ ] **C4** — All utility helpers (`lib/utils`, `lib/api`, toast helpers) are imported from `@/lib/` — shared, never duplicated
- [ ] **C5** — shadcn UI primitives (`components/ui/*`) are imported from `@/components/ui/` — shared across all layouts
- [ ] **C6** — Verify no `general/` paths are imported anywhere inside `{slug}/` (no cross-layout imports)

---

### Phase D — Backend: Register the New Layout

- [ ] **D1** — Add a row to the `layouts` table (via seeder or admin UI):
  ```php
  Layout::create([
      'name'          => 'Your Layout Name',   // e.g. "Modern"
      'slug'          => '{slug}',             // e.g. "modern"
      'description'   => 'Brief description.',
      'is_active'     => false,                // keep false until verified
      'is_default'    => false,
      'preview_image' => null,                 // add later if needed
  ]);
  ```
- [ ] **D2** — If using a seeder, register it in `database/seeders/DatabaseSeeder.php`
- [ ] **D3** — Confirm the layout row appears in the Admin → Layouts panel (`/admin/layouts`)
- [ ] **D4** — **Do NOT** touch `routes/web.php`, `routes/admin.php`, or any controller — the `ResolvesActiveLayout` trait handles routing automatically

---

### Phase E — Build & Type-Check Verification

Run these commands before activating the layout:

- [ ] **E1** — `npm run build` — must complete with **zero TypeScript errors**
- [ ] **E2** — Check for any missing import errors or unresolved module paths
- [ ] **E3** — `php artisan route:list | grep layouts` — confirm no new routes are needed
- [ ] **E4** — `php artisan config:clear && php artisan cache:clear`

---

### Phase F — Local Smoke Test (before activating)

Temporarily activate the layout locally, test all routes, then deactivate before merging:

- [ ] **F1** — In the Admin panel, activate `{slug}` layout
- [ ] **F2** — Visit and verify each storefront page renders correctly:
  - [ ] `/` — Home
  - [ ] `/products` — Products list
  - [ ] `/products/featured` — Featured products
  - [ ] `/product/{slug}` — Product detail
  - [ ] `/categories` — Categories
  - [ ] `/category/{slug}` — Category listing
  - [ ] `/cart` — Cart
  - [ ] `/checkout` — Checkout
  - [ ] `/order/confirmation` (post-order) — Order confirmation
  - [ ] `/customer/profile` — Customer profile
  - [ ] `/customer/loyalty` — Loyalty page
  - [ ] `/about-us`, `/contact-us`, `/policies`, `/privacy-policy`, `/terms`, `/refund-policy`, `/cancellation-policy`
  - [ ] Any custom `WebPage` routes
- [ ] **F3** — Verify cart add/remove still works (hook-driven, not layout-specific)
- [ ] **F4** — Verify checkout flow completes end-to-end
- [ ] **F5** — Verify customer login/logout (Auth pages are untouched, should be unaffected)
- [ ] **F6** — Open Admin panel — confirm all admin pages are unaffected
- [ ] **F7** — Switch back to `general` layout — confirm it renders correctly again

---

### Phase G — Activate for Production

- [ ] **G1** — `npm run build` one final time on the production branch
- [ ] **G2** — Deploy and run `php artisan config:clear`
- [ ] **G3** — Activate the layout from Admin → Layouts panel
- [ ] **G4** — Do a quick live smoke-test of Home, Product, Cart, and Checkout pages

---

### Quick Reference — What Is & Isn't Layout-Specific

| Item | Layout-specific? | Location |
|---|---|---|
| Header / Footer | ✅ Yes | `pages/layouts/{slug}/components/` |
| ProductCard | ✅ Yes | `pages/layouts/{slug}/components/` |
| BannerCarousel | ✅ Yes | `pages/layouts/{slug}/components/` |
| Page files (Home, Cart, …) | ✅ Yes | `pages/layouts/{slug}/` |
| `useCart`, `useWishlist` | ❌ No — shared | `hooks/` |
| `lib/utils`, `lib/api` | ❌ No — shared | `lib/` |
| shadcn `components/ui/*` | ❌ No — shared | `components/ui/` |
| Admin pages | ❌ No — untouched | `pages/Admin/` |
| Auth pages | ❌ No — untouched | `pages/Auth/` |
| Install pages | ❌ No — untouched | `pages/Install/` |
| Backend routes / controllers | ❌ No — untouched | `routes/`, `app/Http/Controllers/` |
| `layouts` DB table | ❌ No — add a row only | `database/seeders/` or admin UI |
