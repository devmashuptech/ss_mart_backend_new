function k(t,o={},x="normal"){return x==="thermal-80"||x==="thermal-58"?T(t,o,x):S(t,o)}function T(t,o,x){const l=x==="thermal-58"?"58mm":"80mm",v=o.currency_symbol||"₹",p=o.app_name||"Store",g=o.app_address||"",m=o.app_phone||"",r=o.gst_number||"",n=o.gst_registered_name||"",d=i=>`${v}${parseFloat(String(i)).toFixed(2)}`,f=i=>new Date(i).toLocaleString("en-IN",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}),s='<div class="divider"></div>',u=parseFloat(t.total_amount)-parseFloat(t.delivery_charge),y=(t.items||[]).reduce((i,c)=>i+parseFloat(String(c.tax_amount||0)),0),a=(i,c,b="")=>`<div class="row ${b}"><span class="lbl">${i}</span><span class="val">${c}</span></div>`,w=(t.items||[]).map((i,c)=>{const b=i.product_name||`Product #${i.id}`,_=d(parseFloat(i.price)*i.quantity),$=i.tax_rate??0,z=$>0?`${$}%`:"-";return`<tr>
          <td class="tc-sl">${c+1}</td>
          <td class="tc-item">${b}</td>
          <td class="tc-qty">${i.quantity}</td>
          <td class="tc-up">${d(i.price)}</td>
          <td class="tc-gst">${z}</td>
          <td class="tc-tot">${_}</td>
        </tr>`}).join(""),h=`<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8"/>
  <title>Receipt – ${t.order_no}</title>
  <style>
    @page { size: ${l} auto; margin: 4mm 3mm; }
    * { margin:0; padding:0; box-sizing:border-box; }
    body {
      font-family: 'Courier New', Courier, monospace;
      font-size: 11px;
      color: #000;
      background: #fff;
      width: 100%;
      max-width: ${l};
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
  <div class="center bold large">${p}</div>
  ${g?`<div class="center" style="font-size:10px;">${g}</div>`:""}
  ${m?`<div class="center" style="font-size:10px;">Tel: ${m}</div>`:""}
  ${r?`<div class="center" style="font-size:10px;">GSTIN: ${r}</div>`:""}
  ${n&&n!==p?`<div class="center" style="font-size:9px;color:#555;">${n}</div>`:""}
  ${s}
  <div class="center bold">*** ORDER RECEIPT ***</div>
  ${s}
  ${a("Order No:",t.order_no)}
  ${a("Date:",f(t.created_at))}
  ${a("Status:",t.status)}
  ${a("Customer:",t.user_name||"Guest")}
  ${t.user_email?a("Email:",t.user_email):""}
  ${t.guest_phone?a("Phone:",t.guest_phone):""}
  ${s}
  <div class="bold">ITEMS</div>
  ${s}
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
    <tbody>${w||'<tr><td colspan="6">No items</td></tr>'}</tbody>
  </table>
  ${s}
  ${a("Subtotal:",d(u))}
  ${y>0?a("GST (incl.):",d(y)):""}
  ${a("Delivery:",parseFloat(t.delivery_charge)===0?"Free":d(t.delivery_charge))}
  ${s}
  ${a("TOTAL:",d(t.total_amount),"total-row")}
  ${s}
  ${a("Payment:",t.payment_method)}
  ${t.time_slot?a("Slot:",t.time_slot):""}
  ${t.delivery_notes?`<div style="font-size:10px;margin-top:2px;">Note: ${t.delivery_notes}</div>`:""}
  ${s}
  <div class="center" style="margin-top:4px;">Thank you for your order!</div>
  <div class="center">${p}</div>
  ${s}
</div>
<div class="no-print">
  <button onclick="window.print()" style="padding:8px 24px;font-size:13px;margin-top:8px;cursor:pointer;">
    🖨️ Print
  </button>
</div>
</body>
</html>`,e=window.open("","_blank","width=400,height=700,scrollbars=yes");if(!e){alert("Please allow popups for this site to print receipts.");return}e.document.write(h),e.document.close(),e.focus()}function S(t,o){const x=o.currency_symbol||"₹",l=o.app_name||"Store",v=o.app_address||"",p=o.app_phone||"",g=o.app_logo||"",m=o.gst_number||"",r=o.gst_registered_name||"",n=e=>`${x}${parseFloat(String(e)).toFixed(2)}`,d=e=>new Date(e).toLocaleString("en-IN",{year:"numeric",month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"}),f=parseFloat(t.total_amount)-parseFloat(t.delivery_charge),s=(t.items||[]).reduce((e,i)=>e+parseFloat(String(i.tax_amount||0)),0),u=(t.items||[]).map(e=>{const i=parseFloat(e.price)*e.quantity,c=parseFloat(String(e.tax_amount||0)),b=e.tax_rate??0;return`
        <tr>
          <td style="padding:6px 8px;border-bottom:1px solid #eee;font-size:13px;">${e.product_name||`Product #${e.id}`}${b>0?`<br/><span style="font-size:11px;color:#888;">incl. ${b}% GST</span>`:""}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #eee;font-size:13px;text-align:center;">${e.quantity}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #eee;font-size:13px;text-align:right;">${n(e.price)}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #eee;font-size:13px;text-align:right;">${c>0?n(c):"—"}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #eee;font-size:13px;text-align:right;font-weight:600;">${n(i)}</td>
        </tr>`}).join(""),a={NEW:"#2563eb",PROCESSING:"#d97706",COMPLETED:"#16a34a",CANCELLED:"#dc2626"}[t.status]||"#374151",w=`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Receipt – ${t.order_no}</title>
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
    .status-badge { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; letter-spacing: .5px; color: #fff; background: ${a}; }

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
      ${g?`<img src="${g}" alt="${l}" class="store-logo" />`:`<span class="store-name">${l}</span>`}
    </div>
    <div class="store-info">
      ${g?`<div class="store-name">${l}</div>`:""}
      <div class="store-sub">
        ${v?v+"<br/>":""}
        ${p?"Ph: "+p+"<br/>":""}
        ${m?"GSTIN: "+m+"<br/>":""}
        ${r&&r!==l?'<span style="font-size:11px;">'+r+"</span>":""}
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
      <div class="meta-value">${t.order_no}</div>
    </div>
    <div class="meta-block">
      <div class="meta-label">Date</div>
      <div class="meta-value">${d(t.created_at)}</div>
    </div>
    <div class="meta-block" style="text-align:right;">
      <div class="meta-label">Status</div>
      <div class="meta-value"><span class="status-badge">${t.status}</span></div>
    </div>
  </div>

  <!-- Customer -->
  <div class="section-title">Customer</div>
  <div class="customer-box">
    <strong>${t.user_name||"Guest Customer"}</strong><br/>
    ${t.user_email?t.user_email+"<br/>":""}
    ${t.guest_phone?"Phone: "+t.guest_phone:""}
  </div>

  <!-- Items -->
  <div class="section-title">Items Ordered</div>
  <div class="items-wrapper">
    ${t.items&&t.items.length>0?`<table>
        <thead>
          <tr>
            <th>Item</th>
            <th style="text-align:center;">Qty</th>
            <th style="text-align:right;">Unit Price</th>
            <th style="text-align:right;">GST incl.</th>
            <th style="text-align:right;">Total</th>
          </tr>
        </thead>
        <tbody>${u}</tbody>
      </table>`:'<div class="no-items">No items</div>'}
  </div>

  <!-- Totals -->
  <div class="totals">
    <div class="total-row">
      <span style="color:#555;">Subtotal</span>
      <span>${n(f)}</span>
    </div>
    ${s>0?`<div class="total-row">
        <span style="color:#555;">GST (incl.)</span>
        <span>${n(s)}</span>
      </div>`:""}
    <div class="total-row">
      <span style="color:#555;">Delivery</span>
      <span>${parseFloat(t.delivery_charge)===0?"Free":n(t.delivery_charge)}</span>
    </div>
    <div class="total-row divider grand">
      <span>Total</span>
      <span>${n(t.total_amount)}</span>
    </div>
  </div>

  <!-- Payment / slot / notes -->
  <div class="info-grid">
    <div class="info-cell">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:.5px;color:#888;margin-bottom:3px;">Payment</div>
      <div style="font-weight:600;">${t.payment_method}</div>
    </div>
    ${t.time_slot?`<div class="info-cell">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:.5px;color:#888;margin-bottom:3px;">Delivery Slot</div>
        <div style="font-weight:600;">${t.time_slot}</div>
      </div>`:""}
  </div>
  ${t.delivery_notes?`<div style="border:1px solid #eee;border-radius:6px;padding:10px 12px;margin-bottom:16px;font-size:13px;">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:.5px;color:#888;margin-bottom:3px;">Delivery Notes</div>
      ${t.delivery_notes}
    </div>`:""}

  <!-- Footer -->
  <div class="footer">
    <div class="thank-you">Thank you for your order! 🙏</div>
    ${l} · ${v} ${p?"· "+p:""}
    ${m?`<br/>GSTIN: ${m}${r&&r!==l?" · "+r:""}`:""}
  </div>

  <!-- Print button (hidden when printing) -->
  <div style="text-align:center;margin-top:24px;" class="no-print">
    <button onclick="window.print()" style="padding:10px 32px;background:#1a1a1a;color:#fff;border:none;border-radius:6px;font-size:14px;font-weight:600;cursor:pointer;">
      🖨️ Print / Save as PDF
    </button>
  </div>

</div>
</body>
</html>`,h=window.open("","_blank","width=700,height=900,scrollbars=yes");if(!h){alert("Please allow popups for this site to print receipts.");return}h.document.write(w),h.document.close(),h.focus()}export{k as p};
