import { useState } from 'react';
import { useInvoiceBuilder } from '@/contexts/InvoiceBuilderContext';
import { PAGE_PRESETS } from '@/types/invoice-builder';
import { Link } from '@inertiajs/react';
import { saveOrUpdateTemplate, generateTemplateFromAI } from '@/lib/template-api';
import { toast } from 'sonner';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Undo2, Redo2, ZoomIn, ZoomOut, Grid3x3, Magnet, Eye, Download, Save,
  LayoutTemplate, AlignLeft, AlignCenter, AlignRight,
  AlignStartVertical, AlignCenterVertical, AlignEndVertical,
  Ruler, Layers, AlignHorizontalDistributeCenter, AlignVerticalDistributeCenter,
  ArrowLeft, Sparkles, ChevronDown, FileText,
  Copy, Clipboard as ClipboardIcon, Scissors, Trash2, ChevronsUp, ChevronsDown,
  Eraser, Bold, Italic, Underline, Strikethrough, AlignJustify, HelpCircle
} from 'lucide-react';
import type { ElementStyle } from '@/types/invoice-builder';
import { FontPicker } from '@/components/invoice-builder/FontPicker';
import { BordersDropdown } from '@/components/invoice-builder/BordersDropdown';

type RibbonTab = 'home' | 'page' | 'view';

export function TopBar() {
  const { state, dispatch, pushHistory } = useInvoiceBuilder();
  const { viewport, showGrid, snapEnabled, template, selectedIds, showRulers, gridSize, clipboard } = state;
  const [activeTab, setActiveTab] = useState<RibbonTab>('home');
  const [saving, setSaving] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  const hasSelection = selectedIds.length > 0;
  const hasClipboard = clipboard.length > 0;

  const setZoom = (z: number) => {
    const clamped = Math.min(5, Math.max(0.1, z));
    dispatch({ type: 'SET_VIEWPORT', payload: { zoom: clamped } });
  };

  const handleSave = async () => {
    setSaving('saving');
    try {
      const savedTemp = await saveOrUpdateTemplate(template);
      if (savedTemp.id && savedTemp.id !== template.id) {
        dispatch({ type: 'SET_TEMPLATE_ID', payload: String(savedTemp.id) });
      }
      setSaving('saved');
      setTimeout(() => setSaving('idle'), 2000);
    } catch (e) {
      console.error('Save failed', e);
      setSaving('error');
      setTimeout(() => setSaving('idle'), 2000);
    }
  };

  const alignElements = (direction: 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom') => {
    if (selectedIds.length < 2) return;
    const selected = template.elements.filter(e => selectedIds.includes(e.id));
    pushHistory();
    const bounds = {
      minX: Math.min(...selected.map(e => e.x)),
      maxX: Math.max(...selected.map(e => e.x + e.width)),
      minY: Math.min(...selected.map(e => e.y)),
      maxY: Math.max(...selected.map(e => e.y + e.height)),
    };
    selected.forEach(el => {
      let changes: Partial<typeof el> = {};
      switch (direction) {
        case 'left': changes = { x: bounds.minX }; break;
        case 'center-h': changes = { x: (bounds.minX + bounds.maxX) / 2 - el.width / 2 }; break;
        case 'right': changes = { x: bounds.maxX - el.width }; break;
        case 'top': changes = { y: bounds.minY }; break;
        case 'center-v': changes = { y: (bounds.minY + bounds.maxY) / 2 - el.height / 2 }; break;
        case 'bottom': changes = { y: bounds.maxY - el.height }; break;
      }
      dispatch({ type: 'UPDATE_ELEMENT', payload: { id: el.id, changes } });
    });
  };

  const textElements = template.elements.filter(e => selectedIds.includes(e.id) && e.type === 'text');
  const hasTextSelected = textElements.length > 0;
  
  const currentFontWeight = hasTextSelected ? textElements[0].style.fontWeight || 400 : 400;
  const isBold = Number(currentFontWeight) > 500;
  const isItalic = hasTextSelected ? textElements.every(e => e.style.fontStyle === 'italic') : false;
  const isUnderline = hasTextSelected ? textElements.every(e => e.style.textDecoration === 'underline') : false;
  const isStrikethrough = hasTextSelected ? textElements.every(e => e.style.textDecoration === 'line-through') : false;
  const currentAlign = hasTextSelected ? textElements[0].style.textAlign || 'left' : 'left';
  const currentFontFamily = hasTextSelected ? textElements[0].style.fontFamily || 'Inter' : 'Inter';
  const currentFontSize = hasTextSelected ? textElements[0].style.fontSize || 14 : 14;

  const updateSelectedText = (changes: Partial<ElementStyle>) => {
    if (!hasTextSelected) return;
    pushHistory();
    textElements.forEach(el => {
      dispatch({
        type: 'UPDATE_ELEMENT',
        payload: { id: el.id, changes: { style: { ...el.style, ...changes } } }
      });
    });
  };

  return (
    <div className="tour-topbar flex flex-col shrink-0 select-none" style={{ fontFamily: "'Inter', 'Segoe UI', sans-serif" }}>
      {/* ═══ TITLE BAR ═══ */}
      <div
        className="h-9 flex items-center px-2 gap-2 shrink-0"
        style={{
          background: 'linear-gradient(180deg, #2d2d3a 0%, #1e1e2a 100%)',
          borderBottom: '1px solid #3a3a4e',
        }}
      >
        <Link
          href="/admin/bill-templates"
          className="flex items-center gap-1.5 px-2 py-1 rounded text-gray-300 hover:text-white hover:bg-white/10 transition-colors text-xs"
        >
          <ArrowLeft size={13} />
          <span className="hidden sm:inline">Back</span>
        </Link>

        <div className="w-px h-4 bg-gray-600 mx-1" />

        <FileText size={14} className="text-indigo-400 shrink-0" />
        <input
          className="bg-transparent text-sm font-medium text-gray-100 border-none outline-none w-44 placeholder:text-gray-500"
          value={template.name}
          onChange={(e) => dispatch({ type: 'SET_TEMPLATE_NAME', payload: e.target.value })}
          placeholder="Untitled Template"
        />

        <div className="flex-1" />

        {/* AI Generate */}
        <div className="tour-ai-btn relative">
          <input
            type="file" accept="image/*" className="hidden" id="ai-generate-input"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const toastId = toast.loading('AI is parsing your image...');
              try {
                const res = await generateTemplateFromAI(file);
                if (res && res.elements) {
                  dispatch({ type: 'SET_TEMPLATE', payload: { ...template, elements: res.elements } });
                  toast.success('Template perfectly generated by AI!', { id: toastId });
                } else { throw new Error('Invalid JSON schema'); }
              } catch { toast.error('AI Processing Failed', { id: toastId }); }
              e.target.value = '';
            }}
          />
          <button
            onClick={() => document.getElementById('ai-generate-input')?.click()}
            className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors"
            style={{ background: 'rgba(139, 92, 246, 0.2)', color: '#c4b5fd', border: '1px solid rgba(139, 92, 246, 0.3)' }}
            title="Upload image to map structural template via Vision AI"
          >
            <Sparkles size={12} />
            AI Generate
          </button>
        </div>

        {/* Save */}
        <button
          data-save-btn
          onClick={handleSave}
          disabled={saving === 'saving'}
          className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md transition-all"
          style={{
            background: saving === 'saved' ? 'rgba(34, 197, 94, 0.2)' : saving === 'error' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(99, 102, 241, 0.15)',
            color: saving === 'saved' ? '#86efac' : saving === 'error' ? '#fca5a5' : '#a5b4fc',
            border: `1px solid ${saving === 'saved' ? 'rgba(34, 197, 94, 0.3)' : saving === 'error' ? 'rgba(239, 68, 68, 0.3)' : 'rgba(99, 102, 241, 0.25)'}`,
          }}
          title={saving === 'saving' ? 'Saving...' : saving === 'saved' ? 'Saved!' : saving === 'error' ? 'Save failed' : 'Save (Ctrl+S)'}
        >
          <Save size={12} />
          {saving === 'saving' ? 'Saving...' : saving === 'saved' ? 'Saved!' : 'Save'}
        </button>

        {/* Export */}
        <button
          onClick={() => dispatch({ type: 'SET_PREVIEW_MODE', payload: true })}
          className="tour-preview-btn p-1.5 rounded transition-colors text-gray-400 hover:text-white hover:bg-white/10"
          title="Export / Print"
        >
          <Download size={14} />
        </button>

        {/* Tour/Help Button */}
        <button
          onClick={() => window.dispatchEvent(new Event('start-builder-tour'))}
          className="tour-help-btn p-1.5 rounded transition-colors text-gray-400 hover:text-white hover:bg-white/10 ml-2 border-l border-gray-600 pl-3"
          title="Restart Tour Guide"
        >
          <HelpCircle size={14} />
        </button>
      </div>

      {/* ═══ TAB BAR ═══ */}
      <div
        className="h-8 flex items-end px-2 gap-0 shrink-0"
        style={{
          background: 'linear-gradient(180deg, #f0f1f5 0%, #e8e9ee 100%)',
          borderBottom: '1px solid #d1d3da',
        }}
      >
        {(['home', 'page', 'view'] as RibbonTab[]).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className="relative px-5 py-1.5 text-[11px] font-semibold uppercase tracking-wide transition-colors rounded-t-md"
            style={{
              background: activeTab === tab ? '#ffffff' : 'transparent',
              color: activeTab === tab ? '#1e1e2e' : '#64748b',
              borderTop: activeTab === tab ? '2px solid #6366f1' : '2px solid transparent',
              borderLeft: activeTab === tab ? '1px solid #d1d3da' : '1px solid transparent',
              borderRight: activeTab === tab ? '1px solid #d1d3da' : '1px solid transparent',
              borderBottom: activeTab === tab ? '1px solid #ffffff' : 'none',
              marginBottom: activeTab === tab ? '-1px' : '0',
              zIndex: activeTab === tab ? 2 : 1,
            }}
          >
            {tab}
          </button>
        ))}

        <div className="flex-1" />

        {/* Page size in tab bar */}
        <div className="flex items-center gap-1 pb-1">
          <Select
            value={Object.entries(PAGE_PRESETS).find(
              ([, v]) => v.width === template.page.width && v.height === template.page.height
            )?.[0] || 'custom'}
            onValueChange={(val) => {
              const preset = PAGE_PRESETS[val];
              if (preset) {
                pushHistory();
                dispatch({ type: 'SET_PAGE', payload: preset });
              }
            }}
          >
            <SelectTrigger className="h-[22px] text-[10px] bg-white border border-gray-300 focus:ring-0 rounded px-2 py-0 text-gray-700 outline-none hover:border-indigo-400 cursor-pointer w-[120px] shadow-none">
              <SelectValue placeholder="Preset Size" />
            </SelectTrigger>
            <SelectContent className="z-[300]">
              {Object.entries(PAGE_PRESETS).map(([k, v]) => (
                <SelectItem key={k} value={k} className="text-[11px] cursor-pointer">
                  {v.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* ═══ RIBBON CONTENT ═══ */}
      <div
        className="h-10 flex items-center px-3 gap-0.5 shrink-0"
        style={{
          background: '#ffffff',
          borderBottom: '1px solid #e2e4ea',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
        }}
      >
        {activeTab === 'home' && (
          <>
            {/* Undo / Redo */}
            <RibbonGroup label="History">
              <RBtn onClick={() => dispatch({ type: 'UNDO' })} tip="Undo (Ctrl+Z)">
                <Undo2 size={15} />
              </RBtn>
              <RBtn onClick={() => dispatch({ type: 'REDO' })} tip="Redo (Ctrl+Y)">
                <Redo2 size={15} />
              </RBtn>
            </RibbonGroup>

            <RibbonSep />

            {/* Zoom */}
            <RibbonGroup label="Zoom">
              <RBtn onClick={() => setZoom(viewport.zoom - 0.1)} tip="Zoom Out">
                <ZoomOut size={15} />
              </RBtn>
              <span className="text-[11px] text-gray-600 w-10 text-center font-mono font-medium">
                {Math.round(viewport.zoom * 100)}%
              </span>
              <RBtn onClick={() => setZoom(viewport.zoom + 0.1)} tip="Zoom In">
                <ZoomIn size={15} />
              </RBtn>
            </RibbonGroup>

            <RibbonSep />

            {/* Font */}
            <RibbonGroup label="Font">
              {/* Family */}
              <div className="w-[120px]">
                <FontPicker
                  value={currentFontFamily}
                  onChange={(val) => updateSelectedText({ fontFamily: val })}
                  disabled={!hasTextSelected}
                />
              </div>
              
              {/* Size */}
              <div className="w-[50px] ml-1">
                <Select
                  disabled={!hasTextSelected}
                  value={String(currentFontSize)}
                  onValueChange={(val) => updateSelectedText({ fontSize: parseInt(val, 10) })}
                >
                  <SelectTrigger className="h-[26px] text-[11px] w-full bg-transparent border border-gray-200 hover:border-gray-300 rounded px-2 py-0 shadow-none focus:ring-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[300]">
                    {[8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 48, 72].map(s => (
                      <SelectItem key={s} value={String(s)} className="text-[11px]">{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="w-px h-5 bg-gray-200 mx-1" />

              {/* Inc/Dec */}
              <RBtn disabled={!hasTextSelected} onClick={() => updateSelectedText({ fontSize: currentFontSize + 1 })} tip="Increase Font Size"><span className="text-[11px] font-bold leading-none">A^</span></RBtn>
              <RBtn disabled={!hasTextSelected} onClick={() => updateSelectedText({ fontSize: Math.max(1, currentFontSize - 1) })} tip="Decrease Font Size"><span className="text-[9px] font-bold leading-none mt-1">A_</span></RBtn>

              <div className="w-px h-5 bg-gray-200 mx-1" />

              {/* Formatting */}
              <RBtn disabled={!hasTextSelected} active={isBold} onClick={() => updateSelectedText({ fontWeight: isBold ? 400 : 700 })} tip="Bold (Ctrl+B)"><Bold size={14} /></RBtn>
              <RBtn disabled={!hasTextSelected} active={isItalic} onClick={() => updateSelectedText({ fontStyle: isItalic ? 'normal' : 'italic' })} tip="Italic (Ctrl+I)"><Italic size={14} /></RBtn>
              <RBtn disabled={!hasTextSelected} active={isUnderline} onClick={() => updateSelectedText({ textDecoration: isUnderline ? 'none' : 'underline' })} tip="Underline (Ctrl+U)"><Underline size={14} /></RBtn>
              <RBtn disabled={!hasTextSelected} active={isStrikethrough} onClick={() => updateSelectedText({ textDecoration: isStrikethrough ? 'none' : 'line-through' })} tip="Strikethrough"><Strikethrough size={14} /></RBtn>
            </RibbonGroup>

            <RibbonSep />

            {/* Paragraph Text Align */}
            <RibbonGroup label="Paragraph">
              <RBtn disabled={!hasTextSelected} active={currentAlign === 'left'} onClick={() => updateSelectedText({ textAlign: 'left' })} tip="Align Left"><AlignLeft size={14} /></RBtn>
              <RBtn disabled={!hasTextSelected} active={currentAlign === 'center'} onClick={() => updateSelectedText({ textAlign: 'center' })} tip="Align Center"><AlignCenter size={14} /></RBtn>
              <RBtn disabled={!hasTextSelected} active={currentAlign === 'right'} onClick={() => updateSelectedText({ textAlign: 'right' })} tip="Align Right"><AlignRight size={14} /></RBtn>
              <RBtn disabled={!hasTextSelected} active={currentAlign === 'justify'} onClick={() => updateSelectedText({ textAlign: 'justify' })} tip="Justify"><AlignJustify size={14} /></RBtn>

              <div className="w-px h-5 bg-gray-200 mx-1" />

              <BordersDropdown 
                style={(template.elements.find(e => e.id === selectedIds[0])?.style || {}) as any}
                onChange={(changes) => {
                  pushHistory();
                  selectedIds.forEach(id => {
                    const el = template.elements.find(e => e.id === id);
                    if (el) {
                      dispatch({ 
                        type: 'UPDATE_ELEMENT', 
                        payload: { id, changes: { style: { ...el.style, ...changes } } } 
                      });
                    }
                  });
                }}
                disabled={selectedIds.length === 0}
              />
            </RibbonGroup>

            <RibbonSep />

            {/* Alignment (when 2+ selected) */}
            {selectedIds.length >= 2 && (
              <>
                <RibbonGroup label="Align">
                  <RBtn onClick={() => alignElements('left')} tip="Align Left"><AlignLeft size={14} /></RBtn>
                  <RBtn onClick={() => alignElements('center-h')} tip="Align Center H"><AlignCenter size={14} /></RBtn>
                  <RBtn onClick={() => alignElements('right')} tip="Align Right"><AlignRight size={14} /></RBtn>
                  <RBtn onClick={() => alignElements('top')} tip="Align Top"><AlignStartVertical size={14} /></RBtn>
                  <RBtn onClick={() => alignElements('center-v')} tip="Align Center V"><AlignCenterVertical size={14} /></RBtn>
                  <RBtn onClick={() => alignElements('bottom')} tip="Align Bottom"><AlignEndVertical size={14} /></RBtn>
                </RibbonGroup>
                <RibbonSep />
              </>
            )}

            {/* Distribute (3+) */}
            {selectedIds.length >= 3 && (
              <>
                <RibbonGroup label="Distribute">
                  <RBtn onClick={() => { pushHistory(); dispatch({ type: 'TIDY_UP', payload: 'horizontal' }); }} tip="Distribute H">
                    <AlignHorizontalDistributeCenter size={14} />
                  </RBtn>
                  <RBtn onClick={() => { pushHistory(); dispatch({ type: 'TIDY_UP', payload: 'vertical' }); }} tip="Distribute V">
                    <AlignVerticalDistributeCenter size={14} />
                  </RBtn>
                </RibbonGroup>
                <RibbonSep />
              </>
            )}

            {/* Clipboard */}
            <RibbonGroup label="Clipboard">
              <RBtn disabled={!hasSelection} onClick={() => { pushHistory(); dispatch({ type: 'CUT_ELEMENTS' }); }} tip="Cut">
                <Scissors size={14} className={hasSelection ? '' : 'opacity-40'} />
              </RBtn>
              <RBtn disabled={!hasSelection} onClick={() => dispatch({ type: 'COPY_ELEMENTS' })} tip="Copy">
                <Copy size={14} className={hasSelection ? '' : 'opacity-40'} />
              </RBtn>
              <RBtn disabled={!hasClipboard} onClick={() => { pushHistory(); dispatch({ type: 'PASTE_ELEMENTS' }); }} tip="Paste">
                <ClipboardIcon size={14} className={hasClipboard ? '' : 'opacity-40'} />
              </RBtn>
              <RBtn disabled={!hasSelection} onClick={() => { pushHistory(); dispatch({ type: 'DELETE_ELEMENTS', payload: selectedIds }); }} tip="Delete">
                <Trash2 size={14} className={hasSelection ? 'text-red-500' : 'opacity-40 text-red-500'} />
              </RBtn>
            </RibbonGroup>

            <RibbonSep />

            {/* Arrange */}
            <RibbonGroup label="Arrange">
              <RBtn disabled={!hasSelection} onClick={() => { pushHistory(); selectedIds.forEach(id => dispatch({ type: 'REORDER_ELEMENT', payload: { id, direction: 'up' } })); }} tip="Bring Forward">
                <ChevronsUp size={14} className={hasSelection ? '' : 'opacity-40'} />
              </RBtn>
              <RBtn disabled={!hasSelection} onClick={() => { pushHistory(); selectedIds.forEach(id => dispatch({ type: 'REORDER_ELEMENT', payload: { id, direction: 'down' } })); }} tip="Send Backward">
                <ChevronsDown size={14} className={hasSelection ? '' : 'opacity-40'} />
              </RBtn>
            </RibbonGroup>
          </>
        )}

        {activeTab === 'page' && (
          <>
            {/* Grid */}
            <RibbonGroup label="Grid">
              <RBtn onClick={() => dispatch({ type: 'TOGGLE_GRID' })} active={showGrid} tip="Toggle Grid">
                <Grid3x3 size={15} />
              </RBtn>
              <div className="flex items-center gap-0.5 bg-gray-100 rounded px-1 h-6">
                <button
                  onClick={() => dispatch({ type: 'SET_GRID_SIZE', payload: gridSize - 1 })}
                  disabled={gridSize <= 1}
                  className="w-4 h-4 flex items-center justify-center rounded text-gray-600 hover:bg-gray-200 disabled:opacity-30 text-[10px] font-bold"
                >−</button>
                <input
                  type="number" min={1} max={50} step={1} value={gridSize}
                  onChange={e => { const v = parseInt(e.target.value, 10); if (!isNaN(v)) dispatch({ type: 'SET_GRID_SIZE', payload: v }); }}
                  className="w-7 text-center text-[10px] bg-transparent border-none outline-none text-gray-700 font-mono"
                  title="Grid size (mm)"
                />
                <button
                  onClick={() => dispatch({ type: 'SET_GRID_SIZE', payload: gridSize + 1 })}
                  disabled={gridSize >= 200}
                  className="w-4 h-4 flex items-center justify-center rounded text-gray-600 hover:bg-gray-200 disabled:opacity-30 text-[10px] font-bold"
                >+</button>
              </div>
            </RibbonGroup>

            <RibbonSep />

            {/* Snap & Rulers */}
            <RibbonGroup label="Guides">
              <RBtn onClick={() => dispatch({ type: 'TOGGLE_SNAP' })} active={snapEnabled} tip="Snap to Grid">
                <Magnet size={15} />
              </RBtn>
              <RBtn onClick={() => dispatch({ type: 'TOGGLE_RULERS' })} active={showRulers} tip="Rulers (Shift+R)">
                <Ruler size={15} />
              </RBtn>
            </RibbonGroup>

            <RibbonSep />

            {/* Clear Canvas */}
            <RibbonGroup label="Canvas">
              <RBtn onClick={() => {
                if (window.confirm('Are you sure you want to clear the entire canvas? This cannot be undone by history.')) {
                  pushHistory();
                  dispatch({ type: 'SET_TEMPLATE', payload: { ...template, elements: [] } });
                }
              }} tip="Clear Canvas">
                <Eraser size={15} className="text-red-500" />
              </RBtn>
            </RibbonGroup>
          </>
        )}

        {activeTab === 'view' && (
          <>
            {/* Preview & Panels */}
            <RibbonGroup label="Preview">
              <RBtn onClick={() => dispatch({ type: 'SET_PREVIEW_MODE', payload: true })} tip="Preview (Print)">
                <Eye size={15} />
              </RBtn>
            </RibbonGroup>

            <RibbonSep />

            <RibbonGroup label="Panels">
              <RBtn onClick={() => dispatch({ type: 'TOGGLE_TEMPLATE_GALLERY' })} tip="Templates Gallery">
                <LayoutTemplate size={15} />
              </RBtn>
              <RBtn onClick={() => dispatch({ type: 'TOGGLE_LAYERS_PANEL' })} active={state.showLayersPanel} tip="Layers">
                <Layers size={15} />
              </RBtn>
            </RibbonGroup>
          </>
        )}
      </div>
    </div>
  );
}

/* ─── Ribbon sub-components ─── */

function RibbonGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center">
      <div className="flex items-center gap-0.5 px-1">
        {children}
      </div>
      <span className="text-[8px] text-gray-400 uppercase tracking-wider leading-none mt-0.5">{label}</span>
    </div>
  );
}

function RibbonSep() {
  return <div className="w-px h-7 bg-gray-200 mx-2 shrink-0" />;
}

function RBtn({
  children, onClick, active, tip, disabled,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  active?: boolean;
  tip?: string;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      title={tip}
      className={`w-7 h-7 flex items-center justify-center rounded transition-all ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
      style={{
        background: active ? '#ede9fe' : 'transparent',
        color: active ? '#6366f1' : '#475569',
        boxShadow: active ? 'inset 0 0 0 1px #c4b5fd' : 'none',
      }}
      onMouseEnter={e => { if (!active && !disabled) { e.currentTarget.style.background = '#f1f5f9'; } }}
      onMouseLeave={e => { if (!active && !disabled) { e.currentTarget.style.background = 'transparent'; } }}
    >
      {children}
    </button>
  );
}
