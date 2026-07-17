<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\BillTemplate;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class BillTemplateApiController extends Controller
{
    /** POST /admin/bill-templates-api/ai-generate */
    public function generateFromImage(Request $request): JsonResponse
    {
        $request->validate([
            'image' => 'required|image|max:10240', // Max 10MB
        ]);

        try {
            $imageFile = $request->file('image');
            $base64Image = base64_encode(file_get_contents($imageFile->getPathname()));
            $mimeType = $imageFile->getMimeType();

            // Correct Mistral base64 payload
            $dataUri = "data:{$mimeType};base64,{$base64Image}";

            // We use the PIXTRAL (vision) model precisely
            $response = Http::withToken(config('services.mistral.api_key', env('MISTRAL_API_KEY', '')))
                ->timeout(60)
                ->post('https://api.mistral.ai/v1/chat/completions', [
                    'model' => 'pixtral-12b-2409',
                    'messages' => [
                        [
                            'role' => 'system',
                            'content' => "You are an AI that converts receipt/invoice physical images into our exact Canvas drag-and-drop template schema JSON.
You MUST output ONLY a valid RAW JSON string. The JSON should be an ARRAY of element objects. NO markdown blocks (no ```json).

Canvas limits: 500x700px.
Object fields:
- id: unique string
- type: 'text' | 'shape' | 'divider' | 'barcode' | 'image' | 'dynamic-table'
- content: string (for text, map to {{order_no}}, {{customer_name}}, {{customer_address}}, {{customer_phone}}, {{order_time}}, etc. Use basic HTML like <b>bold</b>)
- x: number
- y: number
- width: number
- height: number
- rotation: 0
- locked: false
- visible: true
- zIndex: 1
- style: object with fontSize (integer usually 11-16), fontWeight (integer 400-800), color (hex string '#000000'), textAlign ('left'|'center'|'right'), borderStyle, borderWidth
- barcodeConfig: (optional) if type is barcode, provide { format:'CODE128', value:'{{order_no}}' }
- shapeKind: 'ellipse'|'triangle'|'rectangle' if type is shape
- dynamicTableConfig: (optional) if type is dynamic-table, provide { variant:'standard', columns:[ {id:'c1', header:'Product', field:'item_name', width:120, align:'left'}, {id:'c2', header:'Qty', field:'item_quantity', width:60, align:'center'}, {id:'c3', header:'Rate', field:'item_price', width:80, align:'right'}, {id:'c4', header:'Amount', field:'item_total', width:80, align:'right'} ], showHeader:true, showSerialNumbers:false, showTotalsRow:false }

Analyze the layout precisely, map the coordinates, and produce ONLY the JSON array. Do not output anything except JSON array."
                        ],
                        [
                            'role' => 'user',
                            'content' => [
                                ['type' => 'text', 'text' => "Convert this to the template JSON array immediately."],
                                ['type' => 'image_url', 'image_url' => $dataUri]
                            ]
                        ]
                    ],
                    'temperature' => 0.1,
                ]);

            if ($response->failed()) {
                Log::error('AI Generation Failed: ' . json_encode($response->json()));
                return response()->json(['error' => 'AI Provider connection failed.', 'details' => $response->json()], 500);
            }

            $content = $response->json('choices.0.message.content');
            
            // Clean markdown fences (pixtral sometimes wraps in ```json ... ```)
            $cleaned = preg_replace('/^```json\s*/u', '', trim($content));
            $cleaned = preg_replace('/```$/u', '', trim($cleaned));
            $elements = json_decode(trim($cleaned), true);

            if (json_last_error() !== JSON_ERROR_NONE) {
                Log::error('AI Payload parse failed: ' . $content);
                return response()->json(['error' => 'AI returned invalid layout structure.', 'raw' => $content], 500);
            }

            return response()->json([
                'page' => ['width' => 500, 'height' => 700],
                'elements' => $elements,
            ]);

        } catch (\Exception $e) {
            return response()->json(['error' => $e->getMessage()], 500);
        }
    }

    /** GET /admin/bill-templates-api */
    public function index(): JsonResponse
    {
        return response()->json(
            BillTemplate::where('store_id', $this->storeId())
                ->orderByDesc('updated_at')
                ->get()
        );
    }

    /** POST /admin/bill-templates-api */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name'     => 'required|string|max:255',
            'page'     => 'required|array',
            'elements' => 'array',
        ]);

        $data['store_id'] = $this->storeId();
        $template = BillTemplate::create($data);
        return response()->json($template, 201);
    }

    /** PUT /admin/bill-templates-api/{id} */
    public function update(Request $request, $id): JsonResponse
    {
        $billTemplate = BillTemplate::where('store_id', $this->storeId())->findOrFail($id);
        $data = $request->validate([
            'name'     => 'sometimes|string|max:255',
            'page'     => 'sometimes|array',
            'elements' => 'array',
        ]);

        $billTemplate->update($data);
        return response()->json($billTemplate);
    }

    /** DELETE /admin/bill-templates-api/{id} */
    public function destroy($id): JsonResponse
    {
        $billTemplate = BillTemplate::where('store_id', $this->storeId())->findOrFail($id);
        return response()->json(['ok' => true]);
    }

    /** POST /admin/bill-templates-api/{id}/set-default */
    public function setDefault(Request $request, $id): JsonResponse
    {
        $billTemplate = BillTemplate::where('store_id', $this->storeId())->findOrFail($id);
        $type = $request->validate(['type' => 'required|in:A4,80mm,58mm'])['type'];

        // Unset default for any other template with same type in this store
        BillTemplate::where('store_id', $this->storeId())
            ->where('default_for', $type)
            ->update(['default_for' => null]);

        $billTemplate->update(['default_for' => $type]);
        return response()->json($billTemplate);
    }

    /** GET /admin/bill-templates-api/defaults */
    public function defaults(): JsonResponse
    {
        $defaults = BillTemplate::where('store_id', $this->storeId())
            ->whereNotNull('default_for')
            ->get()
            ->keyBy('default_for');
        return response()->json($defaults);
    }
}
