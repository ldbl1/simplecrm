import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  ClipboardList,
  FileCheck2,
} from 'lucide-react';
import { useBranding } from '../context/BrandingContext';
import { formatDateES, formatMoney } from '../components/DocumentSheet';
import { AuditInfo } from '../components/AuditInfo';
import { useAuth } from '../context/AuthContext';
import { downloadCsv } from '../utils/csv';
import { Download } from 'lucide-react';
import type { QuoteItem } from '../types/crm';

interface QuotesPageProps {
  onNavigate: (path: string) => void;
}

export const QuotesPage: React.FC<QuotesPageProps> = ({ onNavigate }) => {
  const { t } = useBranding();
  const { can } = useAuth();
  const [quotes, setQuotes] = useState<QuoteItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchQuotes = async (query = '') => {
    setLoading(true);
    try {
      const params = query.trim() ? `?search=${encodeURIComponent(query.trim())}` : '';
      const res = await fetch(`/api/quotes${params}`);
      if (res.ok) setQuotes(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => fetchQuotes(search), 200);
    return () => clearTimeout(timer);
  }, [search]);

  const handleDelete = async (id: string) => {
    if (!window.confirm(t.quotes.deleteQuoteConfirm)) return;
    const res = await fetch(`/api/quotes/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setQuotes((prev) => prev.filter((q) => q.id !== id));
    }
  };

  const renderStatusBadge = (q: QuoteItem) => {
    if (q.invoice) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
          <FileCheck2 className="w-3 h-3" />
          {t.quotes.statusInvoiced}
        </span>
      );
    }
    if (q.isExpired) {
      return (
        <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300">
          {t.quotes.statusExpired}
        </span>
      );
    }
    return (
      <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300">
        {t.quotes.statusActive}
      </span>
    );
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
            {t.quotes.title}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">
            {t.quotes.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {can('quotes', 'exportCsv') && (
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  'presupuestos',
                  ['Número', 'Empresa', 'Cliente', 'NIF Cliente', 'Fecha', 'Vencimiento', 'Base', 'Impuestos', 'Total'],
                  quotes.map((q) => [
                    `${q.series}-${String(q.number).padStart(4, '0')}`,
                    q.companyNameSnapshot || q.company.name,
                    q.clientNameSnapshot || q.client?.name || t.clients.rgpdDeletedClient,
                    q.clientTaxIdSnapshot || '',
                    formatDateES(q.issueDate),
                    formatDateES(q.validUntil),
                    Number(q.subtotal),
                    Number(q.taxAmount),
                    Number(q.total),
                  ])
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <Download className="w-4 h-4" />
              <span>Exportar CSV</span>
            </button>
          )}
          {can('quotes', 'edit') && (
        <button
          onClick={() => onNavigate('/quotes/new')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium text-white w-full sm:w-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t.quotes.newQuoteBtn}</span>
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
          placeholder={t.quotes.searchPlaceholder}
          className="w-full pl-10 pr-4 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm"
        />
      </div>

      {loading ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-10 text-center text-sm text-zinc-500">
          {t.quotes.loading}
        </div>
      ) : quotes.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-12 text-center">
          <div className="w-11 h-11 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mx-auto text-zinc-500 mb-3">
            <ClipboardList className="w-5 h-5" />
          </div>
          <h3 className="text-base font-medium text-zinc-900 dark:text-zinc-100">
            {t.quotes.emptyTitle}
          </h3>
          <p className="text-sm text-zinc-500 mt-1">{t.quotes.emptySubtitle}</p>
        </div>
      ) : (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/40 text-xs font-medium uppercase tracking-wider text-zinc-500">
                  <th className="py-3 px-4">{t.quotes.colNumber}</th>
                  <th className="py-3 px-4">{t.quotes.colCompany}</th>
                  <th className="py-3 px-4">{t.quotes.colClient}</th>
                  <th className="py-3 px-4">{t.quotes.colIssueDate}</th>
                  <th className="py-3 px-4">{t.quotes.colValidUntil}</th>
                  <th className="py-3 px-4">{t.quotes.colStatus}</th>
                  <th className="py-3 px-4 text-right">{t.quotes.colTotal}</th>
                  <th className="py-3 px-4 text-right">{t.quotes.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-sm">
                {quotes.map((q) => {
                  const code = `${q.series}-${String(q.number).padStart(4, '0')}`;
                  return (
                    <tr
                      key={q.id}
                      className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono font-semibold">
                        <button
                          onClick={() => onNavigate(`/quotes/${q.id}`)}
                          className="text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          {code}
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-zinc-700 dark:text-zinc-300">
                        {q.company.name}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-zinc-900 dark:text-zinc-100">
                        {q.clientNameSnapshot || q.client?.name || (
                          <span className="italic text-zinc-400">
                            {t.clients.rgpdDeletedClient}
                          </span>
                        )}
                        <AuditInfo record={q} compact />
                      </td>
                      <td className="py-3.5 px-4 text-zinc-600 dark:text-zinc-400">
                        {formatDateES(q.issueDate)}
                      </td>
                      <td className="py-3.5 px-4 text-zinc-600 dark:text-zinc-400">
                        {formatDateES(q.validUntil)}
                      </td>
                      <td className="py-3.5 px-4">{renderStatusBadge(q)}</td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold">
                        {formatMoney(q.total)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => onNavigate(`/quotes/${q.id}`)}
                            title="Ver presupuesto"
                            className="p-2 rounded-lg text-zinc-500 hover:text-blue-600 hover:bg-blue-50 dark:text-zinc-400 dark:hover:text-blue-400 dark:hover:bg-blue-950/50"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {!q.invoice && (
                            <>
                              <button
                                onClick={() => onNavigate(`/quotes/${q.id}/edit`)}
                                title={t.quotes.editQuoteTitle}
                                className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDelete(q.id)}
                                className="p-2 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:text-zinc-400 dark:hover:text-red-400 dark:hover:bg-red-950/50"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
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
