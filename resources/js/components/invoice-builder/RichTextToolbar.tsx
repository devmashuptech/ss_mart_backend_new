/**
 * RichTextToolbar
 * A floating formatting toolbar that appears above selected text inside a
 * contentEditable element. Uses document.execCommand for formatting so the
 * browser handles all selection/range complexity for us.
 *
 * Key design decision: all buttons use onMouseDown + e.preventDefault() so
 * the contentEditable never loses focus (which would clear the selection).
 */
import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Bold, Italic, Underline, Strikethrough,
  Palette, Eraser, ALargeSmall, Type as TypeIcon,
  AlignLeft, AlignCenter, AlignRight, List, ListOrdered,
  Link2, Unlink, Highlighter, Indent, Outdent, Subscript, Superscript
} from 'lucide-react';
import { GOOGLE_FONTS, loadGoogleFont } from '@/lib/google-fonts';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { safeHex } from '@/lib/utils';

interface Props {
  /** The contentEditable DOM element being edited */
  editingEl: HTMLElement | null;
  /** Triggered when the user applies partial formatting */
  onFormat?: () => void;
  /** Called when color picker opens/closes to prevent the OS dialog from blurring the editor */
  onColorPickerToggle?: (isOpen: boolean) => void;
}

export function RichTextToolbar({ editingEl, onFormat, onColorPickerToggle }: Props) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [color,    setColor]    = useState('#1a1a1a');
  const [highlight, setHighlight] = useState('#ffff00');
  const [fontSize, setFontSize] = useState('14');
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [savedRange, setSavedRange] = useState<Range | null>(null);
  const colorRef = useRef<HTMLInputElement>(null);

  // Track selection changes and position the toolbar
  const updateFromSelection = useCallback(() => {
    if (!editingEl) { setPos(null); return; }

    const sel = window.getSelection();
    
    // Safety Net: Do not collapse the toolbar if the user is actively typing in a 
    // toolbar input (like the new Link UI) or interacting with a font select dropdown.
    if (document.activeElement && (
      document.activeElement.closest('.rich-text-toolbar') || 
      document.activeElement.closest('[role="listbox"]') ||
      document.activeElement.closest('[data-radix-popper-content-wrapper]')
    )) {
      return;
    }

    if (!sel || sel.isCollapsed) { setPos(null); return; }

    // Make sure selection is inside our editing element
    if (!editingEl.contains(sel.anchorNode) || !editingEl.contains(sel.focusNode)) {
      setPos(null);
      return;
    }

    try {
      const range = sel.getRangeAt(0);
      const rect  = range.getBoundingClientRect();
      if (rect.width === 0) { setPos(null); return; }
      setPos({ x: rect.left + rect.width / 2, y: rect.top });
    } catch (_) {
      setPos(null);
    }
  }, [editingEl]);

  useEffect(() => {
    document.addEventListener('selectionchange', updateFromSelection);
    return () => document.removeEventListener('selectionchange', updateFromSelection);
  }, [updateFromSelection]);

  if (!pos || !editingEl) return null;

  // ─── execCommand helpers ─────────────────────────────────────────────────
  const exec = (cmd: string, value?: string) => {
    editingEl.focus();
    document.execCommand(cmd, false, value ?? undefined);
    onFormat?.();
  };

  const applyFontSize = (px: string) => {
    // execCommand fontSize only accepts 1-7; use inline span approach instead
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    editingEl.focus();
    try {
      const range = sel.getRangeAt(0).cloneRange();
      const span  = document.createElement('span');
      span.style.fontSize = `${px}px`;
      // Extract selected content into the span
      span.appendChild(range.extractContents());
      range.insertNode(span);
      // Re-select the span content
      const newRange = document.createRange();
      newRange.selectNodeContents(span);
      sel.removeAllRanges();
      sel.addRange(newRange);
      onFormat?.();
    } catch (_) { /* selection spanning multiple nodes */ }
  };

  const applyFont = (family: string) => {
    exec('fontName', family);
  };

  // ─── Toolbar position (centered above selection, clamped to viewport) ────
  const TOOLBAR_EST_W = 600; // Estimated max width to avoid spilling off edges
  const left = Math.max(8, Math.min(pos.x - TOOLBAR_EST_W / 2, window.innerWidth - TOOLBAR_EST_W - 8));
  const top  = pos.y - 46;

  return createPortal(
    <div
      style={{ position: 'fixed', left, top, width: 'max-content', zIndex: 9999 }}
      // CRITICAL: preventDefault prevents the editor from losing focus when
      // user clicks a toolbar button, which would clear the text selection.
      onMouseDown={e => {
        // Only prevent default if we're not clicking an input, generic select, or our new Radix combobox triggers
        const target = e.target as Element;
        if (target.tagName === 'SELECT' || target.tagName === 'INPUT' || target.closest('[role="combobox"]')) return;
        e.preventDefault();
      }}
      className="rich-text-toolbar bg-background border border-border rounded-lg shadow-2xl flex items-center gap-px p-1 select-none"
    >
      {/* Bold */}
      <TBtn title="Bold (Ctrl+B)"       onClick={() => exec('bold')}>
        <Bold size={13} />
      </TBtn>
      {/* Italic */}
      <TBtn title="Italic (Ctrl+I)"     onClick={() => exec('italic')}>
        <Italic size={13} />
      </TBtn>
      {/* Underline */}
      <TBtn title="Underline (Ctrl+U)"  onClick={() => exec('underline')}>
        <Underline size={13} />
      </TBtn>
      {/* Strikethrough */}
      <TBtn title="Strikethrough"       onClick={() => exec('strikeThrough')}>
        <Strikethrough size={13} />
      </TBtn>

      <Sep />
      
      {/* Alignment */}
      <TBtn title="Align Left"          onClick={() => exec('justifyLeft')}>
        <AlignLeft size={13} />
      </TBtn>
      <TBtn title="Align Center"        onClick={() => exec('justifyCenter')}>
        <AlignCenter size={13} />
      </TBtn>
      <TBtn title="Align Right"         onClick={() => exec('justifyRight')}>
        <AlignRight size={13} />
      </TBtn>

      <Sep />

      {/* Lists */}
      <TBtn title="Bullet List"         onClick={() => exec('insertUnorderedList')}>
        <List size={13} />
      </TBtn>
      <TBtn title="Numbered List"       onClick={() => exec('insertOrderedList')}>
        <ListOrdered size={13} />
      </TBtn>

      <Sep />

      {/* Indentation */}
      <TBtn title="Decrease Indent"     onClick={() => exec('outdent')}>
        <Outdent size={13} />
      </TBtn>
      <TBtn title="Increase Indent"     onClick={() => exec('indent')}>
        <Indent size={13} />
      </TBtn>

      <Sep />

      {/* Math / Technical Typing */}
      <TBtn title="Subscript"           onClick={() => exec('subscript')}>
        <Subscript size={13} />
      </TBtn>
      <TBtn title="Superscript"         onClick={() => exec('superscript')}>
        <Superscript size={13} />
      </TBtn>

      <Sep />

      {/* Hyperlinks */}
      <TBtn title="Insert Link"         onClick={() => {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0) {
          setSavedRange(sel.getRangeAt(0).cloneRange());
        }
        setShowLinkInput(!showLinkInput);
      }}>
        <Link2 size={13} />
      </TBtn>
      <TBtn title="Remove Link"         onClick={() => exec('unlink')}>
        <Unlink size={13} />
      </TBtn>

      <Sep />

      {/* Font Family inline selection */}
      <Select
        onValueChange={family => {
          if (family && family !== 'default') {
            const meta = GOOGLE_FONTS.find(f => f.family === family);
            if (meta) {
              loadGoogleFont(meta.family, meta.weights);
            }
            const span = document.createElement('span');
            span.style.fontFamily = `"${family}", ${meta?.category === 'serif' ? 'serif' : 'sans-serif'}`;
            const sel = window.getSelection();
            if (sel && !sel.isCollapsed) {
              try {
                const range = sel.getRangeAt(0).cloneRange();
                span.appendChild(range.extractContents());
                range.insertNode(span);
                const newRange = document.createRange();
                newRange.selectNodeContents(span);
                sel.removeAllRanges();
                sel.addRange(newRange);
                // Ensure focus goes back to content editable
                editingEl.focus();
                onFormat?.();
              } catch (_) {}
            }
          }
        }}
        onOpenChange={(open) => {
          if (!open) {
            setTimeout(() => editingEl.focus(), 0);
          }
        }}
      >
        <SelectTrigger className="h-[24px] px-1.5 gap-1 bg-transparent border-0 hover:bg-[#e2e8f0] focus:ring-0 shadow-none rounded cursor-pointer w-[90px] text-[10px] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-1.5 overflow-hidden">
            <TypeIcon size={12} className="shrink-0 text-[#64748b]" />
            <span className="truncate block"><SelectValue placeholder="Font" /></span>
          </div>
        </SelectTrigger>
        <SelectContent className="z-[999]">
          <SelectItem value="default" className="text-[10px]">Default Font</SelectItem>
          {GOOGLE_FONTS.map(f => (
            <SelectItem key={f.family} value={f.family} className="text-[10px]">
              {f.family}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Font size quick picks */}
      <Select
        value={fontSize.toString()}
        onValueChange={val => {
          setFontSize(val);
          applyFontSize(val);
          setTimeout(() => editingEl.focus(), 0);
        }}
        onOpenChange={(open) => {
          if (!open) {
            setTimeout(() => editingEl.focus(), 0);
          }
        }}
      >
        <SelectTrigger className="h-[24px] px-1.5 gap-1 bg-transparent border-0 hover:bg-[#e2e8f0] focus:ring-0 shadow-none rounded cursor-pointer w-[66px] text-[10px] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-1.5 overflow-hidden">
            <ALargeSmall size={13} className="shrink-0 text-[#64748b]" />
            <span className="truncate block"><SelectValue placeholder="Size" /></span>
          </div>
        </SelectTrigger>
        <SelectContent className="z-[999] min-w-[50px]">
          {[8,9,10,11,12,14,16,18,20,22,24,28,32,36,42,48,60,72].map(s => (
            <SelectItem key={s} value={s.toString()} className="text-[10px] font-mono">
              {s}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Sep />

      {/* Colors (Fore / Hilite) */}
      <div className="flex items-center gap-0.5 px-0.5">
        <label className="relative flex flex-col items-center justify-center w-7 h-7 hover:bg-muted rounded cursor-pointer shrink-0 group title='Text Color'">
          <Palette size={13} className="text-foreground mb-0.5 group-hover:text-primary transition-colors" />
          <div className="w-3 h-1 rounded flex-shrink-0" style={{ backgroundColor: color }} />
          <input 
            type="color" 
            value={safeHex(color)} 
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
            onChange={e => { setColor(e.target.value); exec('foreColor', e.target.value); }}
            onClick={() => onColorPickerToggle?.(true)}
            onBlur={() => onColorPickerToggle?.(false)}
          />
        </label>
        
        <label className="relative flex flex-col items-center justify-center w-7 h-7 hover:bg-muted rounded cursor-pointer shrink-0 group title='Highlight Color'">
          <Highlighter size={13} className="text-foreground mb-0.5 group-hover:text-primary transition-colors" />
          <div className="w-3 h-1 rounded flex-shrink-0" style={{ backgroundColor: highlight }} />
          <input 
            type="color" 
            value={safeHex(highlight)} 
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
            onChange={e => { setHighlight(e.target.value); exec('hiliteColor', e.target.value); exec('backColor', e.target.value); }}
            onClick={() => onColorPickerToggle?.(true)}
            onBlur={() => onColorPickerToggle?.(false)}
          />
        </label>
      </div>

      <Sep />

      {/* Remove all formatting */}
      <TBtn title="Clear Formatting" onClick={() => exec('removeFormat')}>
        <Eraser size={13} />
      </TBtn>

      {/* Link Popover */}
      {showLinkInput && (
        <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 p-2 bg-background border border-border rounded shadow-xl flex items-center gap-2 z-50">
          <input
            type="url"
            value={linkUrl}
            onChange={e => setLinkUrl(e.target.value)}
            className="text-xs border border-border rounded px-2 py-1 w-48 text-foreground bg-background focus:outline-none focus:border-primary"
            placeholder="https://..."
            autoFocus
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                const sel = window.getSelection();
                if (sel && savedRange) {
                  sel.removeAllRanges();
                  sel.addRange(savedRange);
                }
                exec('createLink', linkUrl);
                setShowLinkInput(false);
                setLinkUrl('https://');
                setTimeout(() => editingEl.focus(), 0);
              }
              if (e.key === 'Escape') {
                setShowLinkInput(false);
                setTimeout(() => editingEl.focus(), 0);
              }
            }}
          />
          <button 
            onClick={() => {
              const sel = window.getSelection();
              if (sel && savedRange) {
                sel.removeAllRanges();
                sel.addRange(savedRange);
              }
              exec('createLink', linkUrl);
              setShowLinkInput(false);
              setLinkUrl('https://');
              setTimeout(() => editingEl.focus(), 0);
            }}
            className="bg-primary text-primary-foreground text-xs px-2.5 py-1 rounded hover:opacity-90 font-medium whitespace-nowrap"
          >
            Apply
          </button>
        </div>
      )}
    </div>,
    document.body
  );
}

// ─── Helper components ───────────────────────────────────────────────────────
function Sep() {
  return <div className="w-px h-4 bg-border mx-0.5 shrink-0" />;
}

function TBtn({
  title, onClick, children, className = '',
}: {
  title?: string;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={`w-7 h-7 flex items-center justify-center rounded hover:bg-muted transition-colors text-foreground shrink-0 ${className}`}
    >
      {children}
    </button>
  );
}
