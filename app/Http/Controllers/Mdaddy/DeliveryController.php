<?php

namespace App\Http\Controllers\Mdaddy;

use App\Models\DeliveryIssueReport;
use App\Models\DeliveryProfile;
use App\Models\RiderCodDailySummary;
use App\Models\RiderPaySettlement;
use App\Services\DeliveryIssueService;
use App\Services\FirebaseService;
use App\Services\RiderCodPaidHandler;
use App\Services\RiderCodSettlementService;
use App\Services\RiderPaySettlementService;
use App\Services\RiderSettlementSettingsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class DeliveryController extends BaseController
{
    public function __construct(
        protected RiderSettlementSettingsService $settings,
        protected RiderCodSettlementService $codSettlements,
        protected RiderPaySettlementService $paySettlements,
        protected RiderCodPaidHandler $codPaidHandler,
        protected DeliveryIssueService $issues,
        protected FirebaseService $firebase,
    ) {}

    private function authorizeOwner(): void
    {
        $this->authorizeMdaddyOwner();
    }

    /**
     * Prefer the authenticated user's store — SetActiveStore may run before Sanctum auth on API routes.
     */
    private function storeIdForDelivery(): int
    {
        return $this->mdaddyStoreId();
    }

    private function toCarbon(\DateTimeInterface|string|null $value = null): Carbon
    {
        $parsed = ($value === null || $value === '')
            ? Carbon::now()
            : Carbon::parse($value);

        return Carbon::create(
            (int) $parsed->year,
            (int) $parsed->month,
            (int) $parsed->day,
        )->startOfDay();
    }

    private function syncStoreCodSummaries(int $storeId, \DateTimeInterface $anchorDate, int $days = 14): void
    {
        $anchorDate = $this->toCarbon($anchorDate);

        $riderIds = DeliveryProfile::query()
            ->where('store_id', $storeId)
            ->pluck('user_id');

        for ($offset = 0; $offset < $days; $offset++) {
            $date = $this->toCarbon($anchorDate->copy()->subDays($offset));
            foreach ($riderIds as $riderId) {
                $this->codSettlements->syncForDate((int) $riderId, $storeId, $date);
            }
        }
    }

    public function listRiders(Request $request): JsonResponse
    {
        $this->authorizeOwner();

        $query = DeliveryProfile::query()
            ->join('users', 'delivery_profiles.user_id', '=', 'users.id')
            ->where('delivery_profiles.store_id', $this->storeIdForDelivery())
            ->where('users.role', 'deliver_boy')
            ->whereNull('users.deleted_at')
            ->select(
                'users.id',
                'users.name',
                'users.phone',
                'users.email',
                'users.is_active',
                'delivery_profiles.is_online',
                'delivery_profiles.documents_status',
                'delivery_profiles.registration_source',
                'delivery_profiles.documents_submitted_at',
                'delivery_profiles.documents_verified_at',
                'delivery_profiles.license_image_url',
                'delivery_profiles.vehicle_image_url',
                'delivery_profiles.rejection_note',
            )
            ->orderByDesc('users.created_at');

        if ($request->boolean('online')) {
            $query->where('delivery_profiles.is_online', true);
        }

        if ($request->filled('documents_status')) {
            $query->where('delivery_profiles.documents_status', $request->input('documents_status'));
        }

        return response()->json(['success' => true, 'data' => $query->get()]);
    }

    public function showRider(int $riderId): JsonResponse
    {
        $this->authorizeOwner();

        $rider = DeliveryProfile::query()
            ->join('users', 'delivery_profiles.user_id', '=', 'users.id')
            ->where('delivery_profiles.store_id', $this->storeIdForDelivery())
            ->where('users.role', 'deliver_boy')
            ->whereNull('users.deleted_at')
            ->where('users.id', $riderId)
            ->select(
                'users.id',
                'users.name',
                'users.phone',
                'users.email',
                'users.is_active',
                'delivery_profiles.is_online',
                'delivery_profiles.documents_status',
                'delivery_profiles.registration_source',
                'delivery_profiles.documents_submitted_at',
                'delivery_profiles.documents_verified_at',
                'delivery_profiles.license_image_url',
                'delivery_profiles.vehicle_image_url',
                'delivery_profiles.rejection_note',
            )
            ->first();

        if (! $rider) {
            return response()->json(['success' => false, 'message' => 'Rider not found.'], 404);
        }

        return response()->json(['success' => true, 'data' => $rider]);
    }

    public function storeRider(Request $request): JsonResponse
    {
        $this->authorizeOwner();

        $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:255', 'unique:users,email'],
            'country_code' => ['nullable', 'string', 'max:10'],
            'password' => ['required', Password::min(8)],
        ]);

        try {
            $id = DB::table('users')->insertGetId([
                'name' => $request->name,
                'phone' => $request->phone,
                'email' => $request->email ?? null,
                'country_code' => $request->country_code ?? '+91',
                'role' => 'deliver_boy',
                'store_id' => $this->storeIdForDelivery(),
                'password' => Hash::make($request->password),
                'is_active' => 1,
                'is_super_admin' => 0,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            DeliveryProfile::query()->firstOrCreate(
                ['user_id' => $id],
                [
                    'store_id' => $this->storeIdForDelivery(),
                    'registration_source' => 'admin',
                    'documents_status' => 'missing',
                ],
            );

            return response()->json([
                'success' => true,
                'message' => 'Delivery partner created successfully.',
                'data' => ['id' => $id],
            ], 201);
        } catch (\Illuminate\Database\QueryException $e) {
            if ($e->errorInfo[1] === 1062) {
                return response()->json([
                    'success' => false,
                    'message' => 'This phone number is already registered.',
                ], 422);
            }

            return response()->json([
                'success' => false,
                'message' => 'Failed to create delivery partner.',
            ], 500);
        }
    }

    public function reviewRider(Request $request, int $riderId): JsonResponse
    {
        $this->authorizeOwner();

        $request->validate([
            'action' => 'required|in:approve,reject',
            'note' => 'required_if:action,reject|nullable|string|max:500',
        ]);

        $profile = DeliveryProfile::where('user_id', $riderId)
            ->where('store_id', $this->storeIdForDelivery())
            ->first();

        if (! $profile) {
            return response()->json(['success' => false, 'message' => 'Delivery profile not found.'], 404);
        }

        if ($request->action === 'approve') {
            $profile->update([
                'documents_status' => 'approved',
                'documents_verified_at' => now(),
                'verified_by' => $this->mdaddyUser()->id,
                'rejection_note' => null,
            ]);
            $this->firebase->sendToUser(
                $riderId,
                'Account Verified',
                'Your documents have been approved. You can now go online.',
                ['type' => 'documents_approved'],
            );
            $message = 'Rider approved.';
        } else {
            $profile->update([
                'documents_status' => 'rejected',
                'rejection_note' => $request->note,
                'is_online' => false,
            ]);
            $this->firebase->sendToUser(
                $riderId,
                'Documents Rejected',
                $request->note ?? 'Please re-upload your documents.',
                ['type' => 'documents_rejected'],
            );
            $message = 'Rider rejected.';
        }

        return response()->json(['success' => true, 'message' => $message]);
    }

    public function codSummaries(Request $request): JsonResponse
    {
        $this->authorizeOwner();

        $storeId = $this->storeIdForDelivery();
        $date = $request->filled('date')
            ? $this->toCarbon($request->input('date'))
            : $this->toCarbon();

        $this->syncStoreCodSummaries($storeId, $date);

        $query = RiderCodDailySummary::query()
            ->with('rider:id,name,phone')
            ->where('store_id', $storeId)
            ->where('cod_due', '>', 0);

        if ($request->filled('date')) {
            $query->whereDate('summary_date', $date);
        } else {
            $query->whereDate('summary_date', '>=', $date->copy()->subDays(13));
        }

        $rows = $query
            ->orderByDesc('summary_date')
            ->orderByDesc('cod_due')
            ->limit(100)
            ->get()
            ->map(function (RiderCodDailySummary $summary) {
                $payload = $this->codSettlements->formatSummary($summary, includeOrders: true);
                $payload['rider'] = [
                    'id' => $summary->rider_id,
                    'name' => $summary->rider?->name,
                    'phone' => $summary->rider?->phone,
                ];

                return $payload;
            })
            ->values();

        return response()->json(['success' => true, 'data' => $rows]);
    }

    public function markCodReceived(Request $request, int $id): JsonResponse
    {
        $this->authorizeOwner();

        $validated = $request->validate([
            'amount' => 'required|numeric|min:0',
            'note' => 'nullable|string|max:500',
        ]);

        $summary = RiderCodDailySummary::query()
            ->where('id', $id)
            ->where('store_id', $this->storeIdForDelivery())
            ->firstOrFail();

        $summary = $this->codSettlements->adminMarkReceived(
            $summary,
            (float) $validated['amount'],
            (int) $this->mdaddyUser()->id,
            $validated['note'] ?? null,
        );

        $this->codPaidHandler->handleAdminCodReceived($summary);

        return response()->json([
            'success' => true,
            'message' => 'COD receipt recorded.',
            'data' => $this->codSettlements->formatSummary($summary, includeOrders: true),
        ]);
    }

    public function markCodReceivedAll(Request $request, int $id): JsonResponse
    {
        $this->authorizeOwner();

        $validated = $request->validate([
            'note' => 'nullable|string|max:500',
        ]);

        $summary = RiderCodDailySummary::query()
            ->where('id', $id)
            ->where('store_id', $this->storeIdForDelivery())
            ->firstOrFail();

        $summary = $this->codSettlements->adminMarkAllReceived(
            $summary,
            (int) $this->mdaddyUser()->id,
            $validated['note'] ?? null,
        );

        $this->codPaidHandler->handleAdminCodReceived($summary);

        return response()->json([
            'success' => true,
            'message' => 'All COD received from rider.',
            'data' => $this->codSettlements->formatSummary($summary, includeOrders: true),
        ]);
    }

    public function paySettlements(Request $request): JsonResponse
    {
        $this->authorizeOwner();

        $storeId = $this->storeIdForDelivery();
        $status = $request->input('status');
        $date = $request->filled('month')
            ? $this->toCarbon($request->input('month').'-01')
            : ($request->filled('date')
                ? $this->toCarbon($request->input('date'))
                : $this->toCarbon());

        $cycle = $this->settings->payCycleForDate($storeId, $date);
        $this->paySettlements->syncDuePeriodsForStore($storeId, $date);
        ['start' => $periodStart, 'end' => $periodEnd] = $this->paySettlements->resolvePeriodForDate($storeId, $date);

        $query = RiderPaySettlement::query()
            ->with('rider:id,name,phone')
            ->where('store_id', $storeId);

        if ($cycle === RiderPaySettlement::PAY_CYCLE_DAILY) {
            $prevWeekStart = null;
            $prevWeekEnd = null;
            if ($date->isMonday()) {
                $prevWeekEnd = $this->toCarbon($date->copy()->subDay());
                $prevWeekStart = $this->toCarbon($prevWeekEnd->copy()->startOfWeek());
            }

            $query->where(function ($builder) use ($date, $prevWeekStart, $prevWeekEnd) {
                $builder->where(function ($daily) use ($date) {
                    $daily->where('pay_cycle', RiderPaySettlement::PAY_CYCLE_DAILY)
                        ->whereDate('period_start', $date);
                });

                if ($prevWeekStart !== null && $prevWeekEnd !== null) {
                    $builder->orWhere(function ($bonus) use ($prevWeekStart, $prevWeekEnd) {
                        $bonus->where('pay_cycle', RiderPaySettlement::PAY_CYCLE_WEEKLY_BONUS)
                            ->whereDate('period_start', $prevWeekStart)
                            ->whereDate('period_end', $prevWeekEnd);
                    });
                }
            });
        } else {
            $query->where('pay_cycle', $cycle)
                ->whereDate('period_start', $periodStart)
                ->whereDate('period_end', $periodEnd);
        }

        $query->orderByDesc('total_amount');

        if ($status) {
            $query->where('status', $status);
        } else {
            $query->whereIn('status', [
                RiderPaySettlement::STATUS_CLOSED,
                RiderPaySettlement::STATUS_PAID_PENDING_RIDER,
                RiderPaySettlement::STATUS_ACKNOWLEDGED,
                RiderPaySettlement::STATUS_DISPUTED,
            ]);
        }

        $rows = $query->limit(100)->get()->map(function (RiderPaySettlement $settlement) {
            $profile = DeliveryProfile::query()->where('user_id', $settlement->rider_id)->first();
            $payload = $this->paySettlements->formatSettlement($settlement, $profile);
            $payload['rider'] = [
                'id' => $settlement->rider_id,
                'name' => $settlement->rider?->name,
                'phone' => $settlement->rider?->phone,
            ];

            return $payload;
        })->values();

        return response()->json([
            'success' => true,
            'data' => $rows,
            'meta' => [
                'pay_cycle' => $cycle,
                'active_pay_cycle' => $this->settings->payCycle($storeId),
                'period_start' => $periodStart->toDateString(),
                'period_end' => $periodEnd->toDateString(),
            ],
        ]);
    }

    public function markPaySettlementPaid(Request $request, int $id): JsonResponse
    {
        $this->authorizeOwner();

        $validated = $request->validate([
            'payment_reference' => 'nullable|string|max:191',
            'payment_method' => 'nullable|string|max:32',
            'note' => 'nullable|string|max:500',
        ]);

        $settlement = RiderPaySettlement::query()
            ->where('id', $id)
            ->where('store_id', $this->storeIdForDelivery())
            ->firstOrFail();

        $profile = DeliveryProfile::query()->where('user_id', $settlement->rider_id)->first();

        try {
            $settlement = $this->paySettlements->adminMarkPaid(
                $settlement,
                (int) $this->mdaddyUser()->id,
                $validated['payment_reference'] ?? null,
                $validated['payment_method'] ?? null,
                $validated['note'] ?? null,
                $profile,
            );
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => collect($e->errors())->flatten()->first() ?? 'Cannot mark payout as paid.',
            ], 422);
        }

        return response()->json([
            'success' => true,
            'message' => 'Payout marked paid.',
            'data' => $this->paySettlements->formatSettlement($settlement),
        ]);
    }

    public function listIssues(): JsonResponse
    {
        $this->authorizeOwner();

        return response()->json([
            'success' => true,
            'data' => $this->issues->pendingReportsForStore($this->storeIdForDelivery())->values(),
        ]);
    }

    public function resolveIssue(Request $request, int $id): JsonResponse
    {
        $this->authorizeOwner();

        $validated = $request->validate([
            'action' => 'required|in:cancel_order,reassign,returned_to_store',
            'admin_note' => 'nullable|string|max:500',
        ]);

        $report = DeliveryIssueReport::query()
            ->where('id', $id)
            ->where('store_id', $this->storeIdForDelivery())
            ->firstOrFail();

        $resolved = $this->issues->resolve(
            $report,
            $validated['action'],
            (int) $this->mdaddyUser()->id,
            $validated['admin_note'] ?? null,
        );

        return response()->json([
            'success' => true,
            'message' => 'Delivery issue resolved.',
            'data' => $this->issues->formatReport($resolved),
        ]);
    }
}
