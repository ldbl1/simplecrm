import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Eye,
  FileText,
  Ban,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { useBranding } from '../context/BrandingContext';
import { formatDateES, formatMoney } from '../components/DocumentSheet';
import { AuditInfo } from '../components/AuditInfo';
import { useAuth } from '../context/AuthContext';
import { downloadCsv } from '../utils/csv';
import { Download } from 'lucide-react';
import type { InvoiceItem } from '../types/crm';

interface InvoicesPageProps {
  onNavigate: (path: string) => void;
}

export const InvoicesPage: React.FC<InvoicesPageProps> = ({ onNavigate }) => {
  const { t } = useBranding();
  const { can } = useAuth();
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchInvoices = async (query = '') => {
    setLoading(true);
    try {
      const params = query.trim() ? `?search=${encodeURIComponent(query.trim())}` : '';
      const res = await fetch(`/api/invoices${params}`);
      if (res.ok) setInvoices(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => fetchInvoices(search), 200);
    return () => clearTimeout(timer);
  }, [search]);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
            {t.invoices.title}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">
            {t.invoices.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {can('invoices', 'exportCsv') && (
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  'facturas',
                  ['Factura', 'Empresa', 'Cliente', 'NIF Cliente', 'Fecha', 'Estado', 'Fecha cobro', 'Asiento contable', 'Base', 'Impuestos', 'Total'],
                  invoices.map((inv) => [
                    `${inv.series}-${String(inv.number).padStart(4, '0')}`,
                    inv.companyNameSnapshot || inv.company.name,
                    inv.clientNameSnapshot || inv.client?.name || t.clients.rgpdDeletedClient,
                    inv.clientTaxIdSnapshot || '',
                    formatDateES(inv.issueDate),
                    inv.status,
                    inv.paidAt ? formatDateES(inv.paidAt) : '',
                    inv.accountingEntry || '',
                    Number(inv.subtotal),
                    Number(inv.taxAmount),
                    Number(inv.total),
                  ])
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <Download className="w-4 h-4" />
              <span>Exportar CSV</span>
            </button>
          )}
          {can('invoices', 'edit') && (
        <button
          onClick={() => onNavigate('/invoices/new')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium text-white w-full sm:w-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t.invoices.newInvoiceBtn}</span>
        </button>
          )}
        </div>
      </div>

      <div className="relative w-full sm:max-w-md">
        <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.invoices.searchPlaceholder}
          className="w-full pl-10 pr-4 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm"
        />
      </div>

      {loading ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-10 text-center text-sm text-zinc-500">
          {t.invoices.loading}
        </div>
      ) : invoices.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-12 text-center">
          <div className="w-11 h-11 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mx-auto text-zinc-500 mb-3">
            <FileText className="w-5 h-5" />
          </div>
          <h3 className="text-base font-medium text-zinc-900 dark:text-zinc-100">
            {t.invoices.emptyTitle}
          </h3>
          <p className="text-sm text-zinc-500 mt-1">{t.invoices.emptySubtitle}</p>
        </div>
      ) : (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/40 text-xs font-medium uppercase tracking-wider text-zinc-500">
                  <th className="py-3 px-4">{t.invoices.colNumber}</th>
                  <th className="py-3 px-4">{t.invoices.colCompany}</th>
                  <th className="py-3 px-4">{t.invoices.colClient}</th>
                  <th className="py-3 px-4">{t.invoices.colIssueDate}</th>
                  <th className="py-3 px-4">{t.invoices.colStatus}</th>
                  <th className="py-3 px-4">{t.invoices.colAccountingEntry}</th>
                  <th className="py-3 px-4 text-right">{t.invoices.colTotal}</th>
                  <th className="py-3 px-4 text-right">{t.invoices.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-sm">
                {invoices.map((inv) => {
                  const code = `${inv.series}-${String(inv.number).padStart(4, '0')}`;
                  return (
                    <tr
                      key={inv.id}
                      className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono font-semibold">
                        <button
                          onClick={() => onNavigate(`/invoices/${inv.id}`)}
                          className="text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          {code}
                        </button>
                        {inv.quote && (
                          <div className="text-[11px] font-normal text-zinc-500 mt-0.5">
                            {t.invoices.originQuote}:{' '}
                            <button
                              onClick={() => onNavigate(`/quotes/${inv.quote!.id}`)}
                              className="hover:underline text-blue-600 dark:text-blue-400"
                            >
                              {inv.quote.series}-{String(inv.quote.number).padStart(4, '0')}
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-zinc-700 dark:text-zinc-300">
                        {inv.company.name}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-zinc-900 dark:text-zinc-100">
                        {inv.client ? (
                          inv.client.name
                        ) : (
                          <span className="italic text-zinc-400">
                            {t.clients.rgpdDeletedClient}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-zinc-600 dark:text-zinc-400">
                        {formatDateES(inv.issueDate)}
                      </td>
                      <td className="py-3.5 px-4">
                        {inv.status === 'CANCELLED' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300">
                            <Ban className="w-3 h-3" />
                            {t.invoices.statusCancelled}
                          </span>
                        ) : inv.status === 'PAID' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                            <CheckCircle2 className="w-3 h-3" />
                            {t.invoices.statusPaid}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                            <Clock className="w-3 h-3" />
                            {t.invoices.statusIssued}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        {inv.status === 'PAID' && inv.accountingEntry ? (
                          <div>
                            <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">
                              {inv.accountingEntry}
                            </span>
                            {inv.paidAt && (
                              <span className="block text-[11px] text-zinc-500">
                                {formatDateES(inv.paidAt)}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-zinc-400">—</span>
                        )}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono font-semibold ${
                          inv.status === 'CANCELLED' ? 'line-through text-zinc-400' : ''
                        }`}
                      >
                        {formatMoney(inv.total)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => onNavigate(`/invoices/${inv.id}`)}
                          title="Ver factura"
                          className="p-2 rounded-lg text-zinc-500 hover:text-blue-600 hover:bg-blue-50 dark:text-zinc-400 dark:hover:text-blue-400 dark:hover:bg-blue-950/50"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
