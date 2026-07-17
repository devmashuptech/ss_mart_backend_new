import React, { useRef, useCallback, useState, useEffect } from 'react';
import { useInvoiceBuilder } from '@/contexts/InvoiceBuilderContext';
import { MM_TO_PX } from '@/types/invoice-builder';
import { CanvasElementRenderer } from './CanvasElementRenderer';
import { Rulers } from './Rulers';
import { SmartGuides } from './SmartGuides';

export function Canvas() {
  const { state, dispatch, pushHistory } = useInvoiceBuilder();
  const { template, viewport, selectedIds, showGrid, toolMode, gridSize } = state;
  const containerRef = useRef<HTMLDivElement>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [marquee, setMarquee] = useState<{ sx: number; sy: number; ex: number; ey: number } | null>(null);

  const pageW = template.page.width * MM_TO_PX;
  const pageH = template.page.height * MM_TO_PX;

  // Store latest viewport in ref so the native wheel handler can access it
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;

  const toCanvasCoords = useCallback((clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - viewport.x) / viewport.zoom,
      y: (clientY - rect.top - viewport.y) / viewport.zoom,
    };
  }, [viewport]);

  // ─── Global Keyboard Shortcuts ───────────────────────────────────────────
  // Keep a ref to latest state/dispatch so the handler never goes stale.
  const stateRef = useRef(state);
  stateRef.current = state;
  const dispatchRef = useRef(dispatch);
  dispatchRef.current = dispatch;
  const pushHistoryRef = useRef(pushHistory);
  pushHistoryRef.current = pushHistory;

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      // Don't steal shortcuts from inputs, textareas, or contentEditable elements
      const target = e.target as HTMLElement;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target.isContentEditable
      ) return;

      const { selectedIds, template, clipboard, previewMode } = stateRef.current;
      const d = dispatchRef.current;
      const ph = pushHistoryRef.current;
      const ctrl = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      // Exit preview with Escape
      if (e.key === 'Escape') {
        if (previewMode) { d({ type: 'SET_PREVIEW_MODE', payload: false }); return; }
        d({ type: 'SET_SELECTION', payload: [] });
        return;
      }

      // Undo / Redo
      if (ctrl && key === 'z' && !e.shiftKey) { e.preventDefault(); d({ type: 'UNDO' }); return; }
      if (ctrl && (key === 'y' || (key === 'z' && e.shiftKey))) { e.preventDefault(); d({ type: 'REDO' }); return; }

      // Save
      if (ctrl && key === 's') {
        e.preventDefault();
        // Trigger click on the save button (has consistent behavior incl. API call)
        (document.querySelector('[data-save-btn]') as HTMLButtonElement | null)?.click();
        return;
      }

      // Copy / Cut / Paste / Duplicate
      if (ctrl && key === 'c' && selectedIds.length) { e.preventDefault(); d({ type: 'COPY_ELEMENTS' }); return; }
      if (ctrl && key === 'x' && selectedIds.length) { e.preventDefault(); ph(); d({ type: 'CUT_ELEMENTS' }); return; }
      if (ctrl && key === 'v') { e.preventDefault(); ph(); d({ type: 'PASTE_ELEMENTS' }); return; }
      if (ctrl && key === 'd' && selectedIds.length) {
        e.preventDefault(); ph();
        d({ type: 'DUPLICATE_ELEMENTS', payload: selectedIds });
        return;
      }

      // Select All
      if (ctrl && key === 'a') {
        e.preventDefault();
        d({ type: 'SET_SELECTION', payload: template.elements.map(el => el.id) });
        return;
      }

      // Group / Ungroup
      if (ctrl && key === 'g' && !e.shiftKey && selectedIds.length >= 2) {
        e.preventDefault(); ph();
        d({ type: 'GROUP_ELEMENTS', payload: selectedIds });
        return;
      }
      if (ctrl && key === 'g' && e.shiftKey && selectedIds.length) {
        e.preventDefault(); ph();
        const sel = template.elements.filter(el => selectedIds.includes(el.id));
        const groupIds = new Set(sel.filter(el => el.groupId).map(el => el.groupId!));
        groupIds.forEach(gid => d({ type: 'UNGROUP_ELEMENTS', payload: gid }));
        return;
      }

      // Toggle Rulers
      if (ctrl && e.shiftKey && key === 'r') {
        e.preventDefault(); d({ type: 'TOGGLE_RULERS' }); return;
      }

      // Delete / Backspace
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length) {
        e.preventDefault(); ph();
        d({ type: 'DELETE_ELEMENTS', payload: selectedIds });
        return;
      }

      // Arrow key nudge (1px; 10px with Shift)
      if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key) && selectedIds.length) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp'   ? -step : e.key === 'ArrowDown'  ? step : 0;
        ph();
        d({ type: 'MOVE_ELEMENTS', payload: { ids: selectedIds, dx, dy } });
        return;
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []); // empty deps — reads always-fresh values via refs

  // Use native wheel event with { passive: false } to avoid the console warning
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      const vp = viewportRef.current;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const rect = el.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const delta = e.deltaY > 0 ? 0.9 : 1.1;
        const newZoom = Math.min(5, Math.max(0.1, vp.zoom * delta));
        const scale = newZoom / vp.zoom;
        dispatch({
          type: 'SET_VIEWPORT',
          payload: {
            zoom: newZoom,
            x: mx - (mx - vp.x) * scale,
            y: my - (my - vp.y) * scale,
          },
        });
      } else {
        dispatch({
          type: 'SET_VIEWPORT',
          payload: {
            x: vp.x - e.deltaX,
            y: vp.y - e.deltaY,
          },
        });
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [dispatch]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    // In pan mode, handle click anywhere (element clicks are stopped by CanvasElementRenderer via stopPropagation)
    // In all other modes, if an element was clicked its own handler fires first and calls stopPropagation,
    // so we only ever reach here for clicks on the canvas background or page div.
    if (toolMode === 'pan' || e.button === 1 || (e.button === 0 && e.altKey)) {
      setIsPanning(true);
      setPanStart({ x: e.clientX - viewport.x, y: e.clientY - viewport.y });
      return;
    }

    if (toolMode === 'select') {
      dispatch({ type: 'SET_SELECTION', payload: [] });
      const coords = toCanvasCoords(e.clientX, e.clientY);
      setMarquee({ sx: coords.x, sy: coords.y, ex: coords.x, ey: coords.y });
    }
  }, [toolMode, viewport, dispatch, toCanvasCoords]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (isPanning) {
      dispatch({
        type: 'SET_VIEWPORT',
        payload: { x: e.clientX - panStart.x, y: e.clientY - panStart.y },
      });
      return;
    }
    if (marquee) {
      const coords = toCanvasCoords(e.clientX, e.clientY);
      setMarquee(prev => prev ? { ...prev, ex: coords.x, ey: coords.y } : null);
    }
  }, [isPanning, panStart, marquee, dispatch, toCanvasCoords]);

  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
    if (marquee) {
      const minX = Math.min(marquee.sx, marquee.ex);
      const maxX = Math.max(marquee.sx, marquee.ex);
      const minY = Math.min(marquee.sy, marquee.ey);
      const maxY = Math.max(marquee.sy, marquee.ey);
      if (maxX - minX > 5 || maxY - minY > 5) {
        const ids = template.elements
          .filter(el => el.x < maxX && el.x + el.width > minX && el.y < maxY && el.y + el.height > minY)
          .map(el => el.id);
        dispatch({ type: 'SET_SELECTION', payload: ids });
      }
      setMarquee(null);
    }
  }, [marquee, template.elements, dispatch]);

  // Center page on mount and whenever page dimensions change
  useEffect(() => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const idealZoom = Math.min(1, (rect.width - 100) / pageW);
      dispatch({
        type: 'SET_VIEWPORT',
        payload: {
          x: (rect.width - pageW * idealZoom) / 2,
          y: 40,
          zoom: idealZoom,
        },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageW, pageH]);

  const sortedElements = [...template.elements].sort((a, b) => a.zIndex - b.zIndex);

  // Page background styles (color applies to main page element to map shadow)
  const pageBgStyle: React.CSSProperties = {
    backgroundColor: template.page.backgroundColor || '#ffffff'
  };

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-hidden bg-canvas-bg relative"
      style={{ cursor: isPanning || toolMode === 'pan' ? 'grab' : 'default' }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      <div
        style={{
          transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
          transformOrigin: '0 0',
          position: 'absolute',
          top: 0,
          left: 0,
        }}
      >
        {/* Page shadow */}
        <div
          className="tour-canvas-paper absolute bg-canvas-page"
          style={{
            width: pageW,
            height: pageH,
            boxShadow: '0 2px 20px rgba(0,0,0,0.1), 0 1px 4px rgba(0,0,0,0.06)',
            ...pageBgStyle,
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

          {/* Grid */}
          {showGrid && (() => {
            const gridPx = gridSize * MM_TO_PX;
            return (
              <svg className="absolute inset-0 pointer-events-none" width={pageW} height={pageH}>
                <defs>
                  <pattern id="grid" width={gridPx} height={gridPx} patternUnits="userSpaceOnUse">
                    <path d={`M ${gridPx} 0 L 0 0 0 ${gridPx}`} fill="none" stroke="var(--canvas-grid, #dde1e7)" strokeWidth="0.5" />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#grid)" stroke="var(--canvas-grid, #dde1e7)" strokeWidth="1" />
              </svg>
            );
          })()}

          {/* Elements */}
          {sortedElements.map(el => (
            <CanvasElementRenderer
              key={el.id}
              element={el}
              isSelected={selectedIds.includes(el.id)}
              onSelect={(id, multi) => {
                if (multi) {
                  dispatch({
                    type: 'SET_SELECTION',
                    payload: selectedIds.includes(id)
                      ? selectedIds.filter(s => s !== id)
                      : [...selectedIds, id],
                  });
                } else {
                  dispatch({ type: 'SET_SELECTION', payload: [id] });
                }
              }}
              onDragEnd={(id, x, y) => {
                pushHistory();
                dispatch({ type: 'UPDATE_ELEMENT', payload: { id, changes: { x, y } } });
              }}
              onResize={(id, w, h, x, y) => {
                pushHistory();
                dispatch({ type: 'UPDATE_ELEMENT', payload: { id, changes: { width: w, height: h, x, y } } });
              }}
              zoom={viewport.zoom}
            />
          ))}
        </div>
      </div>

      {/* Smart alignment guides */}
      <SmartGuides />

      {/* Rulers & guide lines overlay */}
      <Rulers />

      {/* Marquee selection */}
      {marquee && (
        <div
          className="absolute border border-canvas-selection bg-canvas-selection/10 pointer-events-none"
          style={{
            left: Math.min(marquee.sx, marquee.ex) * viewport.zoom + viewport.x,
            top: Math.min(marquee.sy, marquee.ey) * viewport.zoom + viewport.y,
            width: Math.abs(marquee.ex - marquee.sx) * viewport.zoom,
            height: Math.abs(marquee.ey - marquee.sy) * viewport.zoom,
          }}
        />
      )}

      {/* Zoom indicator */}
      <div className="absolute bottom-4 right-4 bg-builder-surface text-builder-surface-foreground px-3 py-1.5 rounded-md text-xs font-medium border border-builder-border shadow-sm" style={{ zIndex: 50 }}>
        {Math.round(viewport.zoom * 100)}%
      </div>
    </div>
  );
}
