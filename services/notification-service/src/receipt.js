// Customer names and emails are user input, so everything is escaped.
const escape = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const words = (status) => status.replaceAll('_', ' ');

export function subjectFor({ type, data }) {
  return type === 'ORDER_CREATED' ? 'Your order has been placed' : `Your order is now ${words(data.status).toLowerCase()}`;
}

export function receiptHtml({ occurredAt, data }) {
  const date = new Date(occurredAt).toLocaleString('sv-SE');
  const amountLabel = ['DELIVERED', 'CANCELLED'].includes(data.status) ? 'ORDER AMOUNT' : 'AMOUNT TO BE PAID';
  const amount = `₹${Number(data.total).toFixed(2)}`;
  const rule = '<div style="border-top:1px dashed #cccccc;margin:24px 0;"></div>';

  // Inline styles and a table, because mail clients ignore most CSS.
  return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px 12px;background:#f9f9f9;font-family:'Courier New',Courier,monospace;color:#333333;">
  <div style="max-width:420px;margin:0 auto;background:#ffffff;border:1px solid #e5e5e5;padding:32px 30px;">
    <div style="text-align:center;">
      <div style="font:bold 24px Arial,Helvetica,sans-serif;color:#000000;">QUICKBITE</div>
      <div style="color:#777777;margin-top:6px;">Order Receipt</div>
      <div style="color:#999999;font-size:12px;margin-top:4px;">Date: ${date}</div>
    </div>
    ${rule}
    <div style="font-size:14px;line-height:1.7;word-break:break-word;">
      Order #: ${escape(data.orderId.slice(-6))}<br>
      Customer: ${escape(data.customerName)}<br>
      Email: ${escape(data.customerEmail)}
    </div>
    ${rule}
    <div style="text-align:center;">
      <div>Status</div>
      <div style="font-size:18px;font-weight:bold;margin-top:6px;">${escape(words(data.status))}</div>
    </div>
    ${rule}
    <table role="presentation" width="100%" style="font-weight:bold;color:#000000;border-collapse:collapse;">
      <tr><td style="font-size:14px;">${amountLabel}</td><td align="right" style="font-size:18px;">${amount}</td></tr>
    </table>
    ${rule}
    <div style="text-align:center;font-size:13px;color:#777777;">
      Thank you for your order!<br>
      <span style="font-size:11px;color:#aaaaaa;">Please keep this receipt for your records</span>
      <div style="margin-top:18px;color:#999999;">***************************</div>
    </div>
  </div>
</body>
</html>`;
}
