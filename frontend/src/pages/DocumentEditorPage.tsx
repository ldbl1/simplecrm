import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Plus,
  Trash2,
  MapPin,
  Building2,
  AlertCircle,
} from 'lucide-react';
import { useBranding } from '../context/BrandingContext';
import { formatFullAddress } from '../constants/phonePrefixes';
import { AddressVerifier } from '../components/AddressVerifier';
import { formatMoney, groupTaxesByRate } from '../components/DocumentSheet';
import { getThemedSwal } from '../utils/swal';
import type {
  CompanyItem,
  ClientItem,
  AddressTypeItem,
  ProductItem,
  QuoteItem,
  DocumentLineItem,
} from '../types/crm';

interface DocumentEditorPageProps {
  mode: 'quote-create' | 'quote-edit' | 'invoice-create';
  quoteId?: string;
  onNavigate: (path: string) => void;
}

interface EditableLine {
  productId: string;
  description: string;
  quantity: string;
  unitPrice: string;
  taxRate: string;
}

const emptyLine: EditableLine = {
  productId: '',
  description: '',
  quantity: '1',
  unitPrice: '0',
  taxRate: '21',
};

function toDateInputValue(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export const DocumentEditorPage: React.FC<DocumentEditorPageProps> = ({
  mode,
  quoteId,
  onNavigate,
}) => {
  const { fullWidth, t } = useBranding();
  const isQuote = mode === 'quote-create' || mode === 'quote-edit';

  const [companies, setCompanies] = useState<CompanyItem[]>([]);
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [addressTypes, setAddressTypes] = useState<AddressTypeItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [companyId, setCompanyId] = useState('');
  const [clientId, setClientId] = useState('');
  const [billingAddressId, setBillingAddressId] = useState('');
  const [issueDate, setIssueDate] = useState(() => toDateInputValue(new Date()));
  const [validUntil, setValidUntil] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 15);
    return toDateInputValue(d);
  });
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<EditableLine[]>([{ ...emptyLine }]);
  const [activeAutocompleteIdx, setActiveAutocompleteIdx] = useState<number | null>(null);

  const [showNewAddressBox, setShowNewAddressBox] = useState(false);
  const [newAddrLabel, setNewAddrLabel] = useState('');
  const [newAddrStreet, setNewAddrStreet] = useState('');
  const [newAddrPostalCode, setNewAddrPostalCode] = useState('');
  const [newAddrCity, setNewAddrCity] = useState('');
  const [newAddrProvince, setNewAddrProvince] = useState('');
  const [newAddrCountry, setNewAddrCountry] = useState('España');
  const [savingNewAddr, setSavingNewAddr] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      const [compRes, cliRes, atRes, prodRes] = await Promise.all([
        fetch('/api/companies'),
        fetch('/api/clients'),
        fetch('/api/address-types'),
        fetch('/api/products'),
      ]);

      const compList: CompanyItem[] = compRes.ok ? await compRes.json() : [];
      const cliList: ClientItem[] = cliRes.ok ? await cliRes.json() : [];
      const atList: AddressTypeItem[] = atRes.ok ? await atRes.json() : [];
      const prodList: ProductItem[] = prodRes.ok ? await prodRes.json() : [];

      setCompanies(compList);
      setClients(cliList);
      setAddressTypes(atList);
      setProducts(prodList);

      if (mode === 'quote-edit' && quoteId) {
        const qRes = await fetch(`/api/quotes/${quoteId}`);
        if (qRes.ok) {
          const q: QuoteItem = await qRes.json();
          setCompanyId(q.companyId);
          setClientId(q.clientId || '');
          setBillingAddressId(q.billingAddressId || '');
          setIssueDate(toDateInputValue(new Date(q.issueDate)));
          setValidUntil(toDateInputValue(new Date(q.validUntil)));
          setNotes(q.notes || '');
          setLines(
            q.lines.map((l) => {
              const matchedProd = prodList.find((p) => p.name === l.description);
              return {
                productId: matchedProd?.id || '',
                description: l.description,
                quantity: String(Number(l.quantity)),
                unitPrice: String(Number(l.unitPrice)),
                taxRate: String(Number(l.taxRate)),
              };
            })
          );
        }
      } else {
        const defComp = compList.find((c) => c.isDefault) || compList[0];
        if (defComp) setCompanyId(defComp.id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, [mode, quoteId]);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === clientId) || null,
    [clients, clientId]
  );

  const clientBillingAddresses = useMemo(() => {
    if (!selectedClient) return [];
    const billing = selectedClient.addresses.filter(
      (a) =>
        a.addressType.isDefault ||
        a.addressType.name.toLowerCase().includes('factur') ||
        a.addressType.name.toLowerCase().includes('billing')
    );
    return billing.length > 0 ? billing : selectedClient.addresses;
  }, [selectedClient]);

  const handleSelectClient = (newClientId: string) => {
    setClientId(newClientId);
    setShowNewAddressBox(false);
    const cli = clients.find((c) => c.id === newClientId);
    if (!cli) {
      setBillingAddressId('');
      return;
    }
    const billing = cli.addresses.filter(
      (a) =>
        a.addressType.isDefault ||
        a.addressType.name.toLowerCase().includes('factur') ||
        a.addressType.name.toLowerCase().includes('billing')
    );
    const candidates = billing.length > 0 ? billing : cli.addresses;
    if (candidates.length === 1) {
      setBillingAddressId(candidates[0].id);
    } else {
      setBillingAddressId('');
    }
  };

  const handleCreateBillingAddress = async () => {
    if (!selectedClient || !newAddrStreet.trim()) return;
    setSavingNewAddr(true);
    setErrorMsg(null);

    try {
      const billingType =
        addressTypes.find(
          (at) =>
            at.isDefault ||
            at.name.toLowerCase().includes('factur') ||
            at.name.toLowerCase().includes('billing')
        ) || addressTypes[0];

      if (!billingType) return;

      const res = await fetch(`/api/clients/${selectedClient.id}/addresses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          addressTypeId: billingType.id,
          label: newAddrLabel,
          street: newAddrStreet,
          postalCode: newAddrPostalCode,
          city: newAddrCity,
          province: newAddrProvince,
          country: newAddrCountry,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.error || 'Error');
        return;
      }

      const createdAddr = await res.json();
      const cliRes = await fetch('/api/clients');
      if (cliRes.ok) setClients(await cliRes.json());

      setBillingAddressId(createdAddr.id);
      setShowNewAddressBox(false);
      setNewAddrLabel('');
      setNewAddrStreet('');
      setNewAddrPostalCode('');
      setNewAddrCity('');
      setNewAddrProvince('');
      setNewAddrCountry('España');
    } finally {
      setSavingNewAddr(false);
    }
  };

  const computedSummary = useMemo(() => {
    const computedLines: DocumentLineItem[] = lines.map((l, idx) => {
      const qty = Math.max(0, Number(l.quantity) || 0);
      const price = Math.max(0, Number(l.unitPrice) || 0);
      const rate = Math.max(0, Number(l.taxRate) || 0);
      const sub = Math.round(qty * price * 100) / 100;
      const tax = Math.round(sub * (rate / 100) * 100) / 100;
      const tot = Math.round((sub + tax) * 100) / 100;
      return {
        position: idx,
        description: l.description,
        quantity: qty,
        unitPrice: price,
        taxRate: rate,
        subtotal: sub,
        taxAmount: tax,
        total: tot,
      };
    });

    const subtotal =
      Math.round(computedLines.reduce((acc, l) => acc + Number(l.subtotal), 0) * 100) /
      100;
    const taxAmount =
      Math.round(computedLines.reduce((acc, l) => acc + Number(l.taxAmount), 0) * 100) /
      100;
    const total = Math.round((subtotal + taxAmount) * 100) / 100;
    const taxGroups = groupTaxesByRate(computedLines);

    return { computedLines, subtotal, taxAmount, total, taxGroups };
  }, [lines]);

  const updateLine = (idx: number, field: keyof EditableLine, value: string) => {
    setLines((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const handleApplySuggestion = (idx: number, prod: ProductItem) => {
    setLines((prev) =>
      prev.map((item, i) =>
        i === idx
          ? {
              ...item,
              productId: prod.id,
              description: prod.name,
              unitPrice: String(Number(prod.unitPrice)),
              taxRate: String(Number(prod.taxRate)),
            }
          : item
      )
    );
    setActiveAutocompleteIdx(null);
  };

  const getSuggestionsForLine = (text: string): ProductItem[] => {
    const q = text.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) => p.name.toLowerCase().includes(q) && p.name.toLowerCase() !== q)
      .slice(0, 8);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (clientBillingAddresses.length > 1 && !billingAddressId) {
      setErrorMsg(t.quotes.selectBillingAddressRequired);
      return;
    }

    if (!isQuote) {
      const swal = getThemedSwal();
      const result = await swal.fire({
        icon: 'question',
        title: t.invoices.createConfirmTitle,
        text: t.invoices.createWarning,
        showCancelButton: true,
        confirmButtonText: t.invoices.saveInvoiceBtn,
        cancelButtonText: t.clients.cancelBtn,
      });
      if (!result.isConfirmed) return;
    }

    setSubmitting(true);
    try {
      const payload = {
        companyId,
        clientId,
        billingAddressId: billingAddressId || undefined,
        issueDate,
        validUntil: isQuote ? validUntil : undefined,
        notes,
        lines: lines.map((l) => ({
          productId: l.productId || undefined,
          description: l.description,
          quantity: Number(l.quantity),
          unitPrice: Number(l.unitPrice),
          taxRate: Number(l.taxRate),
        })),
      };

      const url =
        mode === 'quote-edit' && quoteId
          ? `/api/quotes/${quoteId}`
          : mode === 'invoice-create'
            ? '/api/invoices'
            : '/api/quotes';
      const method = mode === 'quote-edit' ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.error || 'Error');
        return;
      }

      const saved = await res.json();
      if (isQuote) {
        onNavigate(`/quotes/${saved.id}`);
      } else {
        onNavigate(`/invoices/${saved.id}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-10 text-center text-sm text-zinc-500">
        {t.quotes.loading}
      </div>
    );
  }

  const backPath = isQuote ? '/quotes' : '/invoices';

  return (
    <div className={`${fullWidth ? 'w-full' : 'max-w-5xl'} space-y-6`}>
      <div>
        <button
          type="button"
          onClick={() => onNavigate(backPath)}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-zinc-500 hover:text-blue-600 dark:text-zinc-400 dark:hover:text-blue-400 mb-1"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isQuote ? t.nav.quotes : t.nav.invoices}</span>
        </button>
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          {mode === 'quote-edit'
            ? t.quotes.editQuoteTitle
            : isQuote
              ? t.quotes.newQuoteBtn
              : t.invoices.newInvoiceBtn}
        </h1>
      </div>

      {!isQuote && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/70 text-xs sm:text-sm text-amber-800 dark:text-amber-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{t.invoices.createWarning}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Bloque 1: Empresa emisora, Cliente, Dirección y Fechas */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 sm:p-6 shadow-xs space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t.quotes.companyLabel} *
              </label>
              <select
                required
                value={companyId}
                onChange={(e) => setCompanyId(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.taxId ? `(${c.taxId})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t.quotes.clientLabel} *
              </label>
              <select
                required
                value={clientId}
                onChange={(e) => handleSelectClient(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
              >
                <option value="">{t.quotes.selectClientPlaceholder}</option>
                {clients.map((cli) => (
                  <option key={cli.id} value={cli.id}>
                    {cli.name} {cli.taxId ? `(${cli.taxId})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedClient && (
            <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  <Building2 className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span>{t.quotes.billingAddressLabel} *</span>
                </label>

                <button
                  type="button"
                  onClick={() => setShowNewAddressBox((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.quotes.addNewBillingAddressBtn}</span>
                </button>
              </div>

              {clientBillingAddresses.length > 1 && !billingAddressId && (
                <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                  {t.quotes.selectBillingAddressRequired}
                </p>
              )}

              {clientBillingAddresses.length > 0 && (
                <select
                  required
                  value={billingAddressId}
                  onChange={(e) => setBillingAddressId(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                >
                  {clientBillingAddresses.length > 1 && (
                    <option value="">{t.quotes.selectBillingAddressPlaceholder}</option>
                  )}
                  {clientBillingAddresses.map((addr) => (
                    <option key={addr.id} value={addr.id}>
                      [{addr.addressType.name}]{addr.label ? ` ${addr.label} — ` : ' '}
                      {formatFullAddress(addr)}
                    </option>
                  ))}
                </select>
              )}

              {(showNewAddressBox || clientBillingAddresses.length === 0) && (
                <div className="p-3.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={newAddrLabel}
                      onChange={(e) => setNewAddrLabel(e.target.value)}
                      placeholder={t.clients.addressAliasPlaceholder}
                      className="px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm"
                    />
                    <input
                      type="text"
                      value={newAddrStreet}
                      onChange={(e) => setNewAddrStreet(e.target.value)}
                      placeholder={`${t.clients.fieldStreetPlaceholder} *`}
                      className="px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <input
                      type="text"
                      value={newAddrPostalCode}
                      onChange={(e) => setNewAddrPostalCode(e.target.value)}
                      placeholder={t.clients.fieldPostalCodePlaceholder}
                      className="px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm"
                    />
                    <input
                      type="text"
                      value={newAddrCity}
                      onChange={(e) => setNewAddrCity(e.target.value)}
                      placeholder={t.clients.fieldCityPlaceholder}
                      className="px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm"
                    />
                    <input
                      type="text"
                      value={newAddrProvince}
                      onChange={(e) => setNewAddrProvince(e.target.value)}
                      placeholder={t.clients.fieldProvincePlaceholder}
                      className="px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm"
                    />
                    <input
                      type="text"
                      value={newAddrCountry}
                      onChange={(e) => setNewAddrCountry(e.target.value)}
                      placeholder={t.clients.fieldCountryPlaceholder}
                      className="px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm"
                    />
                  </div>

                  <AddressVerifier
                    currentStreet={newAddrStreet}
                    query={formatFullAddress({
                      street: newAddrStreet,
                      postalCode: newAddrPostalCode,
                      city: newAddrCity,
                      province: newAddrProvince,
                      country: newAddrCountry,
                    })}
                    onApplyNormalized={(fields) => {
                      setNewAddrStreet(fields.street || newAddrStreet);
                      setNewAddrPostalCode(fields.postalCode || newAddrPostalCode);
                      setNewAddrCity(fields.city || newAddrCity);
                      setNewAddrProvince(fields.province || newAddrProvince);
                      setNewAddrCountry(fields.country || newAddrCountry);
                    }}
                  />

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={savingNewAddr || !newAddrStreet.trim()}
                      onClick={handleCreateBillingAddress}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-xs font-medium text-white"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{t.quotes.saveBillingAddressBtn}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t.quotes.issueDateLabel} *
              </label>
              <input
                type="date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            {isQuote && (
              <div>
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  {t.quotes.validUntilLabel} *
                </label>
                <input
                  type="date"
                  required
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                />
              </div>
            )}
          </div>
        </div>

        {/* Bloque 2: Líneas de producto con autocompletado en el mismo campo de texto */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {t.quotes.linesTitle}
            </h2>
            <button
              type="button"
              onClick={() => setLines((prev) => [...prev, { ...emptyLine }])}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs sm:text-sm font-medium text-white"
            >
              <Plus className="w-4 h-4" />
              <span>{t.quotes.addLineBtn}</span>
            </button>
          </div>

          <div className="space-y-3">
            {lines.map((line, idx) => {
              const comp = computedSummary.computedLines[idx];
              const suggestions =
                activeAutocompleteIdx === idx
                  ? getSuggestionsForLine(line.description)
                  : [];

              return (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800"
                >
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                    {/* Campo de concepto con autocompletado inline */}
                    <div className="md:col-span-5 relative">
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                        {t.quotes.colProduct} *
                      </label>
                      <input
                        type="text"
                        required
                        autoComplete="off"
                        value={line.description}
                        onFocus={() => setActiveAutocompleteIdx(idx)}
                        onBlur={() => setActiveAutocompleteIdx(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') setActiveAutocompleteIdx(null);
                        }}
                        onChange={(e) => {
                          updateLine(idx, 'description', e.target.value);
                          if (line.productId) updateLine(idx, 'productId', '');
                          setActiveAutocompleteIdx(idx);
                        }}
                        placeholder={t.quotes.productPlaceholder}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm focus:outline-none focus:border-blue-500"
                      />

                      {suggestions.length > 0 && (
                        <div className="absolute left-0 right-0 top-full mt-1 z-30 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 shadow-lg overflow-hidden divide-y divide-zinc-100 dark:divide-zinc-800">
                          {suggestions.map((prod) => (
                            <button
                              key={prod.id}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                handleApplySuggestion(idx, prod);
                              }}
                              className="w-full px-3 py-2 text-left hover:bg-blue-50 dark:hover:bg-zinc-800 flex items-center justify-between gap-2 text-xs sm:text-sm transition-colors"
                            >
                              <span className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                                {prod.name}
                              </span>
                              <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 shrink-0">
                                {formatMoney(prod.unitPrice)} · {Number(prod.taxRate)}%
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-3 md:col-span-5 gap-2">
                      <div>
                        <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                          {t.quotes.colUnits}
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          required
                          value={line.quantity}
                          onChange={(e) => updateLine(idx, 'quantity', e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                          {t.quotes.colUnitPrice}
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          required
                          value={line.unitPrice}
                          onChange={(e) => updateLine(idx, 'unitPrice', e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                          {t.quotes.colTaxRate}
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          required
                          value={line.taxRate}
                          onChange={(e) => updateLine(idx, 'taxRate', e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm font-mono"
                        />
                      </div>
                    </div>

                    <div className="md:col-span-2 flex items-center justify-between md:justify-end gap-2">
                      <div className="text-right">
                        <span className="block text-[11px] text-zinc-500">
                          {t.quotes.colTaxAmount}: {formatMoney(comp?.taxAmount ?? 0)}
                        </span>
                        <span className="font-mono font-semibold text-sm text-zinc-900 dark:text-zinc-100">
                          {formatMoney(comp?.total ?? 0)}
                        </span>
                      </div>

                      {lines.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setLines((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-2 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row justify-between gap-5 pt-4 border-t border-zinc-200 dark:border-zinc-800">
            <div className="flex-1">
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t.quotes.notesLabel}
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t.quotes.notesPlaceholder}
                className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm"
              />
            </div>

            <div className="w-full sm:w-80 space-y-2 text-sm self-end">
              <div className="flex justify-between text-zinc-700 dark:text-zinc-300">
                <span>{t.quotes.subtotalLabel}</span>
                <span className="font-mono font-medium">
                  {formatMoney(computedSummary.subtotal)}
                </span>
              </div>

              {computedSummary.taxGroups.map((tg) => (
                <div
                  key={tg.rate}
                  className="flex justify-between text-xs text-zinc-600 dark:text-zinc-400"
                >
                  <span>
                    {t.quotes.taxLineLabel} {tg.rate}%
                  </span>
                  <span className="font-mono">{formatMoney(tg.tax)}</span>
                </div>
              ))}

              <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 flex justify-between font-bold text-base text-zinc-900 dark:text-zinc-100">
                <span>{t.quotes.totalWithTaxLabel}</span>
                <span className="font-mono text-blue-600 dark:text-blue-400">
                  {formatMoney(computedSummary.total)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="px-4 py-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => onNavigate(backPath)}
            className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            {t.clients.cancelBtn}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-sm font-medium text-white"
          >
            {submitting
              ? t.clients.savingBtn
              : isQuote
                ? t.quotes.saveQuoteBtn
                : t.invoices.saveInvoiceBtn}
          </button>
        </div>
      </form>
    </div>
  );
};
