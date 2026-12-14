import React from 'react';
import { Layers } from 'lucide-react';
import { useBranding } from '../context/BrandingContext';
import { formatFullAddress, formatPhoneDisplay } from '../constants/phonePrefixes';
import type { CompanyItem, ClientItem, DocumentLineItem } from '../types/crm';

interface DocumentSheetProps {
  kind: 'QUOTE' | 'INVOICE';
  series: string;
  number: number;
  issueDate: string;
  validUntil?: string;
  paidAt?: string | null;
  accountingEntry?: string | null;
  statusBadge?: React.ReactNode;
  company: CompanyItem;
  companySnapshot?: {
    name?: string;
    taxId?: string | null;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    legalInfo?: string | null;
  };
  client: ClientItem | null;
  clientSnapshot?: {
    name?: string;
    taxId?: string | null;
    email?: string | null;
    phone?: string | null;
  };
  billingAddressSnapshot: string;
  lines: DocumentLineItem[];
  subtotal: number | string;
  taxAmount: number | string;
  total: number | string;
  notes?: string | null;
}

export function formatMoney(value: number | string): string {
  const num = Number(value) || 0;
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
  }).format(num);
}

export function formatDateES(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export interface TaxGroupSummary {
  rate: number;
  base: number;
  tax: number;
}

export function groupTaxesByRate(lines: DocumentLineItem[]): TaxGroupSummary[] {
  const map = new Map<number, TaxGroupSummary>();
  for (const line of lines) {
    const rate = Number(line.taxRate) || 0;
    const base = Number(line.subtotal) || 0;
    const tax = Number(line.taxAmount) || 0;
    const current = map.get(rate) || { rate, base: 0, tax: 0 };
    current.base = Math.round((current.base + base) * 100) / 100;
    current.tax = Math.round((current.tax + tax) * 100) / 100;
    map.set(rate, current);
  }
  return Array.from(map.values()).sort((a, b) => b.rate - a.rate);
}

export const DocumentSheet: React.FC<DocumentSheetProps> = ({
  kind,
  series,
  number,
  issueDate,
  validUntil,
  paidAt,
  accountingEntry,
  statusBadge,
  company,
  companySnapshot,
  client,
  clientSnapshot,
  billingAddressSnapshot,
  lines,
  subtotal,
  total,
  notes,
}) => {
  const { t } = useBranding();

  const displayCompanyName = companySnapshot?.name || company.name;
  const displayCompanyTaxId =
    companySnapshot?.taxId !== undefined ? companySnapshot.taxId : company.taxId;
  const displayCompanyEmail =
    companySnapshot?.email !== undefined ? companySnapshot.email : company.email;
  const displayCompanyPhone =
    companySnapshot?.phone !== undefined
      ? companySnapshot.phone
      : formatPhoneDisplay(company.phonePrefix, company.phone);
  const displayCompanyAddress =
    companySnapshot?.address !== undefined
      ? companySnapshot.address
      : formatFullAddress({
          street: company.address || '',
          postalCode: company.postalCode,
          city: company.city,
          province: company.province,
          country: company.country,
        });
  const displayCompanyLegal =
    companySnapshot?.legalInfo !== undefined
      ? companySnapshot.legalInfo
      : company.legalInfo;

  // Priorizar siempre la instantánea con la que se creó el presupuesto/factura
  const displayClientName = clientSnapshot?.name || client?.name || '';
  const displayClientTaxId =
    clientSnapshot?.taxId !== undefined ? clientSnapshot.taxId : client?.taxId;
  const displayClientEmail =
    clientSnapshot?.email !== undefined ? clientSnapshot.email : client?.email;
  const displayClientPhone =
    clientSnapshot?.phone !== undefined
      ? clientSnapshot.phone
      : client
        ? formatPhoneDisplay(client.phonePrefix, client.phone)
        : null;

  const taxGroups = groupTaxesByRate(lines);
  const formattedNumber = `${series}-${String(number).padStart(4, '0')}`;

  return (
    <div className="print-sheet bg-white dark:bg-zinc-900 rounded-xl p-5 sm:p-7 space-y-5">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div className="space-y-1 max-w-md">
          <div className="flex items-center gap-3">
            {company.logoUrl ? (
              <img
                src={company.logoUrl}
                alt={displayCompanyName}
                className="h-10 w-auto max-w-[160px] object-contain"
              />
            ) : (
              <div className="h-9 w-9 rounded-lg bg-blue-600 flex items-center justify-center text-white shrink-0">
                <Layers className="w-5 h-5" />
              </div>
            )}
            <div>
              <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100 leading-tight">
                {displayCompanyName}
              </h2>
              {displayCompanyTaxId && (
                <p className="text-xs font-mono text-zinc-600 dark:text-zinc-400">
                  NIF/CIF: {displayCompanyTaxId}
                </p>
              )}
            </div>
          </div>

          <div className="text-xs text-zinc-600 dark:text-zinc-400 leading-snug pt-0.5">
            {displayCompanyAddress && <p>{displayCompanyAddress}</p>}
            {(displayCompanyEmail || displayCompanyPhone) && (
              <p>{[displayCompanyEmail, displayCompanyPhone].filter(Boolean).join(' · ')}</p>
            )}
          </div>
        </div>

        <div className="sm:text-right space-y-1">
          <div className="flex sm:justify-end items-center gap-2">
            <span className="text-[11px] font-bold tracking-widest uppercase text-blue-600 dark:text-blue-400">
              {kind === 'QUOTE' ? t.quotes.docTitle : t.invoices.docTitle}
            </span>
            {statusBadge}
          </div>

          <p className="text-xl font-bold font-mono text-zinc-900 dark:text-zinc-100">
            {formattedNumber}
          </p>

          <div className="text-xs text-zinc-600 dark:text-zinc-400 leading-snug space-y-0.5">
            <p>
              <span className="font-medium">{t.quotes.colIssueDate}:</span>{' '}
              {formatDateES(issueDate)}
            </p>
            {validUntil && (
              <p>
                <span className="font-medium">{t.quotes.colValidUntil}:</span>{' '}
                {formatDateES(validUntil)}
              </p>
            )}
            {paidAt && (
              <p className="text-emerald-700 dark:text-emerald-400">
                <span className="font-medium">{t.invoices.paidAtLabel}:</span>{' '}
                {formatDateES(paidAt)}
              </p>
            )}
            {accountingEntry && (
              <p className="text-emerald-700 dark:text-emerald-400">
                <span className="font-medium">{t.invoices.accountingEntryLabel}:</span>{' '}
                <span className="font-mono font-semibold">{accountingEntry}</span>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Datos inmutables del cliente con los que se creó el presupuesto/factura */}
      <div className="space-y-0.5 text-xs sm:text-sm">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          {t.quotes.recipientSection}
        </p>
        {displayClientName ? (
          <>
            <p className="font-semibold text-base text-zinc-900 dark:text-zinc-100">
              {displayClientName}
            </p>
            {displayClientTaxId && (
              <p className="text-xs font-mono text-zinc-600 dark:text-zinc-400">
                NIF/CIF: {displayClientTaxId}
              </p>
            )}
            <p className="text-zinc-700 dark:text-zinc-300">{billingAddressSnapshot}</p>
            {(displayClientPhone || displayClientEmail) && (
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                {[displayClientPhone ? `Tel: ${displayClientPhone}` : null, displayClientEmail]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
          </>
        ) : (
          <>
            <p className="font-semibold text-sm italic text-zinc-500 dark:text-zinc-400">
              {t.clients.rgpdDeletedClient}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {billingAddressSnapshot}
            </p>
          </>
        )}
      </div>

      {/* Tabla de productos */}
      <div className="border border-zinc-300 dark:border-zinc-700 rounded-lg overflow-hidden">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950/60 text-[11px] font-semibold uppercase tracking-wide text-zinc-600 dark:text-zinc-400">
              <th className="py-2 px-2.5">{t.quotes.colProduct}</th>
              <th className="py-2 px-2 text-right whitespace-nowrap">{t.quotes.colUnits}</th>
              <th className="py-2 px-2 text-right whitespace-nowrap">{t.quotes.colUnitPrice}</th>
              <th className="py-2 px-2 text-right whitespace-nowrap">{t.quotes.colLineSubtotal}</th>
              <th className="py-2 px-2 text-right whitespace-nowrap">{t.quotes.colTaxRate}</th>
              <th className="py-2 px-2 text-right whitespace-nowrap">{t.quotes.colTaxAmount}</th>
              <th className="py-2 px-2.5 text-right whitespace-nowrap">{t.quotes.colLineTotal}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {lines.map((line, idx) => (
              <tr key={line.id || idx}>
                <td className="py-2 px-2.5 font-medium text-zinc-900 dark:text-zinc-100 whitespace-normal break-words">
                  {line.description}
                </td>
                <td className="py-2 px-2 text-right font-mono whitespace-nowrap text-zinc-700 dark:text-zinc-300">
                  {Number(line.quantity)}
                </td>
                <td className="py-2 px-2 text-right font-mono whitespace-nowrap text-zinc-700 dark:text-zinc-300">
                  {formatMoney(line.unitPrice)}
                </td>
                <td className="py-2 px-2 text-right font-mono whitespace-nowrap text-zinc-700 dark:text-zinc-300">
                  {formatMoney(line.subtotal)}
                </td>
                <td className="py-2 px-2 text-right font-mono whitespace-nowrap text-zinc-600 dark:text-zinc-400">
                  {Number(line.taxRate)}%
                </td>
                <td className="py-2 px-2 text-right font-mono whitespace-nowrap text-zinc-600 dark:text-zinc-400">
                  {formatMoney(line.taxAmount)}
                </td>
                <td className="py-2 px-2.5 text-right font-mono font-semibold whitespace-nowrap text-zinc-900 dark:text-zinc-100">
                  {formatMoney(line.total)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Subtotal, Líneas de Impuestos y Total */}
      <div className="flex justify-end pt-1">
        <div className="w-full sm:w-80 space-y-1.5 text-xs sm:text-sm">
          <div className="flex items-center justify-between text-zinc-700 dark:text-zinc-300">
            <span>{t.quotes.subtotalLabel}</span>
            <span className="font-mono font-medium">{formatMoney(subtotal)}</span>
          </div>

          {taxGroups.map((tg) => (
            <div
              key={tg.rate}
              className="flex items-center justify-between text-zinc-600 dark:text-zinc-400"
            >
              <span>
                {t.quotes.taxLineLabel} {tg.rate}% (s/ {formatMoney(tg.base)})
              </span>
              <span className="font-mono">{formatMoney(tg.tax)}</span>
            </div>
          ))}

          <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
            <span>{t.quotes.totalWithTaxLabel}</span>
            <span className="font-mono text-base sm:text-lg text-blue-600 dark:text-blue-400">
              {formatMoney(total)}
            </span>
          </div>
        </div>
      </div>

      {/* Notas e Información Legal */}
      {(notes || displayCompanyLegal) && (
        <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2.5 text-xs text-zinc-600 dark:text-zinc-400">
          {notes && (
            <div>
              <p className="font-semibold text-zinc-800 dark:text-zinc-200 mb-0.5">
                {t.quotes.notesLabel}:
              </p>
              <p className="whitespace-pre-line text-zinc-700 dark:text-zinc-300">
                {notes}
              </p>
            </div>
          )}

          {displayCompanyLegal && (
            <p className="whitespace-pre-line leading-relaxed text-[11px] text-zinc-500 dark:text-zinc-400">
              {displayCompanyLegal}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
