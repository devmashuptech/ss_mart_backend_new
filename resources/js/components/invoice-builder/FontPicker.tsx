import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Search, ChevronDown, X } from 'lucide-react';
import { GOOGLE_FONTS, loadGoogleFont, toFontFamilyCSS } from '@/lib/google-fonts';

const CATEGORY_LABELS: Record<string, string> = {
  'sans-serif':  'Sans-Serif',
  'serif':       'Serif',
  'monospace':   'Monospace',
  'display':     'Display',
  'handwriting': 'Handwriting',
};
const CATEGORY_ORDER = ['sans-serif', 'serif', 'monospace', 'display', 'handwriting'];
const DROPDOWN_W     = 240;
const DROPDOWN_MAX_H = 360;

interface Props {
  value: string;      // CSS font-family string, e.g. '"Inter", sans-serif'
  onChange: (css: string) => void;
  disabled?: boolean;
}

function parseFamilyName(css: string): string {
  return css.replace(/["']/g, '').split(',')[0].trim();
}

// Track already-loaded families so FontRow initial state is correct
export { loadGoogleFont };  // re-export so PropertiesPanel can import from one place

export function FontPicker({ value, onChange, disabled }: Props) {
  const [open, setOpen]               = useState(false);
  const [query, setQuery]             = useState('');
  const [category, setCategory]       = useState('all');
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const triggerRef  = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchRef   = useRef<HTMLInputElement>(null);

  const currentFamily = parseFamilyName(value);

  // Ensure the current font is loaded so the trigger button renders in the right typeface
  useEffect(() => {
    const font = GOOGLE_FONTS.find(f => f.family === currentFamily);
    if (font) loadGoogleFont(font.family, font.weights);
  }, [currentFamily]);

  // Compute fixed position from the trigger's screen rect, so the portal
  // is never clipped by any overflow:hidden/auto ancestor.
  const openDropdown = useCallback(() => {
    if (!triggerRef.current) return;
    const r = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - r.bottom;
    const spaceAbove = r.top;
    const h   = Math.min(DROPDOWN_MAX_H, Math.max(spaceBelow, spaceAbove) - 8);
    const top = spaceBelow >= spaceAbove ? r.bottom + 4 : r.top - h - 4;

    let left = r.right - DROPDOWN_W;
    if (left < 8) left = 8;
    if (left + DROPDOWN_W > window.innerWidth - 8) left = window.innerWidth - DROPDOWN_W - 8;

    setDropdownStyle({ position: 'fixed', top, left, width: DROPDOWN_W, maxHeight: h, zIndex: 9999 });
    setOpen(true);
  }, []);

  // ─── Outside-click / scroll / Escape handling ────────────────────────────
  // KEY FIX: use containment checks instead of stopPropagation.
  // Native document listeners fire before React synthetic handlers, so
  // stopPropagation() inside JSX onMouseDown is always too late.
  useEffect(() => {
    if (!open) return;

    const onMouseDown = (e: MouseEvent) => {
      // Clicks inside the trigger or dropdown → ignore
      if (triggerRef.current?.contains(e.target as Node))  return;
      if (dropdownRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };

    const onScroll = (e: Event) => {
      // Scrolling inside the dropdown list is fine; outside scroll closes it
      if (dropdownRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', onMouseDown, true); // capture so we get it first
    document.addEventListener('scroll',    onScroll,    true);
    window.addEventListener('keydown',     onKey);
    return () => {
      document.removeEventListener('mousedown', onMouseDown, true);
      document.removeEventListener('scroll',    onScroll,    true);
      window.removeEventListener('keydown',     onKey);
    };
  }, [open]);

  // Auto-focus search input
  useEffect(() => {
    if (open) setTimeout(() => searchRef.current?.focus(), 30);
  }, [open]);

  const handleToggle = useCallback(() => {
    if (disabled) return;
    if (open) setOpen(false); else openDropdown();
  }, [disabled, open, openDropdown]);

  const handleSelect = useCallback((family: string, cat: string) => {
    const font = GOOGLE_FONTS.find(f => f.family === family)!;
    loadGoogleFont(font.family, font.weights);
    onChange(toFontFamilyCSS(family, cat));
    setOpen(false);
    setQuery('');
  }, [onChange]);

  const filtered = GOOGLE_FONTS.filter(f =>
    f.family.toLowerCase().includes(query.toLowerCase()) &&
    (category === 'all' || f.category === category)
  );

  const grouped = CATEGORY_ORDER.reduce<Record<string, typeof GOOGLE_FONTS>>((acc, cat) => {
    const items = filtered.filter(f => f.category === cat);
    if (items.length) acc[cat] = items;
    return acc;
  }, {});

  // ─── Portal dropdown ─────────────────────────────────────────────────────
  const dropdown = open ? (
    <div
      ref={dropdownRef}
      style={dropdownStyle}
      className="bg-white border border-gray-200 rounded-lg shadow-xl flex flex-col overflow-hidden ring-1 ring-black/5"
    >
      {/* Search */}
      <div className="flex items-center gap-2 px-3 py-2.5 border-b border-gray-100 shrink-0 bg-gray-50/50">
        <Search size={14} className="text-gray-400 shrink-0" />
        <input
          ref={searchRef}
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search fonts…"
          className="flex-1 bg-transparent outline-none text-xs text-gray-800 placeholder:text-gray-400"
        />
        {query && (
          <button onClick={() => setQuery('')} className="text-gray-400 hover:text-gray-600 shrink-0 transition-colors">
            <X size={12} />
          </button>
        )}
      </div>

      {/* Category filter tabs */}
      <div className="flex gap-1.5 px-2.5 py-2 border-b border-gray-100 shrink-0 overflow-x-auto scrollbar-hide select-none">
        {['all', ...CATEGORY_ORDER].map(cat => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`shrink-0 text-[10px] px-2.5 py-1 rounded-md font-medium tracking-wide transition-colors ${
              category === cat
                ? 'bg-indigo-100 text-indigo-700 shadow-sm'
                : 'text-gray-500 hover:bg-gray-100 hover:text-gray-700'
            }`}
          >
            {cat === 'all' ? 'All' : CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {/* Font list */}
      <div className="overflow-y-auto flex-1 pb-1">
        {Object.entries(grouped).map(([cat, fonts]) => (
          <div key={cat}>
            <div className="sticky top-0 bg-white/95 backdrop-blur-sm px-3 py-1.5 text-[9px] font-bold text-gray-400 uppercase tracking-widest border-b border-gray-100 z-10 shadow-sm">
              {CATEGORY_LABELS[cat]}
            </div>
            <div className="py-1">
              {fonts.map(font => (
                <FontRow
                  key={font.family}
                  font={font}
                  isActive={font.family === currentFamily}
                  onSelect={() => handleSelect(font.family, font.category)}
                />
              ))}
            </div>
          </div>
        ))}
        {Object.keys(grouped).length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
            <Search size={24} className="text-gray-300 mb-2" />
            <p className="text-sm font-medium text-gray-600 mb-1">No fonts found</p>
            <p className="text-xs text-gray-400">Try adjusting your search query</p>
          </div>
        )}
      </div>
    </div>
  ) : null;

  return (
    <div className="relative w-full">
      {/* Trigger button — rendered in normal DOM tree */}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        className={`w-full flex items-center justify-between gap-1 bg-white border border-gray-200 rounded px-2 text-xs text-gray-800 outline-none focus:border-indigo-400 hover:border-gray-300 shadow-sm transition-all ${disabled ? 'opacity-50 cursor-not-allowed bg-gray-50' : ''}`}
        style={{ fontFamily: value, height: 26 }}
      >
        <span className="truncate leading-none pt-0.5">{currentFamily}</span>
        <ChevronDown
          size={12}
          className={`shrink-0 text-gray-400 transition-transform duration-200 ${open ? 'rotate-180 text-indigo-500' : ''}`}
          style={{ fontFamily: 'inherit' }} // prevent font leaking into icon
        />
      </button>

      {/* Portal → rendered at document.body, bypasses all overflow clips */}
      {typeof document !== 'undefined' && createPortal(dropdown, document.body)}
    </div>
  );
}

// ─── Lazy font-preview row ──────────────────────────────────────────────────
// Uses IntersectionObserver so we only load a font's CSS when the row
// scrolls into view — avoids firing 150+ network requests at once.
// Bug fixed: seeds `loaded` from the already-loaded Set so previously-loaded
// fonts display immediately on re-render without waiting for the observer.
function isAlreadyLoaded(family: string) {
  // Check if any <link> in <head> already loads this family
  return Array.from(document.querySelectorAll('link[rel=stylesheet]'))
    .some(l => (l as HTMLLinkElement).href.includes(encodeURIComponent(family).replace(/%20/g, '+')) ||
               (l as HTMLLinkElement).href.includes(family.replace(/ /g, '+')));
}

function FontRow({ font, isActive, onSelect }: {
  font: typeof GOOGLE_FONTS[0];
  isActive: boolean;
  onSelect: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [loaded, setLoaded] = useState(() => isAlreadyLoaded(font.family));

  useEffect(() => {
    if (loaded) return; // already showing preview font
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        loadGoogleFont(font.family, font.weights);
        setLoaded(true);
        obs.disconnect();
      }
    }, { threshold: 0 });
    obs.observe(el);
    return () => obs.disconnect();
  }, [font, loaded]);

  return (
    <button
      ref={ref}
      onClick={onSelect}
      className={`w-full text-left px-4 py-2 flex items-center justify-between gap-3 transition-colors ${
        isActive
          ? 'bg-indigo-50 text-indigo-700'
          : 'hover:bg-gray-50 text-gray-700'
      }`}
    >
      <span
        className="text-[14px] truncate leading-tight tracking-wide"
        style={{ fontFamily: loaded ? toFontFamilyCSS(font.family, font.category) : undefined }}
      >
        {font.family}
      </span>
      <span className="text-[10px] text-gray-400 shrink-0 font-medium bg-gray-100/50 px-1.5 py-0.5 rounded shadow-sm">{font.weights.length}w</span>
    </button>
  );
}
