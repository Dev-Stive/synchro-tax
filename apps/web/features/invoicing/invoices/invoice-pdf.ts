import { formatInvoiceMoney, type DemoInvoice } from '@/features/invoicing/invoices/demo-data';

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character] ?? character;
  });
}

function formatDate(value: string | null): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Africa/Douala',
  }).format(new Date(`${value}T12:00:00`));
}

export function createInvoicePdfHtml(invoice: DemoInvoice): string {
  const invoiceNumber = invoice.number ?? 'BROUILLON';
  const lineRows = invoice.lines
    .map(
      (line) => `<tr>
        <td><strong>${escapeHtml(line.description)}</strong></td>
        <td class="numeric">${escapeHtml(String(line.quantity))}</td>
        <td class="numeric">${escapeHtml(formatInvoiceMoney(line.unitPrice, invoice.currency))}</td>
        <td class="numeric">${escapeHtml(String(line.taxRate))}%</td>
        <td class="numeric total-cell">${escapeHtml(formatInvoiceMoney(line.net + line.tax, invoice.currency))}</td>
      </tr>`,
    )
    .join('');

  const title = `Facture ${invoiceNumber}`;
  const statusLabel =
    invoice.status === 'draft' ? 'BROUILLON · NON ÉMISE' : 'FACTURE DE DÉMONSTRATION';

  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
    <style>
      @page { size: A4; margin: 16mm; }
      * { box-sizing: border-box; }
      body { margin: 0; color: #17212b; background: #eef2f4; font: 14px/1.5 Arial, Helvetica, sans-serif; }
      .sheet { position: relative; width: 210mm; min-height: 297mm; margin: 24px auto; padding: 18mm 16mm; background: #fff; box-shadow: 0 16px 50px rgba(15, 23, 42, .12); }
      .topline { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; padding-bottom: 28px; border-bottom: 2px solid #0f766e; }
      .brand { display: flex; align-items: center; gap: 12px; }
      .brand-mark { display: grid; width: 44px; height: 44px; place-items: center; border-radius: 12px; color: white; background: #0f766e; font-size: 15px; font-weight: 800; letter-spacing: -.04em; }
      .brand-name { margin: 0; font-size: 17px; font-weight: 750; letter-spacing: -.03em; }
      .brand-caption { margin: 2px 0 0; color: #64748b; font-size: 11px; }
      .doc-heading { text-align: right; }
      .doc-heading h1 { margin: 0; color: #0f766e; font-size: 28px; letter-spacing: .08em; }
      .doc-heading p { margin: 5px 0 0; color: #475569; font-size: 12px; }
      .status { display: inline-block; margin-top: 9px; padding: 4px 9px; border-radius: 999px; color: #0f766e; background: #e6f4f1; font-size: 9px; font-weight: 700; letter-spacing: .08em; }
      .parties { display: grid; grid-template-columns: 1fr 1fr; gap: 36px; padding: 28px 0; }
      .eyebrow { margin: 0 0 8px; color: #64748b; font-size: 10px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
      .party-name { margin: 0 0 5px; font-size: 15px; font-weight: 700; }
      .party-line { margin: 2px 0; color: #475569; font-size: 12px; overflow-wrap: anywhere; }
      .dates { display: flex; gap: 34px; margin-bottom: 26px; padding: 14px 16px; border: 1px solid #e2e8f0; border-radius: 10px; background: #f8fafc; }
      .date-label { color: #64748b; font-size: 10px; }
      .date-value { margin-top: 3px; font-size: 12px; font-weight: 650; }
      table { width: 100%; border-collapse: collapse; }
      thead { color: #64748b; background: #f1f5f9; }
      th { padding: 11px 10px; font-size: 9px; font-weight: 700; letter-spacing: .06em; text-align: left; text-transform: uppercase; }
      td { padding: 13px 10px; border-bottom: 1px solid #e8edf2; font-size: 11px; vertical-align: top; }
      .numeric { text-align: right; white-space: nowrap; }
      .total-cell { font-weight: 700; }
      .totals { width: 270px; margin: 20px 0 0 auto; }
      .total-row { display: flex; justify-content: space-between; gap: 18px; padding: 5px 0; color: #475569; font-size: 11px; }
      .grand-total { margin-top: 7px; padding: 12px 0 0; border-top: 1px solid #cbd5e1; color: #0f172a; font-size: 15px; font-weight: 750; }
      .notes { margin-top: 30px; padding: 15px 17px; border-left: 3px solid #0f766e; background: #f8fafc; }
      .notes h2 { margin: 0 0 5px; font-size: 11px; }
      .notes p { margin: 0; color: #475569; font-size: 11px; white-space: pre-wrap; }
      .footer { position: absolute; right: 16mm; bottom: 13mm; left: 16mm; display: flex; justify-content: space-between; gap: 20px; padding-top: 10px; border-top: 1px solid #e2e8f0; color: #64748b; font-size: 9px; }
      @media print { body { background: white; } .sheet { width: auto; min-height: auto; margin: 0; padding: 0; box-shadow: none; } .footer { right: 0; bottom: 0; left: 0; } }
      @media screen and (max-width: 720px) { .sheet { width: 100%; min-height: 100vh; margin: 0; padding: 28px 20px; } .topline { gap: 12px; } .doc-heading h1 { font-size: 21px; } .parties { gap: 18px; } .dates { gap: 18px; } .footer { position: static; margin-top: 45px; } }
    </style>
  </head>
  <body>
    <main class="sheet">
      <header class="topline">
        <div class="brand"><div class="brand-mark">ST</div><div><p class="brand-name">Synchro Tax</p><p class="brand-caption">Gestion et suivi de facturation</p></div></div>
        <div class="doc-heading"><h1>FACTURE</h1><p>${escapeHtml(invoiceNumber)}</p><span class="status">${statusLabel}</span></div>
      </header>
      <section class="parties">
        <div><p class="eyebrow">Émis par</p><p class="party-name">Organisation de démonstration</p><p class="party-line">Cameroun</p><p class="party-line">Document fictif, sans identification fiscale officielle</p></div>
        <div><p class="eyebrow">Facturé à</p><p class="party-name">${escapeHtml(invoice.party)}</p><p class="party-line">${escapeHtml(invoice.partyEmail || '—')}</p><p class="party-line">${escapeHtml(invoice.partyPhone || '—')}</p><p class="party-line">${escapeHtml(invoice.partyAddress || '—')}</p>${invoice.partyTaxId ? `<p class="party-line">Identifiant fourni : ${escapeHtml(invoice.partyTaxId)}</p>` : ''}</div>
      </section>
      <section class="dates"><div><div class="date-label">Date d'émission</div><div class="date-value">${formatDate(invoice.issueDate)}</div></div><div><div class="date-label">Date d'échéance</div><div class="date-value">${formatDate(invoice.dueDate)}</div></div></section>
      <table><thead><tr><th>Description</th><th class="numeric">Qté</th><th class="numeric">Prix unitaire</th><th class="numeric">Taxe</th><th class="numeric">Total</th></tr></thead><tbody>${lineRows}</tbody></table>
      <section class="totals"><div class="total-row"><span>Sous-total</span><span>${escapeHtml(formatInvoiceMoney(invoice.subtotal, invoice.currency))}</span></div><div class="total-row"><span>Taxes indicatives</span><span>${escapeHtml(formatInvoiceMoney(invoice.taxTotal, invoice.currency))}</span></div><div class="total-row grand-total"><span>Total à payer</span><span>${escapeHtml(formatInvoiceMoney(invoice.total, invoice.currency))}</span></div></section>
      ${invoice.notes ? `<section class="notes"><h2>Note</h2><p>${escapeHtml(invoice.notes)}</p></section>` : ''}
      <footer class="footer"><span>Document créé à partir de données de démonstration.</span><span>Les taux et montants sont indicatifs et doivent être vérifiés.</span></footer>
    </main>
    <script>window.addEventListener('load', function () { window.setTimeout(function () { window.print(); }, 250); });</script>
  </body>
</html>`;
}

export function openInvoicePdf(invoice: DemoInvoice): boolean {
  if (typeof window === 'undefined') return false;

  const html = createInvoicePdfHtml(invoice);
  const documentUrl = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  const printWindow = window.open(documentUrl, '_blank');
  if (!printWindow) {
    URL.revokeObjectURL(documentUrl);
    return false;
  }

  window.setTimeout(() => URL.revokeObjectURL(documentUrl), 60_000);
  return true;
}
