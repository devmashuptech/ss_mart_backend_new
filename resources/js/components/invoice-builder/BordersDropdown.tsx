import { useState, useRef, useEffect } from 'react';
import { 
  PlusSquare, MinusSquare, PanelBottom, PanelTop, PanelLeft, PanelRight, Square, LayoutGrid
} from 'lucide-react';
import { ElementStyle } from '@/types/invoice-builder';

interface Props {
  style: ElementStyle;
  onChange: (changes: Partial<ElementStyle>) => void;
  disabled?: boolean;
}

export function BordersDropdown({ style, onChange, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const sides = style.borderSides || { top: true, right: true, bottom: true, left: true };
  const hasAnyBorder = (style.borderWidth || 0) > 0 && (sides.top || sides.bottom || sides.left || sides.right);

  // Default width if activating from 0
  const toggleSides = (newSides: Partial<typeof sides>) => {
    onChange({
      borderWidth: (style.borderWidth || 0) === 0 ? 1 : style.borderWidth,
      borderSides: { ...sides, ...newSides }
    });
  };

  useEffect(() => {
    if (!open) return;
    const clickOutside = (e: MouseEvent) => {
      if (triggerRef.current?.contains(e.target as Node)) return;
      if (dropdownRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', clickOutside, true);
    return () => document.removeEventListener('mousedown', clickOutside, true);
  }, [open]);

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen(!open)}
        className={`w-7 h-7 flex items-center justify-center rounded transition-colors ${
          disabled ? 'opacity-50 cursor-not-allowed' : 'hover:bg-indigo-50 hover:text-indigo-600'
        } ${hasAnyBorder ? 'text-indigo-600 bg-indigo-50/50' : 'text-slate-600'}`}
        title="Borders"
      >
        <Square size={14} />
      </button>

      {open && (
        <div 
          ref={dropdownRef}
          className="absolute top-full left-0 mt-1 min-w-[200px] bg-white border border-gray-200 rounded-md shadow-lg z-50 flex flex-col py-1"
        >
          <div className="px-3 py-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-widest border-b border-gray-100 bg-gray-50/50">
            Borders
          </div>
          
          <button onClick={() => { toggleSides({ bottom: !sides.bottom }); }} className="w-full flex items-center px-4 py-2 gap-3 text-xs text-gray-700 hover:bg-gray-100 transition-colors">
            <PanelBottom size={14} className={sides.bottom ? 'text-indigo-600' : 'text-gray-400'} /> Bottom Border
          </button>
          <button onClick={() => { toggleSides({ top: !sides.top }); }} className="w-full flex items-center px-4 py-2 gap-3 text-xs text-gray-700 hover:bg-gray-100 transition-colors">
            <PanelTop size={14} className={sides.top ? 'text-indigo-600' : 'text-gray-400'} /> Top Border
          </button>
          <button onClick={() => { toggleSides({ left: !sides.left }); }} className="w-full flex items-center px-4 py-2 gap-3 text-xs text-gray-700 hover:bg-gray-100 transition-colors">
            <PanelLeft size={14} className={sides.left ? 'text-indigo-600' : 'text-gray-400'} /> Left Border
          </button>
          <button onClick={() => { toggleSides({ right: !sides.right }); }} className="w-full flex items-center px-4 py-2 gap-3 text-xs text-gray-700 hover:bg-gray-100 transition-colors">
            <PanelRight size={14} className={sides.right ? 'text-indigo-600' : 'text-gray-400'} /> Right Border
          </button>

          <div className="h-px bg-gray-100 my-1"></div>

          <button onClick={() => { onChange({ borderWidth: 0, borderSides: { top: false, bottom: false, left: false, right: false } }); }} className="w-full flex items-center px-4 py-2 gap-3 text-xs text-gray-700 hover:bg-gray-100 transition-colors">
            <MinusSquare size={14} className="text-gray-400" /> No Border
          </button>
          <button onClick={() => { onChange({ borderWidth: (style.borderWidth || 0) === 0 ? 1 : style.borderWidth, borderSides: { top: true, bottom: true, left: true, right: true } }); }} className="w-full flex items-center px-4 py-2 gap-3 text-xs text-gray-700 hover:bg-gray-100 transition-colors">
            <LayoutGrid size={14} className={(sides.top && sides.bottom && sides.left && sides.right && (style.borderWidth || 0) > 0) ? 'text-indigo-600' : 'text-gray-400'} /> All Borders
          </button>
        </div>
      )}
    </div>
  );
}
