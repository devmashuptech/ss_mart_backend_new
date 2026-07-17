# Zapta on Hostinger — One-Page Checklist

Quick deploy checklist. Full details: [HOSTINGER_DEPLOYMENT_GUIDE.md](HOSTINGER_DEPLOYMENT_GUIDE.md)

---

## Before you start

- [ ] Hostinger plan with **PHP 8.2+**, **MySQL 8**, **SSH**, **cron**
- [ ] Domain pointed to Hostinger + **SSL enabled** (Force HTTPS)
- [ ] Pusher app created (cluster **ap2**)
- [ ] Firebase, AWS S3, MSG91, Razorpay **production** credentials ready

---

## 1. Database (hPanel)

- [ ] **Databases → MySQL** → create DB + user
- [ ] Note: `DB_HOST`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`

---

## 2. Build locally (your Mac)

```bash
cd zapta_backend
npm install && npm run build
composer install --no-dev --optimize-autoloader   # optional locally
```

- [ ] `public/build/` folder exists (required on server)

---

## 3. Upload to Hostinger

- [ ] Upload project OR `git clone` via SSH
- [ ] **Document root** = `.../zapta_backend/public` (not project root)
- [ ] Permissions: `chmod -R 775 storage bootstrap/cache`
- [ ] Do **not** upload `.env` — create on server

---

## 4. Server setup (SSH)

```bash
cd ~/domains/YOURDOMAIN.com/zapta_backend
composer install --no-dev --optimize-autoloader
cp .env.example .env
php artisan key:generate
# Edit .env (see section 5)

# Clear dev-only cached providers (fixes "PailServiceProvider not found")
rm -f bootstrap/cache/packages.php bootstrap/cache/services.php bootstrap/cache/config.php
php artisan package:discover --ansi

php artisan migrate --force
php artisan storage:link
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

- [ ] Site loads without 500 error
- [ ] Delete or lock **`setup.php`** after first install

---

## 5. Production `.env` (minimum)

```env
APP_ENV=production
APP_DEBUG=false
APP_URL=https://YOURDOMAIN.com

DB_CONNECTION=mysql
DB_HOST=localhost
DB_DATABASE=...
DB_USERNAME=...
DB_PASSWORD=...

BROADCAST_CONNECTION=pusher
PUSHER_APP_ID=...
PUSHER_APP_KEY=...
PUSHER_APP_SECRET=...
PUSHER_APP_CLUSTER=ap2
PUSHER_SCHEME=https

ACTIVE_STORE_ID=1
DELIVERY_AUTO_ASSIGN=true
DELIVERY_OFFER_TIMEOUT=60
DELIVERY_TRACKING_INTERVAL=5
DELIVERY_TRACKING_MIN_DISTANCE_METERS=5

AWS_* / CLOUDFRONT_URL=...
MSG91_*=...
RAINTECH_RAZOR_PAY_*=...   # live keys
GOOGLE_MAPS_API_KEY=...
```

- [ ] Re-run `php artisan config:cache` after editing `.env`

---

## 6. Cron (hPanel → Cron Jobs) — required

**Every minute:**

```bash
* * * * * /usr/bin/php /home/USER/domains/YOURDOMAIN.com/zapta_backend/artisan schedule:run >> /dev/null 2>&1
```

Optional queue (shared hosting):

```bash
* * * * * /usr/bin/php /home/USER/domains/YOURDOMAIN.com/zapta_backend/artisan queue:work --stop-when-empty --max-time=55 >> /dev/null 2>&1
```

- [ ] Replace PHP path + project path (use hPanel cron helper)
- [ ] Wait 2 min → check `storage/logs/laravel.log` for errors

---

## 7. Mobile apps → production URL

**Zapta** (`zapta/lib/constants/app_constants.dart`):

```dart
static const bool useLocalServer = false;
static const String _liveHost = 'https://YOURDOMAIN.com';
```

**Delivery Daddy** (`delivery_daddy/lib/constants/app_constants.dart`):

```dart
static const bool useLocalServer = false;
static const String _liveHost = 'https://YOURDOMAIN.com';
```

- [ ] Rebuild & publish: `flutter build appbundle --release`

---

## 8. Smoke tests

| Check | URL / action |
|-------|----------------|
| Admin login | `https://YOURDOMAIN.com/admin/login` |
| Admin assets load | No 404 on `/build/assets/*` |
| Rider realtime | `GET /delivery/v1/realtime-config` → `"enabled": true` |
| Rider online + order PROCESSING | Offer popup within ~1 second |
| Customer app | Login + place test order |
| COD delivery | History shows **COD collected at delivery** |

---

## 9. After each code update

**Local:** `npm run build` → commit `public/build` → push  

**Server:**

```bash
git pull
composer install --no-dev --optimize-autoloader
php artisan migrate --force
php artisan config:cache && php artisan route:cache && php artisan view:cache
```

---

## 10. Security (production)

- [ ] `APP_DEBUG=false`
- [ ] Strong DB password
- [ ] Razorpay **live** keys only
- [ ] Rotate any keys ever committed to Git
- [ ] Google Maps key restricted to your app packages

---

## Quick URLs

| Service | Path |
|---------|------|
| Admin | `/admin` |
| Customer API | `/api/` |
| Rider API | `/delivery/v1/` |
| Pusher auth | `/broadcasting/auth` |

---

## If something breaks

| Problem | Fix |
|---------|-----|
| White screen | `storage/logs/laravel.log`, `APP_DEBUG=true` briefly |
| Admin no CSS/JS | Re-upload `public/build/` from `npm run build` |
| Rider popup only on refresh | Check Pusher `.env`, cron, rider **online** |
| DB error | Verify hPanel DB host (usually `localhost`) |
| **`PailServiceProvider` not found** on migrate | Dev cache uploaded; run `rm bootstrap/cache/*.php` then `php artisan package:discover` (see checklist §4) |

**Full troubleshooting:** [HOSTINGER_DEPLOYMENT_GUIDE.md §18](HOSTINGER_DEPLOYMENT_GUIDE.md)
