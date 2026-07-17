import React, { useMemo } from 'react';
import { useInvoiceBuilder } from '@/contexts/InvoiceBuilderContext';

interface SnapLine {
  axis: 'x' | 'y';
  position: number;
}

export function SmartGuides() {
  const { state } = useInvoiceBuilder();
  const { template, selectedIds, dragState, viewport } = state;

  const snapLines = useMemo<SnapLine[]>(() => {
    if (!dragState || selectedIds.length === 0) return [];

    const THRESHOLD = 5;
    const nonSelected = template.elements.filter(el => !selectedIds.includes(el.id));
    if (nonSelected.length === 0) return [];

    // Current dragging element bounds
    const dx = dragState.x;
    const dy = dragState.y;
    const dw = dragState.w;
    const dh = dragState.h;

    const dragEdges = {
      left: dx,
      centerX: dx + dw / 2,
      right: dx + dw,
      top: dy,
      centerY: dy + dh / 2,
      bottom: dy + dh,
    };

    const lines: SnapLine[] = [];
    const addedX = new Set<number>();
    const addedY = new Set<number>();

    for (const el of nonSelected) {
      const edges = {
        left: el.x,
        centerX: el.x + el.width / 2,
        right: el.x + el.width,
        top: el.y,
        centerY: el.y + el.height / 2,
        bottom: el.y + el.height,
      };

      // X-axis snap lines (vertical lines)
      for (const dEdge of [dragEdges.left, dragEdges.centerX, dragEdges.right]) {
        for (const eEdge of [edges.left, edges.centerX, edges.right]) {
          if (Math.abs(dEdge - eEdge) < THRESHOLD && !addedX.has(eEdge)) {
            lines.push({ axis: 'x', position: eEdge });
            addedX.add(eEdge);
          }
        }
      }

      // Y-axis snap lines (horizontal lines)
      for (const dEdge of [dragEdges.top, dragEdges.centerY, dragEdges.bottom]) {
        for (const eEdge of [edges.top, edges.centerY, edges.bottom]) {
          if (Math.abs(dEdge - eEdge) < THRESHOLD && !addedY.has(eEdge)) {
            lines.push({ axis: 'y', position: eEdge });
            addedY.add(eEdge);
          }
        }
      }
    }

    return lines;
  }, [dragState, selectedIds, template.elements]);

  if (snapLines.length === 0) return null;

  return (
    <svg className="absolute inset-0 pointer-events-none" style={{ zIndex: 50, overflow: 'visible' }}>
      {snapLines.map((line, i) => {
        if (line.axis === 'x') {
          // Vertical line
          const x = line.position * viewport.zoom + viewport.x;
          return (
            <line
              key={`x-${i}`}
              x1={x}
              y1={0}
              x2={x}
              y2="100%"
              stroke="#06b6d4"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
          );
        } else {
          // Horizontal line
          const y = line.position * viewport.zoom + viewport.y;
          return (
            <line
              key={`y-${i}`}
              x1={0}
              y1={y}
              x2="100%"
              y2={y}
              stroke="#06b6d4"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
          );
        }
      })}
    </svg>
  );
}
