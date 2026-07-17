export type ElementType = 'text' | 'image' | 'shape' | 'table' | 'divider' | 'dynamic-table' | 'barcode' | 'qrcode';

export type ShapeKind = 'rectangle' | 'ellipse' | 'line' | 'star' | 'hexagon' | 'triangle' | 'pentagon' | 'octagon' | 'cross' | 'diamond' | 'parallelogram' | 'arrow-right' | 'arrow-left' | 'arrow-up' | 'arrow-down' | 'callout' | 'right-triangle' | 'trapezoid' | 'heart' | 'moon' | 'cloud' | 'sun' | 'smile' | 'zap' | 'frame' | 'cylinder' | 'arrow-up-down' | 'arrow-left-right' | 'arrow-quad' | 'chevron' | 'ribbon' | 'shield';

export interface ImageFilters {
  brightness?: number; // 0-200, default 100
  contrast?: number;   // 0-200, default 100
  saturate?: number;   // 0-200, default 100
  blur?: number;       // 0-20, default 0
  grayscale?: number;  // 0-100, default 0
}

export interface ElementStyle {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  fontStyle?: 'normal' | 'italic';
  color?: string;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  lineHeight?: number;
  letterSpacing?: number;
  textDecoration?: 'none' | 'underline' | 'line-through';
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderStyle?: 'solid' | 'dashed' | 'dotted' | 'double' | 'none';
  borderSides?: { top: boolean; right: boolean; bottom: boolean; left: boolean };
  borderRadius?: number;
  opacity?: number;
  dashLength?: number;       // Length of each dash (px) for dashed/dotted dividers
  dashGap?: number;          // Gap between dashes (px) for dashed/dotted dividers
  lineCap?: 'butt' | 'round' | 'square';   // Line end cap style
  arrowStart?: boolean;      // Draw arrowhead at the start of divider
  arrowEnd?: boolean;        // Draw arrowhead at the end of divider
  gradientEndColor?: string; // Second color for gradient lines
  shadowColor?: string;      // Drop shadow color for divider
  shadowBlur?: number;       // Drop shadow blur radius (px)
  doubleGap?: number;        // Gap between lines for double-style dividers (px)
  filters?: ImageFilters;
}

export interface TableColumn {
  id: string;
  header: string;
  width: number;
}

export interface TableRow {
  id: string;
  cells: Record<string, string>;
}

// Dynamic table: column binds to a line-item field
export interface DynamicTableColumn {
  id: string;
  header: string;
  field: string; // 'id' | 'product_name' | 'quantity' | 'price' | 'tax_rate' | 'tax_amount' | 'line_total' or custom
  width: number;
  align?: 'left' | 'center' | 'right';
}

export interface DynamicTableConfig {
  columns: DynamicTableColumn[];
  showHeader: boolean;
  showSerialNumbers: boolean;
  showTotalsRow: boolean;
  variant?: 'standard' | 'minimal' | 'thermal';
  headerStyle?: Partial<ElementStyle>;
  rowStyle?: Partial<ElementStyle>;
}

export interface BarcodeConfig {
  format: 'CODE128' | 'EAN13' | 'CODE39' | 'UPC' | 'ITF14';
  value: string; // static value or variable key like '{{invoice.number}}'
  displayValue: boolean;
  height: number;
  lineWidth: number;
}

export interface QRCodeConfig {
  value: string; // static or {{variable}}
  darkColor: string;
  lightColor: string;
}

export interface CanvasElement {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
  locked: boolean;
  visible: boolean;
  style: ElementStyle;
  // Type-specific
  content?: string; // text content (may contain {{variables}})
  src?: string; // image src (base64 or URL)
  shapeKind?: ShapeKind;
  columns?: TableColumn[];
  rows?: TableRow[];
  // Dynamic table
  dynamicTableConfig?: DynamicTableConfig;
  // Barcode
  barcodeConfig?: BarcodeConfig;
  // QR Code
  qrCodeConfig?: QRCodeConfig;
  // Variable binding (for text elements bound to a single variable)
  variableKey?: string;
  // Grouping
  groupId?: string;
}

export interface PageBorder {
  style: 'none' | 'solid' | 'dashed' | 'dotted';
  color: string;
  width: number;
}

export interface PageConfig {
  name: string;
  width: number; // in mm
  height: number; // in mm
  backgroundColor?: string;
  backgroundImage?: string;
  backgroundOpacity?: number;
  backgroundFit?: 'stretch' | 'cover' | 'contain';
  border?: PageBorder;
}

/** Guide line on the canvas */
export interface GuideLine {
  id: string;
  axis: 'x' | 'y';
  position: number; // in canvas pixels
}

/** Brand Kit stored in localStorage */
export interface BrandKit {
  colors: string[];
  fonts: string[];
  logos: { name: string; src: string }[];
}

export const PAGE_PRESETS: Record<string, PageConfig> = {
  a4_portrait: { name: 'A4 Portrait', width: 210, height: 297 },
  a4_landscape: { name: 'A4 Landscape', width: 297, height: 210 },
  thermal_80: { name: 'Thermal 80mm', width: 80, height: 200 },
  thermal_58: { name: 'Thermal 58mm', width: 58, height: 200 },
  letter: { name: 'US Letter', width: 215.9, height: 279.4 },
  custom: { name: 'Custom', width: 210, height: 297 },
};

export interface InvoiceTemplate {
  id: string;
  name: string;
  page: PageConfig;
  elements: CanvasElement[];
  createdAt: number;
  updatedAt: number;
  default_for?: string | null;
}

export type ToolMode = 'select' | 'text' | 'shape' | 'pan';

export interface CanvasViewport {
  x: number;
  y: number;
  zoom: number;
}

export interface SelectionBox {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

// mm to px at 96dpi
export const MM_TO_PX = 96 / 25.4;

/** Build a CSS filter string from ImageFilters */
export function buildFilterString(filters?: ImageFilters): string {
  if (!filters) return '';
  const parts: string[] = [];
  if (filters.brightness != null && filters.brightness !== 100) parts.push(`brightness(${filters.brightness}%)`);
  if (filters.contrast != null && filters.contrast !== 100) parts.push(`contrast(${filters.contrast}%)`);
  if (filters.saturate != null && filters.saturate !== 100) parts.push(`saturate(${filters.saturate}%)`);
  if (filters.blur != null && filters.blur > 0) parts.push(`blur(${filters.blur}px)`);
  if (filters.grayscale != null && filters.grayscale > 0) parts.push(`grayscale(${filters.grayscale}%)`);
  return parts.join(' ');
}

// Runtime data shape for rendering invoices
export interface InvoiceData {
  // Flat top-level keys matching the {{variable}} registry
  app_name: string;
  app_address: string;
  app_phone: string;
  gst_number: string;
  currency_symbol: string;
  order_no: string;
  date: string;
  status: string;
  payment_method: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  subtotal: string;
  tax_total: string;
  delivery_charge: string;
  discount_amount: string;
  total_amount: string;
  time: string;
  items_count: string;
  items: {
    id: string;
    product_name: string;
    quantity: string;
    price: string;
    tax_rate: string;
    tax_amount: string;
    line_total: string;
  }[];
}

/** Flatten InvoiceData into a key map for variable resolution */
export function flattenInvoiceData(data: InvoiceData): Record<string, string> {
  const map: Record<string, string> = {};
  // Copy all flat string keys directly
  for (const [key, val] of Object.entries(data)) {
    if (key !== 'items' && typeof val === 'string') {
      map[key] = val;
    }
  }
  return map;
}
