# Zapta Platform — Hostinger Deployment Guide

Complete guide to host **Zapta Backend** (Laravel 12), **Admin Panel**, **Customer App (Zapta)**, and **Delivery Partner App (Delivery Daddy)** on Hostinger.

**Quick version:** see [HOSTINGER_DEPLOYMENT_CHECKLIST.md](HOSTINGER_DEPLOYMENT_CHECKLIST.md) (one-page checklist).

---

## 1. What You Are Hosting

| Component | Technology | Hostinger role |
|-----------|------------|----------------|
| **Backend API** | Laravel 12, PHP 8.2+ | Main web app on Hostinger |
| **Admin panel** | Laravel + React (Vite/Inertia) | Same server (`/admin`) |
| **Customer app** | Flutter (Zapta) | Play Store / App Store — points to your API URL |
| **Rider app** | Flutter (Delivery Daddy) | Play Store / App Store — points to `/delivery/v1/` |
| **Database** | MySQL 8 | Hostinger MySQL |
| **Realtime (rider offers)** | **Pusher Channels** (hosted) | External — no WebSocket server on Hostinger |
| **Push notifications** | Firebase Cloud Messaging | External (Google Firebase) |
| **Images/files** | AWS S3 + CloudFront | External (already configured) |
| **WhatsApp OTP** | MSG91 | External |
| **Payments** | Razorpay | External |

**Important:** Rider instant order popups use **Pusher**, not a process running on Hostinger. Delivery cron jobs **must** run every minute on the server.

---

## 2. Recommended Hostinger Plan

| Plan | Good for | Notes |
|------|----------|-------|
| **Business Web Hosting** | Small/medium stores | PHP, MySQL, SSH, cron — OK if traffic is moderate |
| **Cloud Startup / higher** | Production with many orders | Better CPU, more cron reliability |
| **VPS** | High order volume + queue workers | Best if you need 24/7 `queue:work` |

**Minimum requirements:**
- PHP **8.2** or **8.3**
- MySQL **8.0**
- **512 MB+** PHP memory limit (1024M preferred for admin)
- SSH access (for `composer`, `artisan migrate`)
- Cron jobs (hPanel → Advanced → Cron Jobs)
- Free SSL (Let’s Encrypt)

---

## 3. Domain & SSL Setup

1. Add your domain in **hPanel → Domains** (e.g. `api.yourstore.com` or `yourstore.com`).
2. Enable **SSL** (hPanel → SSL → install free certificate).
3. Force HTTPS (hPanel → SSL → “Force HTTPS” or redirect in `.htaccess`).

**Suggested URL layout:**

| URL | Purpose |
|-----|---------|
| `https://yourstore.com` | Store website + checkout (if used) |
| `https://yourstore.com/admin` | Admin panel |
| `https://yourstore.com/api/` | Customer mobile API |
| `https://yourstore.com/delivery/v1/` | Delivery rider API |
| `https://yourstore.com/broadcasting/auth` | Pusher private channel auth |

Use **one domain** for backend + API to avoid CORS and cookie issues.

---

## 4. Create MySQL Database (hPanel)

1. **hPanel → Databases → MySQL Databases**
2. Create database: e.g. `u123456789_zapta`
3. Create user with strong password
4. Assign user to database (All privileges)
5. Note:
   - **Host:** usually `localhost` (check hPanel — not always `127.0.0.1`)
   - **Database name, username, password**

---

## 5. Prepare Project on Your Computer

### 5.1 Build frontend assets (required)

Hostinger shared hosting does **not** run Node.js. Build locally:

```bash
cd /path/to/zapta_backend

npm install
npm run build
```

This creates `public/build/` — **must be uploaded** to the server.

### 5.2 Install PHP dependencies (optional locally, or on server)

```bash
composer install --no-dev --optimize-autoloader
```

---

## 6. Upload Code to Hostinger

### Option A — Git (recommended if SSH available)

```bash
# On server via SSH
cd ~/domains/yourstore.com
git clone <your-repo-url> zapta_backend
cd zapta_backend
```

### Option B — FTP / File Manager

Upload these folders/files to e.g. `~/domains/yourstore.com/zapta_backend/`:

```
app/
bootstrap/
config/
database/
public/          ← includes public/build/
resources/
routes/
storage/         ← empty structure; must be writable
artisan
composer.json
composer.lock
setup.php        ← first-time installer (optional)
```

**Do NOT upload:**
- `.env` (create on server)
- `node_modules/`
- `.git/` (optional)

### 6.1 Set document root (critical)

In **hPanel → Websites → Manage → Domains → Document root**, set:

```
/home/u123456789/domains/yourstore.com/zapta_backend/public
```

The web root must be **`public`**, not the Laravel project root.

### 6.2 Permissions

Via SSH or File Manager:

```bash
chmod -R 775 storage bootstrap/cache
```

---

## 7. Install Dependencies on Server

SSH into Hostinger:

```bash
cd ~/domains/yourstore.com/zapta_backend

# If composer is available globally:
composer install --no-dev --optimize-autoloader

# If not, use Hostinger's PHP path, e.g.:
/usr/bin/php /usr/local/bin/composer install --no-dev --optimize-autoloader
```

**Alternative:** use browser installer: `https://yourstore.com/setup.php` (if present) for DB + composer steps.

---

## 8. Production `.env` File

Create `.env` on the server (copy from `.env.example`). **Never commit real secrets to Git.**

```env
APP_NAME=Zapta
APP_ENV=production
APP_DEBUG=false
APP_URL=https://yourstore.com

APP_KEY=base64:GENERATE_WITH_php_artisan_key_generate

LOG_CHANNEL=stack
LOG_LEVEL=error

# ── Database (from hPanel) ──
DB_CONNECTION=mysql
DB_HOST=localhost
DB_PORT=3306
DB_DATABASE=u123456789_zapta
DB_USERNAME=u123456789_zaptauser
DB_PASSWORD=your_strong_db_password

# ── Session / cache / queue ──
SESSION_DRIVER=database
CACHE_STORE=database
QUEUE_CONNECTION=database

# ── Realtime: Pusher (required for instant rider offers) ──
BROADCAST_CONNECTION=pusher
PUSHER_APP_ID=your_pusher_app_id
PUSHER_APP_KEY=your_pusher_key
PUSHER_APP_SECRET=your_pusher_secret
PUSHER_APP_CLUSTER=ap2
PUSHER_SCHEME=https

# ── Store ──
ACTIVE_STORE_ID=1

# ── Delivery settings ──
DELIVERY_AUTO_ASSIGN=true
DELIVERY_AUTO_ASSIGN_MAX_DISTANCE_KM=50
DELIVERY_AUTO_ASSIGN_MAX_ATTEMPTS=10
DELIVERY_OFFER_TIMEOUT=60
DELIVERY_TRACKING_INTERVAL=5
DELIVERY_TRACKING_MIN_DISTANCE_METERS=5
DELIVERY_MAX_ORDERS_PER_RIDER=2
DELIVERY_BATCH_MAX_DETOUR_KM=2
DELIVERY_BATCH_MAX_ADDRESS_DISTANCE_KM=3

# ── AWS S3 (product images) ──
FILESYSTEM_DISK=local
AWS_ACCESS_KEY_ID=your_aws_key
AWS_SECRET_ACCESS_KEY=your_aws_secret
AWS_DEFAULT_REGION=ap-south-1
AWS_BUCKET=your-bucket
CLOUDFRONT_URL=https://your-cloudfront-domain.cloudfront.net

# ── MSG91 WhatsApp ──
MSG91_AUTH_KEY=your_msg91_key
MSG91_INTEGRATED_NUMBER=91xxxxxxxxxx
MSG91_OTP_TEMPLATE_NAME=your_template
MSG91_NAMESPACE=your_namespace

# ── Razorpay ──
RAINTECH_RAZOR_PAY_KEY_ID=rzp_live_xxxxx
RAINTECH_RAZOR_PAY_KEY_SECRET=your_live_secret

# ── Google Maps (backend + Vite admin if used) ──
GOOGLE_MAPS_API_KEY=your_google_maps_key
VITE_GOOGLE_MAPS_API_KEY=your_google_maps_key

# ── Firebase (server-side push to customers/riders) ──
# Place firebase credentials JSON path or env vars as configured in your project

# ── Vite (admin UI) ──
VITE_APP_NAME="${APP_NAME}"
```

Generate app key:

```bash
php artisan key:generate
```

---

## 9. Run Migrations & Optimize

```bash
php artisan migrate --force

php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan storage:link
```

If `storage:link` fails on shared hosting, ensure `public/storage` symlink is allowed or serve uploads via S3 only.

---

## 10. Cron Jobs (required for delivery)

Delivery offers expire and auto-assign depend on Laravel scheduler.

In **hPanel → Advanced → Cron Jobs**, add **every minute**:

```bash
* * * * * /usr/bin/php /home/u123456789/domains/yourstore.com/zapta_backend/artisan schedule:run >> /dev/null 2>&1
```

Replace PHP path and project path with your Hostinger paths (check hPanel cron helper).

**Scheduled tasks include:**
- `delivery:expire-offers` — every minute
- `delivery:auto-assign` — every minute (backup if order not broadcast on PROCESSING)
- Subscription expiry, loyalty, popularity — daily

### Queue worker (optional but recommended)

If you use database queues for WhatsApp/notifications:

**Shared hosting** — run worker every minute (not ideal but works):

```bash
* * * * * /usr/bin/php /home/u123456789/domains/yourstore.com/zapta_backend/artisan queue:work --stop-when-empty --max-time=55 >> /dev/null 2>&1
```

**VPS** — use Supervisor for persistent `queue:work`.

---

## 11. Pusher Setup (instant rider offers)

1. Create app at [https://dashboard.pusher.com](https://dashboard.pusher.com)
2. Cluster: **ap2** (India) or nearest to users
3. Copy **App ID, Key, Secret, Cluster** into `.env`
4. Ensure `BROADCAST_CONNECTION=pusher` and keys are filled
5. `config/delivery.php` enables broadcasting when Pusher key is set

**Verify after deploy:**

```bash
curl -s https://yourstore.com/delivery/v1/realtime-config \
  -H "Authorization: Bearer RIDER_TOKEN" | jq
```

Expected: `"enabled": true`, `"driver": "pusher"`, `"cluster": "ap2"`.

**Pusher auth endpoint:** `https://yourstore.com/broadcasting/auth`  
Must work over **HTTPS** with valid Sanctum token for riders.

---

## 12. Firebase (push notifications)

1. Firebase Console → project for Delivery Daddy / Zapta
2. Add Android app (`google-services.json`) and iOS app (`GoogleService-Info.plist`)
3. Upload **FCM server key / service account** to backend (as your project expects)
4. Rider app registers token via `POST /api/fcm/register`

Without FCM, riders still get offers via **Pusher** when the app is open.

---

## 13. Third-Party Services Checklist

| Service | Used for | Production action |
|---------|----------|-------------------|
| **Razorpay** | Online payments | Switch to **live** keys; webhook URL → `https://yourstore.com/...` |
| **MSG91** | WhatsApp OTP (customer + delivery) | Approve templates; set production auth key |
| **AWS S3 + CloudFront** | Product images | CORS on bucket; CloudFront HTTPS |
| **Google Maps** | Routes, delivery distance | Enable Directions API; restrict key by app package |
| **OpenAI** | Admin AI features (optional) | Add production API key if used |

---

## 14. Point Mobile Apps to Production

### Zapta (customer app)

File: `zapta/lib/constants/app_constants.dart`

```dart
static const bool useLocalServer = false;
static const String _liveHost = 'https://yourstore.com';
```

Rebuild and publish:

```bash
cd delivery_daddy   # or zapta
flutter build apk --release
flutter build appbundle --release
```

### Delivery Daddy (rider app)

File: `delivery_daddy/lib/constants/app_constants.dart`

```dart
static const bool useLocalServer = false;
static const String _liveHost = 'https://yourstore.com';
```

APIs used:
- Rider: `https://yourstore.com/delivery/v1/`
- FCM register: `https://yourstore.com/api/fcm/register`

---

## 15. Admin Panel Access

1. Open `https://yourstore.com/admin/login`
2. Login with admin credentials (create via seeder or database)
3. Confirm subscription/module access if enabled
4. **Delivery Criteria** → set partner fee %, delivery mode, Pusher unrelated settings
5. Set order to **PROCESSING** → riders online should get instant offer (Pusher)

---

## 16. Post-Deployment Testing

| Test | How |
|------|-----|
| API alive | `GET https://yourstore.com/api/...` (public endpoint) |
| Admin loads | Open `/admin` — no blank page, no 404 on `/build/assets/*` |
| Customer login | Zapta app with `useLocalServer = false` |
| Rider login | Delivery Daddy app |
| Realtime | Rider online → admin sets order PROCESSING → popup within ~1s |
| COD delivery | Complete delivery → history shows COD collected |
| Cron | Check `storage/logs/laravel.log` after 2–3 minutes |
| SSL | All URLs `https://` — required for Pusher |

---

## 17. Updating After Code Changes

**On your Mac (local):**

```bash
npm run build
git add public/build
git commit -m "Production build"
git push
```

**On Hostinger (SSH):**

```bash
cd ~/domains/yourstore.com/zapta_backend
git pull
composer install --no-dev --optimize-autoloader
php artisan migrate --force
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

---

## 18. Troubleshooting

### White screen / 500 error
- Set `APP_DEBUG=true` temporarily; check `storage/logs/laravel.log`
- Run `php artisan config:clear`
- Verify `vendor/` exists and PHP 8.2+

### Admin JS/CSS 404
- Run `npm run build` locally and upload `public/build/`
- Check document root is `public/`

### Rider offers only after manual refresh
- Pusher keys missing or wrong cluster
- `BROADCAST_CONNECTION` not `pusher`
- Cron not running (`schedule:run`)
- Rider not **online** in app
- Check `/delivery/v1/realtime-config` returns `enabled: true`

### Database connection failed
- Use Hostinger’s DB host (often `localhost`)
- Username/database prefixed with `u123456789_`

### Permission denied on upload/logs
```bash
chmod -R 775 storage bootstrap/cache
```

### Migrations fail
- Backup DB first
- Run `php artisan migrate --force` one migration at a time if needed

---

## 19. Security Checklist (production)

- [ ] `APP_DEBUG=false`
- [ ] `APP_ENV=production`
- [ ] Strong DB password
- [ ] Delete or protect `setup.php` after install
- [ ] `.env` not publicly accessible (outside `public/`)
- [ ] SSL forced on all domains
- [ ] Razorpay **live** keys only on production
- [ ] Rotate any keys that were ever committed to Git
- [ ] Restrict Google Maps API key to your app IDs

---

## 19. Quick Reference — API Routes

| Route prefix | App |
|--------------|-----|
| `/api/` | Zapta customer Flutter app |
| `/delivery/v1/` | Delivery Daddy rider app |
| `/admin` | Web admin panel |
| `/mdaddy/v1/` | POS / Mdaddy apps (if used) |
| `/broadcasting/auth` | Pusher private channel authentication |

---

## 20. Architecture Diagram

```
┌─────────────────┐     HTTPS      ┌──────────────────────────────┐
│  Zapta App      │ ──────────────►│  Hostinger                   │
│  (Customer)     │   /api/        │  Laravel + MySQL             │
└─────────────────┘                │  Cron: delivery:* every min  │
                                   └──────────────┬───────────────┘
┌─────────────────┐     HTTPS                     │
│ Delivery Daddy  │ ──────────────► /delivery/v1/ │
│  (Rider)        │                               │
└────────┬────────┘                               │
         │                                        │
         │ WebSocket (Pusher ap2)                │
         └──────────────────────────────────────►│ Pusher Cloud
         │                                        │
         │ FCM                                    ├──► AWS S3 / CloudFront
         └──────────────────────────────────────►├──► MSG91 / Razorpay
                                                  └──► Firebase
```

---

## Summary

1. Build assets locally (`npm run build`)
2. Upload Laravel app; point domain to **`public/`**
3. Configure production **`.env`** (DB, Pusher, AWS, MSG91, Razorpay)
4. Run **`migrate`** + **cache** commands
5. Add **cron every minute** for `schedule:run`
6. Configure **Pusher** for instant rider offers
7. Set Flutter apps **`useLocalServer = false`** and publish to stores

For general shared-hosting steps, see also [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md).
