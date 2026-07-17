# Product Popularity Tracking System

## Overview

Automatic popularity tracking system based on product views and sales data. Products are automatically marked as popular based on a calculated popularity score.

## Database Schema

### New Tables

#### `product_views`

Tracks individual product page views.

| Column     | Type              | Description             |
| ---------- | ----------------- | ----------------------- |
| id         | bigint            | Primary key             |
| product_id | integer           | Product being viewed    |
| ip_address | varchar(45)       | Visitor IP address      |
| user_agent | varchar(255)      | Browser user agent      |
| user_id    | bigint (nullable) | Logged-in user (if any) |
| viewed_at  | timestamp         | View timestamp          |

### Product Table Updates

Added columns to `product` table:

| Column                 | Type         | Default | Description                     |
| ---------------------- | ------------ | ------- | ------------------------------- |
| view_count             | integer      | 0       | Total view count                |
| sales_count            | integer      | 0       | Total sales count (from orders) |
| popularity_score       | decimal(8,2) | 0.00    | Calculated popularity (0-100)   |
| last_popularity_update | timestamp    | null    | Last calculation timestamp      |

## How It Works

### 1. View Tracking

- When a user visits a product page, a record is created in `product_views`
- The product's `view_count` is automatically incremented
- Tracks IP, user agent, and user ID for analytics

### 2. Sales Tracking

- Sales data is pulled from `online_order_items` table
- Only counts completed orders (CONFIRMED, DELIVERED, PROCESSING)
- Configurable time window (default: last 30 days)

### 3. Popularity Score Calculation

The popularity score is calculated using a weighted formula:

```
Popularity Score = (Normalized Sales × Sales Weight) + (Normalized Views × Views Weight)
```

**Default weights:**

- Sales: 70% (0.7)
- Views: 30% (0.3)

**Normalization:**

- Both metrics are normalized to a 0-100 scale
- Based on the maximum sales/views across all products

**Auto-marking as Popular:**

- Products with a score ≥ 50 are automatically marked as `popular = 1`
- Products below 50 are marked as `popular = 0`

## Usage

### Testing with Sample Data

To test the popularity system with sample data:

```bash
# Seed test data (creates 2000+ views and test orders)
php artisan db:seed --class=ProductPopularitySeeder

# Calculate popularity scores
php artisan products:calculate-popularity

# View statistics
php artisan popularity:stats
```

The seeder creates realistic test data with:

- **Top products**: 100-300 views, 50-150 sales
- **Medium products**: 30-100 views, 10-50 sales
- **Low products**: 1-30 views, 0-10 sales

### Running the Popularity Calculator

```bash
# Run with default settings (30 days, 70% sales, 30% views)
php artisan products:calculate-popularity

# Custom time window (last 60 days)
php artisan products:calculate-popularity --days=60

# Custom weights (50% sales, 50% views)
php artisan products:calculate-popularity --sales-weight=0.5 --views-weight=0.5

# Prioritize views more (40% sales, 60% views)
php artisan products:calculate-popularity --sales-weight=0.4 --views-weight=0.6
```

### Viewing Statistics

```bash
# Show top 10 products and overall statistics
php artisan popularity:stats
```

### Automated Scheduling

The system is configured to run automatically:

- **Daily at 3:00 AM**: Popularity scores are recalculated
- **Weekly**: Old view records (90+ days) are cleaned up

To enable the scheduler, add to your cron:

```bash
* * * * * cd /path-to-project && php artisan schedule:run >> /dev/null 2>&1
```

### Manual View Tracking

You can manually track views in any controller:

```php
use App\Services\ProductViewTracker;

ProductViewTracker::track($productId, $request);
```

### Analytics Queries

```php
// Get unique views for last 30 days
$uniqueViews = ProductViewTracker::getUniqueViews($productId, 30);

// Clean old records
$deletedCount = ProductViewTracker::cleanup(90); // Delete records older than 90 days
```

## Frontend Display

### Home Page

Two distinct sections:

**Featured Products**

- Products with active discounts
- Sorted by discount percentage (highest first)
- Shows up to 10 products

**Popular Products**

- Products marked as `popular = 1` (automatically based on score ≥ 50)
- Sorted by `popularity_score` (highest first)
- Shows up to 10 products

## Migration

Run the migrations:

```bash
php artisan migrate
```

Calculate initial popularity scores:

```bash
php artisan products:calculate-popularity
```

## Configuration

### Adjusting Weights

Edit the scheduled task in `routes/console.php`:

```php
Schedule::command('products:calculate-popularity --sales-weight=0.8 --views-weight=0.2')
    ->dailyAt('03:00');
```

### Changing the Popularity Threshold

Edit `app/Console/Commands/CalculateProductPopularity.php`:

```php
// Change threshold from 50 to 60
'popular' => $popularityScore >= 60 ? 1 : 0,
```

### Adjusting Time Window

```php
// Consider only last 14 days
Schedule::command('products:calculate-popularity --days=14')
    ->dailyAt('03:00');
```

## Performance Considerations

- View tracking is designed to fail silently (won't break the site)
- Indexes added to `product_views` for fast queries
- Old view records are automatically cleaned weekly
- Popularity calculation runs during off-peak hours (3 AM)

## Benefits

✓ **Automatic**: No manual intervention needed  
✓ **Data-driven**: Based on real sales and engagement  
✓ **Flexible**: Configurable weights and time windows  
✓ **Scalable**: Handles high traffic with proper indexing  
✓ **Transparent**: Clear scoring system  
✓ **Self-maintaining**: Auto-cleanup of old data
