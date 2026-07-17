import React, { useRef, useState } from 'react';
import { useInvoiceBuilder } from '@/contexts/InvoiceBuilderContext';
import type { CanvasElement, DynamicTableColumn } from '@/types/invoice-builder';
import { MM_TO_PX } from '@/types/invoice-builder';
import { VARIABLES } from '@/lib/variable-registry';
import { safeHex } from '@/lib/utils';
import {
  Trash2, Copy, ArrowUp, ArrowDown, ChevronsUp, ChevronsDown, Lock, Unlock,
  Upload, Plus, X as XIcon, Group, Ungroup, Eraser,
  AlignLeft, AlignCenter, AlignRight,
  AlignStartVertical, AlignCenterVertical, AlignEndVertical, ChevronRight,
} from 'lucide-react';
import { FontPicker } from './FontPicker';
import { loadGoogleFont, findFont } from '@/lib/google-fonts';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function PropertiesPanel() {
  const { state, dispatch, pushHistory, editingTextId, editingElRef } = useInvoiceBuilder();
  const { selectedIds, template } = state;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bgImageInputRef = useRef<HTMLInputElement>(null);
  const savedSelectionRef = useRef<Range | null>(null);

  // When nothing is selected, show page properties
  if (selectedIds.length === 0) {
    return (
      <div 
        className="w-60 shrink-0 flex flex-col overflow-y-auto select-none pb-6"
        style={{ background: '#fafbfc', borderLeft: '1px solid #e2e4ea', scrollbarWidth: 'thin' }}
      >
        <div
          className="flex items-center px-3 py-2 shrink-0 border-b mb-3"
          style={{ background: 'linear-gradient(180deg, #f4f5f7 0%, #eef0f3 100%)', borderColor: '#e2e4ea' }}
        >
          <span style={{ fontSize: '10px', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Page Properties</span>
        </div>

        {/* Page background color */}
        <Section title="Background">
          <div className="flex items-center gap-1 mb-2">
            <label className="text-[10px] text-[#64748b] w-10">Color</label>
            <input
              type="color"
              value={safeHex(template.page.backgroundColor || '#ffffff')}
              onChange={e => { pushHistory(); dispatch({ type: 'SET_PAGE', payload: { ...template.page, backgroundColor: e.target.value } }); }}
              className="w-6 h-6 rounded border border-[#cbd5e1] cursor-pointer"
            />
            {template.page.backgroundColor && (
              <button
                onClick={() => { pushHistory(); dispatch({ type: 'SET_PAGE', payload: { ...template.page, backgroundColor: undefined } }); }}
                className="p-0.5 rounded hover:bg-destructive/20 text-[#64748b] hover:text-destructive ml-auto"
              >
                <XIcon size={10} />
              </button>
            )}
          </div>

          {/* Background image */}
          <input
            ref={bgImageInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = (ev) => { pushHistory(); dispatch({ type: 'SET_PAGE', payload: { ...template.page, backgroundImage: ev.target?.result as string } }); };
              reader.readAsDataURL(file);
            }}
            className="hidden"
          />
          {template.page.backgroundImage ? (
            <div className="space-y-2">
              <img src={template.page.backgroundImage} alt="BG" className="w-full h-16 object-cover border border-[#e2e8f0] rounded bg-white shadow-sm" />
              <div className="flex gap-1">
                <button
                  onClick={() => bgImageInputRef.current?.click()}
                  className="flex-1 flex justify-center items-center py-1 bg-white border border-[#cbd5e1] text-[10px] font-medium text-[#475569] rounded hover:bg-[#f8fafc] hover:text-[#334155] transition-colors"
                >
                  Replace
                </button>
                <button
                  onClick={() => { pushHistory(); dispatch({ type: 'SET_PAGE', payload: { ...template.page, backgroundImage: undefined } }); }}
                  className="px-2 py-1 bg-white border border-[#fecaca] text-[10px] font-medium text-[#ef4444] rounded hover:bg-[#fef2f2] transition-colors"
                >
                  Remove
                </button>
              </div>

              {/* Background Fit / Watermark Opacity settings */}
              <div className="pt-2 border-t border-[#e2e8f0] space-y-3 mt-2">
                <div>
                  <label className="text-[10px] text-[#64748b] font-medium flex justify-between mb-1.5">
                    <span>Fit Mode</span>
                  </label>
                  <Select
                    value={template.page.backgroundFit || 'stretch'}
                    onValueChange={(val) => { pushHistory(); dispatch({ type: 'SET_PAGE', payload: { ...template.page, backgroundFit: val as any } }); }}
                  >
                    <SelectTrigger className="h-[26px] w-full bg-white border border-[#cbd5e1] rounded px-2 py-0 text-[10px] text-[#334155] outline-none shadow-none focus:ring-1 focus:ring-[#6366f1]">
                      <SelectValue placeholder="Fit Mode" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="stretch" className="text-[10px]">Exact Stretch (100% 100%)</SelectItem>
                      <SelectItem value="contain" className="text-[10px]">Drop inside (Contain Limit)</SelectItem>
                      <SelectItem value="cover" className="text-[10px]">Crop to Edge (Cover Fill)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-[10px] text-[#64748b] font-medium flex justify-between mb-1">
                    <span>Opacity (Watermark)</span>
                    <span className="text-[#334155]">{template.page.backgroundOpacity ?? 100}%</span>
                  </label>
                  <input
                    type="range"
                    min="1" max="100" step="1"
                    value={template.page.backgroundOpacity ?? 100}
                    onChange={(e) => dispatch({ type: 'SET_PAGE', payload: { ...template.page, backgroundOpacity: parseInt(e.target.value) } })}
                    onMouseUp={() => pushHistory()}
                    className="w-full h-1 bg-[#cbd5e1] rounded appearance-none cursor-pointer outline-none"
                    style={{ accentColor: '#6366f1' }}
                  />
                </div>
              </div>

            </div>
          ) : (
            <button
              onClick={() => bgImageInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 bg-white border border-dashed rounded text-[10px] font-medium transition-colors"
              style={{ borderColor: '#cbd5e1', color: '#64748b' }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = '#6366f1'; e.currentTarget.style.color = '#6366f1'; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = '#cbd5e1'; e.currentTarget.style.color = '#64748b'; }}
            >
              <Upload size={12} /> Upload Image
            </button>
          )}
        </Section>
        {/* Page Border Controls */}
        <Section title="PAGE BORDER" defaultOpen>
          <div className="space-y-3">
            <div>
              <label className="text-[10px] text-[#64748b] font-medium block mb-1">Style</label>
              <select
                value={template.page.border?.style || 'none'}
                onChange={(e) => {
                  const style = e.target.value as any;
                  dispatch({ 
                    type: 'SET_PAGE', 
                    payload: { 
                      ...template.page, 
                      border: { 
                        style, 
                        color: template.page.border?.color || '#000000', 
                        width: template.page.border?.width || 1 
                      } 
                    } 
                  });
                  pushHistory();
                }}
                className="w-full h-7 px-2 border border-[#cbd5e1] rounded text-[11px] text-[#334155] outline-none focus:border-[#6366f1] bg-white transition-colors"
              >
                <option value="none">None</option>
                <option value="solid">Solid Box</option>
                <option value="dashed">Dashed Box</option>
                <option value="dotted">Dotted Box</option>
              </select>
            </div>
            
            {(template.page.border?.style && template.page.border.style !== 'none') && (
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="text-[10px] text-[#64748b] font-medium block mb-1">Color</label>
                  <div className="flex items-center gap-1.5 p-1 border border-[#cbd5e1] rounded bg-white relative">
                    <input
                      type="color"
                      value={safeHex(template.page.border.color || '#000000')}
                      onChange={(e) => dispatch({ type: 'SET_PAGE', payload: { ...template.page, border: { ...template.page.border!, color: e.target.value } } })}
                      onBlur={pushHistory}
                      className="w-5 h-5 rounded cursor-pointer border-none p-0 bg-transparent absolute opacity-0 inset-0 z-10"
                    />
                    <div className="w-4 h-4 rounded-sm border" style={{ backgroundColor: template.page.border.color || '#000000', borderColor: 'rgba(0,0,0,0.1)' }} />
                    <span className="text-[10px] text-[#334155] uppercase font-mono tracking-wider">{template.page.border.color || '#000000'}</span>
                  </div>
                </div>
                <div className="w-16">
                  <label className="text-[10px] text-[#64748b] font-medium block mb-1">Width (px)</label>
                  <input
                    type="number"
                    min="0" max="100"
                    value={template.page.border?.width ?? 1}
                    onChange={(e) => {
                      const val = e.target.value;
                      dispatch({
                        type: 'SET_PAGE',
                        payload: {
                          ...template.page,
                          border: { ...template.page.border!, width: val === '' ? ('' as any) : Number(val) }
                        }
                      });
                    }}
                    onBlur={(e) => {
                       if (!e.target.value || Number(e.target.value) < 1) {
                         dispatch({ type: 'SET_PAGE', payload: { ...template.page, border: { ...template.page.border!, width: 1 } } });
                       }
                       pushHistory();
                    }}
                    className="w-full h-7 px-2 border border-[#cbd5e1] rounded text-[11px] text-[#334155] outline-none focus:border-[#6366f1] transition-colors"
                  />
                </div>
              </div>
            )}
          </div>
        </Section>

        {/* Available POS Variables helper */}
        <Section title="POS Variables">
          <p className="text-[9px] text-[#94a3b8] mb-2 leading-tight">
            Click to copy placeholders. Use in text elements.
          </p>
          <div className="space-y-0.5 max-h-[300px] overflow-y-auto pr-1 select-none" style={{ scrollbarWidth: 'thin' }}>
            {VARIABLES.map(v => (
              <div 
                key={v.key} 
                className="flex justify-between items-center group gap-2 py-1 border-b border-[#f1f5f9] last:border-0 -mx-1 px-1 rounded transition-colors"
                onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                <span className="text-[9px] font-medium text-[#475569] group-hover:text-[#6366f1] transition-colors truncate" title={v.label}>
                  {v.label}
                </span>
                <code
                  onClick={() => navigator.clipboard.writeText(`{{${v.key}}}`)}
                  className="text-[9px] font-mono bg-[#f1f5f9] text-[#64748b] px-1.5 py-[1px] rounded cursor-pointer transition-colors shrink-0"
                  onMouseEnter={e => { e.currentTarget.style.background = '#e2e8f0'; e.currentTarget.style.color = '#334155'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = '#f1f5f9'; e.currentTarget.style.color = '#64748b'; }}
                  title="Click to copy"
                >
                  {v.key}
                </code>
              </div>
            ))}
          </div>
        </Section>

        <div className="flex items-center justify-center p-6 mt-4 opacity-70">
           <p className="text-[10px] text-[#64748b] text-center font-medium px-4 py-3 border border-dashed border-[#cbd5e1] rounded bg-white">Select an element to edit its properties</p>
        </div>
      </div>
    );
  }

  // Multi-select: show group/ungroup
  if (selectedIds.length >= 2) {
    const selectedElements = template.elements.filter(e => selectedIds.includes(e.id));
    const hasGroup = selectedElements.some(el => el.groupId);

    return (
      <div 
        className="w-60 shrink-0 flex flex-col overflow-y-auto select-none pb-6"
        style={{ background: '#fafbfc', borderLeft: '1px solid #e2e4ea', scrollbarWidth: 'thin' }}
      >
        <div
          className="flex items-center px-3 py-2 shrink-0 border-b mb-3"
          style={{ background: 'linear-gradient(180deg, #f4f5f7 0%, #eef0f3 100%)', borderColor: '#e2e4ea' }}
        >
          <span style={{ fontSize: '10px', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Multiple Selected</span>
        </div>

        <div className="px-3 space-y-2 mt-2">
          {!hasGroup && (
            <button
              onClick={() => { pushHistory(); dispatch({ type: 'GROUP_ELEMENTS', payload: selectedIds }); }}
              className="w-full flex items-center gap-2 px-3 py-2 bg-white border border-[#cbd5e1] text-[#475569] rounded text-[10px] font-medium hover:bg-[#f8fafc] hover:text-[#334155] hover:border-[#94a3b8] transition-all shadow-sm"
            >
              <Group size={13} /> Group Elements
            </button>
          )}
          {hasGroup && (
            <button
              onClick={() => {
                pushHistory();
                const groupIds = new Set(selectedElements.filter(el => el.groupId).map(el => el.groupId!));
                groupIds.forEach(gid => dispatch({ type: 'UNGROUP_ELEMENTS', payload: gid }));
              }}
              className="w-full flex items-center gap-2 px-3 py-2 bg-white border border-[#cbd5e1] text-[#475569] rounded text-[10px] font-medium hover:bg-[#f8fafc] hover:text-[#334155] hover:border-[#94a3b8] transition-all shadow-sm"
            >
              <Ungroup size={13} /> Ungroup Elements
            </button>
          )}

          <button
            onClick={() => { pushHistory(); dispatch({ type: 'DUPLICATE_ELEMENTS', payload: selectedIds }); }}
            className="w-full flex items-center gap-2 px-3 py-2 bg-white border border-[#cbd5e1] text-[#475569] rounded text-[10px] font-medium hover:bg-[#f8fafc] hover:text-[#334155] hover:border-[#94a3b8] transition-all shadow-sm"
          >
            <Copy size={13} /> Duplicate All
          </button>
          
          <div className="h-px bg-[#e2e8f0] my-2" />

          <button
            onClick={() => { pushHistory(); dispatch({ type: 'DELETE_ELEMENTS', payload: selectedIds }); }}
            className="w-full flex items-center gap-2 px-3 py-2 bg-white border border-[#fecaca] text-[#ef4444] rounded text-[10px] font-medium hover:bg-[#fef2f2] hover:border-[#f87171] transition-all shadow-sm"
          >
            <Trash2 size={13} /> Delete All
          </button>
        </div>
      </div>
    );
  }

  const element = template.elements.find(e => e.id === selectedIds[0]);
  if (!element) return null;

  const update = (changes: Record<string, any>) => {
    dispatch({ type: 'UPDATE_ELEMENT', payload: { id: element.id, changes } });
  };

  const updateWithHistory = (changes: Record<string, any>) => {
    pushHistory();
    dispatch({ type: 'UPDATE_ELEMENT', payload: { id: element.id, changes } });
  };

  const updateStyle = (styleChanges: Record<string, any>) => {
    update({ style: { ...element.style, ...styleChanges } });
  };

  const updateStyleWithHistory = (styleChanges: Record<string, any>) => {
    pushHistory();
    dispatch({ type: 'UPDATE_ELEMENT', payload: { id: element.id, changes: { style: { ...element.style, ...styleChanges } } } });
  };

  // ── Inline text editing helpers ─────────────────────────────────────────
  // Save the user's text selection when they mouse-down on a Properties Panel control.
  // This is critical because clicking an input/button in the panel steals focus from
  // the contentEditable, collapsing the selection. We re-apply it before execCommand.

  const saveSelection = () => {
    if (!editingElRef.current) return;
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editingElRef.current.contains(sel.anchorNode)) {
      savedSelectionRef.current = sel.getRangeAt(0).cloneRange();
    }
  };

  const restoreSelection = (): boolean => {
    const el = editingElRef.current;
    const range = savedSelectionRef.current;
    if (!el || !range) return false;
    // Do NOT call el.focus() here. It steals focus from the input field being typed in!
    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(range);
      return true;
    }
    return false;
  };

  /** Wrap the current selection in a <span> with the given inline style. */
  const applyInlineSpan = (styleProp: string, value: string) => {
    const el = editingElRef.current;
    if (!el) return;
    
    // Use the saved range directly to avoid touching window.getSelection(),
    // because window.getSelection().addRange() causes Chrome to steal focus
    // from our input field, triggering random onBlur commits.
    const range = savedSelectionRef.current;
    if (!range || range.collapsed) return;
    
    try {
      // Optimization: if the selection exactly matches a single text node inside a span,
      // just update that span's style to avoid deep nesting when typing values.
      let node = range.commonAncestorContainer;
      let targetSpan: HTMLElement | null = null;
      if (node.nodeType === Node.TEXT_NODE && node.parentElement?.tagName === 'SPAN') {
        if (node.parentElement.textContent === range.toString()) targetSpan = node.parentElement;
      } else if (node.nodeType === Node.ELEMENT_NODE && (node as HTMLElement).tagName === 'SPAN') {
        if (node.textContent === range.toString()) targetSpan = node as HTMLElement;
      }

      if (targetSpan) {
        (targetSpan.style as any)[styleProp] = value;
        return; // existing range is still valid
      }

      const clone = range.cloneRange();
      const span = document.createElement('span');
      (span.style as any)[styleProp] = value;
      span.appendChild(clone.extractContents());
      clone.insertNode(span);
      
      const newRange = document.createRange();
      newRange.selectNodeContents(span);
      savedSelectionRef.current = newRange.cloneRange();
      
      // Optional: restore visual selection highlight only if focus isn't in an input
      if (document.activeElement?.tagName !== 'INPUT') {
        const sel = window.getSelection();
        if (sel) {
          sel.removeAllRanges();
          sel.addRange(newRange);
        }
      }
    } catch (_) {}
    // We intentionally DO NOT dispatch to React here. 
    // Live preview via DOM, committed to React on blur to avoid destructive re-renders.
  };

  const isInlineEditing = editingTextId === element.id && !!editingElRef.current;

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const base64 = ev.target?.result as string;
      update({ src: base64 });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div 
      className="w-60 shrink-0 flex flex-col overflow-y-auto select-none pb-6 properties-panel"
      style={{ background: '#fafbfc', borderLeft: '1px solid #e2e4ea', scrollbarWidth: 'thin' }}
      onMouseDown={(e) => {
        // Prevent clicking panel whitespace/labels from stealing focus from the canvas or contentEditable
        const name = (e.target as HTMLElement).tagName;
        if (name !== 'INPUT' && name !== 'BUTTON' && name !== 'SELECT') {
          e.preventDefault();
        }
      }}
    >
      <div
        className="flex items-center px-3 py-2 shrink-0 border-b"
        style={{ background: 'linear-gradient(180deg, #f4f5f7 0%, #eef0f3 100%)', borderColor: '#e2e4ea' }}
      >
        <span style={{ fontSize: '10px', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
          {element.type === 'dynamic-table' ? 'Table' : element.type} Properties
        </span>
      </div>

      <div className="p-3 border-b border-[#cbd5e1]">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-[#475569] uppercase tracking-wider">
            {element.type === 'dynamic-table' ? 'Items Table' : element.type}
          </span>
          <div className="flex gap-0.5">
            <SmallBtn onClick={() => update({ locked: !element.locked })} title={element.locked ? 'Unlock' : 'Lock'}>
              {element.locked ? <Lock size={12} /> : <Unlock size={12} />}
            </SmallBtn>
            <SmallBtn onClick={() => { pushHistory(); dispatch({ type: 'DUPLICATE_ELEMENTS', payload: selectedIds }); }}>
              <Copy size={12} />
            </SmallBtn>
            <SmallBtn onClick={() => { pushHistory(); dispatch({ type: 'DELETE_ELEMENTS', payload: selectedIds }); }}>
              <Trash2 size={12} />
            </SmallBtn>
          </div>
        </div>

        {/* Layer order */}
        <div className="flex gap-0.5">
          {[
            { dir: 'top' as const, icon: ChevronsUp },
            { dir: 'up' as const, icon: ArrowUp },
            { dir: 'down' as const, icon: ArrowDown },
            { dir: 'bottom' as const, icon: ChevronsDown },
          ].map(({ dir, icon: Icon }) => (
            <SmallBtn key={dir} onClick={() => dispatch({ type: 'REORDER_ELEMENT', payload: { id: element.id, direction: dir } })}>
              <Icon size={12} />
            </SmallBtn>
          ))}
        </div>
      </div>

      {/* Position */}
      <Section title="Position">
        <div className="grid grid-cols-2 gap-1.5">
          <Field label="X" value={Math.round(element.x)} onChange={v => update({ x: v })} onCommit={() => pushHistory()} />
          <Field label="Y" value={Math.round(element.y)} onChange={v => update({ y: v })} onCommit={() => pushHistory()} />
          <Field label="W" value={Math.round(element.width)} onChange={v => update({ width: v })} onCommit={() => pushHistory()} />
          <Field label="H" value={Math.round(element.height)} onChange={v => update({ height: v })} onCommit={() => pushHistory()} />
          <Field label="R°" value={element.rotation} onChange={v => update({ rotation: v })} onCommit={() => pushHistory()} />
        </div>

        {/* Align to page */}
        <div className="mt-2">
          <p className="text-[9px] text-[#64748b] uppercase tracking-wider mb-1">Align to Page</p>
          <div className="flex gap-0.5">
            <AlignPageBtn icon={AlignLeft}           title="Align Left"           onClick={() => updateWithHistory({ x: 0 })} />
            <AlignPageBtn icon={AlignCenter}         title="Center Horizontally"  onClick={() => updateWithHistory({ x: Math.round((state.template.page.width * MM_TO_PX - element.width) / 2) })} />
            <AlignPageBtn icon={AlignRight}          title="Align Right"          onClick={() => updateWithHistory({ x: Math.round(state.template.page.width * MM_TO_PX - element.width) })} />
            <AlignPageBtn icon={AlignStartVertical}  title="Align Top"            onClick={() => updateWithHistory({ y: 0 })} />
            <AlignPageBtn icon={AlignCenterVertical} title="Center Vertically"    onClick={() => updateWithHistory({ y: Math.round((state.template.page.height * MM_TO_PX - element.height) / 2) })} />
            <AlignPageBtn icon={AlignEndVertical}    title="Align Bottom"         onClick={() => updateWithHistory({ y: Math.round(state.template.page.height * MM_TO_PX - element.height) })} />
          </div>
        </div>
      </Section>

      {/* Typography for text */}
      {element.type === 'text' && (
        <Section title="Typography">
          {/* Font family */}
          <div className="mb-1.5" onMouseDownCapture={saveSelection}>
            <label className="text-[10px] text-[#64748b] block mb-0.5">Font</label>
            <FontPicker
              value={element.style.fontFamily || 'Inter, sans-serif'}
              onChange={css => {
                const family = css.replace(/["']/g, '').split(',')[0].trim();
                const meta = findFont(family);
                if (meta) loadGoogleFont(meta.family, meta.weights);

                if (isInlineEditing && restoreSelection()) {
                  // Fallback for fonts since execCommand requires focus in some browsers
                  editingElRef.current!.focus();
                  document.execCommand('fontName', false, family);
                  
                  // Save updated selection immediately
                  const sel = window.getSelection();
                  if (sel && sel.rangeCount > 0) {
                    savedSelectionRef.current = sel.getRangeAt(0).cloneRange();
                  }

                  pushHistory();
                  dispatch({ type: 'UPDATE_ELEMENT', payload: { id: element.id, changes: { content: editingElRef.current!.innerHTML } } });
                } else {
                  updateStyle({ fontFamily: css });
                }
              }}
            />
          </div>
          <div onMouseDownCapture={saveSelection}>
            <Field label="Size" value={element.style.fontSize || 14} onChange={v => {
              if (isInlineEditing) {
                applyInlineSpan('fontSize', `${v}px`);
              } else {
                updateStyle({ fontSize: v });
              }
            }} onCommit={() => {
              if (isInlineEditing && editingElRef.current) {
                pushHistory();
                dispatch({ type: 'UPDATE_ELEMENT', payload: { id: element.id, changes: { content: editingElRef.current.innerHTML } } });
              } else {
                pushHistory();
              }
            }} />
          </div>
          <div onMouseDownCapture={saveSelection}>
            <Field label="Weight" value={element.style.fontWeight || 400} onChange={v => {
              if (isInlineEditing) {
                applyInlineSpan('fontWeight', String(v));
              } else {
                updateStyle({ fontWeight: v });
              }
            }} step={100} onCommit={() => {
              if (isInlineEditing && editingElRef.current) {
                pushHistory();
                dispatch({ type: 'UPDATE_ELEMENT', payload: { id: element.id, changes: { content: editingElRef.current.innerHTML } } });
              } else {
                pushHistory();
              }
            }} />
          </div>
          <Field label="Line H" value={element.style.lineHeight || 1.5} onChange={v => updateStyle({ lineHeight: v })} step={0.1} onCommit={() => pushHistory()} />
          <div className="flex items-center gap-1 mt-1" onMouseDownCapture={saveSelection}>
            <label className="text-[10px] text-[#64748b] w-8">Color</label>
            <input
              type="color"
              value={safeHex(element.style.color || '#1a1a1a')}
              onChange={e => {
                if (isInlineEditing) {
                  applyInlineSpan('color', e.target.value);
                } else {
                  updateStyle({ color: e.target.value });
                }
              }}
              onBlur={() => {
                if (isInlineEditing && editingElRef.current) {
                  pushHistory();
                  dispatch({ type: 'UPDATE_ELEMENT', payload: { id: element.id, changes: { content: editingElRef.current.innerHTML } } });
                } else {
                  pushHistory();
                }
              }}
              className="w-6 h-6 rounded border border-[#cbd5e1] cursor-pointer"
            />
          </div>
          <div className="flex gap-0.5 mt-1.5">
            {(['left', 'center', 'right'] as const).map(a => (
              <button
                key={a}
                className={`flex-1 text-[10px] py-1 rounded ${element.style.textAlign === a ? 'bg-[#6366f1] text-[#6366f1]-foreground' : 'bg-[#e2e8f0] text-[#475569]'}`}
                onClick={() => updateStyleWithHistory({ textAlign: a })}
              >
                {a}
              </button>
            ))}
          </div>

          <div className="pt-2 mt-2 border-t border-[#cbd5e1]">
            <button
               onClick={() => {
                 if (element.content) {
                    // Strip all HTML tags, leaving only raw text, restoring global CSS dominion.
                    const cleanText = element.content.replace(/<[^>]*>?/gm, '');
                    updateWithHistory({ content: cleanText });
                 }
               }}
               className="w-full text-[10px] py-1 bg-[#f1f5f9] border border-[#e2e8f0] text-[#64748b] rounded hover:bg-[#e2e8f0] hover:text-[#334155] transition-colors flex items-center justify-center gap-1"
               title="Remove inline colors, bolding, and custom fonts to restore global styles"
            >
              <Eraser size={12} /> Clear Rich Formatting
            </button>
          </div>

          {/* Variable binding */}
          <div className="mt-2">
            <label className="text-[10px] text-[#64748b] block mb-1">Variable Binding</label>
            <Select
              value={element.variableKey || 'none'}
              onValueChange={val => {
                pushHistory();
                if (val && val !== 'none') {
                  update({ variableKey: val, content: `{{${val}}}` });
                } else {
                  update({ variableKey: undefined });
                }
              }}
            >
              <SelectTrigger className="h-[24px] w-full bg-white border border-[#cbd5e1] rounded px-1.5 py-0 text-xs text-[#334155] outline-none shadow-none focus:ring-1 focus:ring-[#6366f1]">
                <SelectValue placeholder="Select Variable..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none" className="text-xs">None (free text)</SelectItem>
                {VARIABLES.map(v => (
                  <SelectItem key={v.key} value={v.key} className="text-xs">{v.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </Section>
      )}

      {/* Shape/Divider appearance */}
      {(element.type === 'shape' || element.type === 'divider') && (
        <Section title="Appearance">
          <div className="flex items-center gap-1">
            <label className="text-[10px] text-[#64748b] w-8">Fill</label>
            <input
              type="color"
              value={safeHex(element.style.backgroundColor || '#e2e8f0')}
              onChange={e => updateStyle({ backgroundColor: e.target.value })}
              className="w-6 h-6 rounded border border-[#cbd5e1] cursor-pointer"
              onBlur={() => pushHistory()}
            />
          </div>
          <div className="flex items-center gap-1 mt-1">
            <label className="text-[10px] text-[#64748b] w-8">Stroke</label>
            <input
              type="color"
              value={safeHex(element.style.borderColor || '#94a3b8')}
              onChange={e => updateStyle({ borderColor: e.target.value })}
              className="w-6 h-6 rounded border border-[#cbd5e1] cursor-pointer"
              onBlur={() => pushHistory()}
            />
          </div>
          <Field label="Border" value={element.style.borderWidth || 0} onChange={v => updateStyle({ borderWidth: v })} onCommit={() => pushHistory()} />
          <div className="flex items-center gap-1 mt-1.5 mb-1.5">
            <label className="text-[10px] text-[#64748b] w-8">Style</label>
            <Select
              value={element.style.borderStyle || 'solid'}
              onValueChange={val => { pushHistory(); updateStyle({ borderStyle: val as any }); }}
            >
              <SelectTrigger className="h-[24px] w-full bg-white border border-[#cbd5e1] rounded px-1.5 py-0 text-xs text-[#334155] outline-none shadow-none focus:ring-1 focus:ring-[#6366f1]">
                <SelectValue placeholder="Style" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="solid" className="text-xs">Solid</SelectItem>
                <SelectItem value="dashed" className="text-xs">Dashed</SelectItem>
                <SelectItem value="dotted" className="text-xs">Dotted</SelectItem>
                <SelectItem value="double" className="text-xs">Double</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {element.shapeKind === 'rectangle' && (
            <Field label="Radius" value={element.style.borderRadius || 0} onChange={v => updateStyle({ borderRadius: v })} onCommit={() => pushHistory()} />
          )}

          {/* ── Divider-only advanced line features ── */}
          {element.type === 'divider' && (
            <>
              {/* Dash Pattern - shown for dashed/dotted styles */}
              {(element.style.borderStyle === 'dashed' || element.style.borderStyle === 'dotted') && (
                <div className="space-y-1 mt-1.5 pt-1.5 border-t border-[#cbd5e1]">
                  <p className="text-[9px] text-[#64748b] uppercase tracking-wider">Dash Pattern</p>
                  <Field label="Dash" value={element.style.dashLength || (element.style.borderStyle === 'dotted' ? 2 : 8)} onChange={v => updateStyle({ dashLength: v })} onCommit={() => pushHistory()} />
                  <Field label="Gap" value={element.style.dashGap || (element.style.borderStyle === 'dotted' ? 4 : 6)} onChange={v => updateStyle({ dashGap: v })} onCommit={() => pushHistory()} />
                </div>
              )}

              {/* Line Cap */}
              <div className="mt-1.5 pt-1.5 border-t border-[#cbd5e1]">
                <div className="flex items-center gap-1">
                  <label className="text-[10px] text-[#64748b] w-8">Cap</label>
                  <Select
                    value={element.style.lineCap || 'butt'}
                    onValueChange={val => { pushHistory(); updateStyle({ lineCap: val as any }); }}
                  >
                    <SelectTrigger className="h-[24px] w-full bg-white border border-[#cbd5e1] rounded px-1.5 py-0 text-xs text-[#334155] outline-none shadow-none focus:ring-1 focus:ring-[#6366f1]">
                      <SelectValue placeholder="Cap" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="butt" className="text-xs">Flat</SelectItem>
                      <SelectItem value="round" className="text-xs">Round</SelectItem>
                      <SelectItem value="square" className="text-xs">Square</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Double Line Gap */}
              {element.style.borderStyle === 'double' && (
                <div className="mt-1">
                  <Field label="Gap" value={element.style.doubleGap || 4} onChange={v => updateStyle({ doubleGap: v })} onCommit={() => pushHistory()} />
                </div>
              )}

              {/* Arrow Endpoints  */}
              <div className="mt-1.5 pt-1.5 border-t border-[#cbd5e1]">
                <p className="text-[9px] text-[#64748b] uppercase tracking-wider mb-1">Arrows</p>
                <div className="flex gap-2">
                  <div className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={element.style.arrowStart || false}
                      onChange={e => updateStyle({ arrowStart: e.target.checked })}
                      className="w-3 h-3"
                    />
                    <label className="text-[10px] text-[#64748b]">Start</label>
                  </div>
                  <div className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={element.style.arrowEnd || false}
                      onChange={e => updateStyle({ arrowEnd: e.target.checked })}
                      className="w-3 h-3"
                    />
                    <label className="text-[10px] text-[#64748b]">End</label>
                  </div>
                </div>
              </div>

              {/* Gradient Line */}
              <div className="mt-1.5 pt-1.5 border-t border-[#cbd5e1]">
                <p className="text-[9px] text-[#64748b] uppercase tracking-wider mb-1">Gradient</p>
                <div className="flex items-center gap-1">
                  <label className="text-[10px] text-[#64748b] w-8">End</label>
                  <input
                    type="color"
                    value={safeHex(element.style.gradientEndColor || element.style.borderColor || '#d1d5db')}
                    onChange={e => updateStyle({ gradientEndColor: e.target.value })}
                    className="w-6 h-6 rounded border border-[#cbd5e1] cursor-pointer"
                  />
                  {element.style.gradientEndColor && (
                    <button
                      onClick={() => updateStyle({ gradientEndColor: undefined })}
                      className="p-0.5 rounded hover:bg-destructive/20 text-[#64748b] hover:text-destructive ml-auto"
                    >
                      <XIcon size={10} />
                    </button>
                  )}
                </div>
              </div>

              {/* Shadow */}
              <div className="mt-1.5 pt-1.5 border-t border-[#cbd5e1]">
                <p className="text-[9px] text-[#64748b] uppercase tracking-wider mb-1">Shadow</p>
                <div className="flex items-center gap-1">
                  <label className="text-[10px] text-[#64748b] w-8">Color</label>
                  <input
                    type="color"
                    value={safeHex(element.style.shadowColor || '#00000040')}
                    onChange={e => updateStyle({ shadowColor: e.target.value })}
                    className="w-6 h-6 rounded border border-[#cbd5e1] cursor-pointer"
                  />
                  {element.style.shadowColor && (
                    <button
                      onClick={() => updateStyle({ shadowColor: undefined, shadowBlur: undefined })}
                      className="p-0.5 rounded hover:bg-destructive/20 text-[#64748b] hover:text-destructive ml-auto"
                    >
                      <XIcon size={10} />
                    </button>
                  )}
                </div>
                {element.style.shadowColor && (
                  <Field label="Blur" value={element.style.shadowBlur || 4} onChange={v => updateStyle({ shadowBlur: v })} onCommit={() => pushHistory()} />
                )}
              </div>
            </>
          )}
        </Section>
      )}

      {/* Image upload + filters */}
      {element.type === 'image' && (
        <>
          <Section title="Image">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
            {element.src ? (
              <div className="space-y-2">
                <img src={element.src} alt="Preview" className="w-full h-20 object-contain rounded border border-[#cbd5e1]" />
                <div className="flex gap-1">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 text-[10px] py-1 bg-[#e2e8f0] text-[#475569] rounded hover:bg-muted transition-colors"
                  >
                    Replace
                  </button>
                  <button
                    onClick={() => update({ src: '' })}
                    className="text-[10px] py-1 px-2 bg-destructive/10 text-destructive rounded hover:bg-destructive/20 transition-colors"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-1.5 py-3 border-2 border-dashed border-[#cbd5e1] rounded text-xs text-[#64748b] hover:border-[#6366f1] hover:text-[#6366f1] transition-colors"
              >
                <Upload size={14} />
                Upload Image
              </button>
            )}
          </Section>

          {/* Image Filters */}
          {element.src && (
            <Section title="Filters">
              <div className="space-y-2">
                <FilterSlider
                  label="Brightness"
                  value={element.style.filters?.brightness ?? 100}
                  min={0} max={200}
                  onChange={v => updateStyle({ filters: { ...element.style.filters, brightness: v } })}
                />
                <FilterSlider
                  label="Contrast"
                  value={element.style.filters?.contrast ?? 100}
                  min={0} max={200}
                  onChange={v => updateStyle({ filters: { ...element.style.filters, contrast: v } })}
                />
                <FilterSlider
                  label="Saturation"
                  value={element.style.filters?.saturate ?? 100}
                  min={0} max={200}
                  onChange={v => updateStyle({ filters: { ...element.style.filters, saturate: v } })}
                />
                <FilterSlider
                  label="Blur"
                  value={element.style.filters?.blur ?? 0}
                  min={0} max={20}
                  onChange={v => updateStyle({ filters: { ...element.style.filters, blur: v } })}
                />
                <FilterSlider
                  label="Grayscale"
                  value={element.style.filters?.grayscale ?? 0}
                  min={0} max={100}
                  onChange={v => updateStyle({ filters: { ...element.style.filters, grayscale: v } })}
                />
                <button
                  onClick={() => updateStyle({ filters: undefined })}
                  className="w-full text-[10px] py-1 bg-[#e2e8f0] text-[#475569] rounded hover:bg-muted transition-colors"
                >
                  Reset Filters
                </button>
              </div>
            </Section>
          )}
        </>
      )}

      {/* Barcode config */}
      {element.type === 'barcode' && element.barcodeConfig && (
        <Section title="Barcode">
          <div className="space-y-1.5">
            <div>
              <label className="text-[10px] text-[#64748b] block mb-0.5">Format</label>
              <Select
                value={element.barcodeConfig.format}
                onValueChange={val => { pushHistory(); update({ barcodeConfig: { ...element.barcodeConfig!, format: val as any } }); }}
              >
                <SelectTrigger className="h-[24px] w-full bg-white border border-[#cbd5e1] rounded px-1.5 py-0 text-xs shadow-none outline-none focus:ring-1 focus:ring-[#6366f1]">
                  <SelectValue placeholder="Format" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CODE128" className="text-xs">Code 128</SelectItem>
                  <SelectItem value="EAN13" className="text-xs">EAN-13</SelectItem>
                  <SelectItem value="CODE39" className="text-xs">Code 39</SelectItem>
                  <SelectItem value="UPC" className="text-xs">UPC</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-[10px] text-[#64748b] block mb-0.5">Value</label>
              <input
                type="text"
                value={element.barcodeConfig.value}
                onChange={e =>
                  update({ barcodeConfig: { ...element.barcodeConfig!, value: e.target.value } })
                }
                placeholder="{{order_no}} or static value"
                className="w-full bg-white border border-[#cbd5e1] rounded px-1.5 py-0.5 text-xs outline-none focus:border-[#6366f1]"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={element.barcodeConfig.displayValue}
                onChange={e =>
                  update({ barcodeConfig: { ...element.barcodeConfig!, displayValue: e.target.checked } })
                }
                className="w-3 h-3"
              />
              <label className="text-[10px] text-[#64748b]">Show text</label>
            </div>
            <Field label="Height" value={element.barcodeConfig.height} onChange={v => update({ barcodeConfig: { ...element.barcodeConfig!, height: v } })} onCommit={() => pushHistory()} />
            <Field label="Width" value={element.barcodeConfig.lineWidth} onChange={v => update({ barcodeConfig: { ...element.barcodeConfig!, lineWidth: v } })} onCommit={() => pushHistory()} />
          </div>
        </Section>
      )}

      {/* QR Code config */}
      {element.type === 'qrcode' && element.qrCodeConfig && (
        <Section title="QR Code">
          <div className="space-y-1.5">
            <div>
              <label className="text-[10px] text-[#64748b] block mb-0.5">Value</label>
              <input
                type="text"
                value={element.qrCodeConfig.value}
                onChange={e =>
                  update({ qrCodeConfig: { ...element.qrCodeConfig!, value: e.target.value } })
                }
                placeholder="{{order_no}} or URL"
                className="w-full bg-white border border-[#cbd5e1] rounded px-1.5 py-0.5 text-xs outline-none focus:border-[#6366f1]"
              />
            </div>
            <div className="flex items-center gap-1">
              <label className="text-[10px] text-[#64748b] w-8">Dark</label>
              <input
                type="color"
                value={safeHex(element.qrCodeConfig.darkColor || '#000000')}
                onChange={e =>
                  update({ qrCodeConfig: { ...element.qrCodeConfig!, darkColor: e.target.value } })
                }
                className="w-6 h-6 rounded border border-[#cbd5e1] cursor-pointer"
              />
            </div>
            <div className="flex items-center gap-1">
              <label className="text-[10px] text-[#64748b] w-8">Light</label>
              <input
                type="color"
                value={safeHex(element.qrCodeConfig.lightColor || '#ffffff')}
                onChange={e =>
                  update({ qrCodeConfig: { ...element.qrCodeConfig!, lightColor: e.target.value } })
                }
                className="w-6 h-6 rounded border border-[#cbd5e1] cursor-pointer"
              />
            </div>
          </div>
        </Section>
      )}

      {/* Dynamic table config */}
      {element.type === 'dynamic-table' && element.dynamicTableConfig && (
        <Section title="Items Table">
          <div className="space-y-2">
            {/* Font */}
            <div>
              <label className="text-[10px] text-[#64748b] block mb-0.5">Font</label>
              <FontPicker
                value={element.style.fontFamily || 'Inter, sans-serif'}
                onChange={css => {
                  const family = css.replace(/[\"']/g, '').split(',')[0].trim();
                  const meta = findFont(family);
                  if (meta) loadGoogleFont(meta.family, meta.weights);
                  updateStyle({ fontFamily: css });
                }}
              />
            </div>
            <Field label="Size" value={element.style.fontSize || 11} onChange={v => updateStyle({ fontSize: v })} onCommit={() => pushHistory()} />
            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center justify-between bg-white border border-[#cbd5e1] rounded p-1">
                <label className="text-[10px] text-[#64748b] pl-1">Body Text</label>
                <input 
                  type="color" 
                  value={safeHex(element.style.color || '#1a1a1a')} 
                  onChange={e => { pushHistory(); updateStyle({ color: e.target.value }); }} 
                  className="w-5 h-5 cursor-pointer border-0 p-0 bg-transparent" 
                />
              </div>
              <div className="flex items-center justify-between bg-white border border-[#cbd5e1] rounded p-1">
                <label className="text-[10px] text-[#64748b] pl-1">Header BG</label>
                <input 
                  type="color" 
                  value={safeHex(element.dynamicTableConfig.headerStyle?.backgroundColor || '#f1f5f9')} 
                  onChange={e => { pushHistory(); update({ dynamicTableConfig: { ...element.dynamicTableConfig!, headerStyle: { ...element.dynamicTableConfig!.headerStyle, backgroundColor: e.target.value } } }); }} 
                  className="w-5 h-5 cursor-pointer border-0 p-0 bg-transparent" 
                />
              </div>
              <div className="flex items-center justify-between bg-white border border-[#cbd5e1] rounded p-1">
                <label className="text-[10px] text-[#64748b] pl-1">Header Text</label>
                <input 
                  type="color" 
                  value={safeHex(element.dynamicTableConfig.headerStyle?.color || '#1a1a1a')} 
                  onChange={e => { pushHistory(); update({ dynamicTableConfig: { ...element.dynamicTableConfig!, headerStyle: { ...element.dynamicTableConfig!.headerStyle, color: e.target.value } } }); }} 
                  className="w-5 h-5 cursor-pointer border-0 p-0 bg-transparent" 
                />
              </div>
            </div>

            {/* Table Variant */}
            <div>
              <label className="text-[10px] text-[#64748b] block mb-0.5">Table Style</label>
              <Select
                value={element.dynamicTableConfig.variant || 'standard'}
                onValueChange={val => { pushHistory(); update({ dynamicTableConfig: { ...element.dynamicTableConfig!, variant: val as 'standard'|'minimal'|'thermal' } }); }}
              >
                <SelectTrigger className="h-[26px] w-full bg-white border border-[#cbd5e1] rounded px-1.5 py-0 text-xs shadow-none outline-none focus:ring-1 focus:ring-[#6366f1]">
                  <SelectValue placeholder="Table Style" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="standard" className="text-xs">Standard Grid</SelectItem>
                  <SelectItem value="minimal" className="text-xs">Minimal Grid (Top/Bottom only)</SelectItem>
                  <SelectItem value="thermal" className="text-xs">Thermal Receipt (Dashed lines)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Toggles */}
            <div className="space-y-1">
              {[
                { key: 'showHeader', label: 'Show Header' },
                { key: 'showSerialNumbers', label: 'Serial Numbers' },
                { key: 'showTotalsRow', label: 'Show Totals Row' },
              ].map(opt => (
                <div key={opt.key} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={(element.dynamicTableConfig as any)[opt.key]}
                    onChange={e => update({
                      dynamicTableConfig: { ...element.dynamicTableConfig!, [opt.key]: e.target.checked }
                    })}
                    className="w-3 h-3"
                  />
                  <label className="text-[10px] text-[#64748b]">{opt.label}</label>
                </div>
              ))}
            </div>

            {/* Columns */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] text-[#64748b] font-semibold">Columns</label>
                <button
                  onClick={() => {
                    const cols = [...element.dynamicTableConfig!.columns];
                    cols.push({ id: crypto.randomUUID(), header: 'Col', field: 'product', width: 80, align: 'left' });
                    update({ dynamicTableConfig: { ...element.dynamicTableConfig!, columns: cols } });
                  }}
                  className="p-0.5 rounded hover:bg-[#e2e8f0]"
                >
                  <Plus size={10} />
                </button>
              </div>
              {element.dynamicTableConfig.columns.map((col, idx) => (
                <div key={col.id} className="flex items-center gap-1 mb-1">
                  <input
                    type="text"
                    value={col.header}
                    onChange={e => {
                      const cols = [...element.dynamicTableConfig!.columns];
                      cols[idx] = { ...col, header: e.target.value };
                      update({ dynamicTableConfig: { ...element.dynamicTableConfig!, columns: cols } });
                    }}
                    className="flex-1 bg-white border border-[#cbd5e1] rounded px-1 py-0.5 text-[10px] outline-none w-0"
                    placeholder="Header"
                  />
                    <Select
                      value={col.field}
                      onValueChange={val => {
                        pushHistory();
                        const cols = [...element.dynamicTableConfig!.columns];
                        cols[idx] = { ...col, field: val };
                        update({ dynamicTableConfig: { ...element.dynamicTableConfig!, columns: cols } });
                      }}
                    >
                      <SelectTrigger className="h-[24px] w-24 bg-white border border-[#cbd5e1] rounded px-1.5 py-0 text-[10px] shadow-none outline-none focus:ring-1 focus:ring-[#6366f1]">
                        <SelectValue placeholder="Field" />
                      </SelectTrigger>
                      <SelectContent>
                        {['id', 'product_name', 'quantity', 'price', 'tax_rate', 'tax_amount', 'line_total', 'mrp', 'discount', 'sku', 'hsn_code', 'weight'].map(f => (
                          <SelectItem key={f} value={f} className="text-[10px]">{f}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  <button
                    onClick={() => {
                      const cols = element.dynamicTableConfig!.columns.filter((_, i) => i !== idx);
                      update({ dynamicTableConfig: { ...element.dynamicTableConfig!, columns: cols } });
                    }}
                    className="p-0.5 rounded hover:bg-destructive/20 text-[#64748b] hover:text-destructive"
                  >
                    <XIcon size={10} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </Section>
      )}

      {/* Opacity */}
      <Section title="Opacity">
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={element.style.opacity ?? 1}
          onMouseDown={() => pushHistory()}
          onChange={e => updateStyle({ opacity: parseFloat(e.target.value) })}
          className="w-full"
        />
      </Section>

      {/* Delete Element */}
      <div className="px-3 pb-3 pt-2">
        <button
          onClick={() => { pushHistory(); dispatch({ type: 'DELETE_ELEMENTS', payload: [element.id] }); }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-white border border-[#fecaca] text-[#ef4444] rounded text-[10px] font-medium hover:bg-[#fef2f2] hover:border-[#f87171] transition-all shadow-sm"
        >
          <Trash2 size={13} /> Delete Element
        </button>
      </div>
    </div>
  );
}

function Section({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  return (
    <div className="border-b" style={{ borderColor: '#e2e4ea' }}>
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-3 py-2 transition-colors hover:bg-black/5"
      >
        <span style={{ fontSize: '10px', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{title}</span>
        <ChevronRight size={12} style={{ color: '#94a3b8', transform: isOpen ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s' }} />
      </button>
      {isOpen && (
        <div className="px-3 pb-3 pt-1">
          {children}
        </div>
      )}
    </div>
  );
}

function Field({
  label, value, onChange, step = 1, onCommit,
}: {
  label: string; value: number; onChange: (v: number) => void; step?: number; onCommit?: () => void;
}) {
  const [localVal, setLocalVal] = React.useState(String(value));
  const [isFocused, setIsFocused] = React.useState(false);

  // Sync ONLY when not focused. This allows typing "0." without it being erased.
  React.useEffect(() => {
    if (!isFocused) {
      setLocalVal(String(value));
    }
  }, [value, isFocused]);

  return (
    <div className="flex items-center gap-1">
      <label className="text-[10px] text-[#64748b] w-8 font-medium">{label}</label>
      <input
        type="number"
        value={localVal}
        step={step}
        onChange={e => {
          setLocalVal(e.target.value);
          const num = parseFloat(e.target.value);
          if (!isNaN(num)) onChange(num);
        }}
        className="flex-1 bg-white border border-[#cbd5e1] rounded px-1.5 py-0.5 text-[10px] text-[#334155] outline-none w-0 transition-colors"
        onFocus={e => {
          setIsFocused(true);
          e.currentTarget.style.borderColor = '#6366f1';
          e.target.select();
        }}
        onBlur={e => {
          setIsFocused(false);
          e.currentTarget.style.borderColor = '#cbd5e1';
          setLocalVal(String(value)); // snap exactly to correct formatted value
          onCommit?.();
        }}
        onKeyDown={e => {
          if (e.key === 'Enter') {
            e.currentTarget.blur();
          }
        }}
      />
    </div>
  );
}

function FilterSlider({
  label, value, min, max, onChange,
}: {
  label: string; value: number; min: number; max: number; onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-0.5">
        <label className="text-[10px] text-[#64748b] font-medium">{label}</label>
        <span className="text-[10px] text-[#64748b] font-mono">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={e => onChange(parseInt(e.target.value))}
        className="w-full h-1 bg-[#cbd5e1] rounded appearance-none cursor-pointer outline-none"
        style={{ accentColor: '#6366f1' }}
      />
    </div>
  );
}

function SmallBtn({ children, onClick, title }: { children: React.ReactNode; onClick: () => void; title?: string }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className="p-1 rounded text-[#64748b] hover:bg-[#e2e8f0] hover:text-[#334155] transition-colors"
    >
      {children}
    </button>
  );
}

function AlignPageBtn({ icon: Icon, title, onClick }: {
  icon: React.ComponentType<{ size?: number }>;
  title: string;
  onClick: () => void;
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      className="flex-1 flex items-center justify-center py-1 rounded text-[#64748b] bg-white border border-[#cbd5e1] hover:bg-[#f8fafc] hover:text-[#334155] hover:border-[#94a3b8] transition-all"
    >
      <Icon size={12} />
    </button>
  );
}
