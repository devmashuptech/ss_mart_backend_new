<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class UploadController extends Controller
{
    public function upload(Request $request): JsonResponse
    {
        $request->validate([
            'image' => 'required|file|mimes:jpeg,png,jpg,gif,webp|max:5120',
            'type'  => 'nullable|in:product,category,subcategory,web',
        ]);

        $file     = $request->file('image');
        $type     = $request->input('type', 'product');
        $folder   = $type === 'web' ? 'web-uploads' : $type.'s';
        $filename = $folder.'/'.time().'_'.uniqid().'.'.$file->getClientOriginalExtension();

        Storage::disk('s3')->put($filename, file_get_contents($file->getRealPath()));
        Storage::disk('s3')->setVisibility($filename, 'public');

        $imageUrl = rtrim(env('CLOUDFRONT_URL'), '/').'/'.ltrim($filename, '/');

        return response()->json(['success' => true, 'image_url' => $imageUrl]);
    }
}
