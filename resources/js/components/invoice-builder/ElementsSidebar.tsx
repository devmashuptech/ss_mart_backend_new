import { useState } from 'react';
import { useInvoiceBuilder } from '@/contexts/InvoiceBuilderContext';
import type { CanvasElement, ShapeKind } from '@/types/invoice-builder';
import {
  Type, Square, Circle, Minus, Image, Table, MousePointer2, Hand,
  Barcode, QrCode, TableProperties, Variable, Layers, Palette,
  Receipt, Landmark, Tag, ScanLine, Ticket, Star, Hexagon, Triangle,
  Pentagon, Octagon, Plus, Diamond, Shapes, MessageSquare, ArrowRight, ArrowLeft, ArrowUp, ArrowDown,
  Cloud, Sun, Moon, Zap, Smile, Shield, Frame, Database, ArrowUpDown, ArrowLeftRight, Move, ChevronRight, Bookmark, Heart
} from 'lucide-react';
import { BrandKitPanel } from './BrandKit';

const elementFactories: Record<string, () => Omit<CanvasElement, 'id' | 'zIndex'>> = {
  text: () => ({
    type: 'text', x: 100, y: 100, width: 200, height: 40, rotation: 0,
    locked: false, visible: true,
    content: 'New text',
    style: { fontSize: 14, fontWeight: 400, color: '#1a1a1a' },
  }),
  rectangle: () => ({
    type: 'shape', x: 100, y: 100, width: 150, height: 100, rotation: 0,
    locked: false, visible: true, shapeKind: 'rectangle' as ShapeKind,
    style: { backgroundColor: '#e2e8f0', borderRadius: 4 },
  }),
  ellipse: () => ({
    type: 'shape', x: 100, y: 100, width: 100, height: 100, rotation: 0,
    locked: false, visible: true, shapeKind: 'ellipse' as ShapeKind,
    style: { backgroundColor: '#e2e8f0' },
  }),
  star: () => ({
    type: 'shape', x: 100, y: 100, width: 100, height: 100, rotation: 0,
    locked: false, visible: true, shapeKind: 'star' as ShapeKind,
    style: { backgroundColor: '#fbbf24' },
  }),
  hexagon: () => ({
    type: 'shape', x: 100, y: 100, width: 110, height: 100, rotation: 0,
    locked: false, visible: true, shapeKind: 'hexagon' as ShapeKind,
    style: { backgroundColor: '#cbd5e1' },
  }),
  triangle: () => ({
    type: 'shape', x: 100, y: 100, width: 100, height: 100, rotation: 0,
    locked: false, visible: true, shapeKind: 'triangle' as ShapeKind,
    style: { backgroundColor: '#94a3b8' },
  }),
  pentagon: () => ({
    type: 'shape', x: 100, y: 100, width: 100, height: 100, rotation: 0,
    locked: false, visible: true, shapeKind: 'pentagon' as ShapeKind,
    style: { backgroundColor: '#94a3b8' },
  }),
  octagon: () => ({
    type: 'shape', x: 100, y: 100, width: 100, height: 100, rotation: 0,
    locked: false, visible: true, shapeKind: 'octagon' as ShapeKind,
    style: { backgroundColor: '#94a3b8' },
  }),
  cross: () => ({
    type: 'shape', x: 100, y: 100, width: 100, height: 100, rotation: 0,
    locked: false, visible: true, shapeKind: 'cross' as ShapeKind,
    style: { backgroundColor: '#94a3b8' },
  }),
  diamond: () => ({
    type: 'shape', x: 100, y: 100, width: 100, height: 100, rotation: 0,
    locked: false, visible: true, shapeKind: 'diamond' as ShapeKind,
    style: { backgroundColor: '#94a3b8' },
  }),
  parallelogram: () => ({
    type: 'shape', x: 100, y: 100, width: 150, height: 100, rotation: 0,
    locked: false, visible: true, shapeKind: 'parallelogram' as ShapeKind,
    style: { backgroundColor: '#94a3b8' },
  }),
  'arrow-right': () => ({
    type: 'shape', x: 100, y: 100, width: 150, height: 80, rotation: 0,
    locked: false, visible: true, shapeKind: 'arrow-right' as ShapeKind,
    style: { backgroundColor: '#94a3b8' },
  }),
  'arrow-left': () => ({
    type: 'shape', x: 100, y: 100, width: 150, height: 80, rotation: 0,
    locked: false, visible: true, shapeKind: 'arrow-left' as ShapeKind,
    style: { backgroundColor: '#94a3b8' },
  }),
  'arrow-up': () => ({
    type: 'shape', x: 100, y: 100, width: 80, height: 150, rotation: 0,
    locked: false, visible: true, shapeKind: 'arrow-up' as ShapeKind,
    style: { backgroundColor: '#94a3b8' },
  }),
  'arrow-down': () => ({
    type: 'shape', x: 100, y: 100, width: 80, height: 150, rotation: 0,
    locked: false, visible: true, shapeKind: 'arrow-down' as ShapeKind,
    style: { backgroundColor: '#94a3b8' },
  }),
  callout: () => ({
    type: 'shape', x: 100, y: 100, width: 150, height: 100, rotation: 0,
    locked: false, visible: true, shapeKind: 'callout' as ShapeKind,
    style: { backgroundColor: '#94a3b8' },
  }),
  'right-triangle': () => ({ type: 'shape', x: 100, y: 100, width: 100, height: 100, rotation: 0, locked: false, visible: true, shapeKind: 'right-triangle' as ShapeKind, style: { backgroundColor: '#94a3b8' } }),
  trapezoid: () => ({ type: 'shape', x: 100, y: 100, width: 150, height: 100, rotation: 0, locked: false, visible: true, shapeKind: 'trapezoid' as ShapeKind, style: { backgroundColor: '#94a3b8' } }),
  'arrow-up-down': () => ({ type: 'shape', x: 100, y: 100, width: 80, height: 150, rotation: 0, locked: false, visible: true, shapeKind: 'arrow-up-down' as ShapeKind, style: { backgroundColor: '#94a3b8' } }),
  'arrow-left-right': () => ({ type: 'shape', x: 100, y: 100, width: 150, height: 80, rotation: 0, locked: false, visible: true, shapeKind: 'arrow-left-right' as ShapeKind, style: { backgroundColor: '#94a3b8' } }),
  'arrow-quad': () => ({ type: 'shape', x: 100, y: 100, width: 120, height: 120, rotation: 0, locked: false, visible: true, shapeKind: 'arrow-quad' as ShapeKind, style: { backgroundColor: '#94a3b8' } }),
  chevron: () => ({ type: 'shape', x: 100, y: 100, width: 100, height: 150, rotation: 0, locked: false, visible: true, shapeKind: 'chevron' as ShapeKind, style: { backgroundColor: '#94a3b8' } }),
  ribbon: () => ({ type: 'shape', x: 100, y: 100, width: 150, height: 80, rotation: 0, locked: false, visible: true, shapeKind: 'ribbon' as ShapeKind, style: { backgroundColor: '#94a3b8' } }),
  frame: () => ({ type: 'shape', x: 100, y: 100, width: 100, height: 150, rotation: 0, locked: false, visible: true, shapeKind: 'frame' as ShapeKind, style: { backgroundColor: '#94a3b8' } }),
  heart: () => ({ type: 'shape', x: 100, y: 100, width: 100, height: 100, rotation: 0, locked: false, visible: true, shapeKind: 'heart' as ShapeKind, style: { backgroundColor: '#ef4444' } }),
  moon: () => ({ type: 'shape', x: 100, y: 100, width: 80, height: 100, rotation: 0, locked: false, visible: true, shapeKind: 'moon' as ShapeKind, style: { backgroundColor: '#fef08a' } }),
  cloud: () => ({ type: 'shape', x: 100, y: 100, width: 150, height: 100, rotation: 0, locked: false, visible: true, shapeKind: 'cloud' as ShapeKind, style: { backgroundColor: '#f3f4f6' } }),
  sun: () => ({ type: 'shape', x: 100, y: 100, width: 100, height: 100, rotation: 0, locked: false, visible: true, shapeKind: 'sun' as ShapeKind, style: { backgroundColor: '#fbbf24' } }),
  smile: () => ({ type: 'shape', x: 100, y: 100, width: 100, height: 100, rotation: 0, locked: false, visible: true, shapeKind: 'smile' as ShapeKind, style: { backgroundColor: '#fbbf24' } }),
  zap: () => ({ type: 'shape', x: 100, y: 100, width: 80, height: 120, rotation: 0, locked: false, visible: true, shapeKind: 'zap' as ShapeKind, style: { backgroundColor: '#eab308' } }),
  shield: () => ({ type: 'shape', x: 100, y: 100, width: 100, height: 120, rotation: 0, locked: false, visible: true, shapeKind: 'shield' as ShapeKind, style: { backgroundColor: '#3b82f6' } }),
  cylinder: () => ({ type: 'shape', x: 100, y: 100, width: 80, height: 120, rotation: 0, locked: false, visible: true, shapeKind: 'cylinder' as ShapeKind, style: { backgroundColor: '#94a3b8' } }),
  divider: () => ({
    type: 'divider', x: 50, y: 200, width: 300, height: 10, rotation: 0,
    locked: false, visible: true,
    style: { borderWidth: 1, borderColor: '#d1d5db' },
  }),
  image: () => ({
    type: 'image', x: 100, y: 100, width: 150, height: 150, rotation: 0,
    locked: false, visible: true, src: '',
    style: {},
  }),
  table: () => ({
    type: 'table', x: 40, y: 200, width: 400, height: 120, rotation: 0,
    locked: false, visible: true,
    columns: [
      { id: 'desc', header: 'Description', width: 200 },
      { id: 'qty', header: 'Qty', width: 60 },
      { id: 'price', header: 'Price', width: 80 },
      { id: 'total', header: 'Total', width: 80 },
    ],
    rows: [
      { id: '1', cells: { desc: 'Item 1', qty: '1', price: '100.00', total: '100.00' } },
    ],
    style: { fontSize: 11 },
  }),
  'dynamic-table': () => ({
    type: 'dynamic-table', x: 20, y: 200, width: 420, height: 200, rotation: 0,
    locked: false, visible: true,
    dynamicTableConfig: {
      columns: [
        { id: 'product_name', header: 'Product', field: 'product_name', width: 140, align: 'left' },
        { id: 'quantity', header: 'Qty', field: 'quantity', width: 50, align: 'center' },
        { id: 'price', header: 'Price', field: 'price', width: 60, align: 'right' },
        { id: 'tax_amount', header: 'Tax', field: 'tax_amount', width: 50, align: 'right' },
        { id: 'line_total', header: 'Total', field: 'line_total', width: 70, align: 'right' },
      ],
      showHeader: true,
      showSerialNumbers: true,
      showTotalsRow: true,
      headerStyle: { backgroundColor: '#334155', color: '#ffffff' }
    },
    style: { fontSize: 11 },
  }),

  'barcode-code128': () => ({
    type: 'barcode', x: 100, y: 100, width: 200, height: 60, rotation: 0,
    locked: false, visible: true,
    barcodeConfig: { format: 'CODE128', value: '{{order_no}}', displayValue: true, height: 50, lineWidth: 2 },
    style: {},
  }),
  'barcode-ean13': () => ({
    type: 'barcode', x: 100, y: 100, width: 150, height: 60, rotation: 0,
    locked: false, visible: true,
    barcodeConfig: { format: 'EAN13', value: '8901234567890', displayValue: true, height: 40, lineWidth: 2 },
    style: {},
  }),
  'barcode-code39': () => ({
    type: 'barcode', x: 50, y: 100, width: 220, height: 60, rotation: 0,
    locked: false, visible: true,
    barcodeConfig: { format: 'CODE39', value: '{{order_no}}', displayValue: true, height: 40, lineWidth: 2 },
    style: {},
  }),
  'barcode-upca': () => ({
    type: 'barcode', x: 100, y: 100, width: 140, height: 60, rotation: 0,
    locked: false, visible: true,
    barcodeConfig: { format: 'UPC', value: '123456789012', displayValue: true, height: 40, lineWidth: 2 },
    style: {},
  }),
  'barcode-itf14': () => ({
    type: 'barcode', x: 50, y: 100, width: 240, height: 60, rotation: 0,
    locked: false, visible: true,
    barcodeConfig: { format: 'ITF14', value: '12345678901231', displayValue: true, height: 50, lineWidth: 3 },
    style: {},
  }),
  'qrcode-standard': () => ({
    type: 'qrcode', x: 100, y: 100, width: 100, height: 100, rotation: 0,
    locked: false, visible: true,
    qrCodeConfig: { value: '{{order_no}}', darkColor: '#000000', lightColor: '#ffffff' },
    style: {},
  }),
  'qrcode-branded': () => ({
    type: 'qrcode', x: 100, y: 100, width: 100, height: 100, rotation: 0,
    locked: false, visible: true,
    qrCodeConfig: { value: '{{order_no}}', darkColor: '#1e3a8a', lightColor: '#ffffff' },
    style: {},
  }),
  'qrcode-upi': () => ({
    type: 'qrcode', x: 100, y: 100, width: 100, height: 100, rotation: 0,
    locked: false, visible: true,
    qrCodeConfig: { value: 'upi://pay?pa=store@upi&pn=EcomDaddy&am={{total_amount}}', darkColor: '#000000', lightColor: '#ffffff' },
    style: {},
  }),
  'qrcode-wifi': () => ({
    type: 'qrcode', x: 100, y: 100, width: 100, height: 100, rotation: 0,
    locked: false, visible: true,
    qrCodeConfig: { value: 'WIFI:T:WPA;S:Store_Guest_WiFi;P:Password123;;', darkColor: '#047857', lightColor: '#ffffff' },
    style: {},
  }),
  'qrcode-vcard': () => ({
    type: 'qrcode', x: 100, y: 100, width: 100, height: 100, rotation: 0,
    locked: false, visible: true,
    qrCodeConfig: { value: 'BEGIN:VCARD\nVERSION:3.0\nN:Support;EcomDaddy\nTEL:18001234567\nEMAIL:support@ecomdaddy.com\nEND:VCARD', darkColor: '#000000', lightColor: '#ffffff' },
    style: {},
  }),
  'pos-thermal-table': () => ({
    type: 'dynamic-table', x: 10, y: 50, width: 280, height: 150, rotation: 0,
    locked: false, visible: true,
    dynamicTableConfig: {
      variant: 'thermal',
      columns: [
        { id: 'product_name', header: 'Item', field: 'product_name', width: 120, align: 'left' },
        { id: 'quantity', header: 'Qty', field: 'quantity', width: 40, align: 'center' },
        { id: 'price', header: 'Rate', field: 'price', width: 60, align: 'right' },
        { id: 'line_total', header: 'Total', field: 'line_total', width: 60, align: 'right' },
      ],
      showHeader: true,
      showSerialNumbers: false,
      showTotalsRow: true,
    },
    style: { fontSize: 10, fontFamily: 'monospace' },
  }),
  'pos-receipt-58': () => ({
    type: 'dynamic-table', x: 10, y: 50, width: 200, height: 120, rotation: 0,
    locked: false, visible: true,
    dynamicTableConfig: {
      variant: 'thermal',
      columns: [
        { id: 'product_name', header: 'Item', field: 'product_name', width: 100, align: 'left' },
        { id: 'quantity', header: 'Qty', field: 'quantity', width: 30, align: 'center' },
        { id: 'line_total', header: 'Total', field: 'line_total', width: 50, align: 'right' },
      ],
      showHeader: true,
      showSerialNumbers: false,
      showTotalsRow: true,
    },
    style: { fontSize: 8, fontFamily: 'monospace' },
  }),
  'services-table': () => ({
    type: 'dynamic-table', x: 20, y: 200, width: 420, height: 200, rotation: 0,
    locked: false, visible: true,
    dynamicTableConfig: {
      columns: [
        { id: 'product_name', header: 'Description of Services', field: 'product_name', width: 220, align: 'left' },
        { id: 'price', header: 'Rate', field: 'price', width: 80, align: 'right' },
        { id: 'line_total', header: 'Amount', field: 'line_total', width: 80, align: 'right' },
      ],
      showHeader: true, showSerialNumbers: true, showTotalsRow: true, variant: 'minimal',
      headerStyle: { backgroundColor: '#1e3a8a', color: '#ffffff' }
    },
    style: { fontSize: 11 },
  }),
  'wholesale-table': () => ({
    type: 'dynamic-table', x: 20, y: 200, width: 480, height: 200, rotation: 0,
    locked: false, visible: true,
    dynamicTableConfig: {
      columns: [
        { id: 'sku', header: 'SKU/Code', field: 'sku', width: 80, align: 'left' },
        { id: 'product_name', header: 'Product', field: 'product_name', width: 140, align: 'left' },
        { id: 'weight', header: 'Unit/Wt', field: 'weight', width: 60, align: 'center' },
        { id: 'quantity', header: 'Bulk Qty', field: 'quantity', width: 60, align: 'center' },
        { id: 'price', header: 'Rate', field: 'price', width: 60, align: 'right' },
        { id: 'line_total', header: 'Net Total', field: 'line_total', width: 80, align: 'right' },
      ],
      showHeader: true, showSerialNumbers: false, showTotalsRow: true, variant: 'standard',
      headerStyle: { backgroundColor: '#0f766e', color: '#ffffff' }
    },
    style: { fontSize: 11 },
  }),
  'retail-table': () => ({
    type: 'dynamic-table', x: 20, y: 200, width: 420, height: 200, rotation: 0,
    locked: false, visible: true,
    dynamicTableConfig: {
      columns: [
        { id: 'id', header: 'S.No.', field: 'id', width: 40, align: 'center' },
        { id: 'product_name', header: 'Item', field: 'product_name', width: 120, align: 'left' },
        { id: 'mrp', header: 'MRP', field: 'mrp', width: 60, align: 'right' },
        { id: 'discount', header: 'Disc.', field: 'discount', width: 50, align: 'right' },
        { id: 'price', header: 'Price', field: 'price', width: 60, align: 'right' },
        { id: 'quantity', header: 'Qty', field: 'quantity', width: 40, align: 'center' },
        { id: 'line_total', header: 'Total', field: 'line_total', width: 70, align: 'right' },
      ],
      showHeader: true, showSerialNumbers: true, showTotalsRow: true, variant: 'standard',
      headerStyle: { backgroundColor: '#0ea5e9', color: '#ffffff' }
    },
    style: { fontSize: 11 },
  }),
  'tax-table': () => ({
    type: 'dynamic-table', x: 20, y: 200, width: 480, height: 200, rotation: 0,
    locked: false, visible: true,
    dynamicTableConfig: {
      columns: [
        { id: 'id', header: 'Sn.', field: 'id', width: 30, align: 'center' },
        { id: 'product_name', header: 'Product', field: 'product_name', width: 100, align: 'left' },
        { id: 'hsn_code', header: 'HSN', field: 'hsn_code', width: 60, align: 'center' },
        { id: 'quantity', header: 'Qty', field: 'quantity', width: 40, align: 'center' },
        { id: 'price', header: 'Unit Price', field: 'price', width: 60, align: 'right' },
        { id: 'tax_rate', header: 'GST%', field: 'tax_rate', width: 40, align: 'center' },
        { id: 'tax_amount', header: 'Tax Amt', field: 'tax_amount', width: 60, align: 'right' },
        { id: 'line_total', header: 'Total', field: 'line_total', width: 70, align: 'right' },
      ],
      showHeader: true, showSerialNumbers: true, showTotalsRow: true, variant: 'standard',
      headerStyle: { backgroundColor: '#be185d', color: '#ffffff' }
    },
    style: { fontSize: 10 },
  }),
  'igst-table': () => ({
    type: 'dynamic-table', x: 20, y: 200, width: 480, height: 200, rotation: 0,
    locked: false, visible: true,
    dynamicTableConfig: {
      columns: [
        { id: 'product_name', header: 'Item', field: 'product_name', width: 120, align: 'left' },
        { id: 'hsn_code', header: 'HSN', field: 'hsn_code', width: 60, align: 'center' },
        { id: 'price', header: 'Taxable Val', field: 'price', width: 80, align: 'right' },
        { id: 'tax_rate', header: 'IGST %', field: 'tax_rate', width: 60, align: 'center' },
        { id: 'tax_amount', header: 'IGST Amt', field: 'tax_amount', width: 80, align: 'right' },
        { id: 'line_total', header: 'Grand Total', field: 'line_total', width: 80, align: 'right' },
      ],
      showHeader: true, showSerialNumbers: false, showTotalsRow: true, variant: 'standard',
      headerStyle: { backgroundColor: '#c2410c', color: '#ffffff' }
    },
    style: { fontSize: 10 },
  }),
  'raintech-table': () => ({
    type: 'dynamic-table', x: 20, y: 200, width: 480, height: 120, rotation: 0,
    locked: false, visible: true,
    dynamicTableConfig: {
      variant: 'standard',
      columns: [
        { id: 'bc1', header: 'Product', field: 'item_name', width: 180, align: 'left' },
        { id: 'bc2', header: 'Qty', field: 'item_quantity', width: 60, align: 'center' },
        { id: 'bc3', header: 'Rate', field: 'item_price', width: 80, align: 'center' },
        { id: 'bc4', header: 'Amount', field: 'item_total', width: 100, align: 'right' }
      ],
      showHeader: true, showSerialNumbers: true, showTotalsRow: false,
      headerStyle: { color: '#df0000', fontSize: 14, backgroundColor: 'transparent', textAlign: 'center' }
    },
    style: { fontSize: 13, color: '#000000' }
  }),
  'kitchen-kot': () => ({
    type: 'dynamic-table', x: 10, y: 50, width: 280, height: 150, rotation: 0,
    locked: false, visible: true,
    dynamicTableConfig: {
      variant: 'thermal',
      columns: [
        { id: 'quantity', header: 'Qty', field: 'quantity', width: 40, align: 'center' },
        { id: 'product_name', header: 'Item Description', field: 'product_name', width: 180, align: 'left' },
        { id: 'notes', header: 'Prep Notes', field: 'discount', width: 60, align: 'left' },
      ],
      showHeader: true, showSerialNumbers: false, showTotalsRow: false,
    },
    style: { fontSize: 12, fontWeight: 600, fontFamily: 'monospace' },
  }),
  'finance-summary': () => ({
    type: 'dynamic-table', x: 200, y: 400, width: 200, height: 100, rotation: 0,
    locked: false, visible: true,
    dynamicTableConfig: {
      variant: 'minimal',
      columns: [
        { id: 'desc', header: '', field: 'product_name', width: 120, align: 'left' },
        { id: 'amount', header: '', field: 'line_total', width: 80, align: 'right' },
      ],
      showHeader: false, showSerialNumbers: false, showTotalsRow: true,
      rowStyle: { backgroundColor: '#f8fafc' }
    },
    style: { fontSize: 11, fontWeight: 700 },
  }),
  'pos-tax-80': () => ({
    type: 'dynamic-table', x: 10, y: 50, width: 280, height: 150, rotation: 0,
    locked: false, visible: true,
    dynamicTableConfig: {
      variant: 'thermal',
      columns: [
        { id: 'product_name', header: 'Item', field: 'product_name', width: 100, align: 'left' },
        { id: 'quantity', header: 'Qty', field: 'quantity', width: 30, align: 'center' },
        { id: 'tax_amount', header: 'Tax', field: 'tax_amount', width: 40, align: 'right' },
        { id: 'line_total', header: 'Total', field: 'line_total', width: 50, align: 'right' },
      ],
      showHeader: true, showSerialNumbers: false, showTotalsRow: true,
    },
    style: { fontSize: 10, fontFamily: 'monospace' },
  }),
  'kitchen-kot-58': () => ({
    type: 'dynamic-table', x: 5, y: 50, width: 210, height: 100, rotation: 0,
    locked: false, visible: true,
    dynamicTableConfig: {
      variant: 'thermal',
      columns: [
        { id: 'quantity', header: 'Qty', field: 'quantity', width: 30, align: 'center' },
        { id: 'product_name', header: 'Item', field: 'product_name', width: 150, align: 'left' },
      ],
      showHeader: true, showSerialNumbers: false, showTotalsRow: false,
    },
    style: { fontSize: 12, fontWeight: 700, fontFamily: 'monospace' },
  }),
  'token-58': () => ({
    type: 'dynamic-table', x: 5, y: 50, width: 210, height: 60, rotation: 0,
    locked: false, visible: true,
    dynamicTableConfig: {
      variant: 'thermal',
      columns: [
        { id: 'label', header: 'Token No.', field: 'status', width: 120, align: 'left' },
        { id: 'val', header: '', field: 'order_no', width: 80, align: 'right' },
      ],
      showHeader: true, showSerialNumbers: false, showTotalsRow: false,
    },
    style: { fontSize: 11, fontWeight: 700, fontFamily: 'monospace' },
  }),
};

const shapeTemplates = [
  { category: 'Basic Shapes', key: 'rectangle', icon: Square, label: 'Rectangle' },
  { category: 'Basic Shapes', key: 'ellipse', icon: Circle, label: 'Ellipse' },
  { category: 'Basic Shapes', key: 'triangle', icon: Triangle, label: 'Triangle' },
  { category: 'Basic Shapes', key: 'pentagon', icon: Pentagon, label: 'Pentagon' },
  { category: 'Basic Shapes', key: 'hexagon', icon: Hexagon, label: 'Hexagon' },
  { category: 'Basic Shapes', key: 'octagon', icon: Octagon, label: 'Octagon' },
  { category: 'Basic Shapes', key: 'cross', icon: Plus, label: 'Cross' },
  { category: 'Basic Shapes', key: 'star', icon: Star, label: 'Star' },
  { category: 'Basic Shapes', key: 'diamond', icon: Diamond, label: 'Diamond' },
  { category: 'Basic Shapes', key: 'parallelogram', icon: Shapes, label: 'Parallelogram' },
  { category: 'Basic Shapes', key: 'right-triangle', icon: Triangle, label: 'Right Triangle' },
  { category: 'Basic Shapes', key: 'trapezoid', icon: Shapes, label: 'Trapezoid' },
  { category: 'Basic Shapes', key: 'frame', icon: Frame, label: 'Frame' },
  { category: 'Basic Shapes', key: 'cylinder', icon: Database, label: 'Cylinder' },
  { category: 'Block Arrows', key: 'arrow-right', icon: ArrowRight, label: 'Right Arrow' },
  { category: 'Block Arrows', key: 'arrow-left', icon: ArrowLeft, label: 'Left Arrow' },
  { category: 'Block Arrows', key: 'arrow-up', icon: ArrowUp, label: 'Up Arrow' },
  { category: 'Block Arrows', key: 'arrow-down', icon: ArrowDown, label: 'Down Arrow' },
  { category: 'Block Arrows', key: 'arrow-up-down', icon: ArrowUpDown, label: 'Up-Down Arrow' },
  { category: 'Block Arrows', key: 'arrow-left-right', icon: ArrowLeftRight, label: 'Left-Right Arrow' },
  { category: 'Block Arrows', key: 'arrow-quad', icon: Move, label: 'Quad Arrow' },
  { category: 'Block Arrows', key: 'chevron', icon: ChevronRight, label: 'Chevron' },
  { category: 'Callouts', key: 'callout', icon: MessageSquare, label: 'Callout' },
  { category: 'Callouts', key: 'ribbon', icon: Bookmark, label: 'Ribbon' },
  { category: 'Icons & Symbols', key: 'heart', icon: Heart, label: 'Heart' },
  { category: 'Icons & Symbols', key: 'moon', icon: Moon, label: 'Moon' },
  { category: 'Icons & Symbols', key: 'cloud', icon: Cloud, label: 'Cloud' },
  { category: 'Icons & Symbols', key: 'sun', icon: Sun, label: 'Sun' },
  { category: 'Icons & Symbols', key: 'smile', icon: Smile, label: 'Smiley' },
  { category: 'Icons & Symbols', key: 'zap', icon: Zap, label: 'Lightning' },
  { category: 'Icons & Symbols', key: 'shield', icon: Shield, label: 'Shield' },
];

const tableTemplates = [
  // A4
  { category: 'A4 Document Forms (210mm)', key: 'dynamic-table', icon: TableProperties, label: 'General Items Invoice', desc: 'Default layout displaying Product, Qty, Price, Tax, and Total. Perfect for A4 PDFs.' },
  { category: 'A4 Document Forms (210mm)', key: 'tax-table', icon: Landmark, label: 'B2B Taxation Report', desc: 'Strict tax compliance layout displaying HSN Code, GST%, Tax Amount, and Unit Price.' },
  { category: 'A4 Document Forms (210mm)', key: 'wholesale-table', icon: Layers, label: 'Bulk Wholesale Matrix', desc: 'Expansive layout tracking SKU, Weight/Unit, Bulk Qty, Rate, and Net Total.' },
  { category: 'A4 Document Forms (210mm)', key: 'raintech-table', icon: TableProperties, label: 'Raintech Classic Table', desc: 'Exact replica of the custom Raintech table layout featuring specialized Red column headers.' },
  
  // 80mm
  { category: 'Standard Receipt Printers (80mm)', key: 'pos-thermal-table', icon: Receipt, label: 'Standard POS Checkout', desc: 'Clean monospace format with Item, Qty, Rate, and Total built for 80mm width.' },
  { category: 'Standard Receipt Printers (80mm)', key: 'pos-tax-80', icon: Landmark, label: 'Retail Tax Checkout', desc: 'Similar to standard POS checkout but explicitly includes Tax column for compliance.' },
  { category: 'Standard Receipt Printers (80mm)', key: 'kitchen-kot', icon: Receipt, label: 'Kitchen Order Ticket (KOT)', desc: 'Stripped down, bold list layout for kitchen dispatching showing only Qty, Item, and Notes.' },
  
  // 58mm
  { category: 'Tiny Checkout Printers (58mm)', key: 'pos-receipt-58', icon: Receipt, label: 'Minimal POS Checkout', desc: 'Drops Rate/Unit columns to guarantee product names fit exactly on tiny 58mm rolls.' },
  { category: 'Tiny Checkout Printers (58mm)', key: 'kitchen-kot-58', icon: Receipt, label: 'Tiny Kitchen Ticket', desc: 'Maximum boldness layout for tiny kitchen hardware. Drops everything except Qty and Item.' },
  { category: 'Tiny Checkout Printers (58mm)', key: 'token-58', icon: Receipt, label: 'Queue Token / Wait Slip', desc: 'Extremely simple layout to produce minimalist waiting tokens and queue numbers.' },
];

const barcodeTemplates = [
  // 1D Barcodes
  { category: '1D Optical Barcodes', key: 'barcode-code128', icon: Barcode, label: 'Code 128 (Universal)', desc: 'High-density alphanumeric format. Best for general Order IDs and internal SKUs.' },
  { category: '1D Optical Barcodes', key: 'barcode-ean13', icon: ScanLine, label: 'EAN-13 (Retail POS)', desc: 'Strict 13-digit numeric format universally required for global retail product scanning.' },
  { category: '1D Optical Barcodes', key: 'barcode-upca', icon: ScanLine, label: 'UPC-A (N.A. Retail)', desc: 'Standard 12-digit point-of-sale barcode widely used in North American logistics.' },
  { category: '1D Optical Barcodes', key: 'barcode-itf14', icon: Layers, label: 'ITF-14 (Logistics)', desc: 'High-contrast 14-digit format optimized for printing on corrugated bulk shipping boxes.' },
  { category: '1D Optical Barcodes', key: 'barcode-code39', icon: Barcode, label: 'Code 39 (Legacy Hardware)', desc: 'Older, wider alphanumeric format required by specific legacy scanner systems.' },

  // 2D QR Codes
  { category: '2D Smart QR Scanners', key: 'qrcode-standard', icon: QrCode, label: 'Standard QR Code', desc: 'Classic high-contrast black/white grid for maximum mobile scanning reliability.' },
  { category: '2D Smart QR Scanners', key: 'qrcode-branded', icon: QrCode, label: 'Branded Color QR', desc: 'Pre-styled with a softer corporate color palette for modern premium receipts.' },
  { category: '2D Smart QR Scanners', key: 'qrcode-upi', icon: Landmark, label: 'UPI Payment Link', desc: 'Standardized payload configuration designed to natively invoke mobile UPI apps on scan.' },
  { category: '2D Smart QR Scanners', key: 'qrcode-wifi', icon: QrCode, label: 'Connect to WiFi', desc: 'Generates an auto-join wireless profile payload so customers scan to connect instantly.' },
  { category: '2D Smart QR Scanners', key: 'qrcode-vcard', icon: QrCode, label: 'Save Contact (vCard)', desc: 'Embeds a complete digital business card that auto-imports into a customer phonebook.' },
];

const tools = [
  { key: 'select', icon: MousePointer2, label: 'Select', isTool: true },
  { key: 'pan', icon: Hand, label: 'Pan', isTool: true },
  { divider: true },
  { key: 'text', icon: Type, label: 'Text' },
  { key: 'shapes', icon: Shapes, label: 'Shapes', isModal: true },
  { key: 'divider', icon: Minus, label: 'Line' },
  { key: 'image', icon: Image, label: 'Image' },
  { divider: true },
  {
    key: 'tables', 
    icon: TableProperties, 
    label: 'Tables',
    isModal: true
  },
  { divider: true },
  { key: 'codes', icon: ScanLine, label: 'Codes & Scanners', isModal: true },
] as const;

export function ElementsSidebar() {
  const { state, dispatch, addElement, pushHistory } = useInvoiceBuilder();
  const [showBrandKit, setShowBrandKit] = useState(false);
  const [showTableModal, setShowTableModal] = useState(false);
  const [showBarcodeModal, setShowBarcodeModal] = useState(false);
  const [showShapesModal, setShowShapesModal] = useState(false);

  return (
    <>
      <div
        className="w-16 flex flex-col items-center py-2 gap-0.5 shrink-0 select-none"
        style={{
          background: 'linear-gradient(180deg, #f7f8fa 0%, #f0f1f5 100%)',
          borderRight: '1px solid #e2e4ea',
        }}
      >
        {tools.map((tool, i) => {
          if ('divider' in tool) {
            return <div key={i} className="w-10 h-px my-1" style={{ background: '#dde0e6' }} />;
          }

          if ('isModal' in tool) {
            const Icon = tool.icon;
            return (
              <button
                key={tool.key}
                title={tool.label}
                className={`tour-${tool.key} relative w-12 h-11 rounded-lg flex flex-col items-center justify-center gap-0.5 transition-all`}
                style={{ color: '#475569' }}
                onMouseEnter={e => { e.currentTarget.style.background = '#e8eaf0'; }}
                onMouseLeave={e => { e.currentTarget.style.background = ''; }}
                onClick={() => {
                  if (tool.key === 'tables') setShowTableModal(true);
                  else if (tool.key === 'shapes') setShowShapesModal(true);
                  else setShowBarcodeModal(true);
                }}
              >
                <Icon size={16} />
                <span style={{ fontSize: '7px', lineHeight: 1, letterSpacing: '0.02em', color: '#94a3b8' }}>
                  {tool.label === 'Codes & Scanners' ? 'Codes' : tool.label}
                </span>
              </button>
            );
          }

          const Icon = tool.icon;
          const isActive = 'isTool' in tool && state.toolMode === tool.key;
          return (
            <button
              key={tool.key}
              title={tool.label}
              className={`tour-${tool.key} relative w-12 h-11 rounded-lg flex flex-col items-center justify-center gap-0.5 transition-all`}
              style={isActive ? {
                background: '#ede9fe',
                color: '#6366f1',
                boxShadow: 'inset 0 0 0 1.5px #c4b5fd',
              } : {
                color: '#475569',
              }}
              onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = '#e8eaf0'; }}
              onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = ''; }}
              onClick={() => {
                if ('isTool' in tool) {
                  dispatch({ type: 'SET_TOOL_MODE', payload: tool.key as 'select' | 'pan' });
                } else {
                  const factory = elementFactories[tool.key];
                  if (factory) {
                    pushHistory();
                    addElement(factory());
                    dispatch({ type: 'SET_TOOL_MODE', payload: 'select' });
                  }
                }
              }}
            >
              {isActive && (
                <span
                  className="absolute rounded-r"
                  style={{ left: 0, top: '50%', transform: 'translateY(-50%)', width: '2.5px', height: '20px', background: '#6366f1' }}
                />
              )}
              <Icon size={16} />
              <span style={{ fontSize: '7px', lineHeight: 1, letterSpacing: '0.02em', color: isActive ? '#6366f1' : '#94a3b8' }}>{tool.label}</span>
            </button>
          );
        })}

        <div className="w-10 h-px my-1" style={{ background: '#dde0e6' }} />

        {/* Panels section label */}
        <span style={{ fontSize: '6px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '2px' }}>Panels</span>

        <div className="tour-panel-toggles flex flex-col items-center gap-0.5 w-full">
          {/* Variables panel toggle */}
          <SidebarPanelBtn
            label="Vars"
            active={state.showVariablesPanel}
            onClick={() => dispatch({ type: 'TOGGLE_VARIABLES_PANEL' })}
          >
            <Variable size={16} />
          </SidebarPanelBtn>

          {/* Brand Kit toggle */}
          <SidebarPanelBtn
            label="Brand"
            active={showBrandKit}
            onClick={() => setShowBrandKit(!showBrandKit)}
          >
            <Palette size={16} />
          </SidebarPanelBtn>

          {/* Layers panel toggle */}
          <SidebarPanelBtn
            label="Layers"
            active={state.showLayersPanel}
            onClick={() => dispatch({ type: 'TOGGLE_LAYERS_PANEL' })}
          >
            <Layers size={16} />
          </SidebarPanelBtn>
        </div>
      </div>

      {/* Brand Kit slide-out panel */}
      <BrandKitPanel open={showBrandKit} onClose={() => setShowBrandKit(false)} />

      {/* Shapes Modal */}
      {showShapesModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/20 backdrop-blur-[2px] p-4 animate-in fade-in duration-200" onClick={(e) => {
          if (e.target === e.currentTarget) setShowShapesModal(false);
        }}>
          <div className="bg-white border border-slate-300 rounded-lg shadow-2xl w-full max-w-4xl flex flex-col max-h-[85vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2.5">
                <Shapes className="h-4 w-4 text-slate-500" />
                <h3 className="text-sm font-semibold text-slate-700">Select Shape</h3>
              </div>
              <button 
                onClick={() => setShowShapesModal(false)} 
                className="text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 h-7 w-7 flex items-center justify-center rounded transition-colors"
                title="Close"
              >
                <span className="block text-sm font-bold leading-none">✕</span>
              </button>
            </div>
            
            <div className="overflow-y-auto p-6 bg-white flex-1 custom-scrollbar">
              <p className="text-xs text-slate-500 mb-6">Select a standard geometric shape to insert into your template.</p>
              <div className="space-y-8">
                {Object.entries(
                  shapeTemplates.reduce((acc, tpl) => {
                    if (!acc[tpl.category]) acc[tpl.category] = [];
                    acc[tpl.category].push(tpl);
                    return acc;
                  }, {} as Record<string, typeof shapeTemplates>)
                ).map(([category, templates]) => (
                  <div key={category} className="space-y-3.5">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-3">
                      {category}
                      <div className="h-px bg-slate-100 flex-1"></div>
                    </h4>
                    <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-3">
                      {templates.map(tpl => {
                        const Icon = tpl.icon;
                        return (
                          <button 
                            key={tpl.key}
                            onClick={() => {
                              const factory = elementFactories[tpl.key];
                              if (factory) {
                                pushHistory();
                                addElement(factory());
                                dispatch({ type: 'SET_TOOL_MODE', payload: 'select' });
                              }
                              setShowShapesModal(false);
                            }}
                            className="group bg-white border border-slate-200 p-4 rounded-md transition-all duration-200 hover:bg-slate-50 hover:border-slate-300 flex flex-col items-center justify-center focus:outline-none focus:ring-2 focus:ring-primary/20"
                          >
                            <div className="text-slate-500 mb-2 group-hover:text-primary transition-colors duration-200 flex items-center justify-center">
                              <Icon size={24} strokeWidth={1.5} />
                            </div>
                            <h4 className="font-semibold text-[10px] text-slate-700 text-center truncate w-full">{tpl.label}</h4>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Table Selection Modal */}
      {showTableModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/20 backdrop-blur-[2px] p-4 animate-in fade-in duration-200" onClick={(e) => {
          if (e.target === e.currentTarget) setShowTableModal(false);
        }}>
          <div className="bg-white border border-slate-300 rounded-lg shadow-2xl w-full max-w-4xl flex flex-col max-h-[85vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2.5">
                <TableProperties className="h-4 w-4 text-slate-500" />
                <h3 className="text-sm font-semibold text-slate-700">Select Table Template</h3>
              </div>
              <button 
                onClick={() => setShowTableModal(false)}
                className="text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 h-7 w-7 flex items-center justify-center rounded transition-colors"
                title="Close"
              >
                <span className="block text-sm font-bold leading-none">✕</span>
              </button>
            </div>
            
            <div className="overflow-y-auto p-6 bg-white flex-1 custom-scrollbar">
              <p className="text-xs text-slate-500 mb-6">Select a pre-built dynamic table to insert into your template.</p>
              <div className="space-y-8">
                {Object.entries(
                  tableTemplates.reduce((acc, tpl) => {
                    if (!acc[tpl.category]) acc[tpl.category] = [];
                    acc[tpl.category].push(tpl);
                    return acc;
                  }, {} as Record<string, typeof tableTemplates>)
                ).map(([category, templates]) => (
                  <div key={category} className="space-y-3.5">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-3">
                      {category}
                      <div className="h-px bg-slate-100 flex-1"></div>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {templates.map(tpl => {
                        const Icon = tpl.icon;
                        return (
                          <button 
                            key={tpl.key}
                            onClick={() => {
                              const factory = elementFactories[tpl.key];
                              if (factory) {
                                pushHistory();
                                addElement(factory());
                                dispatch({ type: 'SET_TOOL_MODE', payload: 'select' });
                              }
                              setShowTableModal(false);
                            }}
                            className="group text-left bg-white border border-slate-200 p-4 rounded-md transition-all duration-200 hover:bg-slate-50 hover:border-slate-300 flex flex-col items-start focus:outline-none focus:ring-2 focus:ring-primary/20"
                          >
                            <div className="text-slate-500 mb-3 group-hover:text-primary transition-colors duration-200 flex items-center justify-center">
                              <Icon size={20} />
                            </div>
                            <h4 className="font-semibold text-slate-700 text-sm mb-1">{tpl.label}</h4>
                            <p className="text-[11px] text-slate-500 leading-snug">{tpl.desc}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Barcode Templates Modal */}
      {showBarcodeModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/20 backdrop-blur-[2px] p-4 animate-in fade-in duration-200" onClick={(e) => {
          if (e.target === e.currentTarget) setShowBarcodeModal(false);
        }}>
          <div className="bg-white border border-slate-300 rounded-lg shadow-2xl w-full max-w-4xl flex flex-col max-h-[85vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            
            {/* Classic MS Word / Desktop Style Header */}
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2.5">
                <ScanLine className="w-4 h-4 text-slate-500" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-700">Barcodes & QR Scanners</h2>
                </div>
              </div>
              <button 
                onClick={() => setShowBarcodeModal(false)}
                className="text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 h-7 w-7 flex items-center justify-center rounded transition-colors"
                title="Close"
              >
                <span className="block text-sm font-bold leading-none">✕</span>
              </button>
            </div>
            
            {/* Clean White Content Area */}
            <div className="overflow-y-auto p-6 bg-white flex-1 custom-scrollbar">
              <p className="text-xs text-slate-500 mb-6">Select a standard format to instantly inject a scalable barcode into your template.</p>
              
              <div className="space-y-8">
                {Object.entries(
                  barcodeTemplates.reduce((acc, t) => {
                    if (!acc[t.category]) acc[t.category] = [];
                    acc[t.category].push(t);
                    return acc;
                  }, {} as Record<string, typeof barcodeTemplates>)
                ).map(([cat, tmpls]) => (
                  <div key={cat} className="space-y-3.5">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-3">
                      {cat}
                      <div className="h-px bg-slate-100 flex-1"></div>
                    </h3>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {tmpls.map((t) => (
                        <button
                          key={t.key}
                          onClick={() => {
                            const factory = elementFactories[t.key];
                            if (factory) {
                              pushHistory();
                              addElement(factory());
                              dispatch({ type: 'SET_TOOL_MODE', payload: 'select' });
                            }
                            setShowBarcodeModal(false);
                          }}
                          className="group text-left bg-white border border-slate-200 p-4 rounded-md transition-all duration-200 hover:bg-slate-50 hover:border-slate-300 flex flex-col items-start focus:outline-none focus:ring-2 focus:ring-primary/20"
                        >
                          <div className="text-slate-500 mb-3 group-hover:text-primary transition-colors duration-200">
                             <t.icon className="w-6 h-6" />
                          </div>
                          
                          <h4 className="font-semibold text-slate-700 text-sm mb-1">{t.label}</h4>
                          <p className="text-[11px] text-slate-500 leading-snug">{t.desc}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function SidebarPanelBtn({ children, label, active, onClick }: { children: React.ReactNode; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      title={label}
      className="relative w-12 h-11 rounded-lg flex flex-col items-center justify-center gap-0.5 transition-all"
      style={active ? {
        background: '#ede9fe',
        color: '#6366f1',
        boxShadow: 'inset 0 0 0 1.5px #c4b5fd',
      } : {
        color: '#475569',
      }}
      onMouseEnter={e => { if (!active) e.currentTarget.style.background = '#e8eaf0'; }}
      onMouseLeave={e => { if (!active) e.currentTarget.style.background = ''; }}
      onClick={onClick}
    >
      {children}
      <span style={{ fontSize: '7px', lineHeight: 1, letterSpacing: '0.02em', color: active ? '#6366f1' : '#94a3b8' }}>{label}</span>
    </button>
  );
}
