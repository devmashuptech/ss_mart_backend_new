import React, { useState, useEffect } from 'react';
import { Joyride, EventData, STATUS, Step, TooltipRenderProps } from 'react-joyride';
import { useInvoiceBuilder } from '@/contexts/InvoiceBuilderContext';

// -- CUSTOM TOOLTIP DESIGN --
function CustomTooltip({
  continuous,
  index,
  step,
  backProps,
  closeProps,
  primaryProps,
  skipProps,
  tooltipProps,
  size,
}: TooltipRenderProps) {
  return (
    <div
      {...tooltipProps}
      className="bg-white rounded-xl shadow-2xl overflow-hidden border border-indigo-100 flex flex-col font-sans"
      style={{ width: '380px', maxWidth: '90vw' }}
    >
        {/* Header Ribbon */}
        <div className="h-1.5 w-full bg-gradient-to-r from-indigo-500 to-purple-500" />
        
        {/* Progress Counter overlay */}
        <div className="flex justify-between items-start px-5 pt-4">
            <span className="text-[10px] uppercase font-bold tracking-wider text-indigo-500 bg-indigo-50 px-2 py-0.5 rounded-full">
            Step {index + 1} of {size}
            </span>
            <button {...closeProps} className="text-gray-400 hover:text-gray-600 transition-colors p-1" title="Close">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6L6 18"/><path d="M6 6l12 12"/></svg>
            </button>
        </div>

        {/* Content */}
        <div className="px-5 pb-2 pt-3 text-left">
            {step.title && (
            <h3 className="text-base font-bold text-slate-800 mb-1">{step.title}</h3>
            )}
            <div className="text-[13px] text-slate-600 leading-relaxed font-medium">
            {step.content}
            </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 pb-5 pt-4 mt-2 flex items-center justify-between border-t border-gray-100/60 bg-slate-50/50">
            <div>
            {index > 0 && (
                <button
                {...backProps}
                className="text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors py-1.5 px-2 rounded-md hover:bg-indigo-50"
                >
                Back
                </button>
            )}
            </div>
            <div className="flex items-center gap-2">
            {!step.target || index !== size - 1 ? (
                <button
                {...skipProps}
                className="text-xs font-medium text-slate-400 hover:text-red-500 transition-colors py-1 px-2"
                >
                Skip
                </button>
            ) : null}
            <button
                {...primaryProps}
                className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold py-2 px-4 rounded-lg shadow-sm shadow-indigo-200 transition-all flex items-center gap-1"
            >
                {continuous && index === size - 1 ? 'Finish!' : 'Next'}
                {index !== size - 1 && (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
                )}
            </button>
            </div>
        </div>
    </div>
  );
}


export function BuilderTour() {
  const { dispatch } = useInvoiceBuilder();
  const [run, setRun] = useState(false);

  useEffect(() => {
    // Only run if the user hasn't seen it yet
    const hasSeenTour = localStorage.getItem('invoice_builder_tour_seen');
    if (!hasSeenTour) {
      setTimeout(() => setRun(true), 1200); // Wait for animations
    }

    const handleStart = () => {
      setRun(false); // Reset sequence
      setTimeout(() => setRun(true), 100);
    };
    window.addEventListener('start-builder-tour', handleStart);
    return () => window.removeEventListener('start-builder-tour', handleStart);
  }, []);

  const handleJoyrideCallback = (data: EventData) => {
    const { status, type, index } = data;
    const finishedStatuses: string[] = [STATUS.FINISHED, STATUS.SKIPPED];
    
    // Close the gallery modal when proceeding or skipping past the Starter Templates step
    if (type === 'step:after' && index === 1) {
      dispatch({ type: 'SET_PANEL_STATE', payload: { panel: 'gallery', open: false } });
    }
    
    if (finishedStatuses.includes(status)) {
      setRun(false);
      dispatch({ type: 'SET_PANEL_STATE', payload: { panel: 'gallery', open: false } }); // Failsafe cleanup
      localStorage.setItem('invoice_builder_tour_seen', 'true');
    }
  };

  const steps: Step[] = [
    {
      target: 'body',
      placement: 'center',
      title: 'Welcome to Invoice Builder ✨',
      content: "Let's take a deep dive into your new workspace. In just a minute, you'll be a master at designing layouts!",
      skipBeacon: true,
    },
    {
      target: '.tour-starter-templates',
      title: 'Starter Templates',
      content: "Don't want to build from scratch? Choose one of these professionally designed presets to jumpstart your design!",
      placement: 'right',
      before: async () => {
        dispatch({ type: 'SET_PANEL_STATE', payload: { panel: 'gallery', open: true } });
        await new Promise(r => setTimeout(r, 200));
      }
    },
    {
      target: '.tour-ai-btn',
      title: 'Vision AI Generation',
      content: 'Upload any photo of a real-life receipt here, and our Vision AI will try to instantly clone its exact structure for you!',
      placement: 'bottom',
      before: async () => {
        dispatch({ type: 'SET_PANEL_STATE', payload: { panel: 'gallery', open: false } });
        await new Promise(r => setTimeout(r, 200));
      }
    },
    {
      target: '.tour-text',
      title: 'Structural Basics',
      content: 'Click these tools to start dropping basic text, custom lines, shapes, and upload logos directly onto your canvas.',
      placement: 'right',
    },
    {
      target: '.tour-tables',
      title: 'Pre-Built Tables',
      content: 'This is the most powerful tool. Click here to instantly drop in perfectly formatted Product/Rate/Total grid tables designed beautifully for Thermal hardware.',
      placement: 'right',
    },
    {
      target: '.tour-codes',
      title: 'Smart Barcodes',
      content: 'Attach dynamic 1D Logistics Barcodes, standard 2D QR Codes, or even automated mobile UPI Payment scanners here.',
      placement: 'right',
    },
    {
      target: '.tour-panel-toggles',
      title: 'The Data Streams',
      content: 'Use these quick-toggles to open the Variables, Properties, and Layers streams so you can bind dynamic values to your layout.',
      placement: 'right',
    },
    {
      target: '.tour-canvas-paper',
      title: 'The Printing Press',
      content: 'This area represents your actual paper dimensions. You can select items to resize them, group them with Ctrl+Shift+G, or nudge them pixel-by-pixel using your arrow keys!',
      placement: 'left',
    },
    {
      target: '.tour-properties',
      title: 'Visual Properties',
      content: 'When an element is selected, change its exact Colors, Fonts, and Stroke weights here. When nothing is selected, configure the Paper Size and Watermark Backgrounds!',
      placement: 'left',
    },
    {
      target: '.tour-variables',
      title: 'Dynamic Variables Engine',
      content: 'Click tokens like {{order_no}} to copy them, then paste them anywhere into text fields to automatically fetch live order details when printing.',
      placement: 'left',
      before: async () => {
        dispatch({ type: 'SET_PANEL_STATE', payload: { panel: 'variables', open: true } });
        await new Promise(r => setTimeout(r, 200));
      }
    },
    {
      target: '.tour-layers',
      title: 'The Layers Stack',
      content: 'Need to push a watermark behind everything else? Organize and manage your overlapping items deeply here.',
      placement: 'left',
      before: async () => {
        dispatch({ type: 'SET_PANEL_STATE', payload: { panel: 'layers', open: true } });
        await new Promise(r => setTimeout(r, 200));
      }
    },
    {
      target: '.tour-preview-btn',
      title: 'Live Printer Simulation',
      content: 'Click here to instantly see a live, accurate PDF or Thermal simulation of what your final receipt will physically print out as.',
      placement: 'bottom',
    },
    {
      target: '.tour-help-btn',
      title: 'You are an Expert!',
      content: 'You did it! If you ever need to retake this deep-dive tour, simply click this Help button.',
      placement: 'bottom',
      skipBeacon: true,
    }
  ];

  return (
    <Joyride
      onEvent={handleJoyrideCallback}
      continuous
      run={run}
      steps={steps}
      tooltipComponent={CustomTooltip}
      options={{
        zIndex: 10000,
        primaryColor: '#6366f1',
        showProgress: true,
      }}
    />
  );
}
