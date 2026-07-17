import { useState, useEffect, useCallback } from 'react';
import { useInvoiceBuilder } from '@/contexts/InvoiceBuilderContext';
import { STARTER_TEMPLATES } from '@/lib/starter-templates';
import { loadTemplates, saveOrUpdateTemplate, deleteTemplate, setDefaultTemplate } from '@/lib/template-api';
import type { InvoiceTemplate } from '@/types/invoice-builder';
import { PAGE_PRESETS } from '@/types/invoice-builder';
import { X, Trash2, FileText, Plus, Sparkles, Loader2, Star } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function TemplateGallery() {
  const { state, dispatch, pushHistory } = useInvoiceBuilder();
  const [savedTemplates, setSavedTemplates] = useState<InvoiceTemplate[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const templates = await loadTemplates();
      setSavedTemplates(templates);
    } catch (_) { /* ignore */ }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (state.showTemplateGallery) fetchTemplates();
  }, [state.showTemplateGallery, fetchTemplates]);

  if (!state.showTemplateGallery) return null;

  const handleLoadTemplate = (tmpl: InvoiceTemplate) => {
    pushHistory();
    dispatch({ type: 'SET_TEMPLATE', payload: JSON.parse(JSON.stringify(tmpl)) });
    dispatch({ type: 'TOGGLE_TEMPLATE_GALLERY' });
  };

  const handleLoadStarter = (idx: number) => {
    const starter = STARTER_TEMPLATES[idx];
    const tmpl = starter.factory();
    pushHistory();
    dispatch({ type: 'SET_TEMPLATE', payload: tmpl });
    dispatch({ type: 'TOGGLE_TEMPLATE_GALLERY' });
  };

  const handleSaveCurrent = async () => {
    try {
      await saveOrUpdateTemplate(state.template);
      await fetchTemplates();
    } catch (_) { /* ignore */ }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteTemplate(id);
      setSavedTemplates(prev => prev.filter(t => String(t.id) !== String(id)));
    } catch (_) { /* ignore */ }
  };

  const handleSetDefault = async (id: string, type: 'A4' | '80mm' | '58mm' | '') => {
    if (!type) return;
    try {
      await setDefaultTemplate(id, type as 'A4' | '80mm' | '58mm');
      setSavedTemplates(prev => prev.map(t => {
        // Remove this type from any other template
        if (t.default_for === type) {
          return { ...t, default_for: null };
        }
        // Apply it to the target template
        if (String(t.id) === id) {
          return { ...t, default_for: type };
        }
        return t;
      }));
    } catch (_) { /* ignore */ }
  };

  const handleCreateBlank = () => {
    const blank: InvoiceTemplate = {
      id: crypto.randomUUID(),
      name: 'Untitled Invoice',
      page: PAGE_PRESETS.a4_portrait,
      elements: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    pushHistory();
    dispatch({ type: 'SET_TEMPLATE', payload: blank });
    dispatch({ type: 'TOGGLE_TEMPLATE_GALLERY' });
  };

  return (
    <div className="fixed inset-0 z-[200] bg-slate-900/20 backdrop-blur-[2px] p-4 flex items-center justify-center animate-in fade-in duration-200">
      <div className="bg-white border border-slate-300 rounded-lg shadow-2xl w-full max-w-2xl flex flex-col max-h-[85vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2.5">
            <FileText className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-700">Template Gallery</h2>
          </div>
          <button
            onClick={() => dispatch({ type: 'TOGGLE_TEMPLATE_GALLERY' })}
            className="text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 h-7 w-7 flex items-center justify-center rounded transition-colors"
            title="Close"
          >
            <span className="block text-sm font-bold leading-none">✕</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 bg-white space-y-8 custom-scrollbar">
          {/* Quick actions */}
          <div className="flex gap-2.5">
            <button
              onClick={handleCreateBlank}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <Plus size={16} className="text-slate-500" />
              Blank Template
            </button>
            <button
              onClick={handleSaveCurrent}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-primary text-white rounded-md text-sm font-medium hover:bg-primary/90 transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:ring-offset-1"
            >
              <FileText size={16} className="text-white/80" />
              Save Current
            </button>
          </div>

          {/* Starter templates */}
          <div className="tour-starter-templates space-y-3.5">
            <h3 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-3">
              <Sparkles size={12} />
              Starter Templates
              <div className="h-px bg-slate-100 flex-1 ml-1" />
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {STARTER_TEMPLATES.map((starter, idx) => (
                <button
                  key={idx}
                  onClick={() => handleLoadStarter(idx)}
                  className="group text-left bg-white border border-slate-200 p-4 rounded-md transition-all duration-200 hover:bg-slate-50 hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  <div className="text-sm font-semibold text-slate-700 mb-1 leading-none">{starter.name}</div>
                  <div className="text-[11px] text-slate-500 leading-snug">{starter.description}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Saved templates */}
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-400">
              <Loader2 size={20} className="animate-spin mb-3" />
              <span className="text-[11px] font-medium uppercase tracking-wider">Loading templates...</span>
            </div>
          ) : savedTemplates.length > 0 && (
            <div className="space-y-3.5 pb-2">
              <h3 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-3">
                Saved Templates
                <div className="h-px bg-slate-100 flex-1" />
              </h3>
              <div className="space-y-2.5">
                {savedTemplates.map(tmpl => {
                  const isDefault = !!tmpl.default_for;
                  return (
                    <div
                      key={tmpl.id}
                      className={`flex items-center justify-between p-3 border rounded-md transition-colors bg-white ${
                        isDefault ? 'border-primary/40 bg-primary/5 shadow-sm' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 hover:shadow-sm'
                      }`}
                    >
                      <button
                        onClick={() => handleLoadTemplate(tmpl)}
                        className="flex-1 text-left"
                      >
                        <div className="flex items-center gap-2.5 mb-1.5">
                          <span className="text-sm font-semibold text-slate-700">{tmpl.name}</span>
                          {isDefault && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-primary/10 text-primary uppercase tracking-wider border border-primary/20">
                              Default {tmpl.default_for}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {tmpl.elements.length} components · {tmpl.page.name} · {new Date(tmpl.updatedAt).toLocaleDateString()}
                        </div>
                      </button>
                      <div className="flex items-center gap-3 pl-3">
                        <Select
                          value={tmpl.default_for || 'none'}
                          onValueChange={(val) => {
                            const newDefault = val === 'none' ? '' : val;
                            handleSetDefault(String(tmpl.id), newDefault as 'A4'|'80mm'|'58mm'|'');
                          }}
                        >
                          <SelectTrigger 
                            onClick={(e) => e.stopPropagation()}
                            className={`h-7 text-[11px] font-medium rounded px-2 outline-none w-[130px] shadow-none ${
                                isDefault 
                                  ? 'bg-primary/5 text-primary border-primary/20 hover:bg-primary/10' 
                                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-white hover:border-slate-300'
                              }`}
                          >
                            <SelectValue placeholder="-- Set Default --" />
                          </SelectTrigger>
                          <SelectContent className="z-[300]">
                            <SelectItem value="none" className="text-[11px]">-- Clear Default --</SelectItem>
                            <SelectItem value="A4" className="text-[11px]">Default A4</SelectItem>
                            <SelectItem value="80mm" className="text-[11px]">Default 80mm</SelectItem>
                            <SelectItem value="58mm" className="text-[11px]">Default 58mm</SelectItem>
                          </SelectContent>
                        </Select>

                        <div className="w-px h-5 bg-slate-200"></div>

                        <button
                          onClick={(e) => { e.stopPropagation(); handleDelete(String(tmpl.id)); }}
                          className="p-1.5 rounded text-slate-400 hover:bg-red-50 hover:text-red-500 transition-colors shrink-0"
                          title="Delete template"
                        >
                          <Trash2 size={16} strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
