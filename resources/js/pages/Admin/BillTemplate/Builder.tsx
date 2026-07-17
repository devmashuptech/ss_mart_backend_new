import { Head, usePage } from '@inertiajs/react';
import { InvoiceBuilderProvider, useInvoiceBuilder } from '@/contexts/InvoiceBuilderContext';
import { Canvas } from '@/components/invoice-builder/Canvas';
import { TopBar } from '@/components/invoice-builder/TopBar';
import { ElementsSidebar } from '@/components/invoice-builder/ElementsSidebar';
import { PropertiesPanel } from '@/components/invoice-builder/PropertiesPanel';
import { VariablesPanel } from '@/components/invoice-builder/VariablesPanel';
import { PrintPreview } from '@/components/invoice-builder/PrintPreview';
import { TemplateGallery } from '@/components/invoice-builder/TemplateGallery';
import { LayersPanel } from '@/components/invoice-builder/LayersPanel';
import { CanvasContextMenu } from '@/components/invoice-builder/CanvasContextMenu';
import { BuilderTour } from '@/components/invoice-builder/BuilderTour';

function InvoiceBuilderInner() {
  const { state, dispatch, pushHistory } = useInvoiceBuilder();

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      <TopBar />
      <div className="flex flex-1 overflow-hidden relative">
        <CanvasContextMenu>
          <div className="tour-sidebar flex flex-row h-full"><ElementsSidebar /></div>
          <div className="tour-canvas flex-1 relative flex overflow-hidden"><Canvas /></div>
          <div className="tour-variables"><VariablesPanel /></div>
          <div className="tour-properties"><PropertiesPanel /></div>
          <div className="tour-layers"><LayersPanel /></div>
        </CanvasContextMenu>
      </div>
      {/* ═══ STATUS BAR ═══ */}
      <div
        className="h-6 flex items-center px-3 gap-4 shrink-0 select-none"
        style={{
          background: 'linear-gradient(180deg, #f4f5f7 0%, #ebedf0 100%)',
          borderTop: '1px solid #d4d6dc',
          fontSize: '10px',
          color: '#64748b',
          fontFamily: "'Inter', 'Segoe UI', sans-serif",
        }}
      >
        <span className="font-medium">{state.template.page.name || 'Custom'}</span>
        <span>{state.template.page.width}mm × {state.template.page.height}mm</span>
        <div className="w-px h-3 bg-gray-300" />
        <span>
          {state.selectedIds.length === 0
            ? `${state.template.elements.length} elements`
            : state.selectedIds.length === 1
              ? '1 element selected'
              : `${state.selectedIds.length} elements selected`}
        </span>
        <div className="flex-1" />
        <div className="flex items-center gap-2">
          <input
            type="range"
            min={10} max={300} step={5}
            value={Math.round(state.viewport.zoom * 100)}
            onChange={(e) => dispatch({ type: 'SET_VIEWPORT', payload: { zoom: parseInt(e.target.value) / 100 } })}
            className="w-20 h-1 accent-indigo-500 cursor-pointer"
            style={{ accentColor: '#6366f1' }}
          />
          <span className="font-mono font-medium w-10 text-right">{Math.round(state.viewport.zoom * 100)}%</span>
        </div>
      </div>
      <PrintPreview />
      <TemplateGallery />
      <BuilderTour />
    </div>
  );
}

export default function BillTemplateBuilder() {
  const { initialTemplate } = usePage().props as any;

  return (
    <>
      <Head title={initialTemplate ? `Edit: ${initialTemplate.name}` : "New Bill Template"} />
      <InvoiceBuilderProvider initialTemplate={initialTemplate}>
        <InvoiceBuilderInner />
      </InvoiceBuilderProvider>
    </>
  );
}
