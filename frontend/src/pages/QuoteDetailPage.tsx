import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Pencil,
  Printer,
  FileCheck2,
  AlertTriangle,
  ExternalLink,
  Copy,
} from 'lucide-react';
import { useBranding } from '../context/BrandingContext';
import { DocumentSheet } from '../components/DocumentSheet';
import { AuditInfo } from '../components/AuditInfo';
import { useAuth } from '../context/AuthContext';
import { Trash2 } from 'lucide-react';
import { getThemedSwal } from '../utils/swal';
import type { QuoteItem } from '../types/crm';

interface QuoteDetailPageProps {
  quoteId: string;
  onNavigate: (path: string) => void;
}

export const QuoteDetailPage: React.FC<QuoteDetailPageProps> = ({
  quoteId,
  onNavigate,
}) => {
  const { fullWidth, t } = useBranding();
  const { can } = useAuth();
  const [quote, setQuote] = useState<QuoteItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [converting, setConverting] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadQuote = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/quotes/${quoteId}`);
      if (res.ok) setQuote(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQuote();
  }, [quoteId]);

  const handleConvertToInvoice = async () => {
    if (!quote) return;
    const swal = getThemedSwal();
    const confirm = await swal.fire({
      icon: 'question',
      title: t.quotes.convertConfirmTitle,
      text: t.quotes.convertConfirm,
      showCancelButton: true,
      confirmButtonText: t.quotes.convertToInvoiceBtn,
      cancelButtonText: t.clients.cancelBtn,
      confirmButtonColor: '#059669',
    });

    if (!confirm.isConfirmed) return;

    setConverting(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/quotes/${quote.id}/convert`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || 'Error');
        return;
      }
      onNavigate(`/invoices/${data.id}`);
    } finally {
      setConverting(false);
    }
  };

  const handleDuplicateQuote = async () => {
    if (!quote) return;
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
      const res = await fetch(`/api/quotes/${quote.id}/duplicate`, {
        method: 'POST',
      });
      if (res.ok) {
        const duplicated: QuoteItem = await res.json();
        onNavigate(`/quotes/${duplicated.id}/edit`);
      }
    } finally {
      setDuplicating(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-zinc-900 rounded-xl p-10 text-center text-sm text-zinc-500">
        {t.quotes.loading}
      </div>
    );
  }

  if (!quote) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => onNavigate('/quotes')}
          className="inline-flex items-center gap-2 text-sm text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.nav.quotes}</span>
        </button>
      </div>
    );
  }

  const canConvertToInvoice = !quote.invoice && !quote.isExpired && can('invoices', 'edit');
  const handleDeletePermanent = async () => {
    const swal = getThemedSwal();
    const resConfirm = await swal.fire({
      icon: 'warning',
      title: '¿Eliminar presupuesto definitivamente?',
      text: 'Esta acción eliminará el presupuesto de forma permanente.',
      showCancelButton: true,
      confirmButtonText: 'Eliminar definitivamente',
      cancelButtonText: t.clients.cancelBtn,
      confirmButtonColor: '#dc2626',
    });
    if (!resConfirm.isConfirmed) return;
    const delRes = await fetch(`/api/quotes/${quote.id}`, { method: 'DELETE' });
    if (delRes.ok) onNavigate('/quotes');
  };
  const isLinkedInvoiceCancelled = quote.invoice?.status === 'CANCELLED';

  return (
    <div className={`${fullWidth ? 'w-full' : 'max-w-5xl'} space-y-4`}>
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => onNavigate('/quotes')}
          className="inline-flex items-center gap-1.5 text-sm text-zinc-600 dark:text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.nav.quotes}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <Printer className="w-4 h-4" />
            <span>{t.quotes.printBtn}</span>
          </button>

          {isLinkedInvoiceCancelled && (
            <button
              type="button"
              disabled={duplicating}
              onClick={handleDuplicateQuote}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium text-white"
            >
              <Copy className="w-4 h-4" />
              <span>{t.quotes.duplicateQuoteBtn}</span>
            </button>
          )}

          {!quote.invoice && can('quotes', 'edit') && (
            <button
              type="button"
              onClick={() => onNavigate(`/quotes/${quote.id}/edit`)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <Pencil className="w-4 h-4" />
              <span>{t.quotes.editQuoteTitle}</span>
            </button>
          )}

          {can('quotes', 'delete') && (
            <button
              type="button"
              onClick={handleDeletePermanent}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-sm font-medium text-white"
            >
              <Trash2 className="w-4 h-4" />
              <span>Eliminar</span>
            </button>
          )}
          {canConvertToInvoice && (
            <button
              type="button"
              disabled={converting}
              onClick={handleConvertToInvoice}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-sm font-medium text-white"
            >
              <FileCheck2 className="w-4 h-4" />
              <span>
                {converting ? t.quotes.convertingBtn : t.quotes.convertToInvoiceBtn}
              </span>
            </button>
          )}
        </div>
      </div>

      {quote.invoice && (
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-sm text-emerald-800 dark:text-emerald-300">
          <div className="flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 shrink-0" />
            <span>
              {t.quotes.alreadyInvoicedInfo}{' '}
              <strong className="font-mono">
                {quote.invoice.series}-{String(quote.invoice.number).padStart(4, '0')}
              </strong>
              {isLinkedInvoiceCancelled ? ` (${t.invoices.statusCancelled})` : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(`/invoices/${quote.invoice!.id}`)}
            className="inline-flex items-center gap-1 font-semibold underline"
          >
            <span>{t.quotes.viewInvoiceBtn}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {!quote.invoice && quote.isExpired && (
        <div className="no-print flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{t.quotes.expiredCannotInvoice}</span>
        </div>
      )}

      {errorMsg && (
        <div className="no-print px-4 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      <DocumentSheet
        kind="QUOTE"
        series={quote.series}
        number={quote.number}
        issueDate={quote.issueDate}
        validUntil={quote.validUntil}
        statusBadge={
          quote.invoice ? (
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              {t.quotes.statusInvoiced}
            </span>
          ) : quote.isExpired ? (
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300">
              {t.quotes.statusExpired}
            </span>
          ) : (
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
              {t.quotes.statusActive}
            </span>
          )
        }
        company={quote.company}
        companySnapshot={{
          name: quote.companyNameSnapshot,
          taxId: quote.companyTaxIdSnapshot,
          email: quote.companyEmailSnapshot,
          phone: quote.companyPhoneSnapshot,
          address: quote.companyAddressSnapshot,
          legalInfo: quote.companyLegalInfoSnapshot,
        }}
        client={quote.client}
        clientSnapshot={{
          name: quote.clientNameSnapshot,
          taxId: quote.clientTaxIdSnapshot,
          email: quote.clientEmailSnapshot,
          phone: quote.clientPhoneSnapshot,
        }}
        billingAddressSnapshot={quote.billingAddressSnapshot}
        lines={quote.lines}
        subtotal={quote.subtotal}
        taxAmount={quote.taxAmount}
        total={quote.total}
        notes={quote.notes}
      />
      <AuditInfo record={quote} />
    </div>
  );
};
