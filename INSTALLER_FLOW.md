# Installation Flow Documentation

## Overview

The installation process is divided into two phases:

1. **Pre-Installation Setup** (setup.php) - Installs dependencies
2. **Main Installer** (/install) - Configures the application

## Deployment Flow

### Option 1: Production Deployment (No Terminal Access)

**Step 0: Pre-Installation Setup (setup.php)**

Visit: `http://your-domain/setup.php`

- **Purpose**: Install PHP dependencies before Laravel can run
- **Process**:
    - Checks if vendor folder already exists (skips if present)
    - Verifies Composer is installed on server
    - Runs `composer install` automatically
    - Shows real-time installation progress
    - Auto-redirects to `/install` on success
- **Requirements**:
    - Composer must be installed on server
    - `.env` file with database credentials must exist

**After setup.php completes**, you'll be redirected to the main installer...

### Option 2: Development Setup (With Terminal Access)

If you have SSH/terminal access:

1. Run manually:

    ```bash
    composer install
    php artisan key:generate
    ```

2. Visit: `http://your-domain/install`

---

## Main Installer Steps (/install)

The installer guides you through 6 steps:

### Step 1: System Requirements Check

- **Purpose**: Verify server environment meets minimum requirements
- **Checks**:
    - PHP Version >= 8.2
    - Vendor Directory Exists (Dependencies Installed)
    - Database Connection
    - Storage Directory Writable
    - Logs Directory Writable
- **Action**: When user clicks "Start Installation", automatically runs migrations and SuperAdminSeeder
- **Output**: Creates default super admin account with credentials:
    - Email: `admin@retaildaddy.com`
    - Password: `password`

### Step 2: Super Admin Login

- **Purpose**: Authenticate the super admin before proceeding
- **Form Fields**:
    - Email (pre-filled hint: admin@retaildaddy.com)
    - Password
- **Display**: Shows default credentials in a blue info box
- **Security**: Only users with super admin privileges can proceed
- **Route**: `POST /install/login`

### Step 3: Application Settings

- **Purpose**: Configure core application settings
- **Settings Categories**:
    - **App Information**: Name, Email, Phone, Address
    - **Financial**: Currency Symbol, Tax Percentage
    - **Order Settings**: Min Order Amount, Order Prefix
    - **Delivery**: Delivery Charge, Free Delivery Threshold
    - **Payment Methods**: COD Active, Razorpay Active, Razorpay Keys
    - **Contact**: WhatsApp Number
- **Backend Process**: Runs SettingsSeeder first, then updates with user values
- **Route**: `POST /install/update-settings`

### Step 4: Initialize Database

- **Purpose**: Seed initial data
- **Seeders Run**:
    1. CustomerSeeder (Test customer account)
    2. SubscriptionPlanSeeder (Available subscription plans)
    3. WebSettingSeeder (Static page content: About, Privacy, Terms, etc.)
- **Route**: `POST /install/seeders`

### Step 5: Choose Subscription

- **Purpose**: Select initial subscription plan
- **Options**:
    - **Free Trial**: 2 days, 20 credits, no payment
    - **Paid Plans**: Fetched from database (created in Step 4)
- **Route**: `POST /install/subscription`

### Step 6: Installation Complete

- **Purpose**: Finalize installation and show credentials
- **Process**:
    1. Creates `storage/app/installed` flag file
    2. Returns default super admin credentials
- **Display**: Shows credentials in green success box with login link
- **Route**: `POST /install/complete`

## Technical Details

### Backend Routes (`routes/install.php`)

```php
Route::get('/install', [InstallController::class, 'index']);
Route::post('/install/super-admin-seeder', [InstallController::class, 'runSuperAdminSeeder']);
Route::post('/install/login', [InstallController::class, 'authenticateLogin']);
Route::post('/install/update-settings', [InstallController::class, 'updateSettings']);
Route::post('/install/seeders', [InstallController::class, 'runSeeders']);
Route::get('/install/plans', [InstallController::class, 'showPlans']);
Route::post('/install/subscription', [InstallController::class, 'createSubscription']);
Route::post('/install/complete', [InstallController::class, 'complete']);
```

### Frontend Component (`resources/js/pages/Install/Index.tsx`)

- **State Management**:
    - `currentStep`: Tracks progress (1-6)
    - `loginForm`: Email and password for authentication
    - `settingsForm`: All application settings
    - `defaultCredentials`: Stores super admin credentials from seeder
    - `plans`: Available subscription plans
    - `credentials`: Final credentials for completion screen

### Security Features

1. **CheckInstallation Middleware**: Prevents access to app until installation is complete
2. **Super Admin Authentication**: Must login with valid super admin credentials at Step 2
3. **Installation Flag**: Creates `storage/app/installed` file to prevent re-installation
4. **Default Credentials**: Clearly displayed with reminder to change after login

### Default Super Admin Account

- **Email**: admin@retaildaddy.com
- **Password**: password
- **Phone**: +91 9876543210
- **Role**: Admin
- **Super Admin**: Yes
- **Active**: Yes

**⚠️ Important**: Users should change these credentials immediately after first login.

## Post-Installation

After successful installation:

1. User is redirected to admin login page
2. Login with default credentials
3. Change password from profile settings
4. Configure remaining settings as needed
5. Start using the platform

## Error Handling

- All steps include proper error handling with toast notifications
- Failed seeder operations show specific error messages
- Invalid login attempts return 401 with error message
- Database connection failures are caught and displayed
