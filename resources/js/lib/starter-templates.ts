import type { InvoiceTemplate, CanvasElement } from '@/types/invoice-builder';
import { PAGE_PRESETS, MM_TO_PX } from '@/types/invoice-builder';

let zCounter = 0;
function z() { return ++zCounter; }
function id() { return crypto.randomUUID(); }

function el(partial: Omit<CanvasElement, 'id' | 'zIndex'>): CanvasElement {
  return { ...partial, id: id(), zIndex: z() } as CanvasElement;
}

// ────────────────────────────────────────────────────────────
// Template 1: Classic Thermal (80mm) – bordered table, GSTIN header
// ────────────────────────────────────────────────────────────
function createClassicThermal(): InvoiceTemplate {
  zCounter = 0;
  const pw = 80 * MM_TO_PX;
  return {
    id: 'starter-classic-thermal',
    name: 'Classic Thermal Receipt',
    page: PAGE_PRESETS.thermal_80,
    elements: [
      el({ type: 'text', x: 10, y: 8, width: pw - 20, height: 16, rotation: 0, locked: false, visible: true, content: 'GSTIN : {{gst_number}}', style: { fontSize: 8, fontWeight: 400, color: '#1a1a1a', textAlign: 'left', fontFamily: 'monospace' } }),
      el({ type: 'text', x: pw - 90, y: 8, width: 80, height: 16, rotation: 0, locked: false, visible: true, content: '{{app_phone}}', style: { fontSize: 8, fontWeight: 400, color: '#1a1a1a', textAlign: 'right', fontFamily: 'monospace' } }),
      el({ type: 'text', x: 10, y: 24, width: pw - 20, height: 24, rotation: 0, locked: false, visible: true, content: '{{app_name}}', style: { fontSize: 18, fontWeight: 700, color: '#cc0000', textAlign: 'center' } }),
      el({ type: 'shape', x: 30, y: 50, width: pw - 60, height: 18, rotation: 0, locked: false, visible: true, shapeKind: 'rectangle', style: { backgroundColor: '#f0f0f0', borderWidth: 1, borderColor: '#333', borderRadius: 2 } }),
      el({ type: 'text', x: 30, y: 51, width: pw - 60, height: 16, rotation: 0, locked: false, visible: true, content: 'BILL', style: { fontSize: 11, fontWeight: 700, color: '#1a1a1a', textAlign: 'center' } }),
      el({ type: 'text', x: 10, y: 74, width: pw / 2, height: 28, rotation: 0, locked: false, visible: true, content: 'Bill No : {{order_no}}', style: { fontSize: 9, fontWeight: 400, color: '#1a1a1a', fontFamily: 'monospace' } }),
      el({ type: 'text', x: pw / 2, y: 74, width: pw / 2 - 10, height: 28, rotation: 0, locked: false, visible: true, content: 'Date : {{date}}', style: { fontSize: 9, fontWeight: 400, color: '#1a1a1a', textAlign: 'right', fontFamily: 'monospace' } }),
      el({ type: 'divider', x: 10, y: 102, width: pw - 20, height: 4, rotation: 0, locked: false, visible: true, style: { borderWidth: 1, borderColor: '#333' } }),
      el({ type: 'text', x: 10, y: 108, width: pw - 20, height: 16, rotation: 0, locked: false, visible: true, content: 'Customer: {{customer_name}}', style: { fontSize: 9, fontWeight: 600, color: '#1a1a1a', fontFamily: 'monospace' } }),
      el({ type: 'text', x: 10, y: 122, width: pw - 20, height: 14, rotation: 0, locked: false, visible: true, content: '{{payment_method}}', style: { fontSize: 9, fontWeight: 400, color: '#1a1a1a', textAlign: 'center', fontFamily: 'monospace' } }),
      el({ type: 'divider', x: 10, y: 138, width: pw - 20, height: 4, rotation: 0, locked: false, visible: true, style: { borderWidth: 1, borderColor: '#333' } }),
      el({
        type: 'dynamic-table', x: 10, y: 148, width: pw - 20, height: 200, rotation: 0, locked: false, visible: true,
        dynamicTableConfig: {
          columns: [
            { id: 'id', header: 'S.No.', field: 'id', width: 30, align: 'center' },
            { id: 'product_name', header: 'Product', field: 'product_name', width: 100, align: 'left' },
            { id: 'quantity', header: 'Qty', field: 'quantity', width: 30, align: 'center' },
            { id: 'price', header: 'Price', field: 'price', width: 55, align: 'right' },
            { id: 'line_total', header: 'Total', field: 'line_total', width: 55, align: 'right' },
          ],
          showHeader: true, showSerialNumbers: true, showTotalsRow: true,
        },
        style: { fontSize: 9, fontFamily: 'monospace', color: '#1a1a1a' },
      }),
      el({ type: 'divider', x: 10, y: 410, width: pw - 20, height: 4, rotation: 0, locked: false, visible: true, style: { borderWidth: 1, borderColor: '#333' } }),
      el({ type: 'text', x: 10, y: 418, width: pw / 2, height: 14, rotation: 0, locked: false, visible: true, content: 'Tax Total', style: { fontSize: 9, fontWeight: 600, color: '#cc0000', textAlign: 'right', fontFamily: 'monospace' } }),
      el({ type: 'text', x: pw / 2 + 10, y: 418, width: pw / 2 - 20, height: 14, rotation: 0, locked: false, visible: true, content: '{{tax_total}}', style: { fontSize: 9, fontWeight: 400, color: '#1a1a1a', textAlign: 'right', fontFamily: 'monospace' } }),
      el({ type: 'shape', x: 10, y: 438, width: pw - 20, height: 24, rotation: 0, locked: false, visible: true, shapeKind: 'rectangle', style: { backgroundColor: '#ffffff', borderWidth: 2, borderColor: '#333', borderRadius: 0 } }),
      el({ type: 'text', x: 14, y: 440, width: (pw - 28) / 2, height: 20, rotation: 0, locked: false, visible: true, content: 'Grand Total', style: { fontSize: 12, fontWeight: 700, color: '#1a1a1a', fontFamily: 'monospace' } }),
      el({ type: 'text', x: pw / 2, y: 440, width: (pw - 28) / 2, height: 20, rotation: 0, locked: false, visible: true, content: '{{currency_symbol}}{{total_amount}}', style: { fontSize: 14, fontWeight: 700, color: '#cc0000', textAlign: 'right', fontFamily: 'monospace' } }),
      el({ type: 'divider', x: 10, y: 468, width: pw - 20, height: 4, rotation: 0, locked: false, visible: true, style: { borderWidth: 1, borderColor: '#ccc' } }),
      el({ type: 'text', x: 10, y: 476, width: pw - 20, height: 14, rotation: 0, locked: false, visible: true, content: 'Thank You... Visit Again !', style: { fontSize: 14, fontWeight: 700, color: '#cc0000', textAlign: 'center' } }),
    ],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

// ────────────────────────────────────────────────────────────
// Template 2: Modern Minimal – clean black header
// ────────────────────────────────────────────────────────────
function createModernMinimal(): InvoiceTemplate {
  zCounter = 0;
  const pw = 80 * MM_TO_PX;
  return {
    id: 'starter-modern-minimal',
    name: 'Modern Minimal',
    page: PAGE_PRESETS.thermal_80,
    elements: [
      el({ type: 'shape', x: 0, y: 0, width: pw, height: 60, rotation: 0, locked: false, visible: true, shapeKind: 'rectangle', style: { backgroundColor: '#1a1a1a' } }),
      el({ type: 'text', x: 10, y: 8, width: pw - 20, height: 22, rotation: 0, locked: false, visible: true, content: '{{app_name}}', style: { fontSize: 18, fontWeight: 700, color: '#ffffff', textAlign: 'center' } }),
      el({ type: 'text', x: 10, y: 32, width: pw - 20, height: 12, rotation: 0, locked: false, visible: true, content: '{{app_phone}} · GST: {{gst_number}}', style: { fontSize: 8, fontWeight: 400, color: '#aaaaaa', textAlign: 'center' } }),
      el({ type: 'text', x: 10, y: 46, width: pw - 20, height: 12, rotation: 0, locked: false, visible: true, content: '{{date}}', style: { fontSize: 8, fontWeight: 400, color: '#aaaaaa', textAlign: 'center' } }),
      el({ type: 'text', x: 10, y: 70, width: pw / 2, height: 14, rotation: 0, locked: false, visible: true, content: 'Order: {{order_no}}', style: { fontSize: 9, fontWeight: 400, color: '#666' } }),
      el({ type: 'text', x: pw / 2, y: 70, width: pw / 2 - 10, height: 14, rotation: 0, locked: false, visible: true, content: '{{date}}', style: { fontSize: 9, fontWeight: 400, color: '#666', textAlign: 'right' } }),
      el({ type: 'divider', x: 10, y: 88, width: pw - 20, height: 4, rotation: 0, locked: false, visible: true, style: { borderWidth: 1, borderColor: '#e0e0e0' } }),
      el({
        type: 'dynamic-table', x: 10, y: 96, width: pw - 20, height: 200, rotation: 0, locked: false, visible: true,
        dynamicTableConfig: {
          columns: [
            { id: 'product_name', header: 'Product', field: 'product_name', width: 150, align: 'left' },
            { id: 'line_total', header: 'Amount', field: 'line_total', width: 80, align: 'right' },
          ],
          showHeader: false, showSerialNumbers: false, showTotalsRow: false,
        },
        style: { fontSize: 10, color: '#1a1a1a' },
      }),
      el({ type: 'shape', x: 10, y: 360, width: pw - 20, height: 34, rotation: 0, locked: false, visible: true, shapeKind: 'rectangle', style: { backgroundColor: '#1a1a1a', borderRadius: 4 } }),
      el({ type: 'text', x: 18, y: 364, width: 60, height: 26, rotation: 0, locked: false, visible: true, content: 'TOTAL', style: { fontSize: 13, fontWeight: 700, color: '#ffffff' } }),
      el({ type: 'text', x: pw / 2, y: 364, width: pw / 2 - 18, height: 26, rotation: 0, locked: false, visible: true, content: '{{currency_symbol}}{{total_amount}}', style: { fontSize: 16, fontWeight: 700, color: '#ffffff', textAlign: 'right' } }),
      el({ type: 'text', x: 10, y: 402, width: pw - 20, height: 14, rotation: 0, locked: false, visible: true, content: 'Paid via {{payment_method}}', style: { fontSize: 9, fontWeight: 400, color: '#666', textAlign: 'center' } }),
      el({ type: 'text', x: 10, y: 430, width: pw - 20, height: 14, rotation: 0, locked: false, visible: true, content: 'Thank you! Visit again', style: { fontSize: 9, fontWeight: 400, color: '#999', textAlign: 'center' } }),
    ],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

// ────────────────────────────────────────────────────────────
// Template 3: Tax Invoice – formal with barcode
// ────────────────────────────────────────────────────────────
function createTaxInvoice(): InvoiceTemplate {
  zCounter = 0;
  const pw = 80 * MM_TO_PX;
  return {
    id: 'starter-tax-invoice',
    name: 'Tax Invoice',
    page: PAGE_PRESETS.thermal_80,
    elements: [
      el({ type: 'text', x: 10, y: 8, width: pw - 20, height: 20, rotation: 0, locked: false, visible: true, content: '{{app_name}}', style: { fontSize: 16, fontWeight: 700, color: '#1a1a1a', textAlign: 'center', fontFamily: '"Courier Prime", monospace' } }),
      el({ type: 'text', x: 10, y: 28, width: pw - 20, height: 12, rotation: 0, locked: false, visible: true, content: '{{app_address}}', style: { fontSize: 8, fontWeight: 400, color: '#666', textAlign: 'center', fontFamily: '"Courier Prime", monospace' } }),
      el({ type: 'text', x: 10, y: 40, width: pw - 20, height: 12, rotation: 0, locked: false, visible: true, content: 'GSTIN: {{gst_number}}', style: { fontSize: 8, fontWeight: 700, color: '#1a1a1a', textAlign: 'center', fontFamily: '"Courier Prime", monospace' } }),
      el({ type: 'text', x: 10, y: 54, width: pw - 20, height: 14, rotation: 0, locked: false, visible: true, content: 'TAX INVOICE', style: { fontSize: 10, fontWeight: 700, color: '#1a1a1a', textAlign: 'center', fontFamily: '"Courier Prime", monospace' } }),
      el({ type: 'divider', x: 10, y: 70, width: pw - 20, height: 4, rotation: 0, locked: false, visible: true, style: { borderWidth: 1, borderColor: '#333' } }),
      el({ type: 'text', x: 10, y: 78, width: pw / 2, height: 24, rotation: 0, locked: false, visible: true, content: 'Order: {{order_no}}\nCustomer: {{customer_name}}', style: { fontSize: 8, fontWeight: 400, color: '#1a1a1a', fontFamily: '"Courier Prime", monospace' } }),
      el({ type: 'text', x: pw / 2, y: 78, width: pw / 2 - 10, height: 24, rotation: 0, locked: false, visible: true, content: 'Date: {{date}}\nPayment: {{payment_method}}', style: { fontSize: 8, fontWeight: 400, color: '#1a1a1a', textAlign: 'right', fontFamily: '"Courier Prime", monospace' } }),
      el({ type: 'divider', x: 10, y: 110, width: pw - 20, height: 4, rotation: 0, locked: false, visible: true, style: { borderWidth: 1, borderColor: '#333' } }),
      el({
        type: 'dynamic-table', x: 10, y: 118, width: pw - 20, height: 220, rotation: 0, locked: false, visible: true,
        dynamicTableConfig: {
          columns: [
            { id: 'id', header: '#', field: 'id', width: 20, align: 'center' },
            { id: 'product_name', header: 'ITEM', field: 'product_name', width: 90, align: 'left' },
            { id: 'quantity', header: 'QTY', field: 'quantity', width: 25, align: 'center' },
            { id: 'price', header: 'RATE', field: 'price', width: 60, align: 'right' },
            { id: 'line_total', header: 'TOTAL', field: 'line_total', width: 65, align: 'right' },
          ],
          showHeader: true, showSerialNumbers: true, showTotalsRow: false,
        },
        style: { fontSize: 8, fontFamily: '"Courier Prime", monospace', color: '#1a1a1a' },
      }),
      el({ type: 'text', x: 10, y: 386, width: pw / 2, height: 14, rotation: 0, locked: false, visible: true, content: 'Subtotal', style: { fontSize: 9, fontWeight: 400, color: '#1a1a1a', fontFamily: '"Courier Prime", monospace' } }),
      el({ type: 'text', x: pw / 2, y: 386, width: pw / 2 - 10, height: 14, rotation: 0, locked: false, visible: true, content: '{{subtotal}}', style: { fontSize: 9, fontWeight: 400, color: '#1a1a1a', textAlign: 'right', fontFamily: '"Courier Prime", monospace' } }),
      el({ type: 'text', x: 10, y: 402, width: pw / 2, height: 14, rotation: 0, locked: false, visible: true, content: 'Tax Total', style: { fontSize: 9, fontWeight: 400, color: '#1a1a1a', fontFamily: '"Courier Prime", monospace' } }),
      el({ type: 'text', x: pw / 2, y: 402, width: pw / 2 - 10, height: 14, rotation: 0, locked: false, visible: true, content: '{{tax_total}}', style: { fontSize: 9, fontWeight: 400, color: '#1a1a1a', textAlign: 'right', fontFamily: '"Courier Prime", monospace' } }),
      el({ type: 'shape', x: 10, y: 422, width: pw - 20, height: 28, rotation: 0, locked: false, visible: true, shapeKind: 'rectangle', style: { backgroundColor: '#ffffff', borderWidth: 2, borderColor: '#333', borderRadius: 0 } }),
      el({ type: 'text', x: 14, y: 426, width: 100, height: 20, rotation: 0, locked: false, visible: true, content: 'GRAND TOTAL', style: { fontSize: 11, fontWeight: 700, color: '#1a1a1a', fontFamily: '"Courier Prime", monospace' } }),
      el({ type: 'text', x: pw / 2, y: 426, width: pw / 2 - 18, height: 20, rotation: 0, locked: false, visible: true, content: '{{currency_symbol}}{{total_amount}}', style: { fontSize: 14, fontWeight: 700, color: '#1a1a1a', textAlign: 'right', fontFamily: '"Courier Prime", monospace' } }),
      el({ type: 'divider', x: 10, y: 458, width: pw - 20, height: 4, rotation: 0, locked: false, visible: true, style: { borderWidth: 1, borderColor: '#ccc' } }),
      el({ type: 'text', x: 10, y: 466, width: pw - 20, height: 30, rotation: 0, locked: false, visible: true, content: 'Thank you for your business!\nGoods once sold will not be returned.', style: { fontSize: 8, fontWeight: 400, color: '#999', textAlign: 'center', fontFamily: '"Courier Prime", monospace' } }),
      el({
        type: 'barcode', x: (pw - 160) / 2, y: 502, width: 160, height: 44, rotation: 0, locked: false, visible: true,
        barcodeConfig: { format: 'CODE128', value: '{{order_no}}', displayValue: true, height: 35, lineWidth: 1 },
        style: {},
      }),
    ],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

// ────────────────────────────────────────────────────────────
// Template 4: Bold Receipt – colored accents
// ────────────────────────────────────────────────────────────
function createBoldReceipt(): InvoiceTemplate {
  zCounter = 0;
  const pw = 80 * MM_TO_PX;
  return {
    id: 'starter-bold-receipt',
    name: 'Bold Receipt',
    page: PAGE_PRESETS.thermal_80,
    elements: [
      el({ type: 'text', x: 10, y: 10, width: pw - 20, height: 22, rotation: 0, locked: false, visible: true, content: '{{app_name}}', style: { fontSize: 18, fontWeight: 800, color: '#1a1a1a', textAlign: 'center' } }),
      el({ type: 'text', x: 10, y: 34, width: pw - 20, height: 14, rotation: 0, locked: false, visible: true, content: '📞 {{app_phone}}', style: { fontSize: 9, fontWeight: 400, color: '#888', textAlign: 'center' } }),
      el({ type: 'text', x: 10, y: 48, width: pw - 20, height: 14, rotation: 0, locked: false, visible: true, content: '{{date}}', style: { fontSize: 8, fontWeight: 400, color: '#888', textAlign: 'center' } }),
      el({ type: 'shape', x: 20, y: 68, width: pw - 40, height: 22, rotation: 0, locked: false, visible: true, shapeKind: 'rectangle', style: { backgroundColor: '#f0f0f0', borderRadius: 4 } }),
      el({ type: 'text', x: 20, y: 70, width: pw - 40, height: 18, rotation: 0, locked: false, visible: true, content: '{{order_no}}', style: { fontSize: 11, fontWeight: 700, color: '#1a1a1a', textAlign: 'center' } }),
      el({ type: 'divider', x: 10, y: 96, width: pw - 20, height: 4, rotation: 0, locked: false, visible: true, style: { borderWidth: 1, borderColor: '#e0e0e0' } }),
      el({
        type: 'dynamic-table', x: 10, y: 106, width: pw - 20, height: 200, rotation: 0, locked: false, visible: true,
        dynamicTableConfig: {
          columns: [
            { id: 'product_name', header: 'Product', field: 'product_name', width: 160, align: 'left' },
            { id: 'line_total', header: 'Amount', field: 'line_total', width: 80, align: 'right' },
          ],
          showHeader: false, showSerialNumbers: false, showTotalsRow: false,
        },
        style: { fontSize: 10, color: '#1a1a1a' },
      }),
      el({ type: 'divider', x: 10, y: 370, width: pw - 20, height: 4, rotation: 0, locked: false, visible: true, style: { borderWidth: 1, borderColor: '#e0e0e0' } }),
      el({ type: 'shape', x: 10, y: 382, width: pw - 20, height: 34, rotation: 0, locked: false, visible: true, shapeKind: 'rectangle', style: { backgroundColor: '#ffffff', borderWidth: 2, borderColor: '#1a1a1a', borderRadius: 4 } }),
      el({ type: 'text', x: 18, y: 386, width: (pw - 28) / 2, height: 26, rotation: 0, locked: false, visible: true, content: 'TOTAL', style: { fontSize: 13, fontWeight: 700, color: '#1a1a1a' } }),
      el({ type: 'text', x: pw / 2, y: 386, width: pw / 2 - 18, height: 26, rotation: 0, locked: false, visible: true, content: '{{currency_symbol}}{{total_amount}}', style: { fontSize: 18, fontWeight: 800, color: '#1a1a1a', textAlign: 'right' } }),
      el({ type: 'text', x: 10, y: 424, width: pw - 20, height: 14, rotation: 0, locked: false, visible: true, content: 'Paid via {{payment_method}} · Thank you!', style: { fontSize: 9, fontWeight: 400, color: '#999', textAlign: 'center' } }),
    ],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

// ────────────────────────────────────────────────────────────
// Template 5: Raintech Super Thermal – custom modeled
// ────────────────────────────────────────────────────────────
function createRaintechSuperThermal(): InvoiceTemplate {
  zCounter = 0;
  const pw = 80 * MM_TO_PX;
  return {
    id: 'starter-raintech-thermal',
    name: 'Raintech Super Thermal',
    page: PAGE_PRESETS.thermal_80,
    elements: [
      el({ type: 'text', x: 0, y: 10, width: pw, height: 18, rotation: 0, locked: false, visible: true, content: 'TAX INVOICE', style: { fontSize: 11, fontWeight: 400, color: '#1a1a1a', textAlign: 'center' } }),
      el({ type: 'text', x: 0, y: 28, width: pw, height: 26, rotation: 0, locked: false, visible: true, content: 'RAINTECH SOFTWARE LTD', style: { fontSize: 18, fontWeight: 800, color: '#0000ff', textAlign: 'center' } }),
      el({ type: 'text', x: 0, y: 55, width: pw, height: 30, rotation: 0, locked: false, visible: true, content: 'Elangkavu, vadayar, vaikom\n8078311945', style: { fontSize: 10, fontWeight: 400, color: '#1a1a1a', textAlign: 'center', lineHeight: 1.2 } }),
      el({ type: 'text', x: 0, y: 88, width: pw, height: 18, rotation: 0, locked: false, visible: true, content: 'info@raintechpos.com', style: { fontSize: 10, fontWeight: 400, color: '#1a1a1a', textAlign: 'center' } }),
      el({ type: 'text', x: 5, y: 112, width: 140, height: 18, rotation: 0, locked: false, visible: true, content: '<span style="color:maroon"><b>Inv No :</b></span>&nbsp;&nbsp;{{order_no}}', style: { fontSize: 10, fontWeight: 700, color: '#1a1a1a', textAlign: 'left' } }),
      el({ type: 'text', x: pw/2, y: 112, width: (pw/2)-5, height: 18, rotation: 0, locked: false, visible: true, content: '<span style="color:maroon"><b>Date :</b></span>&nbsp;&nbsp;{{date}}', style: { fontSize: 10, fontWeight: 700, color: '#1a1a1a', textAlign: 'right' } }),
      el({ type: 'text', x: pw/2, y: 130, width: (pw/2)-5, height: 18, rotation: 0, locked: false, visible: true, content: '<span style="color:maroon"><b>Time :</b></span>&nbsp;&nbsp;{{time}}', style: { fontSize: 10, fontWeight: 700, color: '#1a1a1a', textAlign: 'right' } }),
      el({ type: 'divider', x: 5, y: 152, width: pw - 10, height: 2, rotation: 0, locked: false, visible: true, style: { borderStyle: 'dotted', borderWidth: 1, borderColor: '#0000ff' } }),
      el({ type: 'text', x: 5, y: 160, width: pw - 10, height: 45, rotation: 0, locked: false, visible: true, content: '{{payment_method}}<br>{{customer_name}}<br>{{customer_phone}}', style: { fontSize: 10, fontWeight: 400, color: '#1a1a1a', textAlign: 'left', lineHeight: 1.4 } }),
      el({ type: 'divider', x: 5, y: 212, width: pw - 10, height: 2, rotation: 0, locked: false, visible: true, style: { borderStyle: 'dotted', borderWidth: 1, borderColor: '#0000ff' } }),
      el({
        type: 'dynamic-table', x: 5, y: 220, width: pw - 10, height: 150, rotation: 0, locked: false, visible: true,
        dynamicTableConfig: {
          variant: 'thermal', showHeader: true, showSerialNumbers: false, showTotalsRow: false,
          headerStyle: { color: '#000080', fontSize: 11, fontWeight: 700 },
          rowStyle: { color: '#000000', fontSize: 11, fontWeight: 700 },
          columns: [
            { id: 'product_name', header: 'Product', field: 'product_name', width: 120, align: 'left' },
            { id: 'price', header: 'Rate', field: 'price', width: 60, align: 'center' },
            { id: 'quantity', header: 'Qty', field: 'quantity', width: 50, align: 'center' },
            { id: 'line_total', header: 'Amount', field: 'line_total', width: 60, align: 'right' },
          ],
        },
        style: { fontSize: 10, fontFamily: 'Inter, sans-serif', color: '#000000' },
      }),
      el({ type: 'divider', x: 5, y: 380, width: pw - 10, height: 2, rotation: 0, locked: false, visible: true, style: { borderStyle: 'dotted', borderWidth: 1, borderColor: '#0000ff' } }),
      el({ type: 'text', x: 30, y: 390, width: pw - 35, height: 110, rotation: 0, locked: false, visible: true, content: '<span style="color:maroon">Items : {{items_count}}</span><br><span style="color:maroon">GST: {{tax_total}}</span><br><span style="color:maroon"><b>Sub Total :{{subtotal}}</b></span><br><span style="color:maroon">You Saved :{{discount_amount}}</span><br><span style="color:maroon"><b>Net Total:{{total_amount}}</b></span><br><span style="color:maroon">Paid Amount :{{total_amount}}</span>', style: { fontSize: 11, fontWeight: 400, color: '#1a1a1a', textAlign: 'right', lineHeight: 1.5 } }),
      el({ type: 'divider', x: 5, y: 510, width: pw - 10, height: 2, rotation: 0, locked: false, visible: true, style: { borderStyle: 'dotted', borderWidth: 1, borderColor: '#0000ff' } }),
      el({ type: 'text', x: 0, y: 520, width: pw, height: 18, rotation: 0, locked: false, visible: true, content: '<b><i><span style="color:#0000a8">Thank You... Visit Again !</span></i></b>', style: { fontSize: 12, fontWeight: 400, color: '#1a1a1a', textAlign: 'center' } }),
      el({ type: 'text', x: 0, y: 540, width: pw, height: 16, rotation: 0, locked: false, visible: true, content: '* - - - - * - - - - *', style: { fontSize: 10, fontWeight: 400, color: '#1a1a1a', textAlign: 'center' } }),
      el({ type: 'text', x: 10, y: 560, width: pw - 20, height: 50, rotation: 0, locked: false, visible: true, content: '<b>Creating terms and conditions for your website is essential for setting the "house" rules, legal protection, managing user conduct, and much more.</b>', style: { fontSize: 10, fontWeight: 400, color: '#1a1a1a', textAlign: 'center', lineHeight: 1.2 } }),
      el({
        type: 'qrcode', x: (pw - 80) / 2, y: 620, width: 80, height: 80, rotation: 0, locked: false, visible: true,
        qrCodeConfig: { value: '{{order_no}}', darkColor: '#000000', lightColor: '#ffffff' },
        style: {},
      }),
    ],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export const STARTER_TEMPLATES = [
  { factory: createClassicThermal, name: 'Classic Thermal Receipt', description: 'Traditional bordered receipt with GSTIN, tax total, and formal layout' },
  { factory: createModernMinimal, name: 'Modern Minimal', description: 'Clean dark header, borderless items, large total box' },
  { factory: createTaxInvoice, name: 'Tax Invoice', description: 'Formal monospace layout with barcode and payment details' },
  { factory: createBoldReceipt, name: 'Bold Receipt', description: 'Bold typography with large total and payment line' },
  { factory: createRaintechSuperThermal, name: 'Raintech Thermal 80mm', description: 'Custom raintech-style blue header and dotted layout' }
];
