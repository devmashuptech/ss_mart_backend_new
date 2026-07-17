<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\BillTemplate;
use Illuminate\Http\Request;
use Inertia\Inertia;

class BillTemplateController extends Controller
{
    /**
     * Display the template dashboard listing all saved layouts.
     */
    public function index()
    {
        // Fetch entirely linearly, then sort heavily in PHP
        // to bypass MySQL sort_buffer memory allocation errors on massive JSON payloads.
        $templates = BillTemplate::where('store_id', $this->storeId())
            ->get()
            ->sortBy('name', SORT_NATURAL | SORT_FLAG_CASE)
            ->sortByDesc(function ($template) {
                return $template->default_for !== null ? 1 : 0;
            })
            ->values();

        return Inertia::render('Admin/BillTemplate/Index', [
            'templates' => $templates,
        ]);
    }

    /**
     * Display the blank bill template builder page or load an existing template.
     */
    public function builder(Request $request)
    {
        $template = null;
        if ($request->has('id')) {
            $template = BillTemplate::where('store_id', $this->storeId())->find($request->id);
            if ($template && is_string($template->template_data)) {
                $template->template_data = json_decode($template->template_data, true);
            }
        }

        return Inertia::render('Admin/BillTemplate/Builder', [
            'initialTemplate' => $template,
        ]);
    }
}
