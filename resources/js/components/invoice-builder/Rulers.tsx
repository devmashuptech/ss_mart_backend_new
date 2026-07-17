import React, { useCallback, useRef, useEffect, useState } from 'react';
import { useInvoiceBuilder } from '@/contexts/InvoiceBuilderContext';
import { MM_TO_PX } from '@/types/invoice-builder';
import type { GuideLine } from '@/types/invoice-builder';

const RULER_SIZE        = 25;
const RULER_BG          = '#e2e5e9';
const RULER_BORDER      = '#c1c7cd';
const RULER_TEXT        = '#495057';
const RULER_TICK        = '#6c757d';
const RULER_TICK_MINOR  = '#adb5bd';
const SELECTION_HIGHLIGHT = 'rgba(59, 130, 246, 0.2)';
const TRACKER_COLOR     = '#ef4444';
const GUIDE_COLOR       = '#06b6d4';
const GUIDE_HOVER_COLOR = '#0891b2';

function getLabelIncrement(zoom: number): number {
  const pxPer10mm = 10 * MM_TO_PX * zoom;
  if (pxPer10mm >= 100) return 5;
  if (pxPer10mm >= 50)  return 10;
  if (pxPer10mm >= 25)  return 20;
  if (pxPer10mm >= 12)  return 50;
  return 100;
}

export function Rulers() {
  const { state, dispatch } = useInvoiceBuilder();
  const { viewport, template, showRulers, guides, selectedIds } = state;
  const containerRef = useRef<HTMLDivElement>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null);
  const [hoveredGuide, setHoveredGuide] = useState<string | null>(null);

  // Track mouse position for the crosshair trackers on the rulers
  useEffect(() => {
    if (!showRulers) return;
    const onMove = (e: MouseEvent) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (x < 0 || x > rect.width || y < 0 || y > rect.height) {
        setMousePos(null);
      } else {
        setMousePos({ x, y });
      }
    };
    const onLeave = () => setMousePos(null);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseleave', onLeave);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseleave', onLeave);
    };
  }, [showRulers]);

  // ─── Create a NEW guide by dragging from the ruler strip ────────────────
  const handleRulerMouseDown = useCallback((axis: 'x' | 'y', e: React.MouseEvent) => {
    e.preventDefault();
    // BUG FIX 1: stop propagation so canvas does NOT start marquee selection
    e.stopPropagation();

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    // Snapshot viewport at drag start — stays stable for entire drag
    const vp = { ...viewport };

    const guideId = crypto.randomUUID();
    const initialPos = axis === 'x'
      ? (e.clientY - rect.top  - vp.y) / vp.zoom
      : (e.clientX - rect.left - vp.x) / vp.zoom;

    dispatch({ type: 'ADD_GUIDE', payload: { id: guideId, axis, position: initialPos } });

    const handleMove = (ev: MouseEvent) => {
      const newPos = axis === 'x'
        ? (ev.clientY - rect.top  - vp.y) / vp.zoom
        : (ev.clientX - rect.left - vp.x) / vp.zoom;
      dispatch({ type: 'UPDATE_GUIDE', payload: { id: guideId, position: newPos } });
    };

    const handleUp = (ev: MouseEvent) => {
      // If released back over the ruler strip → delete the guide
      if ((axis === 'x' && ev.clientY - rect.top  < RULER_SIZE) ||
          (axis === 'y' && ev.clientX - rect.left < RULER_SIZE)) {
        dispatch({ type: 'REMOVE_GUIDE', payload: guideId });
      }
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup',   handleUp);
    };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup',   handleUp);
  }, [viewport, dispatch]);

  // ─── Move an EXISTING placed guide ──────────────────────────────────────
  // BUG FIX 2: This handler was missing entirely — placed guides had no drag logic.
  const handleGuideMouseDown = useCallback((guide: GuideLine, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation(); // prevent canvas marquee selection

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    // Snapshot viewport at drag start
    const vp = { ...viewport };

    const handleMove = (ev: MouseEvent) => {
      const newPos = guide.axis === 'x'
        ? (ev.clientY - rect.top  - vp.y) / vp.zoom
        : (ev.clientX - rect.left - vp.x) / vp.zoom;
      dispatch({ type: 'UPDATE_GUIDE', payload: { id: guide.id, position: newPos } });
    };

    const handleUp = (ev: MouseEvent) => {
      // Drag guide back onto ruler → delete it
      if ((guide.axis === 'x' && ev.clientY - rect.top  < RULER_SIZE) ||
          (guide.axis === 'y' && ev.clientX - rect.left < RULER_SIZE)) {
        dispatch({ type: 'REMOVE_GUIDE', payload: guide.id });
      }
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup',   handleUp);
    };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup',   handleUp);
  }, [viewport, dispatch]);

  if (!showRulers) return null;

  const mmInc      = getLabelIncrement(viewport.zoom);
  const pxInc      = mmInc * MM_TO_PX;
  const containerW = containerRef.current?.clientWidth  || 2000;
  const containerH = containerRef.current?.clientHeight || 1200;

  // ── Selection highlight bounds ───────────────────────────────────────────
  const sel = template.elements.filter(el => selectedIds.includes(el.id));
  let selBounds: { minX: number; maxX: number; minY: number; maxY: number } | null = null;
  if (sel.length > 0) {
    selBounds = {
      minX: Math.min(...sel.map(el => el.x)),
      maxX: Math.max(...sel.map(el => el.x + el.width)),
      minY: Math.min(...sel.map(el => el.y)),
      maxY: Math.max(...sel.map(el => el.y + el.height)),
    };
  }

  // ── Tick marks ──────────────────────────────────────────────────────────
  const hStartPx = (RULER_SIZE - viewport.x) / viewport.zoom;
  const hEndPx   = hStartPx + (containerW - RULER_SIZE) / viewport.zoom;
  const hStartMm = Math.floor(hStartPx / pxInc) * mmInc;
  const hEndMm   = Math.ceil(hEndPx   / pxInc) * mmInc;

  const hMarks: React.ReactNode[] = [];
  for (let mm = hStartMm; mm <= hEndMm; mm += mmInc) {
    const screenX = mm * MM_TO_PX * viewport.zoom + viewport.x;
    const isMajor = mm % (mmInc * 2) === 0 || mmInc <= 10;
    const tickH   = isMajor ? 12 : 6;
    hMarks.push(
      <React.Fragment key={'h' + mm}>
        <line x1={screenX} y1={RULER_SIZE - tickH} x2={screenX} y2={RULER_SIZE}
              stroke={isMajor ? RULER_TICK : RULER_TICK_MINOR}
              strokeWidth={isMajor ? '1.5' : '0.75'} />
        {isMajor && (
          <text x={screenX + 3} y={12} fontSize="10" fontWeight="500"
                fontFamily="Inter, system-ui, sans-serif" fill={RULER_TEXT}
                style={{ userSelect: 'none' }}>
            {mm}
          </text>
        )}
      </React.Fragment>
    );
  }

  const vStartPx = (RULER_SIZE - viewport.y) / viewport.zoom;
  const vEndPx   = vStartPx + (containerH - RULER_SIZE) / viewport.zoom;
  const vStartMm = Math.floor(vStartPx / pxInc) * mmInc;
  const vEndMm   = Math.ceil(vEndPx   / pxInc) * mmInc;

  const vMarks: React.ReactNode[] = [];
  for (let mm = vStartMm; mm <= vEndMm; mm += mmInc) {
    const screenY = mm * MM_TO_PX * viewport.zoom + viewport.y;
    const isMajor = mm % (mmInc * 2) === 0 || mmInc <= 10;
    const tickW   = isMajor ? 12 : 6;
    vMarks.push(
      <React.Fragment key={'v' + mm}>
        <line x1={RULER_SIZE - tickW} y1={screenY} x2={RULER_SIZE} y2={screenY}
              stroke={isMajor ? RULER_TICK : RULER_TICK_MINOR}
              strokeWidth={isMajor ? '1.5' : '0.75'} />
        {isMajor && (
          <text x={RULER_SIZE / 2} y={screenY - 3} fontSize="10" fontWeight="500"
                fontFamily="Inter, system-ui, sans-serif" fill={RULER_TEXT}
                textAnchor="middle"
                transform={`rotate(-90, ${RULER_SIZE / 2}, ${screenY - 3})`}
                style={{ userSelect: 'none' }}>
            {mm}
          </text>
        )}
      </React.Fragment>
    );
  }

  // ── Selection highlight in screen coords ─────────────────────────────────
  const selHx = selBounds ? selBounds.minX * viewport.zoom + viewport.x : 0;
  const selHw = selBounds ? (selBounds.maxX - selBounds.minX) * viewport.zoom : 0;
  const selVy = selBounds ? selBounds.minY * viewport.zoom + viewport.y : 0;
  const selVh = selBounds ? (selBounds.maxY - selBounds.minY) * viewport.zoom : 0;

  return (
    <div ref={containerRef} className="absolute inset-0 pointer-events-none" style={{ zIndex: 100 }}>

      {/* ── SVG: ruler graphics (no pointer events on the SVG itself) ── */}
      <svg
        width={containerW} height={containerH}
        className="absolute top-0 left-0 pointer-events-none"
        style={{ overflow: 'hidden', zIndex: 100 }}
      >
        {/* Ruler backgrounds */}
        <rect x={RULER_SIZE} y={0} width={containerW - RULER_SIZE} height={RULER_SIZE} fill={RULER_BG} />
        <line x1={RULER_SIZE} y1={RULER_SIZE - 0.5} x2={containerW} y2={RULER_SIZE - 0.5} stroke={RULER_BORDER} strokeWidth="1" />

        <rect x={0} y={RULER_SIZE} width={RULER_SIZE} height={containerH - RULER_SIZE} fill={RULER_BG} />
        <line x1={RULER_SIZE - 0.5} y1={RULER_SIZE} x2={RULER_SIZE - 0.5} y2={containerH} stroke={RULER_BORDER} strokeWidth="1" />

        {/* Corner square */}
        <rect x={0} y={0} width={RULER_SIZE} height={RULER_SIZE} fill={RULER_BG} />
        <line x1={RULER_SIZE - 0.5} y1={0} x2={RULER_SIZE - 0.5} y2={RULER_SIZE} stroke={RULER_BORDER} strokeWidth="1" />
        <line x1={0} y1={RULER_SIZE - 0.5} x2={RULER_SIZE} y2={RULER_SIZE - 0.5} stroke={RULER_BORDER} strokeWidth="1" />

        {/* Selection highlights */}
        {selBounds && (
          <>
            <rect x={selHx} y={0}       width={selHw} height={RULER_SIZE} fill={SELECTION_HIGHLIGHT} />
            <rect x={0}     y={selVy}    width={RULER_SIZE} height={selVh} fill={SELECTION_HIGHLIGHT} />
          </>
        )}

        {/* Tick marks */}
        <clipPath id="hRulerClip"><rect x={RULER_SIZE} y={0} width={containerW} height={RULER_SIZE} /></clipPath>
        <g clipPath="url(#hRulerClip)">{hMarks}</g>

        <clipPath id="vRulerClip"><rect x={0} y={RULER_SIZE} width={RULER_SIZE} height={containerH} /></clipPath>
        <g clipPath="url(#vRulerClip)">{vMarks}</g>

        {/* Crosshair trackers */}
        {mousePos && (
          <>
            <line x1={mousePos.x} y1={0} x2={mousePos.x} y2={RULER_SIZE} stroke={TRACKER_COLOR} strokeWidth="1" />
            <line x1={0} y1={mousePos.y} x2={RULER_SIZE} y2={mousePos.y} stroke={TRACKER_COLOR} strokeWidth="1" />
          </>
        )}

        {/* Guide position labels */}
        {guides.map(guide => {
          const isHovered = hoveredGuide === guide.id;
          if (!isHovered) return null;
          const mm = Math.round(guide.position / MM_TO_PX);
          if (guide.axis === 'x') {
            const sy = guide.position * viewport.zoom + viewport.y;
            return (
              <text key={guide.id + '-lbl'} x={RULER_SIZE - 2} y={sy - 4}
                    fontSize="9" fill={GUIDE_HOVER_COLOR} textAnchor="end"
                    fontFamily="Inter, system-ui, sans-serif" style={{ userSelect: 'none' }}>
                {mm}mm
              </text>
            );
          } else {
            const sx = guide.position * viewport.zoom + viewport.x;
            return (
              <text key={guide.id + '-lbl'} x={sx + 4} y={RULER_SIZE - 4}
                    fontSize="9" fill={GUIDE_HOVER_COLOR}
                    fontFamily="Inter, system-ui, sans-serif" style={{ userSelect: 'none' }}>
                {mm}mm
              </text>
            );
          }
        })}
      </svg>

      {/* ── Invisible interactive ruler strips (pointer events ON) ─── */}
      {/* Horizontal ruler → creates horizontal (axis='x') guides */}
      <div
        className="absolute pointer-events-auto"
        style={{ top: 0, left: RULER_SIZE, right: 0, height: RULER_SIZE, cursor: 'row-resize' }}
        onMouseDown={(e) => handleRulerMouseDown('x', e)}
      />
      {/* Vertical ruler → creates vertical (axis='y') guides */}
      <div
        className="absolute pointer-events-auto"
        style={{ top: RULER_SIZE, left: 0, bottom: 0, width: RULER_SIZE, cursor: 'col-resize' }}
        onMouseDown={(e) => handleRulerMouseDown('y', e)}
      />

      {/* ── Guide lines (draggable + double-click to delete) ─────── */}
      {guides.map(guide => {
        const isHovered = hoveredGuide === guide.id;
        const color = isHovered ? GUIDE_HOVER_COLOR : GUIDE_COLOR;

        if (guide.axis === 'x') {
          const y = guide.position * viewport.zoom + viewport.y;
          return (
            <div
              key={guide.id}
              className="absolute pointer-events-auto"
              style={{
                top: y - 4,           // 4px above line center
                left: RULER_SIZE,
                right: 0,
                height: 8,            // 8px hit area for easy grabbing
                cursor: 'row-resize',
                zIndex: 99,
              }}
              onMouseEnter={() => setHoveredGuide(guide.id)}
              onMouseLeave={() => setHoveredGuide(null)}
              onMouseDown={(e) => handleGuideMouseDown(guide, e)}
              onDoubleClick={() => dispatch({ type: 'REMOVE_GUIDE', payload: guide.id })}
              title="Drag to move · Double-click to delete"
            >
              {/* Visual line (thin, centered in the 8px hit area) */}
              <div
                className="absolute inset-x-0 top-1/2 h-px -translate-y-px transition-colors"
                style={{ backgroundColor: color, boxShadow: isHovered ? `0 0 3px ${color}` : 'none' }}
              />
            </div>
          );
        } else {
          const x = guide.position * viewport.zoom + viewport.x;
          return (
            <div
              key={guide.id}
              className="absolute pointer-events-auto"
              style={{
                left: x - 4,          // 4px left of line center
                top: RULER_SIZE,
                bottom: 0,
                width: 8,             // 8px hit area
                cursor: 'col-resize',
                zIndex: 99,
              }}
              onMouseEnter={() => setHoveredGuide(guide.id)}
              onMouseLeave={() => setHoveredGuide(null)}
              onMouseDown={(e) => handleGuideMouseDown(guide, e)}
              onDoubleClick={() => dispatch({ type: 'REMOVE_GUIDE', payload: guide.id })}
              title="Drag to move · Double-click to delete"
            >
              <div
                className="absolute inset-y-0 left-1/2 w-px -translate-x-px transition-colors"
                style={{ backgroundColor: color, boxShadow: isHovered ? `0 0 3px ${color}` : 'none' }}
              />
            </div>
          );
        }
      })}
    </div>
  );
}
