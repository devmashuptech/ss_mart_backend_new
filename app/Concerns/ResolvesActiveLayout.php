<?php

namespace App\Concerns;

use App\Models\StoreLayoutSetting;
use App\Services\StoreService;
use Illuminate\Support\Facades\DB;

trait ResolvesActiveLayout
{
    protected function activeLayout(): string
    {
        $layoutId = StoreLayoutSetting::where('store_id', StoreService::currentId())
            ->where('is_active', true)
            ->value('layout_id');

        return $layoutId
            ? (DB::table('layouts')->where('id', $layoutId)->value('slug') ?? 'general')
            : 'general';
    }
}
