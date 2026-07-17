import { useInvoiceBuilder } from '@/contexts/InvoiceBuilderContext';
import {
  Type, Image, Square, Minus, Table, TableProperties, Barcode, QrCode,
  Eye, EyeOff, Lock, Unlock, GripVertical, ChevronRight,
} from 'lucide-react';

const TYPE_ICONS = {
  text: Type,
  image: Image,
  shape: Square,
  divider: Minus,
  table: Table,
  'dynamic-table': TableProperties,
  barcode: Barcode,
  qrcode: QrCode,
} as const;

const TYPE_COLORS: Record<string, string> = {
  text: '#6366f1',
  image: '#f59e0b',
  shape: '#10b981',
  divider: '#94a3b8',
  table: '#8b5cf6',
  'dynamic-table': '#8b5cf6',
  barcode: '#0ea5e9',
  qrcode: '#0ea5e9',
};

function getElementLabel(el: { type: string; content?: string; shapeKind?: string }): string {
  if (el.type === 'text') {
    if (!el.content) return 'Text';
    const clean = el.content.replace(/<[^>]*>/g, '').trim();
    return clean.slice(0, 20) || 'Text';
  }
  if (el.type === 'shape') return el.shapeKind === 'ellipse' ? 'Ellipse' : el.shapeKind === 'line' ? 'Line' : 'Rectangle';
  if (el.type === 'dynamic-table') return 'Items Table';
  return el.type.charAt(0).toUpperCase() + el.type.slice(1);
}

export function LayersPanel() {
  const { state, dispatch, pushHistory } = useInvoiceBuilder();
  const { template, selectedIds, showLayersPanel } = state;

  if (!showLayersPanel) return null;

  const sortedElements = [...template.elements].sort((a, b) => b.zIndex - a.zIndex);

  return (
    <div
      className="w-60 shrink-0 flex flex-col overflow-hidden select-none"
      style={{
        background: '#fafbfc',
        borderLeft: '1px solid #e2e4ea',
      }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-3 py-2 shrink-0"
        style={{
          background: 'linear-gradient(180deg, #f4f5f7 0%, #eef0f3 100%)',
          borderBottom: '1px solid #e2e4ea',
        }}
      >
        <span style={{ fontSize: '10px', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
          Layers
        </span>
        <span style={{ fontSize: '9px', color: '#94a3b8', fontWeight: 500 }}>
          {sortedElements.length}
        </span>
        <button
          onClick={() => dispatch({ type: 'TOGGLE_LAYERS_PANEL' })}
          className="p-0.5 rounded transition-colors"
          style={{ color: '#94a3b8' }}
          onMouseEnter={e => { e.currentTarget.style.background = '#e2e4ea'; e.currentTarget.style.color = '#475569'; }}
          onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = '#94a3b8'; }}
          title="Close layers panel"
        >
          <ChevronRight size={13} />
        </button>
      </div>

      {/* Elements list */}
      <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: 'thin' }}>
        {sortedElements.length === 0 && (
          <p style={{ fontSize: '10px', color: '#94a3b8', padding: '16px', textAlign: 'center' }}>No elements on canvas</p>
        )}

        {sortedElements.map((el) => {
          const Icon = (TYPE_ICONS as Record<string, typeof Square>)[el.type] || Square;
          const isSelected = selectedIds.includes(el.id);
          const typeColor = TYPE_COLORS[el.type] || '#94a3b8';

          return (
            <div
              key={el.id}
              className="flex items-center gap-1.5 px-2 py-1.5 cursor-pointer transition-all"
              style={{
                fontSize: '11px',
                color: '#334155',
                borderBottom: '1px solid #f1f2f4',
                background: isSelected ? '#ede9fe' : 'transparent',
                borderLeft: isSelected ? '2.5px solid #6366f1' : '2.5px solid transparent',
              }}
              onMouseEnter={e => { if (!isSelected) e.currentTarget.style.background = '#f1f2f6'; }}
              onMouseLeave={e => { if (!isSelected) e.currentTarget.style.background = isSelected ? '#ede9fe' : ''; }}
              onClick={(e) => {
                if (e.shiftKey) {
                  dispatch({
                    type: 'SET_SELECTION',
                    payload: isSelected
                      ? selectedIds.filter(id => id !== el.id)
                      : [...selectedIds, el.id],
                  });
                } else {
                  dispatch({ type: 'SET_SELECTION', payload: [el.id] });
                }
              }}
            >
              <GripVertical size={9} style={{ color: '#cbd5e1', flexShrink: 0, cursor: 'grab' }} />

              {/* Color-coded type icon */}
              <div
                className="w-5 h-5 rounded flex items-center justify-center shrink-0"
                style={{ background: `${typeColor}15` }}
              >
                <Icon size={11} style={{ color: typeColor }} />
              </div>

              <span
                className="flex-1 truncate"
                style={{
                  opacity: el.visible === false ? 0.35 : 1,
                  fontWeight: isSelected ? 600 : 400,
                  color: isSelected ? '#4338ca' : '#334155',
                }}
              >
                {getElementLabel(el)}
              </span>

              {el.groupId && (
                <span style={{ fontSize: '7px', background: '#ede9fe', color: '#6366f1', padding: '1px 4px', borderRadius: '3px', fontWeight: 600 }}>
                  G
                </span>
              )}

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  pushHistory();
                  dispatch({ type: 'UPDATE_ELEMENT', payload: { id: el.id, changes: { visible: el.visible === false ? true : false } } });
                }}
                className="p-0.5 rounded transition-colors"
                style={{ color: el.visible === false ? '#cbd5e1' : '#94a3b8' }}
                onMouseEnter={e => { e.currentTarget.style.background = '#f1f2f6'; e.currentTarget.style.color = '#475569'; }}
                onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = el.visible === false ? '#cbd5e1' : '#94a3b8'; }}
                title={el.visible === false ? 'Show' : 'Hide'}
              >
                {el.visible === false ? <EyeOff size={11} /> : <Eye size={11} />}
              </button>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  pushHistory();
                  dispatch({ type: 'UPDATE_ELEMENT', payload: { id: el.id, changes: { locked: !el.locked } } });
                }}
                className="p-0.5 rounded transition-colors"
                style={{ color: el.locked ? '#f59e0b' : '#94a3b8' }}
                onMouseEnter={e => { e.currentTarget.style.background = '#f1f2f6'; e.currentTarget.style.color = '#475569'; }}
                onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = el.locked ? '#f59e0b' : '#94a3b8'; }}
                title={el.locked ? 'Unlock' : 'Lock'}
              >
                {el.locked ? <Lock size={11} /> : <Unlock size={11} />}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
