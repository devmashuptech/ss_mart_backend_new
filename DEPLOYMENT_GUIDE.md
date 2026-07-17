# Deployment Guide for Shared Hosting

This guide explains how to deploy the application to shared hosting environments where Node.js is not available.

## Pre-Deployment Checklist

Since shared hosting typically doesn't support Node.js, you must **build the React/JavaScript assets locally** before deploying.

### Step 1: Build Assets Locally

On your local development machine, run:

```bash
# Install dependencies (if not already done)
npm install

# Build production assets
npm run build
```

This creates optimized production files in the `public/build` directory.

### Step 2: Prepare for Deployment

The `public/build` directory is now **included in git** for shared hosting deployments. Before pushing:

```bash
# Add the built files to git
git add public/build

# Commit
git commit -m "Build assets for production deployment"

# Push to your repository
git push origin main
```

### Step 3: Deploy to Shared Hosting

#### Option A: Using Git (Recommended)

If your hosting provider supports git:

```bash
# On the server (via SSH if available)
git pull origin main
```

#### Option B: Manual Upload via FTP/cPanel

Upload these files/folders to your hosting:

```
✅ app/
✅ bootstrap/
✅ config/
✅ database/
✅ public/           # IMPORTANT: Include public/build directory
✅ resources/
✅ routes/
✅ storage/          # Ensure proper permissions (755 or 775)
✅ vendor/           # Will be created by setup.php
✅ artisan
✅ composer.json
✅ composer.lock
✅ setup.php
✅ .env.example

❌ DO NOT upload:
   - node_modules/
   - .git/
   - .env (create on server)
```

### Step 4: Run Setup on Server

1. Navigate to: `https://yourdomain.com/setup.php`
2. Follow the 3-step wizard:
    - Configure database
    - Install PHP dependencies (composer install)
    - Complete setup

### Step 5: Set Permissions (Important!)

Ensure these directories are writable:

```bash
chmod -R 775 storage
chmod -R 775 bootstrap/cache
```

Or via cPanel File Manager: Right-click → Change Permissions → 775

### Step 6: Point Domain to Public Directory

In your hosting control panel, set the document root to:

```
/path/to/your/app/public
```

**Important:** The `public` directory should be the web root, not the application root.

## Updating the Application

When you make changes to React/JavaScript files:

### On Your Local Machine:

```bash
# Make your code changes

# Rebuild assets
npm run build

# Commit and push
git add .
git commit -m "Update features and rebuild assets"
git push origin main
```

### On the Server:

```bash
# Pull latest changes (or re-upload via FTP)
git pull origin main

# Clear Laravel caches
php artisan config:clear
php artisan cache:clear
php artisan view:clear
```

## Development vs Production Workflow

### For Local Development:

Uncomment this line in `.gitignore`:

```
/public/build
```

Run development server:

```bash
npm run dev
```

### For Production Deployment:

Keep the line **commented** in `.gitignore`:

```
# /public/build
```

Build for production:

```bash
npm run build
```

## Troubleshooting

### Assets Not Loading (404 errors)

**Problem:** JavaScript/CSS files show 404 errors

**Solution:**

- Ensure `public/build` directory was uploaded
- Check that `public/build/manifest.json` exists
- Verify file permissions (644 for files, 755 for directories)

### White Screen / Blank Page

**Problem:** Application shows blank white page

**Solutions:**

1. Check Laravel logs: `storage/logs/laravel.log`
2. Enable debug mode temporarily in `.env`: `APP_DEBUG=true`
3. Ensure `vendor` directory exists (run setup.php)
4. Clear caches: `php artisan config:clear`

### Changes Not Showing

**Problem:** Code changes don't appear on the site

**Solutions:**

1. Rebuild assets: `npm run build`
2. Clear browser cache (Ctrl+Shift+R)
3. Clear Laravel caches:
    ```bash
    php artisan config:clear
    php artisan cache:clear
    php artisan view:clear
    ```

## Alternative: Build Script for Deployment

Create a `deploy.sh` script for easier deployments:

```bash
#!/bin/bash

echo "🚀 Building for production..."

# Install dependencies
npm install

# Build assets
npm run build

# Add to git
git add public/build

# Commit
git commit -m "Build assets for deployment $(date +%Y-%m-%d)"

# Push
git push origin main

echo "✅ Deployment package ready!"
echo "Now pull on server or upload via FTP"
```

Make it executable:

```bash
chmod +x deploy.sh
```

Run before each deployment:

```bash
./deploy.sh
```

## Production Optimization Tips

1. **Enable OPcache** - Ask your hosting provider to enable PHP OPcache
2. **Use Production .env Settings:**
    ```env
    APP_ENV=production
    APP_DEBUG=false
    ```
3. **Optimize Composer Autoloader:**
    ```bash
    composer install --optimize-autoloader --no-dev
    ```
4. **Cache Configuration:**
    ```bash
    php artisan config:cache
    php artisan route:cache
    php artisan view:cache
    ```

## Summary

**Key Point:** For shared hosting, always **build assets locally** with `npm run build` before deploying. The `public/build` directory must be included in your deployment.

For questions or issues, refer to the main [README.md](README.md) or [INSTALLER_FLOW.md](INSTALLER_FLOW.md).
