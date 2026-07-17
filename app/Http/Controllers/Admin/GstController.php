<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\GstRate;
use Illuminate\Http\Request;
use Inertia\Inertia;

class GstController extends Controller
{
    public function index()
    {
        $rates = GstRate::orderBy('rate')->get();

        return Inertia::render('Admin/GST/Index', [
            'rates' => $rates,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name'      => 'required|string|max:100',
            'rate'      => 'required|numeric|min:0|max:100',
            'is_active' => 'boolean',
        ]);

        $rate = $validated['rate'];
        $half = $rate / 2;

        GstRate::create([
            'name'      => $validated['name'],
            'rate'      => $rate,
            'cgst'      => $half,
            'sgst'      => $half,
            'igst'      => $rate,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        return back()->with('success', 'GST rate created.');
    }

    public function update(Request $request, GstRate $gstRate)
    {
        $validated = $request->validate([
            'name'      => 'required|string|max:100',
            'rate'      => 'required|numeric|min:0|max:100',
            'is_active' => 'boolean',
        ]);

        $rate = $validated['rate'];
        $half = $rate / 2;

        $gstRate->update([
            'name'      => $validated['name'],
            'rate'      => $rate,
            'cgst'      => $half,
            'sgst'      => $half,
            'igst'      => $rate,
            'is_active' => $validated['is_active'] ?? $gstRate->is_active,
        ]);

        return back()->with('success', 'GST rate updated.');
    }

    public function destroy(GstRate $gstRate)
    {
        $gstRate->delete();
        return back()->with('success', 'GST rate deleted.');
    }

    public function toggle(GstRate $gstRate)
    {
        $gstRate->update(['is_active' => !$gstRate->is_active]);
        return back()->with('success', 'Status updated.');
    }
}
