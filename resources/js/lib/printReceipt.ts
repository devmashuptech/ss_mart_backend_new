interface ReceiptItem {
    id: number;
    product_name?: string;
    quantity: number;
    price: string;
    tax_rate?: number;
    tax_amount?: number;
}

interface ReceiptOrder {
    id: number;
    order_no: string;
    created_at: string;
    status: string;
    user_name?: string;
    user_email?: string;
    guest_phone?: string | null;
    payment_method: string;
    delivery_charge: string;
    total_amount: string;
    time_slot?: string;
    delivery_notes?: string | null;
    items?: ReceiptItem[];
}

interface ReceiptSettings {
    app_name?: string;
    app_address?: string;
    app_phone?: string;
    app_logo?: string;
    currency_symbol?: string;
    tax_percentage?: string;
    gst_number?: string;
    gst_registered_name?: string;
}

export type PrintVariant = 'normal' | 'thermal-80' | 'thermal-58';

export function printReceipt(
    order: ReceiptOrder,
    settings: ReceiptSettings = {},
    variant: PrintVariant = 'normal',
) {
    if (variant === 'thermal-80' || variant === 'thermal-58') {
        return printThermal(order, settings, variant);
    }
    return printNormal(order, settings);
}

// ─── Thermal receipt (58mm / 80mm) ───────────────────────────────────────────
function printThermal(order: ReceiptOrder, settings: ReceiptSettings, variant: PrintVariant) {
    const paperMm = variant === 'thermal-58' ? '58mm' : '80mm';
    const currency = settings.currency_symbol || '₹';
    const appName = settings.app_name || 'Store';
    const address = settings.app_address || '';
    const phone = settings.app_phone || '';
    const gstNumber = settings.gst_number || '';
    const gstRegName = settings.gst_registered_name || '';

    const fmt = (amount: string | number) =>
        `${currency}${parseFloat(String(amount)).toFixed(2)}`;

    const fmtDate = (d: string) =>
        new Date(d).toLocaleString('en-IN', {
            day: '2-digit', month: 'short', year: 'numeric',
            hour: '2-digit', minute: '2-digit',
        });

    const divider = '<div class="divider"></div>';
    const subtotal = parseFloat(order.total_amount) - parseFloat(order.delivery_charge);
    // Use per-item tax_amount sum (falls back to 0 for old orders)
    const totalTax = (order.items || []).reduce(
        (sum, item) => sum + parseFloat(String(item.tax_amount || 0)), 0
    );

    // CSS flex row — label left, value right, never overflows
    const row = (label: string, value: string, cls = '') =>
        `<div class="row ${cls}"><span class="lbl">${label}</span><span class="val">${value}</span></div>`;

    const itemLines = (order.items || []).map((item, idx) => {
        const name = item.product_name || `Product #${item.id}`;
        const lineTotal = fmt(parseFloat(item.price) * item.quantity);
        const taxRate = item.tax_rate ?? 0;
        const gstLabel = taxRate > 0 ? `${taxRate}%` : '-';
        return `<tr>
          <td class="tc-sl">${idx + 1}</td>
          <td class="tc-item">${name}</td>
          <td class="tc-qty">${item.quantity}</td>
          <td class="tc-up">${fmt(item.price)}</td>
          <td class="tc-gst">${gstLabel}</td>
          <td class="tc-tot">${lineTotal}</td>
        </tr>`;
    }).join('');

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8"/>
  <title>Receipt – ${order.order_no}</title>
  <style>
    @page { size: ${paperMm} auto; margin: 4mm 3mm; }
    * { margin:0; padding:0; box-sizing:border-box; }
    body {
      font-family: 'Courier New', Courier, monospace;
      font-size: 11px;
      color: #000;
      background: #fff;
      width: 100%;
      max-width: ${paperMm};
    }
    .wrap { width: 100%; }
    .center { text-align: center; }
    .bold { font-weight: bold; }
    .large { font-size: 14px; font-weight: bold; }
    .divider { border-top: 1px dashed #000; margin: 3px 0; }

    /* Two-column flex row — label shrinks, value stays right and never wraps */
    .row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      width: 100%;
      font-size: 11px;
      line-height: 1.6;
      gap: 4px;
    }
    .lbl { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .val { flex-shrink: 0; white-space: nowrap; text-align: right; }

    .item-name { font-size: 11px; line-height: 1.5; word-break: break-word; }
    .item-row { padding-left: 8px; color: #333; }
    .gst-row { padding-left: 8px; font-size: 9px; color: #555; margin-bottom: 3px; }

    /* Items table */
    .items-tbl { width: 100%; border-collapse: collapse; font-size: 9px; }
    .items-tbl th {
      border-top: 1px solid #000;
      border-bottom: 1px solid #000;
      padding: 2px 1px;
      font-weight: bold;
      white-space: nowrap;
    }
    .items-tbl td {
      padding: 2px 1px;
      vertical-align: top;
    }
    .items-tbl tr + tr td { border-top: 1px dotted #ccc; }
    .tc-sl  { width: 7%;  text-align: center; }
    .tc-item{ width: 30%; text-align: left; word-break: break-word; white-space: normal; }
    .tc-qty { width: 8%;  text-align: center; }
    .tc-up  { width: 22%; text-align: right;  white-space: nowrap; }
    .tc-gst { width: 11%; text-align: center; white-space: nowrap; }
    .tc-tot { width: 22%; text-align: right;  white-space: nowrap; font-weight: bold; }

    .total-row { font-size: 14px; font-weight: bold; margin-top: 2px; }
    .total-row .lbl, .total-row .val { font-size: 14px; font-weight: bold; }

    .items-block { margin: 2px 0; }
    .no-print { text-align:center; margin-top:16px; }
    @media print { .no-print { display:none; } }
  </style>
</head>
<body>
<div class="wrap">
  <div class="center bold large">${appName}</div>
  ${address ? `<div class="center" style="font-size:10px;">${address}</div>` : ''}
  ${phone ? `<div class="center" style="font-size:10px;">Tel: ${phone}</div>` : ''}
  ${gstNumber ? `<div class="center" style="font-size:10px;">GSTIN: ${gstNumber}</div>` : ''}
  ${gstRegName && gstRegName !== appName ? `<div class="center" style="font-size:9px;color:#555;">${gstRegName}</div>` : ''}
  ${divider}
  <div class="center bold">*** ORDER RECEIPT ***</div>
  ${divider}
  ${row('Order No:', order.order_no)}
  ${row('Date:', fmtDate(order.created_at))}
  ${row('Status:', order.status)}
  ${row('Customer:', order.user_name || 'Guest')}
  ${order.user_email ? row('Email:', order.user_email) : ''}
  ${order.guest_phone ? row('Phone:', order.guest_phone) : ''}
  ${divider}
  <div class="bold">ITEMS</div>
  ${divider}
  <table class="items-tbl">
    <thead>
      <tr>
        <th class="tc-sl">#</th>
        <th class="tc-item">Item</th>
        <th class="tc-qty">Qty</th>
        <th class="tc-up">Unit Price</th>
        <th class="tc-gst">GST%</th>
        <th class="tc-tot">Total</th>
      </tr>
    </thead>
    <tbody>${itemLines || '<tr><td colspan="6">No items</td></tr>'}</tbody>
  </table>
  ${divider}
  ${row('Subtotal:', fmt(subtotal))}
  ${totalTax > 0 ? row('GST (incl.):', fmt(totalTax)) : ''}
  ${row('Delivery:', parseFloat(order.delivery_charge) === 0 ? 'Free' : fmt(order.delivery_charge))}
  ${divider}
  ${row('TOTAL:', fmt(order.total_amount), 'total-row')}
  ${divider}
  ${row('Payment:', order.payment_method)}
  ${order.time_slot ? row('Slot:', order.time_slot) : ''}
  ${order.delivery_notes ? `<div style="font-size:10px;margin-top:2px;">Note: ${order.delivery_notes}</div>` : ''}
  ${divider}
  <div class="center" style="margin-top:4px;">Thank you for your order!</div>
  <div class="center">${appName}</div>
  ${divider}
</div>
<div class="no-print">
  <button onclick="window.print()" style="padding:8px 24px;font-size:13px;margin-top:8px;cursor:pointer;">
    🖨️ Print
  </button>
</div>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=400,height=700,scrollbars=yes');
    if (!win) { alert('Please allow popups for this site to print receipts.'); return; }
    win.document.write(html);
    win.document.close();
    win.focus();
}

// ─── Normal A4-style receipt ──────────────────────────────────────────────────
function printNormal(order: ReceiptOrder, settings: ReceiptSettings) {
    const currency = settings.currency_symbol || '₹';
    const appName = settings.app_name || 'Store';
    const address = settings.app_address || '';
    const phone = settings.app_phone || '';
    const logo = settings.app_logo || '';
    const gstNumber = settings.gst_number || '';
    const gstRegName = settings.gst_registered_name || '';

    const fmt = (amount: string | number) =>
        `${currency}${parseFloat(String(amount)).toFixed(2)}`;

    const fmtDate = (d: string) =>
        new Date(d).toLocaleString('en-IN', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });

    const subtotal = parseFloat(order.total_amount) - parseFloat(order.delivery_charge);
    // Use per-item tax_amount sum (falls back to 0 for old orders)
    const totalTax = (order.items || []).reduce(
        (sum, item) => sum + parseFloat(String(item.tax_amount || 0)), 0
    );

    const itemRows = (order.items || [])
        .map((item) => {
            const lineTotal = parseFloat(item.price) * item.quantity;
            const taxAmt = parseFloat(String(item.tax_amount || 0));
            const taxRate = item.tax_rate ?? 0;
            return `
        <tr>
          <td style="padding:6px 8px;border-bottom:1px solid #eee;font-size:13px;">${item.product_name || `Product #${item.id}`}${taxRate > 0 ? `<br/><span style="font-size:11px;color:#888;">incl. ${taxRate}% GST</span>` : ''}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #eee;font-size:13px;text-align:center;">${item.quantity}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #eee;font-size:13px;text-align:right;">${fmt(item.price)}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #eee;font-size:13px;text-align:right;">${taxAmt > 0 ? fmt(taxAmt) : '—'}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #eee;font-size:13px;text-align:right;font-weight:600;">${fmt(lineTotal)}</td>
        </tr>`;
        })
        .join('');

    const statusColor: Record<string, string> = {
        NEW: '#2563eb',
        PROCESSING: '#d97706',
        COMPLETED: '#16a34a',
        CANCELLED: '#dc2626',
    };
    const sColor = statusColor[order.status] || '#374151';

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Receipt – ${order.order_no}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 14px; color: #1a1a1a; background: #fff; }
    .page { max-width: 600px; margin: 0 auto; padding: 32px 24px; }

    /* ---------- header ---------- */
    .header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 24px; padding-bottom: 20px; border-bottom: 2px solid #1a1a1a; }
    .store-logo { max-height: 60px; max-width: 140px; object-fit: contain; }
    .store-info { text-align: right; }
    .store-name { font-size: 20px; font-weight: 700; }
    .store-sub { font-size: 12px; color: #555; margin-top: 2px; line-height: 1.5; }

    /* ---------- receipt title ---------- */
    .receipt-title { text-align: center; margin-bottom: 18px; }
    .receipt-title h2 { font-size: 16px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; color: #333; }
    .receipt-title hr { border: none; border-top: 1px dashed #ccc; margin-top: 8px; }

    /* ---------- meta row ---------- */
    .meta { display: flex; justify-content: space-between; margin-bottom: 16px; gap: 12px; }
    .meta-block { flex: 1; }
    .meta-label { font-size: 11px; text-transform: uppercase; letter-spacing: .5px; color: #888; margin-bottom: 2px; }
    .meta-value { font-size: 14px; font-weight: 600; }
    .status-badge { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; letter-spacing: .5px; color: #fff; background: ${sColor}; }

    /* ---------- customer ---------- */
    .section-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .8px; color: #888; margin-bottom: 6px; }
    .customer-box { border: 1px solid #eee; border-radius: 6px; padding: 10px 12px; margin-bottom: 16px; font-size: 13px; line-height: 1.6; }

    /* ---------- items table ---------- */
    table { width: 100%; border-collapse: collapse; margin-bottom: 0; }
    thead tr { background: #f5f5f5; }
    thead th { padding: 8px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .5px; color: #555; }
    thead th:first-child { text-align: left; }
    thead th:not(:first-child) { text-align: right; }
    thead th:nth-child(2) { text-align: center; }
    .items-wrapper { border: 1px solid #eee; border-radius: 6px; overflow: hidden; margin-bottom: 16px; }
    .no-items { padding: 20px; text-align: center; color: #999; font-size: 13px; }

    /* ---------- totals ---------- */
    .totals { margin-left: auto; width: 260px; }
    .total-row { display: flex; justify-content: space-between; padding: 4px 0; font-size: 13px; }
    .total-row.divider { border-top: 1px solid #ddd; margin-top: 6px; padding-top: 8px; }
    .total-row.grand { font-size: 16px; font-weight: 700; margin-top: 4px; }

    /* ---------- notes / payment ---------- */
    .info-grid { display: flex; gap: 12px; margin-top: 16px; margin-bottom: 16px; }
    .info-cell { flex: 1; border: 1px solid #eee; border-radius: 6px; padding: 10px 12px; font-size: 13px; }

    /* ---------- footer ---------- */
    .footer { text-align: center; margin-top: 28px; padding-top: 16px; border-top: 1px dashed #ccc; font-size: 12px; color: #777; line-height: 1.8; }
    .thank-you { font-size: 15px; font-weight: 700; color: #1a1a1a; margin-bottom: 4px; }

    @media print {
      body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
      .page { padding: 16px; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
<div class="page">

  <!-- Header -->
  <div class="header">
    <div>
      ${logo ? `<img src="${logo}" alt="${appName}" class="store-logo" />` : `<span class="store-name">${appName}</span>`}
    </div>
    <div class="store-info">
      ${logo ? `<div class="store-name">${appName}</div>` : ''}
      <div class="store-sub">
        ${address ? address + '<br/>' : ''}
        ${phone ? 'Ph: ' + phone + '<br/>' : ''}
        ${gstNumber ? 'GSTIN: ' + gstNumber + '<br/>' : ''}
        ${gstRegName && gstRegName !== appName ? '<span style="font-size:11px;">' + gstRegName + '</span>' : ''}
      </div>
    </div>
  </div>

  <!-- Receipt title -->
  <div class="receipt-title">
    <h2>Order Receipt</h2>
    <hr />
  </div>

  <!-- Order meta -->
  <div class="meta">
    <div class="meta-block">
      <div class="meta-label">Order No</div>
      <div class="meta-value">${order.order_no}</div>
    </div>
    <div class="meta-block">
      <div class="meta-label">Date</div>
      <div class="meta-value">${fmtDate(order.created_at)}</div>
    </div>
    <div class="meta-block" style="text-align:right;">
      <div class="meta-label">Status</div>
      <div class="meta-value"><span class="status-badge">${order.status}</span></div>
    </div>
  </div>

  <!-- Customer -->
  <div class="section-title">Customer</div>
  <div class="customer-box">
    <strong>${order.user_name || 'Guest Customer'}</strong><br/>
    ${order.user_email ? order.user_email + '<br/>' : ''}
    ${order.guest_phone ? 'Phone: ' + order.guest_phone : ''}
  </div>

  <!-- Items -->
  <div class="section-title">Items Ordered</div>
  <div class="items-wrapper">
    ${
        order.items && order.items.length > 0
            ? `<table>
        <thead>
          <tr>
            <th>Item</th>
            <th style="text-align:center;">Qty</th>
            <th style="text-align:right;">Unit Price</th>
            <th style="text-align:right;">GST incl.</th>
            <th style="text-align:right;">Total</th>
          </tr>
        </thead>
        <tbody>${itemRows}</tbody>
      </table>`
            : '<div class="no-items">No items</div>'
    }
  </div>

  <!-- Totals -->
  <div class="totals">
    <div class="total-row">
      <span style="color:#555;">Subtotal</span>
      <span>${fmt(subtotal)}</span>
    </div>
    ${
        totalTax > 0
            ? `<div class="total-row">
        <span style="color:#555;">GST (incl.)</span>
        <span>${fmt(totalTax)}</span>
      </div>`
            : ''
    }
    <div class="total-row">
      <span style="color:#555;">Delivery</span>
      <span>${parseFloat(order.delivery_charge) === 0 ? 'Free' : fmt(order.delivery_charge)}</span>
    </div>
    <div class="total-row divider grand">
      <span>Total</span>
      <span>${fmt(order.total_amount)}</span>
    </div>
  </div>

  <!-- Payment / slot / notes -->
  <div class="info-grid">
    <div class="info-cell">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:.5px;color:#888;margin-bottom:3px;">Payment</div>
      <div style="font-weight:600;">${order.payment_method}</div>
    </div>
    ${
        order.time_slot
            ? `<div class="info-cell">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:.5px;color:#888;margin-bottom:3px;">Delivery Slot</div>
        <div style="font-weight:600;">${order.time_slot}</div>
      </div>`
            : ''
    }
  </div>
  ${
      order.delivery_notes
          ? `<div style="border:1px solid #eee;border-radius:6px;padding:10px 12px;margin-bottom:16px;font-size:13px;">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:.5px;color:#888;margin-bottom:3px;">Delivery Notes</div>
      ${order.delivery_notes}
    </div>`
          : ''
  }

  <!-- Footer -->
  <div class="footer">
    <div class="thank-you">Thank you for your order! 🙏</div>
    ${appName} · ${address} ${phone ? '· ' + phone : ''}
    ${gstNumber ? `<br/>GSTIN: ${gstNumber}${gstRegName && gstRegName !== appName ? ' · ' + gstRegName : ''}` : ''}
  </div>

  <!-- Print button (hidden when printing) -->
  <div style="text-align:center;margin-top:24px;" class="no-print">
    <button onclick="window.print()" style="padding:10px 32px;background:#1a1a1a;color:#fff;border:none;border-radius:6px;font-size:14px;font-weight:600;cursor:pointer;">
      🖨️ Print / Save as PDF
    </button>
  </div>

</div>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=700,height=900,scrollbars=yes');
    if (!win) {
        alert('Please allow popups for this site to print receipts.');
        return;
    }
    win.document.write(html);
    win.document.close();
    win.focus();
}
