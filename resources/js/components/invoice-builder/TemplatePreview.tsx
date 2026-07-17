/**
 * TemplatePreview — clean document-miniature preview using scale-down container.
 *
 * Renders full template at native resolution inside a hidden overflow container,
 * uses CSS transform:scale() to shrink it to a thumbnail. The container clips
 * the bottom with a gradient fade for a polished look.
 *
 * Avoids iframes and html2canvas — pure CSS + React for maximum reliability.
 */

import { useMemo, useRef, useEffect, useState } from 'react';
import type { CanvasElement, PageConfig, InvoiceData } from '@/types/invoice-builder';
import { flattenInvoiceData } from '@/types/invoice-builder';
import { resolveVariables, SAMPLE_LINE_ITEMS } from '@/lib/variable-registry';
import { LayoutTemplate } from 'lucide-react';

// ─── Sample Data ─────────────────────────────────────────────────────────────
const SAMPLE_DATA: InvoiceData = {
  app_name: 'RetailDaddy Store',
  app_address: '123 Main Street, City',
  app_phone: '9876543210',
  gst_number: '22AAAAA0000A1Z5',
  currency_symbol: '₹',
  order_no: 'POS20260327-001',
  date: '27 Mar 2026',
  status: 'Completed',
  payment_method: 'Cash',
  customer_name: 'John Doe',
  customer_phone: '+91 9988776655',
  customer_email: 'john@example.com',
  subtotal: '2,500.00',
  tax_total: '450.00',
  delivery_charge: '50.00',
  discount_amount: '300.00',
  total_amount: '2,700.00',
  time: '12:00 PM',
  items_count: '2',
  items: SAMPLE_LINE_ITEMS,
};

// ─── Field Aliases ───────────────────────────────────────────────────────────
const FIELD_ALIASES: Record<string, string> = {
  'item_name': 'product_name', 'name': 'product_name',
  'item_quantity': 'quantity', 'qty': 'quantity',
  'item_price': 'price', 'rate': 'price', 'unit_price': 'price',
  'item_total': 'line_total', 'total': 'line_total', 'amount': 'line_total',
  'item_tax': 'tax_amount', 'item_tax_rate': 'tax_rate',
  'serial': 'id', 'sno': 'id', 's_no': 'id',
};

function resolveField(item: any, field: string): string {
  if (item[field] != null) return String(item[field]);
  const alias = FIELD_ALIASES[field];
  if (alias && item[alias] != null) return String(item[alias]);
  return '';
}

function esc(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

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

function getPagePixels(page: PageConfig): { w: number; h: number } {
  const MM_TO_PX = 3.7795;
  const w = page.width || 210;
  const h = page.height || 297;
  // Always convert from mm to px to match the real Invoice Editor Canvas dimensions
  return { w: w * MM_TO_PX, h: h * MM_TO_PX };
}

// ─── Build Elements HTML ─────────────────────────────────────────────────────
function buildElementsHTML(elements: CanvasElement[], dataMap: Record<string, string>, data: InvoiceData): string {
  const sorted = [...elements].sort((a, b) => (a.zIndex || 1) - (b.zIndex || 1));

  return sorted.filter(el => el.visible !== false).map(el => {
    const s = el.style || {} as any;
    const posStyles = [
      `position:absolute`,
      `left:${el.x || 0}px`,
      `top:${el.y || 0}px`,
      `width:${el.width || 100}px`,
      `height:${el.height || 30}px`,
      `z-index:${el.zIndex || 1}`,
      `overflow:hidden`,
    ];
    if (el.rotation) posStyles.push(`transform:rotate(${el.rotation}deg)`);
    if (s.opacity != null && s.opacity !== 1) posStyles.push(`opacity:${s.opacity}`);

    let content = '';
    try {
      switch (el.type) {
        case 'text': {
          const ts = [
            `width:100%`,
            `height:100%`,
            `padding:2px`,
            `font-family:${s.fontFamily || 'Inter,sans-serif'}`,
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
          if (bdr) ts.push(bdr);
          content = `<div class="rich-text" style="${ts.join(';')}">${resolveVariables(el.content || '', dataMap)}</div>`;
          break;
        }
        case 'shape': {
          const bdr = getBorderCSS(s);
          const bg = s.backgroundColor || '#e2e8f0';
          const radius = el.shapeKind === 'ellipse' ? '50%' : `${s.borderRadius || 0}px`;
          content = `<div style="width:100%;height:100%;border-radius:${radius};background:${bg};${bdr}"></div>`;
          break;
        }
        case 'divider': {
          const bStyle = s.borderStyle || 'solid';
          const bWidth = s.borderWidth || 1;
          const bColor = s.borderColor || '#d1d5db';
          const hasArrowStart = !!s.arrowStart;
          const hasArrowEnd = !!s.arrowEnd;
          const gradEnd = s.gradientEndColor;
          const shadowClr = s.shadowColor;
          const shadowBlur = s.shadowBlur || 4;
          const doubleGap = s.doubleGap || 4;
          
          if (bStyle === 'none') break;
          
          const isCustomDash = (bStyle === 'dashed' || bStyle === 'dotted') && (s.dashLength || s.dashGap);
          const dl = s.dashLength || (bStyle === 'dotted' ? 2 : 8);
          const dg = s.dashGap || (bStyle === 'dotted' ? 4 : 6);
          const isDouble = bStyle === 'double';
          const arrowW = Math.max(bWidth * 3, 8);
          const arrowH = Math.max(bWidth * 3, 8);
          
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
            content = `<div style="width:100%;height:100%;display:flex;align-items:center">${arrowStart}<div style="flex:1;display:flex;flex-direction:column;gap:${doubleGap}px"><div style="${lineStyle};width:100%"></div><div style="${lineStyle};width:100%"></div></div>${arrowEnd}</div>`;
          } else {
            content = `<div style="width:100%;height:100%;display:flex;align-items:center">${arrowStart}<div style="${lineStyle};flex:1"></div>${arrowEnd}</div>`;
          }
          break;
        }
        case 'image':
          if (el.src) content = `<img src="${el.src}" style="width:100%;height:100%;object-fit:contain" />`;
          break;
        case 'barcode':
          content = `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-family:monospace;font-size:10px;color:#999;background:#f9fafb;border:1px dashed #d1d5db;border-radius:2px">||||||||||||</div>`;
          break;
        case 'dynamic-table': {
          const cfg = el.dynamicTableConfig;
          if (!cfg?.columns) break;
          const fs = s.fontSize || 10;
          let hdr = '';
          const totalDynamicWidth = cfg.columns.reduce((sum: number, col: any) => sum + (col.width || 100), 0) + (cfg.showSerialNumbers ? 40 : 0);
          
          const v = cfg.variant || 'standard';
          const cellBdr = getBorderCSS(s) || 'border:1px solid #d1d5db;';
          let thClass = `padding:3px 6px;${cellBdr}background:#f3f4f6;font-size:${fs}px;font-weight:600;`;
          let tdClass = `padding:2px 6px;${cellBdr}font-size:${fs}px;`;
          
          if (v === 'minimal') {
            thClass = `padding:8px;border-top:2px solid #d1d5db;border-bottom:2px solid #d1d5db;background:transparent;color:#6b7280;font-size:${fs}px;font-weight:600;`;
            tdClass = `padding:6px 8px;border-bottom:1px solid #e5e7eb;font-size:${fs}px;`;
          } else if (v === 'thermal') {
            thClass = `padding:4px 0;border-top:1px dashed #1a1a1a;border-bottom:1px dashed #1a1a1a;background:transparent;color:#1a1a1a;text-transform:uppercase;font-size:${Math.max(fs - 1, 9)}px;font-weight:600;`;
            tdClass = `padding:2px 0;border:none;font-size:${fs}px;`;
          }

          if (cfg.showHeader) {
            const serialTh = cfg.showSerialNumbers
              ? `<th style="width:${(40 / totalDynamicWidth) * 100}%;text-align:center;${thClass}">S.No.</th>`
              : '';
            hdr = `<thead><tr>${serialTh}${cfg.columns.map(c =>
              `<th style="width:${((c.width || 100) / totalDynamicWidth) * 100}%;text-align:${c.align || 'left'};${thClass}">${esc(c.header)}</th>`
            ).join('')}</tr></thead>`;
          }
          const rows = data.items.map((item: any, idx: number) => {
            const serialTd = cfg.showSerialNumbers
              ? `<td style="text-align:center;${tdClass}">${idx + 1}</td>`
              : '';
            return `<tr>${serialTd}${cfg.columns.map(c =>
              `<td style="text-align:${c.align || 'left'};${tdClass}">${esc(resolveField(item, c.field))}</td>`
            ).join('')}</tr>`;
          }).join('');
          content = `<table style="width:100%;border-collapse:collapse;table-layout:fixed;word-wrap:break-word;font-family:${s.fontFamily || 'Inter,sans-serif'};color:${s.color || '#1a1a1a'}">${hdr}<tbody>${rows}</tbody></table>`;
          break;
        }
        case 'table': {
          const cols = el.columns || [];
          const rows = el.rows || [];
          const cellBdr = getBorderCSS(s) || 'border:1px solid #d1d5db;';
          const hdr = cols.map(c => `<th style="width:${c.width}px;padding:3px 6px;${cellBdr}background:#f3f4f6;font-size:${s.fontSize || 10}px">${esc(c.header)}</th>`).join('');
          const body = rows.map(r => `<tr>${cols.map(c => `<td style="padding:2px 6px;${cellBdr}font-size:${s.fontSize || 10}px">${esc(r.cells?.[c.id] || '')}</td>`).join('')}</tr>`).join('');
          content = `<table style="width:100%;border-collapse:collapse"><thead><tr>${hdr}</tr></thead><tbody>${body}</tbody></table>`;
          break;
        }
      }
    } catch { return ''; }
    if (!content) return '';
    return `<div style="${posStyles.join(';')}">${content}</div>`;
  }).join('');
}

// ─── Main Component ──────────────────────────────────────────────────────────
interface TemplatePreviewProps {
  page: PageConfig;
  elements: CanvasElement[];
  height?: number;
}

export function TemplatePreview({ page, elements, height = 220 }: TemplatePreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);

  const { w: pageW, h: pageH } = useMemo(() => getPagePixels(page), [page]);

  const elementsHTML = useMemo(() => {
    if (!elements || !Array.isArray(elements) || elements.length === 0) return '';
    const dataMap = flattenInvoiceData(SAMPLE_DATA);
    try { return buildElementsHTML(elements, dataMap, SAMPLE_DATA); } catch { return ''; }
  }, [elements]);

  // Compute a readable scale based purely on width, prioritizing top-view readability
  useEffect(() => {
    const measure = () => {
      if (!containerRef.current) return;
      const w = containerRef.current.clientWidth;
      // Fit to container width (with padding), but enforce a baseline readability scale (Issue 1, 6)
      const idealScale = (w - 48) / pageW;
      setScale(Math.max(idealScale, 0.35));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [pageW]);

  if (!elementsHTML) {
    return (
      <div
        ref={containerRef}
        className="w-full flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100"
        style={{ height }}
      >
        <LayoutTemplate className="w-10 h-10 text-slate-300" />
      </div>
    );
  }

  // Calculated bounds ensure layout flow remains tight
  const scaledW = pageW * scale;
  const scaledH = pageH * scale;

  return (
    <div
      ref={containerRef}
      className="w-full relative overflow-hidden bg-gradient-to-br from-slate-100 to-slate-200 flex justify-center group cursor-pointer"
      style={{ height }}
    >
      {/* Scaled page bounds wrapper to prevent 800px divs from stretching flex layout */}
      <div
        className="relative transition-transform duration-300 ease-out group-hover:scale-105"
        style={{ width: scaledW, height: scaledH, marginTop: '24px' }}
      >
        <div
          style={{
            width: pageW,
            height: pageH,
            background: page.backgroundColor || '#ffffff',
            transformOrigin: 'top left',
            transform: `scale(${scale})`,
            boxShadow: '0 8px 32px rgba(0,0,0,0.1), 0 0 2px rgba(0,0,0,0.2)',
            borderRadius: '4px',
            position: 'absolute',
            top: 0,
            left: 0,
          }}
          dangerouslySetInnerHTML={{ 
            __html: elementsHTML + (page.border && page.border.style !== 'none' 
              ? `<div style="position:absolute; inset:0; pointer-events:none; z-index:90; border:${page.border.width}px ${page.border.style} ${page.border.color};"></div>` 
              : '') 
          }}
        />
      </div>

      {/* Heavy Bottom gradient fade to obscure cutoffs cleanly */}
      <div
        className="absolute bottom-0 left-0 right-0 h-16 pointer-events-none transition-opacity duration-300 group-hover:opacity-60"
        style={{ background: 'linear-gradient(to bottom, transparent 0%, rgba(226, 232, 240, 0.8) 50%, #cbd5e1 100%)' }}
      />
    </div>
  );
}
