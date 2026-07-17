/**
 * renderTemplate.ts
 *
 * Standalone renderer: takes a saved Invoice Builder template (page + elements)
 * and an InvoiceData object, resolves all {{variables}} and dynamic tables,
 * and returns a complete HTML string ready for window.open() → window.print().
 */

import type { CanvasElement, PageConfig, InvoiceData } from '@/types/invoice-builder';
import { MM_TO_PX, flattenInvoiceData } from '@/types/invoice-builder';
import { resolveVariables } from '@/lib/variable-registry';

// ─── Public API ──────────────────────────────────────────────────────────────

function getBorderCSS(style: any = {}): string {
  const width = style.borderWidth || 0;
  if (!width) return '';
  const color = style.borderColor || '#94a3b8';
  const bStyle = style.borderStyle || 'solid';
  const sides = style.borderSides || { top: true, right: true, bottom: true, left: true };
  
  const css: string[] = [];
  if (sides.top) css.push(`border-top:${width}px ${bStyle} ${color}`);
  if (sides.right) css.push(`border-right:${width}px ${bStyle} ${color}`);
  if (sides.bottom) css.push(`border-bottom:${width}px ${bStyle} ${color}`);
  if (sides.left) css.push(`border-left:${width}px ${bStyle} ${color}`);
  return css.length > 0 ? css.join(';') + ';' : '';
}

export interface TemplateRenderInput {
  page: PageConfig;
  elements: CanvasElement[];
  data: InvoiceData;
}

// Ensure the page container is as tall as the lowest element
function getMaxHeight(elements: CanvasElement[], defaultHeight: number, isThermal: boolean): number {
  let maxBottom = 0;
  elements.forEach(el => {
    const bottom = el.y + el.height;
    if (bottom > maxBottom) maxBottom = bottom;
  });
  
  const contentHeightWithPadding = maxBottom + 20; // 20px padding at the tail end
  if (isThermal) {
    return contentHeightWithPadding;
  }
  return Math.max(defaultHeight, contentHeightWithPadding);
}

/**
 * Render a template to a self-contained HTML string.
 * Open in a new window and call window.print() to print it.
 */
export function renderTemplateHTML({ page, elements, data }: { page: PageConfig, elements: CanvasElement[], data: InvoiceData }): string {
  const pageW = page.width * MM_TO_PX;
  let pageH = page.height * MM_TO_PX;
  pageH = getMaxHeight(elements, pageH, page.width <= 100);

  // Flatten the invoice data to support text token replacements like {{subtotal}}
  const dataMap = flattenInvoiceData(data);

  const sorted = [...elements].sort((a, b) => a.zIndex - b.zIndex);
  const elementHTML = sorted.map(el => renderElement(el, dataMap, data)).join('\n');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8"/>
  <title>Invoice</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
  <style>
    @page {
      ${page.width > 100 ? `size: ${page.width}mm ${page.height}mm;` : ''}
      margin: 0;
    }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      background: #fff;
      font-family: 'Inter', 'Segoe UI', Arial, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page {
      position: relative;
      width: ${pageW}px;
      min-height: ${pageH}px;
      margin: 0 auto;
      background: ${page.backgroundColor || '#ffffff'};
      overflow: visible;
    }
    .page-border-overlay {
      position: absolute;
      top: 0; left: 0; right: 0; bottom: 0;
      pointer-events: none;
      z-index: 80;
      ${page.border && page.border.style !== 'none' ? `border: ${page.border.width}px ${page.border.style} ${page.border.color};` : ''}
    }
    .el {
      position: absolute;
      overflow: hidden;
    }
    /* Tables */
    .tpl-table { width: 100%; border-collapse: collapse; }
    .tpl-table th, .tpl-table td {
      border: 1px solid #d1d5db;
      padding: 4px 8px;
    }
    .tpl-table th {
      background: #f3f4f6;
      font-weight: 600;
    }
    /* No-print controls */
    .no-print { text-align: center; margin: 16px 0; }
    @media print {
      .no-print { display: none !important; }
      body { background: transparent; }
    }
    @media screen {
      body { background: #e5e7eb; padding: 24px 0; }
      .page { box-shadow: 0 4px 24px rgba(0,0,0,.15); }
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="page-border-overlay"></div>
    ${elementHTML}
  </div>
  <div class="no-print">
    <button onclick="window.print()" style="padding:10px 32px;background:#10b981;color:#fff;border:none;border-radius:8px;font-size:14px;font-weight:600;cursor:pointer;">
      🖨️ Print
    </button>
  </div>
  <script>
    (function() {
      const dynamicTables = document.querySelectorAll('.el[data-type="dynamic-table"]');
      
      const tables = Array.from(dynamicTables).sort((a,b) => parseFloat(a.dataset.originalY) - parseFloat(b.dataset.originalY));
      
      tables.forEach(tableEl => {
         const originalHeight = parseFloat(tableEl.dataset.originalHeight);
         const originalY = parseFloat(tableEl.dataset.originalY);
         
         // Let the table expand to fit all products
         tableEl.style.height = 'auto';
         tableEl.style.overflow = 'visible';
         
         const actualHeight = tableEl.offsetHeight;
         
         if (actualHeight > originalHeight) {
            const shift = actualHeight - originalHeight;
            
            // Find all other elements to push down
            const allEls = document.querySelectorAll('.el');
            allEls.forEach(el => {
               if (el === tableEl) return;
               const y = parseFloat(el.dataset.originalY);
               // If element designer put it BELOW this table
               if (y >= (originalY + originalHeight - 5)) {
                   const currentTop = parseFloat(el.style.top);
                   const newTop = currentTop + shift;
                   el.style.top = newTop + 'px';
                   el.dataset.originalY = newTop; // Update so subsequent tables can push it further
               }
            });
            
            // Expand the outer page container
            const page = document.querySelector('.page');
            if (page) {
                const currentMin = parseFloat(page.style.minHeight);
                if (!isNaN(currentMin)) {
                   page.style.minHeight = (currentMin + shift) + 'px';
                }
            }
         }
      });
      // Delay explicitly for iframe print handling
      if (window.name === 'print_frame') {
         setTimeout(() => { window.print(); window.close(); }, 800);
      }
    })();
  </script>
</body>
</html>`;
}

/**
 * Print the rendered template silently using a hidden iframe.
 */
export function printTemplate(input: TemplateRenderInput): void {
  // The print frame script handles window.print() automatically if window.name == 'print_frame'
  const html = renderTemplateHTML(input);

  const iframe = document.createElement('iframe');
  iframe.name = 'print_frame';
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = 'none';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) return;

  doc.open();
  doc.write(html);
  doc.close();

  // Wait briefly for fonts/images to render before triggering print.
  // The injected HTML script will execute print automatically after shifting layout!
  setTimeout(() => {
    // We let the injected `<script>` inside renderTemplateHTML automatically print!
    // But as a fallback if the script fails:
    // iframe.contentWindow?.print();
    
    // Cleanup after print dialog is closed (or after 5 mins to be safe)
    setTimeout(() => {
      if (document.body.contains(iframe)) {
        document.body.removeChild(iframe);
      }
    }, 300000);
  }, 1500);
}

// ─── Element Renderers ───────────────────────────────────────────────────────

function renderElement(
  el: CanvasElement,
  dataMap: Record<string, string>,
  data: InvoiceData,
): string {
  if (!el.visible) return '';

  const style = buildPositionStyle(el);
  const content = renderContent(el, dataMap, data);
  if (content === null) return '';

  return `<div class="el" data-type="${el.type}" data-original-y="${el.y}" data-original-height="${el.height}" style="${style}">${content}</div>`;
}

function buildPositionStyle(el: CanvasElement): string {
  const isDynamic = el.type === 'dynamic-table';
  const parts: string[] = [
    `left:${el.x}px`,
    `top:${el.y}px`,
    `width:${el.width}px`,
    ...(isDynamic ? [`height:auto`] : [`height:${el.height}px`]),
    `z-index:${el.zIndex}`,
  ];
  if (el.rotation) parts.push(`transform:rotate(${el.rotation}deg)`);
  if (el.style.opacity != null && el.style.opacity !== 1) parts.push(`opacity:${el.style.opacity}`);
  return parts.join(';');
}

function renderContent(
  el: CanvasElement,
  dataMap: Record<string, string>,
  data: InvoiceData,
): string | null {
  switch (el.type) {
    case 'text':
      return renderText(el, dataMap);
    case 'shape':
      return renderShape(el);
    case 'divider':
      return renderDivider(el);
    case 'image':
      return renderImage(el);
    case 'table':
      return renderStaticTable(el);
    case 'dynamic-table':
      return renderDynamicTable(el, data);
    case 'barcode':
      return renderBarcode(el, dataMap);
    case 'qrcode':
      return renderQRCode(el, dataMap);
    default:
      return null;
  }
}

// --- Text ---
function renderText(el: CanvasElement, dataMap: Record<string, string>): string {
  const s = el.style;
  const style = [
    `width:100%`,
    `height:100%`,
    `padding:2px`,
    `font-family:${s.fontFamily || 'Inter, sans-serif'}`,
    `font-size:${s.fontSize || 14}px`,
    `font-weight:${s.fontWeight || 400}`,
    `font-style:${s.fontStyle || 'normal'}`,
    `color:${s.color || '#1a1a1a'}`,
    `text-align:${s.textAlign || 'left'}`,
    `line-height:${s.lineHeight || 1.5}`,
    `letter-spacing:${s.letterSpacing || 0}px`,
    `text-decoration:${s.textDecoration || 'none'}`,
    `white-space:pre-wrap`,
    `word-break:break-word`,
  ];
  const bdr = getBorderCSS(s);
  if (bdr) style.push(bdr);

  const resolved = resolveVariables(el.content || '', dataMap);
  return `<div style="${style.join(';')}">${resolved}</div>`;
}

// --- Shape ---
function renderShape(el: CanvasElement): string {
  const s = el.style;
  const border = getBorderCSS(s) || 'border:none;';
  if (el.shapeKind === 'ellipse') {
    return `<div style="width:100%;height:100%;border-radius:50%;background:${s.backgroundColor || '#e2e8f0'};${border}"></div>`;
  }
  return `<div style="width:100%;height:100%;background:${s.backgroundColor || '#e2e8f0'};border-radius:${s.borderRadius || 0}px;${border}"></div>`;
}

// --- Divider ---
function renderDivider(el: CanvasElement): string {
  const s = el.style;
  const bStyle = s.borderStyle || 'solid';
  const bWidth = s.borderWidth || 1;
  const bColor = s.borderColor || '#d1d5db';
  const hasArrowStart = !!s.arrowStart;
  const hasArrowEnd = !!s.arrowEnd;
  const gradEnd = s.gradientEndColor;
  const shadowClr = s.shadowColor;
  const shadowBlur = s.shadowBlur || 4;
  const doubleGap = s.doubleGap || 4;

  if (bStyle === 'none') return '';

  const isCustomDash = (bStyle === 'dashed' || bStyle === 'dotted') && (s.dashLength || s.dashGap);
  const dl = s.dashLength || (bStyle === 'dotted' ? 2 : 8);
  const dg = s.dashGap || (bStyle === 'dotted' ? 4 : 6);
  const isDouble = bStyle === 'double';
  const arrowW = Math.max(bWidth * 3, 8);
  const arrowH = Math.max(bWidth * 3, 8);

  // Build line CSS
  let lineStyle = '';
  if (isCustomDash) {
    lineStyle = `height:${bWidth}px;background-image:repeating-linear-gradient(to right, ${bColor} 0px, ${bColor} ${dl}px, transparent ${dl}px, transparent ${dl + dg}px)`;
    if (s.lineCap === 'round') lineStyle += `;border-radius:${bWidth / 2}px`;
  } else {
    lineStyle = `height:0;border-top:${bWidth}px ${isDouble ? 'solid' : bStyle} ${bColor}`;
  }
  if (gradEnd && !isCustomDash) {
    lineStyle += `;border-image:linear-gradient(to right, ${bColor}, ${gradEnd}) 1`;
  }
  if (shadowClr) {
    lineStyle += `;box-shadow:0 ${Math.max(1, bWidth / 2)}px ${shadowBlur}px ${shadowClr}`;
  }

  const arrowStart = hasArrowStart ? `<svg width="${arrowW}" height="${arrowH}" viewBox="0 0 ${arrowW} ${arrowH}" style="flex-shrink:0"><polygon points="${arrowW},0 0,${arrowH / 2} ${arrowW},${arrowH}" fill="${bColor}"/></svg>` : '';
  const arrowEnd = hasArrowEnd ? `<svg width="${arrowW}" height="${arrowH}" viewBox="0 0 ${arrowW} ${arrowH}" style="flex-shrink:0"><polygon points="0,0 ${arrowW},${arrowH / 2} 0,${arrowH}" fill="${gradEnd || bColor}"/></svg>` : '';

  if (isDouble) {
    return `<div style="width:100%;height:100%;display:flex;align-items:center">
      ${arrowStart}
      <div style="flex:1;display:flex;flex-direction:column;gap:${doubleGap}px">
        <div style="${lineStyle};width:100%"></div>
        <div style="${lineStyle};width:100%"></div>
      </div>
      ${arrowEnd}
    </div>`;
  }

  return `<div style="width:100%;height:100%;display:flex;align-items:center">
    ${arrowStart}
    <div style="${lineStyle};flex:1"></div>
    ${arrowEnd}
  </div>`;
}

// --- Image ---
function renderImage(el: CanvasElement): string {
  if (!el.src) return '';
  return `<img src="${el.src}" alt="" style="width:100%;height:100%;object-fit:contain;" />`;
}

// --- Static Table ---
function renderStaticTable(el: CanvasElement): string {
  const s = el.style;
  const fs = s.fontSize || 10;
  const cols = el.columns || [];
  const rows = el.rows || [];
  const cellBdr = getBorderCSS(s) || 'border:1px solid #d1d5db;';
  
  const headerCells = cols.map(c => `<th style="width:${c.width}px;text-align:left;padding:3px 6px;${cellBdr}background:#f3f4f6;font-size:${fs}px;font-weight:600;">${escapeHTML(c.header)}</th>`).join('');
  const bodyRows = rows.map(row => {
    const cells = cols.map(c => `<td style="padding:2px 6px;${cellBdr}font-size:${fs}px;">${escapeHTML(row.cells[c.id] || '')}</td>`).join('');
    return `<tr>${cells}</tr>`;
  }).join('');

  return `<table style="width:100%;border-collapse:collapse;font-family:${s.fontFamily || 'Inter, sans-serif'};color:${s.color || '#1a1a1a'}">
    <thead><tr>${headerCells}</tr></thead>
    <tbody>${bodyRows}</tbody>
  </table>`;
}

// --- Dynamic Table ---
function renderDynamicTable(el: CanvasElement, data: InvoiceData): string {
  const config = el.dynamicTableConfig;
  if (!config) return '';

  // Alias map: AI-generated field names → canonical InvoiceData item keys
  const FIELD_ALIASES: Record<string, string> = {
    'item_name': 'product_name',
    'name': 'product_name',
    'item_quantity': 'quantity',
    'qty': 'quantity',
    'item_price': 'price',
    'rate': 'price',
    'unit_price': 'price',
    'item_total': 'line_total',
    'total': 'line_total',
    'amount': 'line_total',
    'item_tax': 'tax_amount',
    'item_tax_rate': 'tax_rate',
    'serial': 'id',
    'sno': 'id',
    's_no': 'id',
  };

  const resolveField = (item: any, field: string): string => {
    if (item[field] !== undefined && item[field] !== null) return String(item[field]);
    const alias = FIELD_ALIASES[field];
    if (alias && item[alias] !== undefined && item[alias] !== null) return String(item[alias]);
    return '';
  };

  const s = el.style;
  const fs = s.fontSize || 10;
  const fontFamily = s.fontFamily || 'Inter, sans-serif';
  const color = s.color || '#1a1a1a';
  const serialColCount = config.showSerialNumbers ? 1 : 0;
  
  const v = config.variant || 'standard';
  let thClass = `padding:3px 6px;${getBorderCSS(s) || 'border:1px solid #d1d5db;'}background:#f3f4f6;font-size:${fs}px;font-weight:600;`;
  let tdClass = `padding:2px 6px;${getBorderCSS(s) || 'border:1px solid #d1d5db;'}font-size:${fs}px;word-wrap:break-word;overflow-wrap:break-word;`;
  let totalLblClass = `padding:4px 8px;border:1px solid #d1d5db;text-align:right;font-weight:bold;`;
  let totalValClass = `padding:4px 8px;border:1px solid #d1d5db;text-align:right;`;

  if (v === 'minimal') {
    thClass = `padding:8px;border-top:2px solid #d1d5db;border-bottom:2px solid #d1d5db;background:transparent;color:#6b7280;font-size:${fs}px;font-weight:600;`;
    tdClass = `padding:6px 8px;border-bottom:1px solid #e5e7eb;font-size:${fs}px;word-wrap:break-word;overflow-wrap:break-word;`;
    totalLblClass = `padding:8px;border-top:2px solid #d1d5db;border-bottom:2px solid #d1d5db;color:#6b7280;text-align:right;font-weight:bold;`;
    totalValClass = `padding:8px;border-top:2px solid #d1d5db;border-bottom:2px solid #d1d5db;text-align:right;`;
  } else if (v === 'thermal') {
    thClass = `padding:4px 0;border-top:1px dashed #1a1a1a;border-bottom:1px dashed #1a1a1a;background:transparent;color:#1a1a1a;text-transform:uppercase;font-size:${Math.max(fs - 1, 9)}px;font-weight:600;`;
    tdClass = `padding:2px 0;border:none;font-size:${fs}px;word-wrap:break-word;overflow-wrap:break-word;`;
    totalLblClass = `padding:6px 0;border-top:1px dashed #1a1a1a;text-align:right;font-weight:bold;`;
    totalValClass = `padding:6px 0;border-top:1px dashed #1a1a1a;text-align:right;`;
  }

  const totalDynamicWidth = config.columns.reduce((sum: number, col: any) => sum + (col.width || 100), 0) + (config.showSerialNumbers ? 40 : 0);

  let header = '';
  if (config.showHeader) {
    const serialTh = config.showSerialNumbers
      ? `<th style="width:${(40 / totalDynamicWidth) * 100}%;text-align:center;${thClass}">S.No.</th>`
      : '';
    const ths = config.columns.map(col =>
      `<th style="width:${((col.width || 100) / totalDynamicWidth) * 100}%;text-align:${col.align || 'left'};${thClass}">${escapeHTML(col.header)}</th>`
    ).join('');
    header = `<thead><tr>${serialTh}${ths}</tr></thead>`;
  }

  const bodyRows = data.items.map((item: any, idx: number) => {
    const serialTd = config.showSerialNumbers
      ? `<td style="text-align:center;${tdClass}">${idx + 1}</td>`
      : '';
    const tds = config.columns.map(col =>
      `<td style="text-align:${col.align || 'left'};${tdClass}">${escapeHTML(resolveField(item, col.field))}</td>`
    ).join('');
    return `<tr>${serialTd}${tds}</tr>`;
  }).join('');

  let totalsRow = '';
  if (config.showTotalsRow) {
    const colSpan = Math.max(1, config.columns.length - 1 + serialColCount);
    totalsRow = `<tr>
      <td colspan="${colSpan}" style="${totalLblClass}">Total :</td>
      <td style="${totalValClass}">${escapeHTML(data.total_amount)}</td>
    </tr>`;
  }

  return `<table style="width:100%;border-collapse:collapse;table-layout:fixed;word-wrap:break-word;font-family:${fontFamily};color:${color}">
    ${header}
    <tbody>${bodyRows}${totalsRow}</tbody>
  </table>`;
}

// --- Barcode (rendered as text fallback — JsBarcode needs DOM) ---
function renderBarcode(el: CanvasElement, dataMap: Record<string, string>): string {
  const cfg = el.barcodeConfig;
  if (!cfg) return '';
  const value = resolveVariables(cfg.value, dataMap) || 'SAMPLE';
  // Use a canvas-free barcode via an inline SVG placeholder with the barcode value
  // For proper barcodes, we generate a CODE128 representation using simple monospace font
  return `<div style="width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;">
    <div style="font-family:'Libre Barcode 128',monospace;font-size:${cfg.height || 50}px;line-height:1;">${escapeHTML(value)}</div>
    ${cfg.displayValue ? `<div style="font-family:monospace;font-size:12px;margin-top:2px;">${escapeHTML(value)}</div>` : ''}
  </div>`;
}

// --- QR Code (rendered as an external API image) ---
function renderQRCode(el: CanvasElement, dataMap: Record<string, string>): string {
  const cfg = el.qrCodeConfig;
  if (!cfg) return '';
  const value = resolveVariables(cfg.value, dataMap) || 'SAMPLE';
  const size = Math.round(Math.min(el.width, el.height));
  // Use a reliable, active QR Code generation API (Google Charts is permanently deprecated)
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(value)}`;
  return `<img src="${qrUrl}" alt="QR Code" style="width:100%;height:100%;object-fit:contain;" />`;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function escapeHTML(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br/>');
}
