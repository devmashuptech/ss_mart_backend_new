import React, { useRef, useState, useCallback, useEffect, useMemo } from 'react';
import { type CanvasElement, MM_TO_PX } from '@/types/invoice-builder';
import { useInvoiceBuilder } from '@/contexts/InvoiceBuilderContext';
import { resolveVariables } from '@/lib/variable-registry';
import { flattenInvoiceData, buildFilterString } from '@/types/invoice-builder';
import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import { RotateCw } from 'lucide-react';
import { RichTextToolbar } from './RichTextToolbar';

interface Props {
  element: CanvasElement;
  isSelected: boolean;
  zoom: number;
  onSelect: (id: string, multi: boolean) => void;
  onDragEnd: (id: string, x: number, y: number) => void;
  onResize: (id: string, w: number, h: number, x: number, y: number) => void;
}

export function CanvasElementRenderer({ element, isSelected, zoom, onSelect, onDragEnd, onResize }: Props) {
  const { state, dispatch, pushHistory, setEditingTextId, editingElRef } = useInvoiceBuilder();
  const elRef = useRef<HTMLDivElement>(null);
  const textEditRef = useRef<HTMLDivElement>(null); // ref to the contentEditable text div
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState<string | null>(null);
  const [isRotating, setIsRotating] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, elX: 0, elY: 0, elW: 0, elH: 0 });
  const [editingText, setEditingText] = useState(false);
  const lastEditingText = useRef(false); // Track previous editingText state
  const isPickingColor = useRef(false); // Hardware interrupt lock for mobile color pickers
  const resizeObserver = useRef<ResizeObserver | null>(null);
  const [tempPos, setTempPos] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  // Group synchronization physics: allow global dragState to shift this element accurately during multi-selection dragging by peer elements.
  const isBeingDraggedGroup = isSelected && state.dragState && state.dragState.elementId !== element.id && state.selectedIds.length > 1;

  let pos = tempPos ?? { x: element.x, y: element.y, w: element.width, h: element.height };
  if (isBeingDraggedGroup && state.dragState?.dx !== undefined && state.dragState?.dy !== undefined) {
      pos = {
          ...pos,
          x: element.x + state.dragState.dx,
          y: element.y + state.dragState.dy,
      };
  }

  // Data map for variable resolution
  const dataMap = state.previewMode ? flattenInvoiceData(state.sampleData) : null;

  const resolveText = (text: string) => {
    if (!text) return text;
    if (state.previewMode && dataMap) {
      return resolveVariables(text, dataMap);
    }
    return text;
  };

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (state.previewMode) return;
    e.stopPropagation();

    // If we're editing text, let the browser handle native text selection
    // (click-drag to select, cursor placement, etc.) — do NOT register drag listeners
    if (editingText) return;

    // If this element is already selected in a multi-selection, don't reset selection
    const alreadyInSelection = state.selectedIds.includes(element.id) && state.selectedIds.length > 1;
    if (!alreadyInSelection) {
      onSelect(element.id, e.shiftKey);
    }
    if (element.locked) return;

    // Capture current selected IDs at mousedown time
    const currentSelectedIds = alreadyInSelection ? [...state.selectedIds] : [element.id];
    const isGroupDrag = currentSelectedIds.length > 1;

    // Capture snap settings at drag start
    const snapOn = state.snapEnabled;
    const snapGrid = state.gridSize * MM_TO_PX;
    const snapVal = (v: number) => snapOn ? Math.round(v / snapGrid) * snapGrid : v;

    // ── Dead-zone approach: do NOT start drag visuals until user moves ≥ 3px ──
    const DEAD_ZONE = 3; // pixels (in screen space)
    let hasMoved = false;
    const startClientX = e.clientX;
    const startClientY = e.clientY;

    dragStart.current = {
      x: e.clientX / zoom,
      y: e.clientY / zoom,
      elX: element.x,
      elY: element.y,
      elW: element.width,
      elH: element.height,
    };

    const handleMove = (ev: MouseEvent) => {
      // Check dead-zone before starting any visual drag
      if (!hasMoved) {
        const screenDx = Math.abs(ev.clientX - startClientX);
        const screenDy = Math.abs(ev.clientY - startClientY);
        if (screenDx < DEAD_ZONE && screenDy < DEAD_ZONE) return;
        hasMoved = true;
        setIsDragging(true);
      }

      const dx = ev.clientX / zoom - dragStart.current.x;
      const dy = ev.clientY / zoom - dragStart.current.y;
      const newX = snapVal(dragStart.current.elX + dx);
      const newY = snapVal(dragStart.current.elY + dy);
      
      // Calculate strictly consistent mathematical deltas for group tracking.
      const visualDx = newX - dragStart.current.elX;
      const visualDy = newY - dragStart.current.elY;

      setTempPos({
        x: newX,
        y: newY,
        w: element.width,
        h: element.height,
      });
      dispatch({
        type: 'SET_DRAG_STATE',
        payload: { elementId: element.id, x: newX, y: newY, w: element.width, h: element.height, dx: visualDx, dy: visualDy },
      });
    };
    const cleanup = () => {
      setTempPos(null);
      setIsDragging(false);
      dispatch({ type: 'SET_DRAG_STATE', payload: null });
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
      window.removeEventListener('contextmenu', handleContextMenu);
    };
    const handleUp = (ev: MouseEvent) => {
      // Only commit a position change if the user actually dragged past the dead-zone
      if (hasMoved) {
        const dx = ev.clientX / zoom - dragStart.current.x;
        const dy = ev.clientY / zoom - dragStart.current.y;
        const finalX = snapVal(dragStart.current.elX + dx);
        const finalY = snapVal(dragStart.current.elY + dy);
        
        const visualDx = finalX - dragStart.current.elX;
        const visualDy = finalY - dragStart.current.elY;

        if (isGroupDrag) {
          pushHistory();
          // Send absolute translated deltas to bypass individual bounding drift
          dispatch({ type: 'MOVE_ELEMENTS', payload: { ids: currentSelectedIds, dx: visualDx, dy: visualDy } });
        } else {
          onDragEnd(element.id, finalX, finalY);
        }
      }
      // else: just a click — no position update at all
      cleanup();
    };
    // Cancel drag cleanly if right-click / context menu appears mid-drag
    const handleContextMenu = () => { cleanup(); };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    window.addEventListener('contextmenu', handleContextMenu);
  }, [element, onSelect, onDragEnd, zoom, state.previewMode, state.selectedIds, state.snapEnabled, state.gridSize, dispatch, editingText]);

  const handleResizeStart = useCallback((e: React.MouseEvent, handle: string) => {
    e.stopPropagation();
    e.preventDefault();
    setIsResizing(handle);
    dragStart.current = {
      x: e.clientX / zoom,
      y: e.clientY / zoom,
      elX: element.x,
      elY: element.y,
      elW: element.width,
      elH: element.height,
    };

    const snapOn = state.snapEnabled;
    const snapGrid = state.gridSize * MM_TO_PX;
    const snapVal = (v: number) => snapOn ? Math.round(v / snapGrid) * snapGrid : v;

    const posRef = { x: element.x, y: element.y, w: element.width, h: element.height };
    const handleMove2 = (ev: MouseEvent) => {
      const ddx = ev.clientX / zoom - dragStart.current.x;
      const ddy = ev.clientY / zoom - dragStart.current.y;
      let { elX: nx2, elY: ny2, elW: nw2, elH: nh2 } = dragStart.current;
      if (handle.includes('e')) nw2 += ddx;
      if (handle.includes('w')) { nw2 -= ddx; nx2 += ddx; }
      if (handle.includes('s')) nh2 += ddy;
      if (handle.includes('n')) { nh2 -= ddy; ny2 += ddy; }
      // Elements must be minimally sized, e.g. 5mm (5 * MM_TO_PX)
      const minSize = 5 * MM_TO_PX;
      nw2 = Math.max(minSize, snapVal(nw2));
      nh2 = Math.max(minSize, snapVal(nh2));
      // Only snap x/y when the handle actually moves that axis (w/n handles)
      if (handle.includes('w') || handle.includes('n')) {
        // Clamp position so element doesn't flip when hitting min size
        if (handle.includes('w')) nx2 = Math.min(snapVal(nx2), dragStart.current.elX + dragStart.current.elW - minSize);
        if (handle.includes('n')) ny2 = Math.min(snapVal(ny2), dragStart.current.elY + dragStart.current.elH - minSize);
      }
      posRef.x = nx2; posRef.y = ny2; posRef.w = nw2; posRef.h = nh2;
      setTempPos({ ...posRef });
    };
    const handleUp2 = () => {
      setIsResizing(null);
      setTempPos(null);
      onResize(element.id, posRef.w, posRef.h, posRef.x, posRef.y);
      window.removeEventListener('mousemove', handleMove2);
      window.removeEventListener('mouseup', handleUp2);
    };
    window.addEventListener('mousemove', handleMove2);
    window.addEventListener('mouseup', handleUp2);
  }, [element, onResize, zoom, state.snapEnabled, state.gridSize]);

  // Rotation handle
  const handleRotateStart = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setIsRotating(true);
    pushHistory(); // Enable undo for rotation

    const centerX = element.x + element.width / 2;
    const centerY = element.y + element.height / 2;

    const rect = elRef.current?.closest('.bg-canvas-bg')?.getBoundingClientRect();
    if (!rect) return;

    const viewportX = state.viewport.x;
    const viewportY = state.viewport.y;

    const handleMove = (ev: MouseEvent) => {
      const mouseX = (ev.clientX - rect.left - viewportX) / zoom;
      const mouseY = (ev.clientY - rect.top - viewportY) / zoom;
      const angle = Math.atan2(mouseY - centerY, mouseX - centerX) * (180 / Math.PI) + 90;
      // Snap to 15-degree increments when Shift held
      const snapped = ev.shiftKey ? Math.round(angle / 15) * 15 : Math.round(angle);
      dispatch({
        type: 'UPDATE_ELEMENT',
        payload: { id: element.id, changes: { rotation: snapped } },
      });
    };

    const handleUp = () => {
      setIsRotating(false);
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
  }, [element, zoom, state.viewport, dispatch, pushHistory]);

  // Barcode renderer
  const barcodeRef = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (element.type === 'barcode' && element.barcodeConfig && barcodeRef.current) {
      try {
        const val = resolveText(element.barcodeConfig.value) || 'SAMPLE';
        JsBarcode(barcodeRef.current, val, {
          format: element.barcodeConfig.format,
          displayValue: element.barcodeConfig.displayValue,
          height: element.barcodeConfig.height || 50,
          width: element.barcodeConfig.lineWidth || 2,
          margin: 10,
          fontSize: 12,
        });
      } catch (_) {
        // Invalid barcode value for this specific format (e.g., feeding '{{order}}' into strict CODE39).
        // Gracefully fallback to rendering a safe generic Code128 placeholder so the canvas element doesn't disappear visually.
        try {
          JsBarcode(barcodeRef.current, 'TEMPLATE PREVIEW', {
            format: 'CODE128',
            displayValue: true,
            height: element.barcodeConfig?.height || 50,
            width: element.barcodeConfig?.lineWidth || 2,
            margin: 10,
            fontSize: 10,
            lineColor: '#94a3b8' // Subtle slate color to denote placeholder state
          });
        } catch (e) {}
      }
    }
  }, [element, state.previewMode, state.sampleData]);

  // QR code renderer
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  useEffect(() => {
    if (element.type === 'qrcode' && element.qrCodeConfig) {
      const val = resolveText(element.qrCodeConfig.value) || 'SAMPLE';
      QRCode.toDataURL(val, {
        width: 256,
        color: {
          dark: element.qrCodeConfig.darkColor || '#000000',
          light: element.qrCodeConfig.lightColor || '#ffffff',
        },
        margin: 1,
      }).then(url => setQrDataUrl(url)).catch(() => setQrDataUrl(''));
    }
  }, [element, state.previewMode, state.sampleData]);

  // Build CSS filter for images
  const imageFilterStr = element.type === 'image' ? buildFilterString((element.style || {}).filters) : '';

  const getBorderStyles = (style: any = {}) => {
    const width = style.borderWidth || 0;
    const color = style.borderColor || '#94a3b8';
    const bStyle = style.borderStyle || 'solid';
    const sides = style.borderSides || { top: true, right: true, bottom: true, left: true };
    
    if (width === 0) return {};
    
    return {
      borderTop: sides.top ? `${width}px ${bStyle} ${color}` : 'none',
      borderRight: sides.right ? `${width}px ${bStyle} ${color}` : 'none',
      borderBottom: sides.bottom ? `${width}px ${bStyle} ${color}` : 'none',
      borderLeft: sides.left ? `${width}px ${bStyle} ${color}` : 'none',
    };
  };

  const renderContent = () => {
    switch (element.type) {
      case 'text': {
        // Content is stored as HTML to support inline rich-text formatting.
        // In edit mode: render raw HTML so the user edits the actual markup.
        // In preview/display mode: resolve variables inside the HTML, then render.
        const displayHtml = useMemo(() => resolveText(element.content || ''), [element.content, state.previewMode, state.sampleData]);
        
        // Manual DOM updates are used instead of dangerouslySetInnerHTML 
        // to prevent React from trampling the user's un-saved text during re-renders (e.g., hover state/style changes).
        useEffect(() => {
          if (!textEditRef.current) return;

          // When actively editing, NEVER overwrite the DOM with element.content,
          // because element.content is stale until they blur. Overwriting it would erase their typing.
          // Only update if we just entered editing mode, or if we're not editing.
          if (editingText && !lastEditingText.current) {
            // Just entered editing mode, hydrate with raw content
            textEditRef.current.innerHTML = element.content || '';
          } else if (!editingText) {
            // Not editing, keep it synced with any parent state (variables, logic, etc)
            textEditRef.current.innerHTML = displayHtml || '<span class="text-muted-foreground/50 italic text-xs pointer-events-none">Double-click to edit</span>';
          }
          lastEditingText.current = editingText;

          // Connect ResizeObserver to auto-scale height when text reflows/wraps natively
          if (!resizeObserver.current && element.type === 'text') {
            resizeObserver.current = new ResizeObserver((entries) => {
              if (state.previewMode) return;
              for (let entry of entries) {
                const scrollHeight = entry.target.scrollHeight;
                // Auto scale up if text spills out of bounding height organically
                if (scrollHeight > element.height && !tempPos && !isResizing && !isDragging) {
                  dispatch({
                    type: 'UPDATE_ELEMENT',
                    payload: { id: element.id, changes: { height: scrollHeight } }
                  });
                }
              }
            });
          }
          if (textEditRef.current && resizeObserver.current) {
            resizeObserver.current.observe(textEditRef.current);
          }
          return () => resizeObserver.current?.disconnect();

        }, [editingText, element.content, displayHtml, element.height, state.previewMode, tempPos, isResizing, isDragging]);

        return (
          <>
            {/* Floating rich-text toolbar — only visible when text is selected */}
            {editingText && (
              <RichTextToolbar 
                editingEl={textEditRef.current} 
                onColorPickerToggle={(isOpen) => { isPickingColor.current = isOpen; }}
                onFormat={() => {
                   pushHistory();
                   if (textEditRef.current) {
                      dispatch({
                        type: 'UPDATE_ELEMENT',
                        payload: { id: element.id, changes: { content: textEditRef.current.innerHTML } }
                      });
                   }
                }}
              />
            )}

            <div
              ref={textEditRef}
              className="w-full h-full outline-none rich-text overflow-visible"
              contentEditable={editingText && !state.previewMode}
              suppressContentEditableWarning
              onDoubleClick={(e) => {
                if (!state.previewMode) {
                  e.stopPropagation();
                  setEditingText(true);
                  setEditingTextId(element.id);
                  editingElRef.current = textEditRef.current;
                  // Allow React to update state, then place cursor AT THE END of the text
                  setTimeout(() => {
                    const el = textEditRef.current;
                    if (!el) return;
                    el.focus();
                    if (typeof window.getSelection !== 'undefined' && typeof document.createRange !== 'undefined') {
                      const range = document.createRange();
                      range.selectNodeContents(el);
                      range.collapse(false); // false = collapse to end
                      const sel = window.getSelection();
                      sel?.removeAllRanges();
                      sel?.addRange(range);
                    }
                  }, 0);
                }
              }}
              onBlur={(e) => {
                // Do not close if focus moved into the OS floating color picker or the internal toolbar
                if (isPickingColor.current) return;
                
                const related = e.relatedTarget as Element | null;
                if (related && (
                  related.closest('.rich-text-toolbar') ||
                  related.closest('.properties-panel') ||
                  related.closest('[data-radix-popper-content-wrapper]') ||
                  related.closest('[role="listbox"]') ||
                  related.closest('[role="combobox"]') ||
                  related.closest('[role="dialog"]')
                )) {
                  return;
                }
                
                setEditingText(false);
                setEditingTextId(null);
                editingElRef.current = null;
                const newHtml = e.currentTarget.innerHTML;
                // Treat empty paragraph as empty string
                const cleaned = newHtml === '<br>' ? '' : newHtml;
                
                if (cleaned !== element.content) {
                  pushHistory();
                  dispatch({
                    type: 'UPDATE_ELEMENT',
                    payload: { id: element.id, changes: { content: cleaned } }
                  });
                }
              }}
              onKeyDown={(e) => {
                // Escape exits editing mode
                if (e.key === 'Escape') {
                  e.preventDefault();
                  textEditRef.current?.blur();
                  return;
                }

                const ctrl = e.ctrlKey || e.metaKey;
                const shift = e.shiftKey;
                const key = e.key.toLowerCase();

                // Native Undo / Redo fallback bridge
                if (ctrl && !shift && key === 'z') {
                  e.preventDefault();
                  e.stopPropagation();
                  
                  const prevHtml = textEditRef.current?.innerHTML;
                  document.execCommand('undo', false);
                  
                  // If native undo did nothing (stack was wiped by a React re-render/toolbar action), 
                  // fallback to global Canvas undo and exit editing session.
                  if (textEditRef.current?.innerHTML === prevHtml) {
                    textEditRef.current?.blur();
                    dispatch({ type: 'UNDO' });
                  }
                  return;
                }

                if (ctrl && (key === 'y' || (shift && key === 'z'))) {
                  e.preventDefault();
                  e.stopPropagation();
                  
                  const prevHtml = textEditRef.current?.innerHTML;
                  document.execCommand('redo', false);
                  
                  if (textEditRef.current?.innerHTML === prevHtml) {
                    textEditRef.current?.blur();
                    dispatch({ type: 'REDO' });
                  }
                  return;
                }

                // Explicitly handle Rich Text formatting shortcuts
                let command = '';
                
                if (ctrl && !shift) {
                  if (key === 'b') command = 'bold';
                  if (key === 'i') command = 'italic';
                  if (key === 'u') command = 'underline';
                }
                
                if (ctrl && shift) {
                  if (key === 'x' || key === 's') command = 'strikeThrough';
                  if (key === 'l') command = 'justifyLeft';
                  if (key === 'e') command = 'justifyCenter';
                  if (key === 'r') command = 'justifyRight';
                  if (key === 'j') command = 'justifyFull';
                  if (key === '7') command = 'insertOrderedList';
                  if (key === '8') command = 'insertUnorderedList';
                }

                if (command) {
                  e.preventDefault(); // Prevents browser from e.g. popping print dialog or refreshing on Ctrl+R
                  document.execCommand(command, false);
                  // We intentionally DO NOT dispatch to React here. It will be dispatched on blur.
                  // dispatching here destroys the local text node tree and ruins selection/cursor mid-keystroke.
                  e.stopPropagation();
                  return;
                }

                // While editing text, stop ALL other key events from reaching the global canvas handler
                // (prevents Delete from removing element, arrows from nudging, etc.)
                // But allow browser native Undo/Redo/Copy/Paste to pass cleanly within contentEditable.
                e.stopPropagation();
              }}
              style={{
                fontFamily: (element.style || {}).fontFamily || 'Inter, sans-serif',
                fontSize:   (element.style || {}).fontSize || 14,
                fontWeight: (element.style || {}).fontWeight || 400,
                fontStyle:  (element.style || {}).fontStyle || 'normal',
                color:      (element.style || {}).color || '#1a1a1a',
                textAlign:  ((element.style || {}).textAlign as any) || 'left',
                lineHeight: (element.style || {}).lineHeight || 1.5,
                letterSpacing: (element.style || {}).letterSpacing || 0,
                textDecoration: (element.style || {}).textDecoration || 'none',
                cursor: editingText ? 'text' : (state.previewMode ? 'default' : 'move'),
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                ...getBorderStyles(element.style),
              }}
            />
          </>
        );
      }

      case 'shape':
        if (element.shapeKind === 'ellipse') {
          return (
            <div
              className="w-full h-full"
              style={{
                borderRadius: '50%',
                backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0',
                borderStyle: (element.style || {}).borderStyle || 'solid',
                borderWidth: (element.style || {}).borderWidth ? `${(element.style || {}).borderWidth}px` : 0,
                borderColor: (element.style || {}).borderColor || '#94a3b8',
              }}
            />
          );
        }
        if (element.shapeKind === 'triangle') {
          return (
            <div
              className="w-full h-full"
              style={{
                clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)',
                backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0',
              }}
            />
          );
        }
        if (element.shapeKind === 'hexagon') {
          return (
            <div
              className="w-full h-full"
              style={{
                clipPath: 'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)',
                backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0',
              }}
            />
          );
        }
        if (element.shapeKind === 'star') {
          return (
            <div
              className="w-full h-full"
              style={{
                clipPath: 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)',
                backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0',
              }}
            />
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
        if (element.shapeKind === 'pentagon') {
          return (
            <div
              className="w-full h-full"
              style={{ clipPath: 'polygon(50% 0%, 100% 38%, 81% 100%, 19% 100%, 0% 38%)', backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0' }}
            />
          );
        }
        if (element.shapeKind === 'octagon') {
          return (
            <div
              className="w-full h-full"
              style={{ clipPath: 'polygon(30% 0%, 70% 0%, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0% 70%, 0% 30%)', backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0' }}
            />
          );
        }
        if (element.shapeKind === 'cross') {
          return (
            <div
              className="w-full h-full"
              style={{ clipPath: 'polygon(33.3% 0%, 66.6% 0%, 66.6% 33.3%, 100% 33.3%, 100% 66.6%, 66.6% 66.6%, 66.6% 100%, 33.3% 100%, 33.3% 66.6%, 0% 66.6%, 0% 33.3%, 33.3% 33.3%)', backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0' }}
            />
          );
        }
        if (element.shapeKind === 'diamond') {
          return (
            <div
              className="w-full h-full"
              style={{ clipPath: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)', backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0' }}
            />
          );
        }
        if (element.shapeKind === 'parallelogram') {
          return (
            <div
              className="w-full h-full"
              style={{ clipPath: 'polygon(25% 0%, 100% 0%, 75% 100%, 0% 100%)', backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0' }}
            />
          );
        }
        if (element.shapeKind === 'arrow-right') {
          return (
            <div
              className="w-full h-full"
              style={{ clipPath: 'polygon(0% 25%, 60% 25%, 60% 0%, 100% 50%, 60% 100%, 60% 75%, 0% 75%)', backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0' }}
            />
          );
        }
        if (element.shapeKind === 'arrow-left') {
          return (
            <div
              className="w-full h-full"
              style={{ clipPath: 'polygon(40% 0%, 40% 25%, 100% 25%, 100% 75%, 40% 75%, 40% 100%, 0% 50%)', backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0' }}
            />
          );
        }
        if (element.shapeKind === 'arrow-up') {
          return (
            <div
              className="w-full h-full"
              style={{ clipPath: 'polygon(50% 0%, 100% 40%, 75% 40%, 75% 100%, 25% 100%, 25% 40%, 0% 40%)', backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0' }}
            />
          );
        }
        if (element.shapeKind === 'arrow-down') {
          return (
            <div
              className="w-full h-full"
              style={{ clipPath: 'polygon(25% 0%, 75% 0%, 75% 60%, 100% 60%, 50% 100%, 0% 60%, 25% 60%)', backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0' }}
            />
          );
        }
        if (element.shapeKind === 'callout') {
          return (
            <div
              className="w-full h-full"
              style={{ clipPath: 'polygon(0% 0%, 100% 0%, 100% 75%, 50% 75%, 25% 100%, 25% 75%, 0% 75%)', backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0' }}
            />
          );
        }
        if (element.shapeKind === 'right-triangle') {
          return <div className="w-full h-full" style={{ clipPath: 'polygon(0% 0%, 100% 100%, 0% 100%)', backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0' }} />;
        }
        if (element.shapeKind === 'trapezoid') {
          return <div className="w-full h-full" style={{ clipPath: 'polygon(20% 0%, 80% 0%, 100% 100%, 0% 100%)', backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0' }} />;
        }
        if (element.shapeKind === 'arrow-up-down') {
          return <div className="w-full h-full" style={{ clipPath: 'polygon(50% 0%, 100% 25%, 65% 25%, 65% 75%, 100% 75%, 50% 100%, 0% 75%, 35% 75%, 35% 25%, 0% 25%)', backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0' }} />;
        }
        if (element.shapeKind === 'arrow-left-right') {
          return <div className="w-full h-full" style={{ clipPath: 'polygon(100% 50%, 75% 100%, 75% 65%, 25% 65%, 25% 100%, 0% 50%, 25% 0%, 25% 35%, 75% 35%, 75% 0%)', backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0' }} />;
        }
        if (element.shapeKind === 'arrow-quad') {
          return <div className="w-full h-full" style={{ clipPath: 'polygon(50% 0%, 65% 15%, 55% 15%, 55% 45%, 85% 45%, 85% 35%, 100% 50%, 85% 65%, 85% 55%, 55% 55%, 55% 85%, 65% 85%, 50% 100%, 35% 85%, 45% 85%, 45% 55%, 15% 55%, 15% 65%, 0% 50%, 15% 35%, 15% 45%, 45% 45%, 45% 15%, 35% 15%)', backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0' }} />;
        }
        if (element.shapeKind === 'chevron') {
          return <div className="w-full h-full" style={{ clipPath: 'polygon(75% 50%, 0% 100%, 25% 100%, 100% 50%, 25% 0%, 0% 0%)', backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0' }} />;
        }
        if (element.shapeKind === 'ribbon') {
          return <div className="w-full h-full" style={{ clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 50% 75%, 0% 100%)', backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0' }} />;
        }
        if (element.shapeKind === 'frame') {
          return <div className="w-full h-full" style={{ clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%, 20% 20%, 20% 80%, 80% 80%, 80% 20%, 20% 20%)', backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0' }} />;
        }
        
        // Complex shapes using SVGs to properly draw continuous curves
        if (['heart', 'moon', 'zap', 'shield', 'cloud', 'cylinder'].includes(element.shapeKind || '')) {
           const bg = (element.style || {}).backgroundColor || '#e2e8f0';
           let d = '';
           if (element.shapeKind === 'heart') d = 'M 50 88 C 50 88 15 55 15 30 C 15 15 35 15 50 30 C 65 15 85 15 85 30 C 85 55 50 88 50 88 Z';
           if (element.shapeKind === 'moon') d = 'M 50 0 A 50 50 0 1 0 100 50 A 40 40 0 1 1 50 0 Z';
           if (element.shapeKind === 'zap') d = 'M 50 0 L 10 60 L 50 60 L 40 100 L 90 40 L 50 40 Z';
           if (element.shapeKind === 'shield') d = 'M 10 10 L 90 10 L 90 40 C 90 70 50 90 50 90 C 50 90 10 70 10 40 Z';
           if (element.shapeKind === 'cloud') d = 'M 30 80 A 20 20 0 0 1 30 40 C 30 20 60 20 70 40 A 25 25 0 0 1 70 80 Z';
           if (element.shapeKind === 'cylinder') d = 'M 10 20 A 40 10 0 0 1 90 20 L 90 80 A 40 10 0 0 1 10 80 Z';
           
           return (
             <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
               <path d={d} fill={bg} />
             </svg>
           );
        }

        if (element.shapeKind === 'sun' || element.shapeKind === 'smile') {
           const bg = (element.style || {}).backgroundColor || '#fbbf24';
           if (element.shapeKind === 'sun') {
             return (
               <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                 <circle cx="50" cy="50" r="25" fill={bg} />
                 <path d="M50 10L50 20M50 80L50 90M10 50L20 50M80 50L90 50M22 22L29 29M71 71L78 78M22 78L29 71M71 22L78 29" stroke={bg} strokeWidth="8" strokeLinecap="round"/>
               </svg>
             );
           }
           if (element.shapeKind === 'smile') {
             return (
               <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                 <circle cx="50" cy="50" r="45" fill={bg} />
                 <circle cx="35" cy="40" r="7" fill="rgba(0,0,0,0.6)" />
                 <circle cx="65" cy="40" r="7" fill="rgba(0,0,0,0.6)" />
                 <path d="M 30 65 Q 50 85 70 65" stroke="rgba(0,0,0,0.6)" strokeWidth="6" strokeLinecap="round" fill="none" />
               </svg>
             );
           }
        }

        return (
          <div
            className="w-full h-full"
            style={{
              backgroundColor: (element.style || {}).backgroundColor || '#e2e8f0',
              borderRadius: (element.style || {}).borderRadius || 0,
              ...getBorderStyles(element.style)
            }}
          />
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

        // Build single line style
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

        const lineEl = buildLineStyle();

        // Double line
        if (isDouble) {
          return (
            <div className="w-full h-full flex items-center">
              {hasArrowStart && (
                <svg width={arrowW} height={arrowH} viewBox={`0 0 ${arrowW} ${arrowH}`} style={{ flexShrink: 0 }}>
                  <polygon points={`${arrowW},0 0,${arrowH / 2} ${arrowW},${arrowH}`} fill={bColor} />
                </svg>
              )}
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: `${doubleGap}px` }}>
                <div style={{ ...lineEl, width: '100%' }} />
                <div style={{ ...lineEl, width: '100%' }} />
              </div>
              {hasArrowEnd && (
                <svg width={arrowW} height={arrowH} viewBox={`0 0 ${arrowW} ${arrowH}`} style={{ flexShrink: 0 }}>
                  <polygon points={`0,0 ${arrowW},${arrowH / 2} 0,${arrowH}`} fill={gradEnd || bColor} />
                </svg>
              )}
            </div>
          );
        }

        // Single line (solid, dashed, dotted)
        return (
          <div className="w-full h-full flex items-center">
            {hasArrowStart && (
              <svg width={arrowW} height={arrowH} viewBox={`0 0 ${arrowW} ${arrowH}`} style={{ flexShrink: 0 }}>
                <polygon points={`${arrowW},0 0,${arrowH / 2} ${arrowW},${arrowH}`} fill={bColor} />
              </svg>
            )}
            <div style={{ ...lineEl, flex: 1 }} />
            {hasArrowEnd && (
              <svg width={arrowW} height={arrowH} viewBox={`0 0 ${arrowW} ${arrowH}`} style={{ flexShrink: 0 }}>
                <polygon points={`0,0 ${arrowW},${arrowH / 2} 0,${arrowH}`} fill={gradEnd || bColor} />
              </svg>
            )}
          </div>
        );
      }

      case 'image':
        return element.src ? (
          <img
            src={element.src}
            alt=""
            className="w-full h-full object-contain"
            draggable={false}
            style={{ filter: imageFilterStr || undefined }}
          />
        ) : (
          <div className="w-full h-full bg-muted flex items-center justify-center text-muted-foreground text-xs rounded border-2 border-dashed border-muted-foreground/30">
            <span>Click to upload</span>
          </div>
        );

      case 'table': {
        const totalStaticWidth = (element.columns || []).reduce((sum, col) => sum + (col.width || 100), 0) || 100;
        return (
          <table className="w-full h-full border-collapse table-fixed text-xs break-words" style={{ fontSize: (element.style || {}).fontSize || 11 }}>
            <thead>
              <tr>
                {(element.columns || []).map(col => (
                  <th
                    key={col.id}
                    className="border border-border px-2 py-1 text-left font-semibold bg-muted/50"
                    style={{ width: `${((col.width || 100) / totalStaticWidth) * 100}%` }}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(element.rows || []).map(row => (
                <tr key={row.id}>
                  {(element.columns || []).map(col => (
                    <td key={col.id} className="border border-border px-2 py-1">
                      {row.cells[col.id] || ''}
                    </td>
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
        const items = state.sampleData.items;

        const v = config.variant || 'standard';
        let thClass = "border border-border px-2 py-1.5 font-semibold bg-muted/50";
        let tdClass = "border border-border px-2 py-1";
        let tableClass = "w-full border-collapse table-fixed break-words";
        let totalLblClass = "border border-border px-2 py-1.5 text-right font-bold";
        let totalValClass = "border border-border px-2 py-1.5 text-right";

        if (v === 'minimal') {
          thClass = "border-y-2 border-border px-2 py-2 font-semibold bg-transparent text-muted-foreground";
          tdClass = "border-b border-border/50 px-2 py-1.5";
          totalLblClass = "border-y-2 border-border px-2 py-2 text-right font-bold text-muted-foreground";
          totalValClass = "border-y-2 border-border px-2 py-2 text-right";
        } else if (v === 'thermal') {
          thClass = "border-y border-dashed border-foreground px-0 py-1 font-semibold bg-transparent text-foreground uppercase text-[10px]";
          tdClass = "px-0 py-0.5 border-none";
          totalLblClass = "border-t border-dashed border-foreground px-0 py-1.5 text-right font-bold";
          totalValClass = "border-t border-dashed border-foreground px-0 py-1.5 text-right";
        }

        const totalDynamicWidth = config.columns.reduce((sum, col) => sum + (col.width || 100), 0) + (config.showSerialNumbers ? 40 : 0);

        return (
          <table
            className={tableClass}
            style={{
              fontSize: (element.style || {}).fontSize || 11,
              color: (element.style || {}).color || '#1a1a1a',
              fontFamily: (element.style || {}).fontFamily || 'Inter, sans-serif',
            }}
          >
            {config.showHeader && (
              <thead>
                <tr>
                  {config.showSerialNumbers && (
                    <th className={thClass} style={{ width: `${(40 / totalDynamicWidth) * 100}%`, textAlign: 'center', ...(config.headerStyle || {}) }}>
                      S.No.
                    </th>
                  )}
                  {config.columns.map(col => (
                    <th
                      key={col.id}
                      className={thClass}
                      style={{ 
                        width: `${((col.width || 100) / totalDynamicWidth) * 100}%`, 
                        textAlign: col.align || 'left',
                        ...(config.headerStyle || {})
                      }}
                    >
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {items.map((item, rowIdx) => (
                <tr key={rowIdx} style={config.rowStyle || {}}>
                  {config.showSerialNumbers && (
                    <td className={tdClass} style={{ textAlign: 'center' }}>
                      {rowIdx + 1}
                    </td>
                  )}
                  {config.columns.map(col => (
                    <td
                      key={col.id}
                      className={tdClass}
                      style={{ textAlign: col.align || 'left' }}
                    >
                      {(item as Record<string, string>)[col.field] ?? ''}
                    </td>
                  ))}
                </tr>
              ))}
              {config.showTotalsRow && (
                <tr className="font-bold">
                  <td
                    className={totalLblClass}
                    colSpan={Math.max(1, config.columns.length - 1 + (config.showSerialNumbers ? 1 : 0))}
                  >
                    Total :
                  </td>
                  <td className={totalValClass}>
                    {state.sampleData.total_amount}
                  </td>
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
        return qrDataUrl ? (
          <img src={qrDataUrl} alt="QR Code" className="w-full h-full object-contain" draggable={false} />
        ) : (
          <div className="w-full h-full bg-muted flex items-center justify-center text-muted-foreground text-xs">
            QR Code
          </div>
        );

      default:
        return null;
    }
  };

  const handles = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  const handleCursors: Record<string, string> = {
    nw: 'nw-resize', n: 'n-resize', ne: 'ne-resize', e: 'e-resize',
    se: 'se-resize', s: 's-resize', sw: 'sw-resize', w: 'w-resize',
  };
  const handlePositions: Record<string, React.CSSProperties> = {
    nw: { top: -4, left: -4 },
    n: { top: -4, left: '50%', transform: 'translateX(-50%)' },
    ne: { top: -4, right: -4 },
    e: { top: '50%', right: -4, transform: 'translateY(-50%)' },
    se: { bottom: -4, right: -4 },
    s: { bottom: -4, left: '50%', transform: 'translateX(-50%)' },
    sw: { bottom: -4, left: -4 },
    w: { top: '50%', left: -4, transform: 'translateY(-50%)' },
  };

  // Group indicator
  const showGroupBadge = isSelected && element.groupId && !state.previewMode;

  return (
    <div
      ref={elRef}
      className="absolute group"
      style={{
        left: pos.x,
        top: pos.y,
        width: pos.w,
        height: pos.h,
        boxSizing: 'border-box',
        transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
        opacity: (element.style || {}).opacity ?? 1,
        zIndex: element.zIndex,
        cursor: state.previewMode ? 'default' : (element.locked ? 'default' : (isDragging ? 'grabbing' : 'move')),
        userSelect: state.previewMode ? 'text' : (editingText ? 'text' : 'none'),
        WebkitUserSelect: state.previewMode ? 'text' : (editingText ? 'text' : 'none'),
        outline: isSelected && !state.previewMode ? '2px solid hsl(var(--canvas-selection))' : '2px solid transparent',
        outlineOffset: 1,
        display: element.visible === false ? 'none' : undefined,
      }}
      onMouseDown={handleMouseDown}
    >
      {renderContent()}

      {/* Group indicator badge */}
      {showGroupBadge && (
        <div className="absolute -top-5 left-0 bg-indigo-500 text-white text-[8px] px-1.5 py-0.5 rounded-sm font-medium">
          Group
        </div>
      )}

      {/* Resize handles */}
      {isSelected && !element.locked && !state.previewMode && (
        <>
          {handles.map(h => (
            <div
              key={h}
              className="absolute w-2 h-2 bg-canvas-handle border-2 rounded-sm"
              style={{
                ...handlePositions[h],
                cursor: handleCursors[h],
                borderColor: 'hsl(var(--canvas-selection))',
                zIndex: 9999,
              }}
              onMouseDown={(e) => handleResizeStart(e, h)}
            />
          ))}

          {/* Rotation handle */}
          <div
            className="absolute flex items-center justify-center cursor-grab"
            style={{
              top: -28,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 9999,
            }}
            onMouseDown={handleRotateStart}
            title="Drag to rotate (Shift for 15° snap)"
          >
            <div className="w-px h-3 bg-canvas-selection" style={{ backgroundColor: 'hsl(var(--canvas-selection))' }} />
            <div
              className="absolute -top-1 w-4 h-4 rounded-full border-2 flex items-center justify-center bg-canvas-handle"
              style={{ borderColor: 'hsl(var(--canvas-selection))' }}
            >
              <RotateCw size={8} className="text-canvas-selection" style={{ color: 'hsl(var(--canvas-selection))' }} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
