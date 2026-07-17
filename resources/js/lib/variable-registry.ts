// Variable registry – defines all available template variables
// and provides resolution of {{key}} placeholders in text content.

export interface VariableDefinition {
  key: string;
  label: string;
  category: VariableCategory;
  sampleValue: string;
  type: 'string' | 'number' | 'currency';
}

export type VariableCategory =
  | 'shop'
  | 'invoice'
  | 'customer'
  | 'totals';

export const VARIABLE_CATEGORIES: { key: VariableCategory; label: string }[] = [
  { key: 'shop', label: 'Shop / Business' },
  { key: 'invoice', label: 'Invoice' },
  { key: 'customer', label: 'Customer' },
  { key: 'totals', label: 'Totals' },
];

export const VARIABLES: VariableDefinition[] = [
  // Shop
  { key: 'app_name', label: 'Store Name', category: 'shop', sampleValue: 'EcomDaddy Store', type: 'string' },
  { key: 'app_address', label: 'Store Address', category: 'shop', sampleValue: '123 Ecom Street, NY', type: 'string' },
  { key: 'app_phone', label: 'Store Contact', category: 'shop', sampleValue: '9876543210', type: 'string' },
  { key: 'gst_number', label: 'Store GSTIN', category: 'shop', sampleValue: '22AAAAA0000A1Z5', type: 'string' },
  { key: 'currency_symbol', label: 'Currency', category: 'shop', sampleValue: '₹', type: 'string' },

  // Order
  { key: 'order_no', label: 'Order Number', category: 'invoice', sampleValue: 'POS20260327-001', type: 'string' },
  { key: 'date', label: 'Order Date', category: 'invoice', sampleValue: '27 Mar 2026', type: 'string' },
  { key: 'status', label: 'Order Status', category: 'invoice', sampleValue: 'Completed', type: 'string' },
  { key: 'payment_method', label: 'Payment Method', category: 'invoice', sampleValue: 'Cash', type: 'string' },

  // Customer
  { key: 'customer_name', label: 'Customer Name', category: 'customer', sampleValue: 'John Doe (Guest)', type: 'string' },
  { key: 'customer_phone', label: 'Customer Phone', category: 'customer', sampleValue: '+91 9988776655', type: 'string' },
  { key: 'customer_email', label: 'Customer Email', category: 'customer', sampleValue: 'john@example.com', type: 'string' },

  // Totals
  { key: 'subtotal', label: 'Subtotal Amount', category: 'totals', sampleValue: '1,500.00', type: 'currency' },
  { key: 'tax_total', label: 'Total Tax', category: 'totals', sampleValue: '270.00', type: 'currency' },
  { key: 'delivery_charge', label: 'Delivery Charge', category: 'totals', sampleValue: '50.00', type: 'currency' },
  { key: 'total_amount', label: 'Grand Total', category: 'totals', sampleValue: '1,820.00', type: 'currency' },
];

/** Build sample data map from the registry */
export function getSampleDataMap(): Record<string, string> {
  const map: Record<string, string> = {};
  for (const v of VARIABLES) {
    map[v.key] = v.sampleValue;
  }
  return map;
}

/** Resolve all {{key}} placeholders in a string using a data map */
export function resolveVariables(text: string, data: Record<string, string>): string {
  return text.replace(/\{\{([^}]+)\}\}/g, (_match, key: string) => {
    const trimmed = key.trim();
    return data[trimmed] ?? `{{${trimmed}}}`;
  });
}

/** Sample line items for preview */
export interface SampleLineItem {
  id: string;
  product_name: string;
  quantity: string;
  price: string;
  tax_rate: string;
  tax_amount: string;
  line_total: string;
  mrp: string;
  discount: string;
  sku: string;
  hsn_code: string;
  weight: string;
}

export const SAMPLE_LINE_ITEMS: SampleLineItem[] = [
  { id: '1', product_name: 'Wireless Mouse', quantity: '2', price: '500.00', tax_rate: '18%', tax_amount: '180.00', line_total: '1,180.00', mrp: '600.00', discount: '100.00', sku: 'WM-01', hsn_code: '8471', weight: '150g' },
  { id: '2', product_name: 'Mechanical Keyboard', quantity: '1', price: '3,500.00', tax_rate: '18%', tax_amount: '630.00', line_total: '4,130.00', mrp: '4,000.00', discount: '500.00', sku: 'MK-11', hsn_code: '8471', weight: '800g' }
];
