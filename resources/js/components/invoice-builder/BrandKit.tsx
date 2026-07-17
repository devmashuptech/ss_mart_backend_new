import { useState, useEffect, useRef } from 'react';
import type { BrandKit as BrandKitType } from '@/types/invoice-builder';
import { useInvoiceBuilder } from '@/contexts/InvoiceBuilderContext';
import {
  Plus, X, Upload, Palette, Type as TypeIcon, Image as ImageIcon, ChevronRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { findFont, loadGoogleFont } from '@/lib/google-fonts';

const STORAGE_KEY = 'invoice-builder-brand-kit';

function loadBrandKit(): BrandKitType {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch (_) { /* ignore */ }
  return { colors: [], fonts: [], logos: [] };
}

function saveBrandKit(kit: BrandKitType) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(kit));
}

export function BrandKitPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, dispatch, pushHistory } = useInvoiceBuilder();
  const [kit, setKit] = useState<BrandKitType>(loadBrandKit);
  const [newColor, setNewColor] = useState('#6366f1');
  const [newFont, setNewFont] = useState('');
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    saveBrandKit(kit);
  }, [kit]);

  if (!open) return null;

  const addColor = () => {
    if (!kit.colors.includes(newColor)) {
      setKit({ ...kit, colors: [...kit.colors, newColor] });
    }
  };

  const removeColor = (color: string) => {
    setKit({ ...kit, colors: kit.colors.filter(c => c !== color) });
  };

  const addFont = () => {
    if (newFont.trim() && !kit.fonts.includes(newFont.trim())) {
      setKit({ ...kit, fonts: [...kit.fonts, newFont.trim()] });
      setNewFont('');
    }
  };

  const removeFont = (font: string) => {
    setKit({ ...kit, fonts: kit.fonts.filter(f => f !== font) });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const src = ev.target?.result as string;
      setKit({ ...kit, logos: [...kit.logos, { name: file.name, src }] });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const removeLogo = (idx: number) => {
    setKit({ ...kit, logos: kit.logos.filter((_, i) => i !== idx) });
  };

  const applyColor = (color: string) => {
    if (state.selectedIds.length === 0) {
      navigator.clipboard.writeText(color);
      toast.success('Color copied to clipboard!', { style: { fontSize: '11px' } });
      return;
    }
    pushHistory();
    state.selectedIds.forEach(id => {
      const el = state.template.elements.find(e => e.id === id);
      if (!el) return;
      if (el.type === 'text') {
        dispatch({ type: 'UPDATE_ELEMENT', payload: { id, changes: { style: { ...el.style, color } } } });
      } else {
        dispatch({ type: 'UPDATE_ELEMENT', payload: { id, changes: { style: { ...el.style, backgroundColor: color, borderColor: color } } } });
      }
    });
    toast.success('Brand color applied!', { style: { fontSize: '11px' } });
  };

  const applyFont = (font: string) => {
    if (state.selectedIds.length === 0) {
      navigator.clipboard.writeText(font);
      toast.success('Font name copied to clipboard!', { style: { fontSize: '11px' } });
      return;
    }
    pushHistory();
    state.selectedIds.forEach(id => {
      const el = state.template.elements.find(e => e.id === id);
      if (!el) return;
      if (el.type === 'text') {
        const meta = findFont(font);
        if (meta) loadGoogleFont(meta.family, meta.weights);
        dispatch({ type: 'UPDATE_ELEMENT', payload: { id, changes: { style: { ...el.style, fontFamily: font } } } });
      }
    });
    toast.success('Brand font applied!', { style: { fontSize: '11px' } });
  };

  const insertLogoAsElement = (logo: { name: string; src: string }) => {
    pushHistory();
    const maxZ = 100; // Will be recalculated by addElement
    const el = {
      type: 'image' as const,
      x: 100,
      y: 100,
      width: 120,
      height: 120,
      rotation: 0,
      locked: false,
      visible: true,
      src: logo.src,
      style: {},
    };
    // Use dispatch directly with proper id
    dispatch({
      type: 'ADD_ELEMENT',
      payload: {
        ...el,
        id: crypto.randomUUID(),
        zIndex: maxZ + 1,
      },
    });
  };

  if (!open) return null;

  return (
    <div className="w-60 bg-builder-surface border-r border-builder-border flex flex-col shadow-xl shrink-0">
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-builder-border">
        <span className="text-xs font-semibold text-builder-surface-foreground uppercase tracking-wider flex items-center gap-1.5">
          <Palette size={13} />
          Brand Kit
        </span>
        <button onClick={onClose} className="p-1 rounded hover:bg-builder-border text-muted-foreground">
          <ChevronRight size={14} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {/* Brand Colors */}
        <div>
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1">
            <Palette size={10} /> Colors
          </p>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {kit.colors.map(color => (
              <div key={color} className="relative group">
                <div
                  onClick={() => applyColor(color)}
                  className="w-7 h-7 rounded-md border border-builder-border cursor-pointer shadow-sm hover:scale-110 transition-transform active:scale-95"
                  style={{ backgroundColor: color }}
                  title={`${color}\nClick to apply to selection (or copy)`}
                />
                <button
                  onClick={() => removeColor(color)}
                  className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-destructive text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X size={8} />
                </button>
              </div>
            ))}
          </div>
          <div className="flex gap-1">
            <input
              type="color"
              value={newColor}
              onChange={e => setNewColor(e.target.value)}
              className="w-7 h-7 rounded border border-builder-border cursor-pointer"
            />
            <button
              onClick={addColor}
              className="flex-1 flex items-center justify-center gap-1 text-[10px] py-1 bg-builder-border text-builder-surface-foreground rounded hover:bg-muted transition-colors"
            >
              <Plus size={10} /> Add Color
            </button>
          </div>
        </div>

        {/* Brand Fonts */}
        <div>
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1">
            <TypeIcon size={10} /> Fonts
          </p>
          <div className="space-y-1 mb-2">
            {kit.fonts.map(font => (
              <div key={font} className="flex items-center gap-1 text-xs px-2 py-1 bg-builder-border/50 rounded group/font hover:bg-builder-border cursor-pointer" onClick={() => applyFont(font)} title="Click to apply to selection (or copy)">
                <span className="flex-1 truncate select-none" style={{ fontFamily: font }}>{font}</span>
                <button onClick={(e) => { e.stopPropagation(); removeFont(font); }} className="p-0.5 hover:text-destructive active:scale-95 transition-transform">
                  <X size={10} />
                </button>
              </div>
            ))}
          </div>
          <div className="flex gap-1">
            <input
              type="text"
              value={newFont}
              onChange={e => setNewFont(e.target.value)}
              placeholder="Font name..."
              className="flex-1 bg-background border border-builder-border rounded px-2 py-1 text-xs outline-none focus:border-builder-active"
              onKeyDown={e => e.key === 'Enter' && addFont()}
            />
            <button
              onClick={addFont}
              className="p-1 bg-builder-border rounded hover:bg-muted"
            >
              <Plus size={12} />
            </button>
          </div>
        </div>

        {/* Brand Logos */}
        <div>
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1">
            <ImageIcon size={10} /> Logos
          </p>
          <input ref={logoInputRef} type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
          <div className="grid grid-cols-2 gap-2 mb-2">
            {kit.logos.map((logo, idx) => (
              <div key={idx} className="relative group">
                <img
                  src={logo.src}
                  alt={logo.name}
                  className="w-full h-16 object-contain rounded border border-builder-border bg-white cursor-pointer hover:border-builder-active"
                  onClick={() => insertLogoAsElement(logo)}
                  title="Click to add to canvas"
                />
                <button
                  onClick={() => removeLogo(idx)}
                  className="absolute -top-1 -right-1 w-4 h-4 bg-destructive text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X size={8} />
                </button>
              </div>
            ))}
          </div>
          <button
            onClick={() => logoInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-1 text-[10px] py-2 border-2 border-dashed border-builder-border rounded text-muted-foreground hover:border-builder-active hover:text-builder-active transition-colors"
          >
            <Upload size={12} /> Upload Logo
          </button>
        </div>
      </div>
    </div>
  );
}
