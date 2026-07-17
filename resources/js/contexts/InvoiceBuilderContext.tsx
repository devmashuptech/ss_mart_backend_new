import React, { createContext, useContext, useReducer, useCallback, useEffect, useRef } from 'react';
import type {
  CanvasElement, InvoiceTemplate, PageConfig, CanvasViewport, ToolMode, InvoiceData, GuideLine,
} from '@/types/invoice-builder';
import { PAGE_PRESETS } from '@/types/invoice-builder';
import { SAMPLE_LINE_ITEMS } from '@/lib/variable-registry';

const defaultSampleData: InvoiceData = {
  app_name: 'EcomDaddy Store',
  app_address: '123 Ecom Street, City',
  app_phone: '9876543210',
  gst_number: '22AAAAA0000A1Z5',
  currency_symbol: '₹',
  order_no: 'POS20260327-001',
  date: '27 Mar 2026',
  status: 'Completed',
  payment_method: 'Cash',
  customer_name: 'John Doe (Guest)',
  customer_phone: '+91 9988776655',
  customer_email: 'john@example.com',
  subtotal: '1,500.00',
  tax_total: '270.00',
  delivery_charge: '50.00',
  discount_amount: '0.00',
  total_amount: '1,820.00',
  time: '12:00 PM',
  items_count: '2',
  items: SAMPLE_LINE_ITEMS,
};

interface State {
  template: InvoiceTemplate;
  selectedIds: string[];
  clipboard: CanvasElement[];
  viewport: CanvasViewport;
  toolMode: ToolMode;
  showGrid: boolean;
  snapEnabled: boolean;
  gridSize: number;
  history: InvoiceTemplate[];
  historyIndex: number;
  previewMode: boolean;
  sampleData: InvoiceData;
  showVariablesPanel: boolean;
  showTemplateGallery: boolean;
  showRulers: boolean;
  showLayersPanel: boolean;
  guides: GuideLine[];
  dragState: { elementId: string; x: number; y: number; w: number; h: number; dx?: number; dy?: number } | null;
}

type Action =
  | { type: 'SET_TEMPLATE'; payload: InvoiceTemplate }
  | { type: 'ADD_ELEMENT'; payload: CanvasElement }
  | { type: 'UPDATE_ELEMENT'; payload: { id: string; changes: Partial<CanvasElement> } }
  | { type: 'DELETE_ELEMENTS'; payload: string[] }
  | { type: 'SET_SELECTION'; payload: string[] }
  | { type: 'SET_VIEWPORT'; payload: Partial<CanvasViewport> }
  | { type: 'SET_TOOL_MODE'; payload: ToolMode }
  | { type: 'SET_PAGE'; payload: PageConfig }
  | { type: 'TOGGLE_GRID' }
  | { type: 'TOGGLE_SNAP' }
  | { type: 'SET_GRID_SIZE'; payload: number }
  | { type: 'DUPLICATE_ELEMENTS'; payload: string[] }
  | { type: 'REORDER_ELEMENT'; payload: { id: string; direction: 'up' | 'down' | 'top' | 'bottom' } }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'PUSH_HISTORY' }
  | { type: 'SET_PREVIEW_MODE'; payload: boolean }
  | { type: 'SET_SAMPLE_DATA'; payload: InvoiceData }
  | { type: 'TOGGLE_VARIABLES_PANEL' }
  | { type: 'TOGGLE_TEMPLATE_GALLERY' }
  | { type: 'GROUP_ELEMENTS'; payload: string[] }
  | { type: 'UNGROUP_ELEMENTS'; payload: string }
  | { type: 'TOGGLE_RULERS' }
  | { type: 'TOGGLE_LAYERS_PANEL' }
  | { type: 'SET_PANEL_STATE'; payload: { panel: 'gallery' | 'variables' | 'layers'; open: boolean } }
  | { type: 'ADD_GUIDE'; payload: GuideLine }
  | { type: 'REMOVE_GUIDE'; payload: string }
  | { type: 'UPDATE_GUIDE'; payload: { id: string; position: number } }
  | { type: 'COPY_ELEMENTS' }
  | { type: 'CUT_ELEMENTS' }
  | { type: 'PASTE_ELEMENTS' }
  | { type: 'SET_DRAG_STATE'; payload: State['dragState'] }
  | { type: 'MOVE_ELEMENTS'; payload: { ids: string[]; dx: number; dy: number } }
  | { type: 'TIDY_UP'; payload: 'horizontal' | 'vertical' }
  | { type: 'SET_TEMPLATE_NAME'; payload: string }
  | { type: 'SET_TEMPLATE_ID'; payload: string };

const defaultTemplate: InvoiceTemplate = {
  id: crypto.randomUUID(),
  name: 'Untitled Invoice',
  page: PAGE_PRESETS.a4_portrait,
  elements: [],
  createdAt: Date.now(),
  updatedAt: Date.now(),
};

const initialState: State = {
  template: defaultTemplate,
  selectedIds: [],
  clipboard: [],
  viewport: { x: 0, y: 0, zoom: 1 },
  toolMode: 'select',
  showGrid: true,
  snapEnabled: true,
  gridSize: 5,
  history: [defaultTemplate],
  historyIndex: 0,
  previewMode: false,
  sampleData: defaultSampleData,
  showVariablesPanel: false,
  showTemplateGallery: false,
  showRulers: true,
  showLayersPanel: false,
  guides: [],
  dragState: null,
};

function baseReducer(state: State, action: Action): State {
  switch (action.type) {
    case 'SET_TEMPLATE':
      return { ...state, template: action.payload, selectedIds: [], history: [action.payload], historyIndex: 0 };

    // Update name only — does NOT reset undo history
    case 'SET_TEMPLATE_NAME':
      return { ...state, template: { ...state.template, name: action.payload, updatedAt: Date.now() } };

    // Updates ID after first DB save
    case 'SET_TEMPLATE_ID':
      return { ...state, template: { ...state.template, id: action.payload } };

    case 'ADD_ELEMENT': {
      const newTemplate = {
        ...state.template,
        elements: [...state.template.elements, action.payload],
        updatedAt: Date.now(),
      };
      return { ...state, template: newTemplate, selectedIds: [action.payload.id] };
    }

    case 'UPDATE_ELEMENT': {
      const elements = state.template.elements.map(el =>
        el.id === action.payload.id ? { ...el, ...action.payload.changes } : el
      );
      return {
        ...state,
        template: { ...state.template, elements, updatedAt: Date.now() },
      };
    }

    case 'DELETE_ELEMENTS': {
      const idsToDelete = new Set(action.payload);
      const groupsToDelete = new Set(
        state.template.elements.filter(el => idsToDelete.has(el.id) && el.groupId).map(el => el.groupId!)
      );
      if (groupsToDelete.size > 0) {
        state.template.elements.forEach(el => {
          if (el.groupId && groupsToDelete.has(el.groupId)) idsToDelete.add(el.id);
        });
      }
      const elements = state.template.elements.filter(el => !idsToDelete.has(el.id));
      return {
        ...state,
        template: { ...state.template, elements, updatedAt: Date.now() },
        selectedIds: [],
      };
    }

    case 'SET_SELECTION': {
      const selectedIds = new Set(action.payload);
      const selectedGroups = new Set(
        state.template.elements
          .filter(el => selectedIds.has(el.id) && el.groupId)
          .map(el => el.groupId!)
      );
      if (selectedGroups.size > 0) {
        state.template.elements.forEach(el => {
          if (el.groupId && selectedGroups.has(el.groupId)) selectedIds.add(el.id);
        });
      }
      return { ...state, selectedIds: Array.from(selectedIds) };
    }

    case 'SET_VIEWPORT':
      return { ...state, viewport: { ...state.viewport, ...action.payload } };

    case 'SET_TOOL_MODE':
      return { ...state, toolMode: action.payload };

    case 'SET_PAGE':
      return { ...state, template: { ...state.template, page: action.payload, updatedAt: Date.now() } };

    case 'TOGGLE_GRID':
      return { ...state, showGrid: !state.showGrid };

    case 'TOGGLE_SNAP':
      return { ...state, snapEnabled: !state.snapEnabled };

    case 'SET_GRID_SIZE':
      return { ...state, gridSize: Math.max(1, Math.min(200, action.payload)) };

    case 'DUPLICATE_ELEMENTS': {
      const toDup = state.template.elements.filter(el => action.payload.includes(el.id));
      const duped = toDup.map(el => ({
        ...el,
        id: crypto.randomUUID(),
        x: el.x + 20,
        y: el.y + 20,
      }));
      return {
        ...state,
        template: {
          ...state.template,
          elements: [...state.template.elements, ...duped],
          updatedAt: Date.now(),
        },
        selectedIds: duped.map(d => d.id),
      };
    }

    case 'REORDER_ELEMENT': {
      const { id, direction } = action.payload;
      const elements = [...state.template.elements];
      const idx = elements.findIndex(e => e.id === id);
      if (idx === -1) return state;
      const maxZ = Math.max(...elements.map(e => e.zIndex), 0);
      const minZ = Math.min(...elements.map(e => e.zIndex), 0);
      const el = elements[idx];
      if (direction === 'top') el.zIndex = maxZ + 1;
      else if (direction === 'bottom') el.zIndex = minZ - 1;
      else if (direction === 'up') el.zIndex += 1;
      else el.zIndex -= 1;
      elements[idx] = { ...el };
      return { ...state, template: { ...state.template, elements, updatedAt: Date.now() } };
    }

    case 'PUSH_HISTORY': {
      const newHistory = state.history.slice(0, state.historyIndex + 1);
      newHistory.push(JSON.parse(JSON.stringify(state.template)));
      return { ...state, history: newHistory, historyIndex: newHistory.length - 1 };
    }

    case 'UNDO': {
      if (state.historyIndex <= 0) return state;
      const newIndex = state.historyIndex - 1;
      return {
        ...state,
        template: JSON.parse(JSON.stringify(state.history[newIndex])),
        historyIndex: newIndex,
        selectedIds: [],
      };
    }

    case 'REDO': {
      if (state.historyIndex >= state.history.length - 1) return state;
      const newIndex = state.historyIndex + 1;
      return {
        ...state,
        template: JSON.parse(JSON.stringify(state.history[newIndex])),
        historyIndex: newIndex,
        selectedIds: [],
      };
    }

    case 'SET_PREVIEW_MODE':
      return { ...state, previewMode: action.payload };

    case 'SET_SAMPLE_DATA':
      return { ...state, sampleData: action.payload };

    case 'TOGGLE_VARIABLES_PANEL':
      return { ...state, showVariablesPanel: !state.showVariablesPanel };

    case 'TOGGLE_TEMPLATE_GALLERY':
      return { ...state, showTemplateGallery: !state.showTemplateGallery };

    case 'SET_PANEL_STATE': {
      const { panel, open } = action.payload;
      if (panel === 'gallery') return { ...state, showTemplateGallery: open };
      if (panel === 'variables') return { ...state, showVariablesPanel: open };
      if (panel === 'layers') return { ...state, showLayersPanel: open };
      return state;
    }

    case 'GROUP_ELEMENTS': {
      const groupId = crypto.randomUUID();
      const elements = state.template.elements.map(el =>
        action.payload.includes(el.id) ? { ...el, groupId } : el
      );
      return { ...state, template: { ...state.template, elements, updatedAt: Date.now() } };
    }

    case 'UNGROUP_ELEMENTS': {
      const elements = state.template.elements.map(el =>
        el.groupId === action.payload ? { ...el, groupId: undefined } : el
      );
      return { ...state, template: { ...state.template, elements, updatedAt: Date.now() } };
    }

    case 'MOVE_ELEMENTS': {
      const { ids, dx, dy } = action.payload;
      const elements = state.template.elements.map(el =>
        ids.includes(el.id) && !el.locked
          ? { ...el, x: el.x + dx, y: el.y + dy }
          : el
      );
      return { ...state, template: { ...state.template, elements, updatedAt: Date.now() } };
    }

    case 'TOGGLE_RULERS':
      return { ...state, showRulers: !state.showRulers };

    case 'TOGGLE_LAYERS_PANEL':
      return { ...state, showLayersPanel: !state.showLayersPanel };

    case 'ADD_GUIDE':
      return { ...state, guides: [...state.guides, action.payload] };

    case 'REMOVE_GUIDE':
      return { ...state, guides: state.guides.filter(g => g.id !== action.payload) };

    case 'UPDATE_GUIDE':
      return {
        ...state,
        guides: state.guides.map(g => g.id === action.payload.id ? { ...g, position: action.payload.position } : g),
      };

    case 'COPY_ELEMENTS': {
      const copied = state.template.elements.filter(el => state.selectedIds.includes(el.id));
      return { ...state, clipboard: JSON.parse(JSON.stringify(copied)) };
    }

    case 'CUT_ELEMENTS': {
      const cut = state.template.elements.filter(el => state.selectedIds.includes(el.id));
      const remaining = state.template.elements.filter(el => !state.selectedIds.includes(el.id));
      return {
        ...state,
        clipboard: JSON.parse(JSON.stringify(cut)),
        template: { ...state.template, elements: remaining, updatedAt: Date.now() },
        selectedIds: [],
      };
    }

    case 'PASTE_ELEMENTS': {
      if (state.clipboard.length === 0) return state;
      const pasted = state.clipboard.map(el => ({
        ...el,
        id: crypto.randomUUID(),
        x: el.x + 20,
        y: el.y + 20,
      }));
      return {
        ...state,
        template: {
          ...state.template,
          elements: [...state.template.elements, ...pasted],
          updatedAt: Date.now(),
        },
        selectedIds: pasted.map(p => p.id),
      };
    }

    case 'SET_DRAG_STATE':
      return { ...state, dragState: action.payload };

    case 'TIDY_UP': {
      if (state.selectedIds.length < 3) return state;
      const selected = state.template.elements.filter(el => state.selectedIds.includes(el.id));
      const direction = action.payload;

      if (direction === 'horizontal') {
        const sorted = [...selected].sort((a, b) => a.x - b.x);
        const totalWidth = sorted.reduce((s, el) => s + el.width, 0);
        const minX = sorted[0].x;
        const maxRight = sorted[sorted.length - 1].x + sorted[sorted.length - 1].width;
        const totalSpace = maxRight - minX - totalWidth;
        const gap = totalSpace / (sorted.length - 1);
        let cx = minX;
        const updates = sorted.map(el => {
          const newX = cx;
          cx += el.width + gap;
          return { id: el.id, x: newX };
        });
        const elements = state.template.elements.map(el => {
          const u = updates.find(u => u.id === el.id);
          return u ? { ...el, x: u.x } : el;
        });
        return { ...state, template: { ...state.template, elements, updatedAt: Date.now() } };
      } else {
        const sorted = [...selected].sort((a, b) => a.y - b.y);
        const totalHeight = sorted.reduce((s, el) => s + el.height, 0);
        const minY = sorted[0].y;
        const maxBottom = sorted[sorted.length - 1].y + sorted[sorted.length - 1].height;
        const totalSpace = maxBottom - minY - totalHeight;
        const gap = totalSpace / (sorted.length - 1);
        let cy = minY;
        const updates = sorted.map(el => {
          const newY = cy;
          cy += el.height + gap;
          return { id: el.id, y: newY };
        });
        const elements = state.template.elements.map(el => {
          const u = updates.find(u => u.id === el.id);
          return u ? { ...el, y: u.y } : el;
        });
        return { ...state, template: { ...state.template, elements, updatedAt: Date.now() } };
      }
    }

    default:
      return state;
  }
}

function reducer(state: State, action: Action): State {
  const newState = baseReducer(state, action);

  // Skip history injection for purely historical navigation
  if (action.type === 'UNDO' || action.type === 'REDO') {
    return newState;
  }

  // If the template object identity changed, capture it instantly into the active history frame
  // This guarantees that any live action correctly tracks forward in the REDO pipeline!
  if (newState.template !== state.template && newState.history.length > 0) {
    const updatedHistory = [...newState.history];
    updatedHistory[newState.historyIndex] = JSON.parse(JSON.stringify(newState.template));
    return { ...newState, history: updatedHistory };
  }

  return newState;
}

interface ContextValue {
  state: State;
  dispatch: React.Dispatch<Action>;
  addElement: (el: Omit<CanvasElement, 'id' | 'zIndex'>) => void;
  pushHistory: () => void;
  editingTextId: string | null;
  setEditingTextId: (id: string | null) => void;
  editingElRef: React.MutableRefObject<HTMLElement | null>;
}

const Ctx = createContext<ContextValue | null>(null);

export function InvoiceBuilderProvider({ children, initialTemplate }: { children: React.ReactNode, initialTemplate?: InvoiceTemplate }) {
  const [state, dispatch] = useReducer(reducer, initialState, (init) => {
    try {
      if (initialTemplate) {
        return { ...init, template: initialTemplate, history: [initialTemplate], historyIndex: 0 };
      }
      const saved = localStorage.getItem('invoice-builder-template');
      if (saved) {
        const template = JSON.parse(saved) as InvoiceTemplate;
        return { ...init, template, history: [template], historyIndex: 0 };
      }
    } catch (_) { /* ignore */ }
    return init;
  });



  const addElement = useCallback((el: Omit<CanvasElement, 'id' | 'zIndex'>) => {
    const maxZ = Math.max(...state.template.elements.map(e => e.zIndex), 0);
    dispatch({
      type: 'ADD_ELEMENT',
      payload: { ...el, id: crypto.randomUUID(), zIndex: maxZ + 1 } as CanvasElement,
    });
  }, [state.template.elements]);

  const pushHistory = useCallback(() => {
    dispatch({ type: 'PUSH_HISTORY' });
  }, []);

  // Track which text element is currently being inline-edited
  const [editingTextId, setEditingTextId] = React.useState<string | null>(null);
  const editingElRef = useRef<HTMLElement | null>(null);

  return (
    <Ctx.Provider value={{ state, dispatch, addElement, pushHistory, editingTextId, setEditingTextId, editingElRef }}>
      {children}
    </Ctx.Provider>
  );
}

export function useInvoiceBuilder() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useInvoiceBuilder must be used within InvoiceBuilderProvider');
  return ctx;
}
