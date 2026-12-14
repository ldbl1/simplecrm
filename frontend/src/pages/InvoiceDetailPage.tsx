import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Printer,
  Ban,
  CheckCircle2,
  Clock,
  Lock,
  Mail,
  Copy,
  ClipboardList,
  ExternalLink,
  BadgeEuro,
  Pencil,
} from 'lucide-react';
import { useBranding } from '../context/BrandingContext';
import { DocumentSheet, formatDateES, formatMoney } from '../components/DocumentSheet';
import { AuditInfo } from '../components/AuditInfo';
import { useAuth } from '../context/AuthContext';
import { Trash2 } from 'lucide-react';
import { getThemedSwal } from '../utils/swal';
import type { InvoiceItem } from '../types/crm';

interface InvoiceDetailPageProps {
  invoiceId: string;
  onNavigate: (path: string) => void;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toDateInput(iso?: string | null): string {
  if (!iso) return new Date().toISOString().slice(0, 10);
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  return d.toISOString().slice(0, 10);
}

export const InvoiceDetailPage: React.FC<InvoiceDetailPageProps> = ({
  invoiceId,
  onNavigate,
}) => {
  const { fullWidth, t } = useBranding();
  const { can } = useAuth();
  const [invoice, setInvoice] = useState<InvoiceItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [duplicating, setDuplicating] = useState(false);

  const loadInvoice = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/invoices/${invoiceId}`);
      if (res.ok) setInvoice(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInvoice();
  }, [invoiceId]);

  // Popup Swal.fire para marcar como cobrada (o editar fecha de cobro y asiento contable)
  const handleOpenPaymentModal = async () => {
    if (!invoice || invoice.status === 'CANCELLED') return;
    const swal = getThemedSwal();

    const defaultDate = toDateInput(invoice.paidAt);
    const defaultEntry = invoice.accountingEntry || '';

    const { isConfirmed, value } = await swal.fire({
      icon: 'question',
      title: t.invoices.payModalTitle,
      html: `
        <p style="font-size:13px;opacity:0.85;margin-bottom:14px;text-align:left;">
          ${escapeHtml(t.invoices.payModalSubtitle)}
        </p>
        <div style="text-align:left;margin-bottom:12px;">
          <label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">
            ${escapeHtml(t.invoices.paidAtLabel)} *
          </label>
          <input id="swal-paid-at" type="date" value="${escapeHtml(defaultDate)}"
            style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid rgba(128,128,128,0.35);background:transparent;color:inherit;font-size:13px;" />
        </div>
        <div style="text-align:left;">
          <label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">
            ${escapeHtml(t.invoices.accountingEntryLabel)} *
          </label>
          <input id="swal-accounting-entry" type="text" value="${escapeHtml(defaultEntry)}"
            placeholder="${escapeHtml(t.invoices.accountingEntryPlaceholder)}"
            style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid rgba(128,128,128,0.35);background:transparent;color:inherit;font-size:13px;font-family:monospace;" />
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: t.invoices.markAsPaidBtn,
      cancelButtonText: t.clients.cancelBtn,
      confirmButtonColor: '#059669',
      preConfirm: () => {
        const paidAtEl = document.getElementById('swal-paid-at') as HTMLInputElement | null;
        const entryEl = document.getElementById(
          'swal-accounting-entry'
        ) as HTMLInputElement | null;

        const paidAt = paidAtEl?.value.trim() || '';
        const accountingEntry = entryEl?.value.trim() || '';

        if (!paidAt || !accountingEntry) {
          swal.showValidationMessage(t.invoices.payValidationRequired);
          return false;
        }
        return { paidAt, accountingEntry };
      },
    });

    if (!isConfirmed || !value) return;

    const res = await fetch(`/api/invoices/${invoice.id}/pay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(value),
    });

    if (res.ok) {
      setInvoice(await res.json());
    }
  };

  const handleCancelInvoice = async () => {
    if (!invoice || invoice.status === 'CANCELLED') return;
    const swal = getThemedSwal();

    const { isConfirmed, value: reason } = await swal.fire({
      icon: 'warning',
      title: t.invoices.cancelModalTitle,
      text: t.invoices.cancelConfirm,
      input: 'textarea',
      inputLabel: t.invoices.cancelReasonLabelInput,
      inputPlaceholder: t.invoices.cancelReasonPlaceholder,
      showCancelButton: true,
      confirmButtonText: t.invoices.cancelInvoiceBtn,
      cancelButtonText: t.clients.cancelBtn,
      confirmButtonColor: '#dc2626',
    });

    if (!isConfirmed) return;

    setCancelling(true);
    try {
      const res = await fetch(`/api/invoices/${invoice.id}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: reason || '' }),
      });
      if (res.ok) {
        setInvoice(await res.json());
      }
    } finally {
      setCancelling(false);
    }
  };

  const handleDuplicateAsQuote = async () => {
    if (!invoice || invoice.status !== 'CANCELLED') return;
    const swal = getThemedSwal();

    const confirm = await swal.fire({
      icon: 'question',
      title: t.quotes.duplicateConfirmTitle,
      text: t.quotes.duplicateConfirmText,
      showCancelButton: true,
      confirmButtonText: t.quotes.duplicateQuoteBtn,
      cancelButtonText: t.clients.cancelBtn,
    });

    if (!confirm.isConfirmed) return;

    setDuplicating(true);
    try {
      const res = await fetch(`/api/invoices/${invoice.id}/duplicate-quote`, {
        method: 'POST',
      });
      if (res.ok) {
        const createdQuote = await res.json();
        onNavigate(`/quotes/${createdQuote.id}/edit`);
      }
    } finally {
      setDuplicating(false);
    }
  };

  const handleSendInvoiceEmail = async () => {
    if (!invoice) return;
    const swal = getThemedSwal();

    interface RecipientOption {
      key: string;
      name: string;
      role: string;
      email: string;
      defaultChecked: boolean;
    }

    const recipients: RecipientOption[] = [];
    const contactsWithEmail = (invoice.client?.contacts || []).filter(
      (c) => c.email && c.email.trim().length > 0
    );

    const billingContacts = contactsWithEmail.filter((c) => {
      const roleLower = c.contactType.name.toLowerCase();
      return (
        roleLower.includes('factur') ||
        roleLower.includes('contab') ||
        roleLower.includes('billing') ||
        roleLower.includes('account')
      );
    });

    contactsWithEmail.forEach((c, idx) => {
      const email = c.email!.trim();
      const isBilling = billingContacts.some((b) => b.id === c.id);
      const shouldCheck = billingContacts.length > 0 ? isBilling : idx === 0;

      recipients.push({
        key: `contact-${c.id}`,
        name: c.name,
        role: c.contactType.name,
        email,
        defaultChecked: shouldCheck,
      });
    });

    if (
      invoice.client?.email &&
      invoice.client.email.trim() &&
      !recipients.some(
        (r) => r.email.toLowerCase() === invoice.client!.email!.trim().toLowerCase()
      )
    ) {
      recipients.unshift({
        key: 'client-main',
        name: invoice.client.name,
        role: t.invoices.clientFichaBadge,
        email: invoice.client.email.trim(),
        defaultChecked: recipients.every((r) => !r.defaultChecked),
      });
    }

    const checkboxesHtml =
      recipients.length > 0
        ? recipients
            .map(
              (r) => `
              <label style="display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid rgba(128,128,128,0.25);border-radius:8px;margin-bottom:6px;cursor:pointer;text-align:left;">
                <input type="checkbox" class="swal-recipient-cb" value="${escapeHtml(r.email)}" ${
                  r.defaultChecked ? 'checked' : ''
                } style="width:16px;height:16px;accent-color:#2563eb;" />
                <div style="min-width:0;flex:1;">
                  <div style="font-size:13px;font-weight:600;">${escapeHtml(r.name)} <span style="font-size:11px;opacity:0.75;">(${escapeHtml(r.role)})</span></div>
                  <div style="font-size:12px;opacity:0.8;">${escapeHtml(r.email)}</div>
                </div>
              </label>`
            )
            .join('')
        : `<p style="font-size:13px;opacity:0.8;margin-bottom:10px;">${escapeHtml(
            t.invoices.sendEmailNoContacts
          )}</p>`;

    const { isConfirmed, value: selectedEmails } = await swal.fire({
      title: t.invoices.sendEmailModalTitle,
      html: `
        <p style="font-size:13px;opacity:0.85;margin-bottom:12px;text-align:left;">
          ${escapeHtml(t.invoices.sendEmailModalSubtitle)}
        </p>
        <div style="max-height:220px;overflow-y:auto;margin-bottom:12px;">
          ${checkboxesHtml}
        </div>
        <div style="text-align:left;">
          <label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">
            ${escapeHtml(t.invoices.sendEmailExtraLabel)}
          </label>
          <input id="swal-extra-email" type="email" placeholder="ejemplo@empresa.com"
            style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid rgba(128,128,128,0.35);background:transparent;color:inherit;font-size:13px;" />
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: t.invoices.sendEmailOpenBtn,
      cancelButtonText: t.clients.cancelBtn,
      preConfirm: () => {
        const checked = Array.from(
          document.querySelectorAll<HTMLInputElement>('.swal-recipient-cb:checked')
        ).map((el) => el.value.trim());

        const extraInput = document.getElementById(
          'swal-extra-email'
        ) as HTMLInputElement | null;
        const extra = extraInput?.value.trim() || '';
        if (extra) checked.push(extra);

        const unique = Array.from(new Set(checked.filter(Boolean)));
        if (unique.length === 0) {
          swal.showValidationMessage(t.invoices.sendEmailNoRecipients);
          return false;
        }
        return unique;
      },
    });

    if (!isConfirmed || !Array.isArray(selectedEmails)) return;

    const invoiceCode = `${invoice.series}-${String(invoice.number).padStart(4, '0')}`;
    const subject = `${t.invoices.docTitle} ${invoiceCode} - ${invoice.company.name}`;
    const linesSummary = invoice.lines
      .map(
        (l) =>
          `- ${l.description} (${Number(l.quantity)} x ${formatMoney(l.unitPrice)}): ${formatMoney(
            l.total
          )}`
      )
      .join('\n');

    const recipientGreeting = invoice.client?.name || t.clients.rgpdDeletedClient;
    const body = [
      `Estimado/a ${recipientGreeting},`,
      '',
      `Adjuntamos los datos correspondientes a la factura ${invoiceCode} emitida el ${formatDateES(
        invoice.issueDate
      )} por ${invoice.company.name}:`,
      '',
      linesSummary,
      '',
      `Base imponible: ${formatMoney(invoice.subtotal)}`,
      `Impuestos: ${formatMoney(invoice.taxAmount)}`,
      `Total factura: ${formatMoney(invoice.total)}`,
      '',
      'Un saludo,',
      invoice.company.name,
    ].join('\n');

    const mailtoUrl = `mailto:${encodeURIComponent(
      selectedEmails.join(',')
    )}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    window.open(mailtoUrl, '_blank', 'noopener,noreferrer');
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-zinc-900 rounded-xl p-10 text-center text-sm text-zinc-500">
        {t.invoices.loading}
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => onNavigate('/invoices')}
          className="inline-flex items-center gap-2 text-sm text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.nav.invoices}</span>
        </button>
      </div>
    );
  }

  const isCancelled = invoice.status === 'CANCELLED';
  const handleDeleteInvoicePermanent = async () => {
    const swal = getThemedSwal();
    const resConfirm = await swal.fire({
      icon: 'warning',
      title: '¿Eliminar factura definitivamente?',
      text: 'Esta acción eliminará la factura de la base de datos de forma irreversible.',
      showCancelButton: true,
      confirmButtonText: 'Eliminar definitivamente',
      cancelButtonText: t.clients.cancelBtn,
      confirmButtonColor: '#dc2626',
    });
    if (!resConfirm.isConfirmed) return;
    const delRes = await fetch(`/api/invoices/${invoice.id}`, { method: 'DELETE' });
    if (delRes.ok) onNavigate('/invoices');
  };
  const isPaid = invoice.status === 'PAID';

  return (
    <div className={`${fullWidth ? 'w-full' : 'max-w-5xl'} space-y-4`}>
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => onNavigate('/invoices')}
          className="inline-flex items-center gap-1.5 text-sm text-zinc-600 dark:text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.nav.invoices}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-xs text-zinc-600 dark:text-zinc-400">
            <Lock className="w-3.5 h-3.5" />
            <span>{t.invoices.immutableNotice}</span>
          </span>

          {invoice.quote && (
            <button
              type="button"
              onClick={() => onNavigate(`/quotes/${invoice.quote!.id}`)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <ClipboardList className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>
                {t.invoices.viewSourceQuoteBtn} (
                {invoice.quote.series}-{String(invoice.quote.number).padStart(4, '0')})
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSendInvoiceEmail}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium text-white"
          >
            <Mail className="w-4 h-4" />
            <span>{t.invoices.sendEmailBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <Printer className="w-4 h-4" />
            <span>{t.quotes.printBtn}</span>
          </button>

          {!isCancelled && !isPaid && (
            <button
              type="button"
              onClick={handleOpenPaymentModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-medium text-white"
            >
              <BadgeEuro className="w-4 h-4" />
              <span>{t.invoices.markAsPaidBtn}</span>
            </button>
          )}

          {can('invoices', 'delete') && (
            <button
              type="button"
              onClick={handleDeleteInvoicePermanent}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-300 dark:border-red-800 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
            >
              <Trash2 className="w-4 h-4" />
              <span>Eliminar definitiva</span>
            </button>
          )}
          {isCancelled ? (
            <button
              type="button"
              disabled={duplicating}
              onClick={handleDuplicateAsQuote}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-sm font-medium text-white"
            >
              <Copy className="w-4 h-4" />
              <span>{t.quotes.duplicateQuoteBtn}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={cancelling}
              onClick={handleCancelInvoice}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-sm font-medium text-white"
            >
              <Ban className="w-4 h-4" />
              <span>{t.invoices.cancelInvoiceBtn}</span>
            </button>
          )}
        </div>
      </div>

      {/* Enlace al presupuesto origen */}
      {invoice.quote && (
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-sm text-blue-800 dark:text-blue-300">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 shrink-0" />
            <span>
              {t.invoices.sourceQuoteInfo}{' '}
              <strong className="font-mono">
                {invoice.quote.series}-{String(invoice.quote.number).padStart(4, '0')}
              </strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(`/quotes/${invoice.quote!.id}`)}
            className="inline-flex items-center gap-1 font-semibold underline"
          >
            <span>{t.invoices.viewSourceQuoteBtn}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Banner de factura cobrada */}
      {isPaid && (
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-sm text-emerald-800 dark:text-emerald-200">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t.invoices.paidBanner}</span>
            </div>
            <div className="text-xs flex flex-wrap gap-x-4 gap-y-1">
              {invoice.paidAt && (
                <span>
                  <strong>{t.invoices.paidAtLabel}:</strong>{' '}
                  {formatDateES(invoice.paidAt)}
                </span>
              )}
              {invoice.accountingEntry && (
                <span>
                  <strong>{t.invoices.accountingEntryLabel}:</strong>{' '}
                  <span className="font-mono font-semibold">
                    {invoice.accountingEntry}
                  </span>
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenPaymentModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/15 hover:bg-emerald-600/25 text-xs font-medium text-emerald-800 dark:text-emerald-200"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>{t.invoices.editPaymentBtn}</span>
          </button>
        </div>
      )}

      {/* Banner de factura anulada */}
      {isCancelled && (
        <div className="px-4 py-3 rounded-xl bg-red-50 dark:bg-red-950/50 text-sm text-red-800 dark:text-red-200 space-y-1">
          <div className="flex items-center gap-2 font-bold">
            <Ban className="w-4 h-4 shrink-0" />
            <span>{t.invoices.cancelledBanner}</span>
            {invoice.cancelledAt && (
              <span className="font-normal text-xs">
                ({t.invoices.cancelledAtLabel}: {formatDateES(invoice.cancelledAt)})
              </span>
            )}
          </div>
          {invoice.cancelReason && (
            <p className="text-xs">
              <strong>{t.invoices.cancelReasonLabel}:</strong> {invoice.cancelReason}
            </p>
          )}
        </div>
      )}

      <DocumentSheet
        kind="INVOICE"
        series={invoice.series}
        number={invoice.number}
        issueDate={invoice.issueDate}
        paidAt={invoice.paidAt}
        accountingEntry={invoice.accountingEntry}
        statusBadge={
          isCancelled ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300">
              <Ban className="w-3 h-3" />
              {t.invoices.statusCancelled}
            </span>
          ) : isPaid ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              <CheckCircle2 className="w-3 h-3" />
              {t.invoices.statusPaid}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
              <Clock className="w-3 h-3" />
              {t.invoices.statusIssued}
            </span>
          )
        }
        company={invoice.company}
        companySnapshot={{
          name: invoice.companyNameSnapshot,
          taxId: invoice.companyTaxIdSnapshot,
          email: invoice.companyEmailSnapshot,
          phone: invoice.companyPhoneSnapshot,
          address: invoice.companyAddressSnapshot,
          legalInfo: invoice.companyLegalInfoSnapshot,
        }}
        client={invoice.client}
        clientSnapshot={{
          name: invoice.clientNameSnapshot,
          taxId: invoice.clientTaxIdSnapshot,
          email: invoice.clientEmailSnapshot,
          phone: invoice.clientPhoneSnapshot,
        }}
        billingAddressSnapshot={invoice.billingAddressSnapshot}
        lines={invoice.lines}
        subtotal={invoice.subtotal}
        taxAmount={invoice.taxAmount}
        total={invoice.total}
        notes={invoice.notes}
      />
      <AuditInfo record={invoice} />
    </div>
  );
};
