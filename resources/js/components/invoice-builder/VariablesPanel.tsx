import { useInvoiceBuilder } from '@/contexts/InvoiceBuilderContext';
import { VARIABLES, VARIABLE_CATEGORIES } from '@/lib/variable-registry';
import { Copy, X, Search } from 'lucide-react';
import { useState } from 'react';

export function VariablesPanel() {
  const { state, dispatch, addElement, pushHistory } = useInvoiceBuilder();
  const [search, setSearch] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!state.showVariablesPanel) return null;

  const filteredVars = search
    ? VARIABLES.filter(
        v =>
          v.label.toLowerCase().includes(search.toLowerCase()) ||
          v.key.toLowerCase().includes(search.toLowerCase())
      )
    : VARIABLES;

  const handleInsertAsElement = (varKey: string) => {
    pushHistory();
    addElement({
      type: 'text',
      x: 50,
      y: 100,
      width: 200,
      height: 30,
      rotation: 0,
      locked: false,
      visible: true,
      content: `{{${varKey}}}`,
      variableKey: varKey,
      style: { fontSize: 14, fontWeight: 400, color: '#1a1a1a' },
    });
    dispatch({ type: 'SET_TOOL_MODE', payload: 'select' });
  };

  const handleCopyPlaceholder = (varKey: string) => {
    navigator.clipboard.writeText(`{{${varKey}}}`);
    setCopiedKey(varKey);
    setTimeout(() => setCopiedKey(null), 1500);
  };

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
          Variables
        </span>
        <button
          onClick={() => dispatch({ type: 'TOGGLE_VARIABLES_PANEL' })}
          className="p-0.5 rounded transition-colors"
          style={{ color: '#94a3b8' }}
          onMouseEnter={e => { e.currentTarget.style.background = '#e2e4ea'; e.currentTarget.style.color = '#475569'; }}
          onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = '#94a3b8'; }}
          title="Close variables panel"
        >
          <X size={13} />
        </button>
      </div>

      {/* Search */}
      <div className="px-3 py-2" style={{ borderBottom: '1px solid #e2e4ea' }}>
        <div className="relative">
          <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search variables..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full bg-white border rounded pl-7 pr-2 py-1 text-xs outline-none"
            style={{ borderColor: '#d1d5db', color: '#334155' }}
            onFocus={e => e.currentTarget.style.borderColor = '#6366f1'}
            onBlur={e => e.currentTarget.style.borderColor = '#d1d5db'}
          />
        </div>
      </div>

      {/* Variables list */}
      <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: 'thin' }}>
        {VARIABLE_CATEGORIES.map(cat => {
          const vars = filteredVars.filter(v => v.category === cat.key);
          if (vars.length === 0) return null;
          return (
            <div key={cat.key} style={{ borderBottom: '1px solid #e2e4ea' }}>
              <div className="px-3 py-1.5" style={{ background: '#f1f2f6' }}>
                <span style={{ fontSize: '9px', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  {cat.label}
                </span>
              </div>
              {vars.map(v => (
                <div
                  key={v.key}
                  className="px-3 py-1.5 cursor-pointer group flex items-center gap-1 transition-colors"
                  style={{ borderBottom: '1px solid #f8fafc' }}
                  onMouseEnter={e => e.currentTarget.style.background = '#ede9fe'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <div className="flex-1 min-w-0" onClick={() => handleInsertAsElement(v.key)}>
                    <div className="text-xs font-medium text-foreground truncate" style={{ color: '#334155' }}>{v.label}</div>
                    <div className="text-[10px] font-mono truncate" style={{ color: '#64748b' }}>
                      {`{{${v.key}}}`}
                    </div>
                  </div>
                  <button
                    title="Copy placeholder"
                    onClick={(e) => { e.stopPropagation(); handleCopyPlaceholder(v.key); }}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded transition-all"
                    style={{ background: '#e2e8f0' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#cbd5e1'}
                    onMouseLeave={e => e.currentTarget.style.background = '#e2e8f0'}
                  >
                    <Copy size={11} className={copiedKey === v.key ? 'text-green-600' : 'text-slate-600'} />
                  </button>
                </div>
              ))}
            </div>
          );
        })}
      </div>

      {/* Tip */}
      <div className="p-3" style={{ borderTop: '1px solid #e2e4ea', background: '#f8fafc' }}>
        <p className="text-[9px] leading-relaxed" style={{ color: '#64748b' }}>
          Click a variable to insert as text. Use <code className="px-1 rounded" style={{ background: '#e2e8f0', color: '#475569' }}>{'{{key}}'}</code> syntax in any text element.
        </p>
      </div>
    </div>
  );
}
