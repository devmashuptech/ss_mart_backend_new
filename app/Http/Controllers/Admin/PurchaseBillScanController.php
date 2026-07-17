<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\CreditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class PurchaseBillScanController extends Controller
{
    private const CREDIT_COST = 40;

    public function scan(Request $request, CreditService $creditService): JsonResponse
    {
        if (! $creditService->hasSufficientCredits(self::CREDIT_COST)) {
            return response()->json([
                'success' => false,
                'message' => 'Insufficient credits. 40 credits are required to scan a bill. Please top-up.',
            ], 402);
        }

        $request->validate([
            'file' => 'required|file|max:10240|mimes:jpg,jpeg,png,webp,gif,pdf',
        ]);

        $file = $request->file('file');
        $ext  = strtolower($file->getClientOriginalExtension());

        try {
            $result = ($ext === 'pdf')
                ? $this->scanPdf($file)
                : $this->scanImage($file);

            $creditService->deductCredits(
                self::CREDIT_COST,
                'ai_bill_scan',
                'AI purchase bill scan',
                ['filename' => $file->getClientOriginalName()]
            );

            return response()->json(['success' => true, 'data' => $result]);
        } catch (\Throwable $e) {
            Log::error('PurchaseBillScan error: ' . $e->getMessage());

            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 500);
        }
    }

    /* ── Image scan via OpenAI Vision ────────────────────────────────────── */
    private function scanImage($file): array
    {
        $base64  = base64_encode(file_get_contents($file->getRealPath()));
        $dataUri = 'data:' . $file->getMimeType() . ';base64,' . $base64;

        $response = Http::withHeaders([
            'Authorization' => 'Bearer ' . config('openai.api_key'),
            'Content-Type'  => 'application/json',
        ])->timeout(60)->post('https://api.openai.com/v1/chat/completions', [
            'model'           => 'gpt-4o',
            'response_format' => ['type' => 'json_object'],
            'messages'        => [
                [
                    'role'    => 'system',
                    'content' => 'You are an expert at reading purchase/supplier invoices. Extract all data and return strict JSON.',
                ],
                [
                    'role'    => 'user',
                    'content' => [
                        ['type' => 'image_url', 'image_url' => ['url' => $dataUri, 'detail' => 'high']],
                        ['type' => 'text',      'text'      => $this->buildPrompt()],
                    ],
                ],
            ],
            'max_tokens'  => 2000,
            'temperature' => 0,
        ]);

        return $this->parseOpenAiResponse($response);
    }

    /* ── PDF scan via text extraction ────────────────────────────────────── */
    private function scanPdf($file): array
    {
        if (! class_exists(\Smalot\PdfParser\Parser::class)) {
            throw new \RuntimeException(
                'PDF parsing requires the smalot/pdfparser package. Run: composer require smalot/pdfparser'
            );
        }

        $parser = new \Smalot\PdfParser\Parser();
        $pdf    = $parser->parseFile($file->getRealPath());
        $text   = $pdf->getText();

        if (strlen(trim($text)) < 30) {
            throw new \RuntimeException(
                'Could not extract text from this PDF (it may be a scanned image). Please upload a JPG or PNG photo of the bill instead.'
            );
        }

        $response = Http::withHeaders([
            'Authorization' => 'Bearer ' . config('openai.api_key'),
            'Content-Type'  => 'application/json',
        ])->timeout(60)->post('https://api.openai.com/v1/chat/completions', [
            'model'           => 'gpt-4o',
            'response_format' => ['type' => 'json_object'],
            'messages'        => [
                [
                    'role'    => 'system',
                    'content' => 'You are an expert at reading purchase/supplier invoices. Extract all data and return strict JSON.',
                ],
                [
                    'role'    => 'user',
                    'content' => "Invoice text extracted from PDF:\n\n---\n{$text}\n---\n\n" . $this->buildPrompt(),
                ],
            ],
            'max_tokens'  => 2000,
            'temperature' => 0,
        ]);

        return $this->parseOpenAiResponse($response);
    }

    /* ── Shared helpers ──────────────────────────────────────────────────── */
    private function parseOpenAiResponse($response): array
    {
        if (! $response->successful()) {
            throw new \RuntimeException('OpenAI API error: ' . $response->body());
        }

        $content = $response->json()['choices'][0]['message']['content'] ?? '{}';
        $data    = json_decode($content, true);

        return is_array($data) ? $data : [];
    }

    private function buildPrompt(): string
    {
        return <<<'PROMPT'
Extract all information from this supplier/purchase invoice and return ONLY valid JSON with this exact structure:
{
  "supplier": {
    "name": "company or supplier name, or null",
    "phone": "phone number or null",
    "email": "email address or null",
    "gstin": "GSTIN or VAT/tax registration number or null",
    "address": "full address or null"
  },
  "invoice_number": "bill/invoice number or null",
  "invoice_date": "date in YYYY-MM-DD format or null",
  "items": [
    {
      "product_name": "item/product name as on the bill",
      "sku": "item code, HSN code, barcode, or null",
      "quantity": quantity as a number (not a string),
      "unit": "unit of measure e.g. pcs/kg/box or null",
      "mrp": maximum retail price per unit as a number or null,
      "purchase_price": per-unit purchase/cost price as a number or null,
      "discount_percent": discount percentage as a number or 0,
      "tax_percent": GST/tax percentage as a number or 0
    }
  ],
  "total_amount": grand total as a number or null,
  "notes": "any remarks or null"
}
Rules:
- Extract ALL line items, one entry per item
- All prices are PER UNIT (not total)
- Numbers must be numbers, NOT strings
- Dates must be YYYY-MM-DD
- Missing fields → null
PROMPT;
    }
}
