<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Jobs\ProcessPushNotificationJob;
use App\Models\PushNotificationCampaign;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

class PushNotificationController extends Controller
{
    public function index(Request $request)
    {
        $search    = $request->search;
        $sortBy    = in_array($request->sort_by, ['id', 'name', 'target', 'status', 'sent_count', 'created_at'])
                        ? $request->sort_by : 'id';
        $sortOrder = $request->sort_order === 'asc' ? 'asc' : 'desc';
        $perPage   = in_array((int) $request->per_page, [10, 25, 50, 100]) ? (int) $request->per_page : 10;

        $query = PushNotificationCampaign::where('store_id', $this->storeId());

        if ($search) {
            $query->where(function ($q) use ($search) {
                $q->where('name',  'like', '%' . $search . '%')
                  ->orWhere('title', 'like', '%' . $search . '%')
                  ->orWhere('body',  'like', '%' . $search . '%');
            });
        }

        if ($request->status_filter && $request->status_filter !== 'all') {
            $query->where('status', $request->status_filter);
        }

        if ($request->target_filter && $request->target_filter !== 'all') {
            // 'all_devices' in the UI maps to the 'all' value in the DB
            $dbTarget = $request->target_filter === 'all_devices' ? 'all' : $request->target_filter;
            $query->where('target', $dbTarget);
        }

        $campaigns = $query->orderBy($sortBy, $sortOrder)
            ->paginate($perPage)
            ->appends($request->all())
            ->through(fn ($c) => [
                'id'           => $c->id,
                'name'         => $c->name,
                'title'        => $c->title,
                'body'         => $c->body,
                'image_url'    => $c->image_url,
                'target'       => $c->target,
                'status'       => $c->status,
                'total_count'  => $c->total_count,
                'sent_count'   => $c->sent_count,
                'failed_count' => $c->failed_count,
                'created_at'   => $c->created_at?->toDateTimeString(),
            ]);

        $stats = PushNotificationCampaign::where('store_id', $this->storeId())->selectRaw('
            COUNT(*)                            AS total,
            SUM(status IN ("queued","running"))  AS running,
            SUM(status = "completed")           AS completed,
            SUM(status = "failed")              AS failed
        ')->first();

        $deviceCounts = DB::table('fcm_tokens')
            ->where('is_active', 1)
            ->selectRaw('device_type, COUNT(*) as cnt')
            ->groupBy('device_type')
            ->pluck('cnt', 'device_type')
            ->toArray();

        return Inertia::render('Admin/PushNotifications/Index', [
            'campaigns' => $campaigns,
            'stats' => [
                'total'     => (int) ($stats->total ?? 0),
                'running'   => (int) ($stats->running ?? 0),
                'completed' => (int) ($stats->completed ?? 0),
                'failed'    => (int) ($stats->failed ?? 0),
            ],
            'deviceCounts' => [
                'all'     => array_sum($deviceCounts),
                'android' => (int) ($deviceCounts['android'] ?? 0),
                'ios'     => (int) ($deviceCounts['ios'] ?? 0),
                'web'     => (int) ($deviceCounts['web'] ?? 0),
            ],
            'filters' => [
                'search'        => $search ?? '',
                'sort_by'       => $sortBy,
                'sort_order'    => $sortOrder,
                'per_page'      => $perPage,
                'status_filter' => $request->status_filter ?? 'all',
                'target_filter' => $request->target_filter ?? 'all',
            ],
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name'    => 'required|string|max:200',
            'title'   => 'required|string|max:255',
            'body'    => 'required|string|max:1000',
            'target'  => 'required|in:all,android,ios,web',
            'image'   => 'nullable|image|mimes:jpeg,png,jpg,webp|max:2048',
        ]);

        $imageUrl = null;
        if ($request->hasFile('image')) {
            $path = $request->file('image')->store('push-notifications', 's3');
            Storage::disk('s3')->setVisibility($path, 'public');
            $imageUrl = rtrim(env('CLOUDFRONT_URL'), '/') . '/' . ltrim($path, '/');
        }

        $campaign = PushNotificationCampaign::create([
            'store_id'  => $this->storeId(),
            'name'      => $validated['name'],
            'title'     => $validated['title'],
            'body'      => $validated['body'],
            'target'    => $validated['target'],
            'image_url' => $imageUrl,
            'status'    => 'queued',
        ]);

        ProcessPushNotificationJob::dispatchAfterResponse($campaign->id);

        return response()->json([
            'type'    => 'success',
            'message' => "Campaign \"{$campaign->name}\" has been queued for sending.",
            'id'      => $campaign->id,
        ]);
    }

    public function resend(int $id)
    {
        $campaign = PushNotificationCampaign::where('store_id', $this->storeId())
            ->where('status', 'completed')
            ->findOrFail($id);

        $campaign->update([
            'status'       => 'queued',
            'sent_count'   => 0,
            'failed_count' => 0,
        ]);

        ProcessPushNotificationJob::dispatchAfterResponse($campaign->id);

        return response()->json([
            'type'    => 'success',
            'message' => "Campaign \"{$campaign->name}\" is being resent.",
        ]);
    }

    public function destroy(int $id)
    {
        $campaign = PushNotificationCampaign::where('store_id', $this->storeId())
            ->whereIn('status', ['completed', 'failed'])
            ->findOrFail($id);

        // Delete image from S3 if stored there
        if ($campaign->image_url && str_contains($campaign->image_url, 'push-notifications/')) {
            $cfBase = rtrim(env('CLOUDFRONT_URL', ''), '/');
            if ($cfBase && str_starts_with($campaign->image_url, $cfBase)) {
                $s3Path = ltrim(substr($campaign->image_url, strlen($cfBase)), '/');
                Storage::disk('s3')->delete($s3Path);
            }
        }

        $campaign->delete();

        return response()->json(['type' => 'success', 'message' => 'Campaign deleted.']);
    }
}
