import React, { useEffect, useLayoutEffect, useState, useRef } from 'react';
import { useInvoiceBuilder } from '@/contexts/InvoiceBuilderContext';
import { MM_TO_PX, flattenInvoiceData } from '@/types/invoice-builder';
import { resolveVariables } from '@/lib/variable-registry';
import { exportToPDF, printElement } from '@/lib/pdf-export';
import { X, Download, Printer, FileText } from 'lucide-react';
import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';


function getBorderCSSStyle(style: any = {}): React.CSSProperties {
  const width = style.borderWidth || 0;
  if (!width) return {};
  const color = style.borderColor || '#94a3b8';
  const bStyle = style.borderStyle || 'solid';
  const sides = style.borderSides || { top: true, right: true, bottom: true, left: true };
  
  const css: React.CSSProperties = {};
  if (sides.top) { css.borderTopWidth = width; css.borderTopStyle = bStyle as any; css.borderTopColor = color; }
  if (sides.right) { css.borderRightWidth = width; css.borderRightStyle = bStyle as any; css.borderRightColor = color; }
  if (sides.bottom) { css.borderBottomWidth = width; css.borderBottomStyle = bStyle as any; css.borderBottomColor = color; }
  if (sides.left) { css.borderLeftWidth = width; css.borderLeftStyle = bStyle as any; css.borderLeftColor = color; }
  return css;
}

export function PrintPreview() {
  const { state, dispatch } = useInvoiceBuilder();
  const pageRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    if (!state.previewMode || !pageRef.current) return;
    const dynamicTables = pageRef.current.querySelectorAll('.el-preview[data-type="dynamic-table"]');
    if (!dynamicTables.length) return;

    const tables = Array.from(dynamicTables).sort((a: any, b: any) => parseFloat(a.dataset.originalY) - parseFloat(b.dataset.originalY));

    tables.forEach((tableEl: any) => {
      const originalHeight = parseFloat(tableEl.dataset.originalHeight);
      const originalY = parseFloat(tableEl.dataset.originalY);
      
      tableEl.style.height = 'auto';
      tableEl.style.overflow = 'visible';
      
      const actualHeight = tableEl.offsetHeight;
      if (actualHeight > originalHeight) {
        const shift = actualHeight - originalHeight;
        
        const allEls = pageRef.current!.querySelectorAll('.el-preview');
        allEls.forEach((el: any) => {
          if (el === tableEl) return;
          const y = parseFloat(el.dataset.originalY);
          if (y >= (originalY + originalHeight - 5)) {
            const currentTop = parseFloat(el.style.top);
            const newTop = currentTop + shift;
            el.style.top = newTop + 'px';
            el.dataset.originalY = newTop;
          }
        });
        
        const currentMin = parseFloat(pageRef.current!.style.minHeight);
        if (!isNaN(currentMin)) {
          pageRef.current!.style.minHeight = (currentMin + shift) + 'px';
        }
      }
    });
  }, [state.previewMode, state.template.elements, state.sampleData]);

  useLayoutEffect(() => {
    if (!state.previewMode || !containerRef.current) return;
    const pageW = state.template.page.width * MM_TO_PX;
    const isThermal = state.template.page.width <= 100;
    
    let basePageH = state.template.page.height * MM_TO_PX;
    let maxBottom = 0;
    state.template.elements.forEach((el: any) => {
      const bottom = el.y + el.height;
      if (bottom > maxBottom) maxBottom = bottom;
    });
    const contentHeightWithPadding = maxBottom + 20;
    let computedPageH = isThermal ? contentHeightWithPadding : Math.max(basePageH, contentHeightWithPadding);

    const measure = () => {
      const parent = containerRef.current;
      if (!parent) return;
      const cw = parent.clientWidth - 80;
      const ch = parent.clientHeight - 80;
      const sW = cw / pageW;
      const sH = ch / computedPageH;
      setScale(Math.min(sW, sH, 1.5));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [state.previewMode, state.template.page, state.template.elements]);

  if (!state.previewMode) return null;

  const { template, sampleData } = state;
  const dataMap = flattenInvoiceData(sampleData);

  const pageW = template.page.width * MM_TO_PX;
  const isThermal = template.page.width <= 100;
  let pageH = template.page.height * MM_TO_PX;
  let maxBottom = 0;
  template.elements.forEach((el: any) => {
    const bottom = el.y + el.height;
    if (bottom > maxBottom) maxBottom = bottom;
  });
  const contentHeightWithPadding = maxBottom + 20;

  if (isThermal) {
    pageH = contentHeightWithPadding;
  } else {
    pageH = Math.max(pageH, contentHeightWithPadding);
  }

  const sortedElements = [...template.elements].sort((a, b) => a.zIndex - b.zIndex);

  const handleExportPDF = async () => {
    if (!pageRef.current) return;
    await exportToPDF(pageRef.current, template.page, `${template.name || 'invoice'}.pdf`);
  };

  const handlePrint = () => {
    if (!pageRef.current) return;
    printElement(pageRef.current);
  };

  return (
    <div className="fixed inset-0 z-[200] bg-slate-900/20 backdrop-blur-[2px] p-4 flex items-center justify-center animate-in fade-in duration-200">
      <div className="bg-white border border-slate-300 rounded-lg shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2.5">
            <Printer className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-700">Print Preview</h2>
          </div>
          <button
            onClick={() => dispatch({ type: 'SET_PREVIEW_MODE', payload: false })}
            className="text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 h-7 w-7 flex items-center justify-center rounded transition-colors"
            title="Close"
          >
            <span className="block text-sm font-bold leading-none">✕</span>
          </button>
        </div>

        {/* Content Body: Split Layout */}
        <div className="flex flex-1 overflow-hidden">
          
          {/* Main Canvas Area */}
          <div ref={containerRef} className="flex-1 overflow-auto bg-slate-200 flex items-center justify-center p-8 custom-scrollbar relative">
             <div 
               style={{ width: pageW * scale, height: pageH * scale, flexShrink: 0 }}
               className="relative transition-all duration-200 ease-out"
             >
               <div
                 style={{
                   transform: `scale(${scale})`,
                   transformOrigin: 'top left',
                   position: 'absolute',
                   top: 0,
                   left: 0
                 }}
               >
                 <div
                   ref={pageRef}
                   className="relative shadow-xl bg-white overflow-hidden print-preview-canvas"
                   style={{ 
                     width: pageW, 
                     minHeight: pageH,
                     backgroundColor: template.page.backgroundColor || '#ffffff',
                     color: '#000000'
                   }}
                 >
               {/* Isolated Border Layer - Fixes html2canvas layout truncation on thermal paper */}
               {template.page.border && template.page.border.style !== 'none' && (
                 <div 
                   className="absolute inset-0 pointer-events-none z-[80]"
                   style={{
                     border: `${template.page.border.width}px ${template.page.border.style} ${template.page.border.color}`,
                   }}
                 />
               )}

               {/* Isolated Background Image Layer (Watermark safe) */}
               {template.page.backgroundImage && (
                 <div
                   className="absolute inset-0 pointer-events-none"
                   style={{
                     backgroundImage: `url(${template.page.backgroundImage})`,
                     backgroundSize: template.page.backgroundFit === 'cover' ? 'cover' : (template.page.backgroundFit === 'contain' ? 'contain' : '100% 100%'),
                     backgroundPosition: 'center',
                     backgroundRepeat: 'no-repeat',
                     opacity: template.page.backgroundOpacity !== undefined ? template.page.backgroundOpacity / 100 : 1,
                     zIndex: 0,
                   }}
                 />
               )}

                 {sortedElements.map(el => (
                   <PreviewElement
                     key={el.id}
                     element={el}
                     dataMap={dataMap}
                     items={sampleData.items}
                     totalAmount={sampleData.total_amount}
                   />
                 ))}
                 </div>
               </div>
             </div>
          </div>

          {/* Right Sidebar Details & Actions */}
          <div className="w-80 bg-white border-l border-slate-200 flex flex-col shrink-0">
             <div className="p-6">
                <h3 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-4 border-b border-slate-100 pb-2 flex items-center gap-2">
                  <Printer size={12} />
                  Document Destinations
                </h3>
                
                <div className="space-y-3">
                  <button
                    onClick={handlePrint}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-white rounded-md text-sm font-medium hover:bg-primary/90 transition-all shadow-sm focus:ring-2 focus:ring-primary/20"
                  >
                    <Printer size={16} />
                    Send to Printer
                  </button>
                  <button
                    onClick={handleExportPDF}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-slate-300 text-slate-700 rounded-md text-sm font-medium hover:bg-slate-50 transition-all shadow-sm focus:ring-2 focus:ring-primary/20"
                  >
                    <Download size={16} className="text-slate-500" />
                    Download PDF
                  </button>
                </div>
                
                <div className="mt-8">
                  <h3 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-4 border-b border-slate-100 pb-2 flex items-center gap-2">
                    <FileText size={12} />
                    Document Properties
                  </h3>
                  <div className="space-y-3.5 text-sm text-slate-600">
                    <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded border border-slate-100">
                       <span className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Template</span>
                       <span className="font-bold text-slate-800 text-right truncate max-w-[120px]" title={template.name || 'Untitled'}>{template.name || 'Untitled'}</span>
                    </div>
                    <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded border border-slate-100">
                       <span className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Format</span>
                       <span className="font-bold text-slate-800 px-1.5 py-0.5 bg-slate-200 rounded text-xs">{template.page.name}</span>
                    </div>
                    <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded border border-slate-100">
                       <span className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Resolution</span>
                       <span className="font-bold text-emerald-600 px-1.5 py-0.5 bg-emerald-50 rounded text-xs">High (300dpi)</span>
                    </div>
                  </div>
                </div>
                
                {template.page.border && template.page.border.style !== 'none' && (
                  <div className="mt-8">
                    <h3 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-4 border-b border-slate-100 pb-2">Page Border Config</h3>
                    <div className="bg-slate-50 p-3 rounded border border-slate-200 text-xs text-slate-600 flex items-center gap-2">
                       <div className="h-4 w-4 rounded-full border border-slate-200 shrink-0" style={{ backgroundColor: template.page.border.color }}></div>
                       <span>{template.page.border.width}px {template.page.border.style} border applied.</span>
                    </div>
                  </div>
                )}
             </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function PreviewElement({
  element, dataMap, items, totalAmount,
}: {
  element: any;
  dataMap: Record<string, string>;
  items: any[];
  totalAmount: string;
}) {
  const barcodeRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (element.type === 'barcode' && element.barcodeConfig && barcodeRef.current) {
      try {
        const val = resolveVariables(element.barcodeConfig.value, dataMap) || 'SAMPLE';
        JsBarcode(barcodeRef.current, val, {
          format: element.barcodeConfig.format,
          displayValue: element.barcodeConfig.displayValue,
          height: element.barcodeConfig.height || 50,
          width: element.barcodeConfig.lineWidth || 2,
          margin: 0,
          fontSize: 12,
        });
      } catch (_) { /* invalid barcode */ }
    }
  }, [element, dataMap]);

  const [qrUrl, setQrUrl] = React.useState<string>('');
  useEffect(() => {
    if (element.type === 'qrcode' && element.qrCodeConfig) {
      const val = resolveVariables(element.qrCodeConfig.value, dataMap) || 'SAMPLE';
      QRCode.toDataURL(val, {
        width: 256,
        color: { dark: element.qrCodeConfig.darkColor || '#000000', light: element.qrCodeConfig.lightColor || '#ffffff' },
        margin: 1,
      }).then(url => setQrUrl(url)).catch(() => {});
    }
  }, [element, dataMap]);

  const renderContent = () => {
    switch (element.type) {
      case 'text':
        return (
          <div
            className="rich-text"
            style={{
              width: '100%',
              height: '100%',
              padding: '2px',
              fontFamily: (element.style || {}).fontFamily || 'Inter, sans-serif',
              fontSize: (element.style || {}).fontSize || 14,
              fontWeight: (element.style || {}).fontWeight || 400,
              fontStyle: (element.style || {}).fontStyle || 'normal',
              color: (element.style || {}).color || '#1a1a1a',
              textAlign: (element.style || {}).textAlign || 'left',
              lineHeight: (element.style || {}).lineHeight || 1.5,
              letterSpacing: (element.style || {}).letterSpacing || 0,
              textDecoration: (element.style || {}).textDecoration || 'none',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              ...getBorderCSSStyle(element.style)
            }}
            // Content stored as HTML (rich-text).  resolveVariables works on the raw
            // HTML string, replacing {{tokens}} whether inside or outside of tags.
            dangerouslySetInnerHTML={{
              __html: resolveVariables(element.content || '', dataMap),
            }}
          />
        );

      case 'shape':
        if (element.shapeKind === 'ellipse') {
          return (
            <div className="w-full h-full" style={{
              borderRadius: '50%',
              backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0',
              ...getBorderCSSStyle(element.style)
            }} />
          );
        }
        if (element.shapeKind === 'triangle') {
          return (
            <div className="w-full h-full" style={{
              clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)',
              backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0',
            }} />
          );
        }
        if (element.shapeKind === 'hexagon') {
          return (
            <div className="w-full h-full" style={{
              clipPath: 'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)',
              backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0',
            }} />
          );
        }
        if (element.shapeKind === 'star') {
          return (
            <div className="w-full h-full" style={{
              clipPath: 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)',
              backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0',
            }} />
          );
        }
        if (element.shapeKind === 'line') {
          return (
            <div className="w-full h-full flex items-center">
              <div
                className="w-full h-0"
                style={{
                  borderTopStyle: (element.style || {}).borderStyle || 'solid',
                  borderTopWidth: `${(element.style || {}).borderWidth || 2}px`,
                  borderColor: (element.style || {}).borderColor || '#94a3b8',
                }}
              />
            </div>
          );
        }
        return (
          <div className="w-full h-full" style={{
            backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0',
            borderRadius: (element.style || {}).borderRadius || 0,
            ...getBorderCSSStyle(element.style)
          }} />
        );

      case 'divider': {
        const ds = element.style || {};
        const bStyle = ds.borderStyle || 'solid';
        const bWidth = ds.borderWidth || 1;
        const bColor = ds.borderColor || '#d1d5db';
        const hasArrowStart = !!ds.arrowStart;
        const hasArrowEnd = !!ds.arrowEnd;
        const gradEnd = ds.gradientEndColor;
        const shadowClr = ds.shadowColor;
        const shadowBlur = ds.shadowBlur || 4;
        const doubleGap = ds.doubleGap || 4;
        
        if (bStyle === 'none') return <div className="w-full h-full" />;
        
        const isCustomDash = (bStyle === 'dashed' || bStyle === 'dotted') && (ds.dashLength || ds.dashGap);
        const dl = ds.dashLength || (bStyle === 'dotted' ? 2 : 8);
        const dg = ds.dashGap || (bStyle === 'dotted' ? 4 : 6);
        const isDouble = bStyle === 'double';
        const arrowW = Math.max(bWidth * 3, 8);
        const arrowH = Math.max(bWidth * 3, 8);
        
        const buildLineStyle = (): React.CSSProperties => {
          const st: React.CSSProperties = {};
          if (isCustomDash) {
            st.height = `${bWidth}px`;
            st.backgroundImage = `repeating-linear-gradient(to right, ${bColor} 0px, ${bColor} ${dl}px, transparent ${dl}px, transparent ${dl + dg}px)`;
            if (ds.lineCap === 'round') st.borderRadius = `${bWidth / 2}px`;
          } else {
            st.height = '0px';
            st.borderTopWidth = `${bWidth}px`;
            st.borderTopStyle = isDouble ? 'solid' : bStyle as any;
            st.borderTopColor = bColor;
          }
          if (gradEnd && !isCustomDash) {
            st.borderImage = `linear-gradient(to right, ${bColor}, ${gradEnd}) 1`;
          }
          if (shadowClr) {
            st.boxShadow = `0 ${Math.max(1, bWidth / 2)}px ${shadowBlur}px ${shadowClr}`;
          }
          return st;
        };

        const arrowStart = hasArrowStart ? (<svg width={arrowW} height={arrowH} viewBox={`0 0 ${arrowW} ${arrowH}`} className="shrink-0"><polygon points={`${arrowW},0 0,${arrowH/2} ${arrowW},${arrowH}`} fill={bColor} /></svg>) : null;
        const arrowEnd = hasArrowEnd ? (<svg width={arrowW} height={arrowH} viewBox={`0 0 ${arrowW} ${arrowH}`} className="shrink-0"><polygon points={`0,0 ${arrowW},${arrowH/2} 0,${arrowH}`} fill={gradEnd || bColor} /></svg>) : null;

        if (isDouble) {
          return (
            <div className="w-full h-full flex items-center">
              {arrowStart}
              <div className="flex-1 flex flex-col" style={{ gap: doubleGap }}>
                <div className="w-full" style={buildLineStyle()} />
                <div className="w-full" style={buildLineStyle()} />
              </div>
              {arrowEnd}
            </div>
          );
        }

        return (
          <div className="w-full h-full flex items-center">
            {arrowStart}
            <div className="flex-1" style={buildLineStyle()} />
            {arrowEnd}
          </div>
        );
      }

      case 'image':
        return element.src ? (
          <img src={element.src} alt="" className="w-full h-full object-contain" />
        ) : null;

      case 'table': {
        const cellBdr = getBorderCSSStyle(element.style);
        return (
          <table className="w-full" style={{ borderCollapse: 'collapse', fontSize: (element.style || {}).fontSize || 11, fontFamily: (element.style || {}).fontFamily || 'Inter, sans-serif', color: (element.style || {}).color || '#1a1a1a' }}>
            <thead>
              <tr>
                {(element.columns || []).map((col: any) => (
                  <th key={col.id} className="px-2 py-1 font-semibold" style={{ textAlign: 'left', backgroundColor: '#f9fafb', border: '1px solid #d1d5db', width: col.width, ...cellBdr }}>
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(element.rows || []).map((row: any) => (
                <tr key={row.id}>
                  {(element.columns || []).map((col: any) => (
                    <td key={col.id} className="px-2 py-1" style={{ border: '1px solid #d1d5db', ...cellBdr }}>{row.cells[col.id] || ''}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        );
      }

      case 'dynamic-table': {
        const config = element.dynamicTableConfig;
        if (!config) return null;
        const serialColCount = config.showSerialNumbers ? 1 : 0;
        const totalDynamicWidth = config.columns.reduce((sum: number, col: any) => sum + (col.width || 100), 0) + (config.showSerialNumbers ? 40 : 0);
        
        const v = config.variant || 'standard';
        const cellBdr = getBorderCSSStyle(element.style);
        
        // Use inline styles instead of Tailwind oklch utility classes 
        // because html2canvas crashes on CSS oklch() color functions.
        let thStyle: React.CSSProperties = { padding: '6px 8px', fontWeight: 600, border: '1px solid #d1d5db', backgroundColor: '#f9fafb' };
        let tdStyle: React.CSSProperties = { padding: '4px 8px', border: '1px solid #d1d5db' };
        let totalLblStyle: React.CSSProperties = { padding: '6px 8px', border: '1px solid #d1d5db', textAlign: 'right', fontWeight: 'bold' };
        let totalValStyle: React.CSSProperties = { padding: '6px 8px', border: '1px solid #d1d5db', textAlign: 'right' };

        if (v === 'minimal') {
          thStyle = { padding: '8px', borderTop: '2px solid #d1d5db', borderBottom: '2px solid #d1d5db', backgroundColor: 'transparent', color: '#6b7280', fontWeight: 600 };
          tdStyle = { padding: '8px', borderBottom: '1px solid #e5e7eb' };
          totalLblStyle = { padding: '8px', borderTop: '2px solid #d1d5db', borderBottom: '2px solid #d1d5db', color: '#6b7280', textAlign: 'right', fontWeight: 'bold' };
          totalValStyle = { padding: '8px', borderTop: '2px solid #d1d5db', borderBottom: '2px solid #d1d5db', textAlign: 'right' };
        } else if (v === 'thermal') {
          thStyle = { padding: '4px 0', borderTop: '1px dashed #000000', borderBottom: '1px dashed #000000', backgroundColor: 'transparent', color: '#000000', textTransform: 'uppercase', fontWeight: 600 };
          tdStyle = { padding: '2px 0', border: 'none' };
          totalLblStyle = { padding: '6px 0', borderTop: '1px dashed #000000', textAlign: 'right', fontWeight: 'bold' };
          totalValStyle = { padding: '6px 0', borderTop: '1px dashed #000000', textAlign: 'right' };
        }

        return (
          <table className="w-full table-fixed break-words" style={{ borderCollapse: 'collapse', fontSize: (element.style || {}).fontSize || 11, fontFamily: (element.style || {}).fontFamily || 'Inter, sans-serif', color: (element.style || {}).color || '#1a1a1a' }}>
            {config.showHeader && (
              <thead>
                <tr>
                  {config.showSerialNumbers && (
                    <th style={{ width: `${(40 / totalDynamicWidth) * 100}%`, textAlign: 'center', ...thStyle, ...cellBdr }}>S.No.</th>
                  )}
                  {config.columns.map((col: any) => (
                    <th key={col.id} style={{ width: `${((col.width || 100) / totalDynamicWidth) * 100}%`, textAlign: col.align || 'left', ...thStyle, ...cellBdr }}>
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {items.map((item: any, i: number) => (
                <tr key={i}>
                  {config.showSerialNumbers && (
                    <td style={{ textAlign: 'center', ...tdStyle, ...cellBdr }}>{i + 1}</td>
                  )}
                  {config.columns.map((col: any) => (
                    <td key={col.id} style={{ textAlign: col.align || 'left', ...tdStyle, ...cellBdr }}>
                      {item[col.field] ?? ''}
                    </td>
                  ))}
                </tr>
              ))}
              {config.showTotalsRow && (
                <tr className="font-bold">
                  <td style={{ ...totalLblStyle }} colSpan={Math.max(1, config.columns.length - 1 + serialColCount)}>Total :</td>
                  <td style={{ ...totalValStyle }}>{totalAmount}</td>
                </tr>
              )}
            </tbody>
          </table>
        );
      }

      case 'barcode':
        return (
          <div className="w-full h-full flex items-center justify-center overflow-hidden">
            <svg ref={barcodeRef} className="w-full h-full" />
          </div>
        );

      case 'qrcode':
        return qrUrl ? (
          <img src={qrUrl} alt="QR Code" className="w-full h-full object-contain" />
        ) : null;

      default:
        return null;
    }
  };

  const isDynamic = element.type === 'dynamic-table';

  return (
    <div
      className="absolute el-preview"
      data-type={element.type}
      data-original-y={element.y}
      data-original-height={element.height}
      style={{
        left: element.x,
        top: element.y,
        width: element.width,
        height: isDynamic ? 'auto' : element.height,
        transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
        opacity: (element.style || {}).opacity ?? 1,
        zIndex: element.zIndex,
      }}
    >
      {renderContent()}
    </div>
  );
}

// Bottom of file
