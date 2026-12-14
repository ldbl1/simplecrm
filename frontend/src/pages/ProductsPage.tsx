import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Save,
  Trash2,
  Check,
  Package,
} from 'lucide-react';
import { useBranding } from '../context/BrandingContext';
import { getThemedSwal } from '../utils/swal';
import { AuditInfo } from '../components/AuditInfo';
import { useAuth } from '../context/AuthContext';
import { downloadCsv } from '../utils/csv';
import { Download } from 'lucide-react';
import type { ProductItem } from '../types/crm';

export const ProductsPage: React.FC = () => {
  const { t } = useBranding();
  const { can } = useAuth();

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('0');
  const [newTax, setNewTax] = useState('21');
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/products');
      if (res.ok) setProducts(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName.trim(),
          unitPrice: Number(newPrice),
          taxRate: Number(newTax),
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.error || 'Error');
        return;
      }

      setNewName('');
      setNewPrice('0');
      setNewTax('21');
      await fetchProducts();
    } finally {
      setCreating(false);
    }
  };

  const handleSaveRow = async (prod: ProductItem) => {
    setErrorMsg(null);
    const res = await fetch(`/api/products/${prod.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: prod.name,
        unitPrice: Number(prod.unitPrice),
        taxRate: Number(prod.taxRate),
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setErrorMsg(err.error || 'Error');
      return;
    }

    setSavedId(prod.id);
    setTimeout(() => setSavedId(null), 2000);
    await fetchProducts();
  };

  const handleDeleteRow = async (prod: ProductItem) => {
    const swal = getThemedSwal();
    const confirm = await swal.fire({
      icon: 'warning',
      title: t.products.deleteConfirmTitle,
      text: t.products.deleteConfirmText,
      showCancelButton: true,
      confirmButtonText: t.products.deleteTitle,
      cancelButtonText: t.clients.cancelBtn,
      confirmButtonColor: '#dc2626',
    });

    if (!confirm.isConfirmed) return;

    const res = await fetch(`/api/products/${prod.id}`, { method: 'DELETE' });
    if (res.ok) {
      setProducts((prev) => prev.filter((item) => item.id !== prod.id));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          {t.products.title}
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
          {t.products.subtitle}
        </p>
      </div>

      {/* Formulario para crear nuevo producto */}
      <form
        onSubmit={handleCreate}
        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 sm:p-5 shadow-xs space-y-3"
      >
        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          {t.products.newProductTitle}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-6">
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              {t.products.nameLabel} *
            </label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={t.products.namePlaceholder}
              className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              {t.products.priceLabel}
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm font-mono"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              {t.products.taxLabel}
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={newTax}
              onChange={(e) => setNewTax(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm font-mono"
            />
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={creating}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-sm font-medium text-white"
            >
              <Plus className="w-4 h-4" />
              <span>{t.products.addBtn}</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <p className="text-sm text-red-600 dark:text-red-400">{errorMsg}</p>
        )}
      </form>

      {/* Buscador */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-md">
        <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.products.searchPlaceholder}
          className="w-full pl-10 pr-4 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm"
        />
      </div>
        {can('products', 'exportCsv') && (
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'productos',
                ['Producto', 'Precio unitario', 'Impuesto %'],
                filteredProducts.map((p) => [p.name, Number(p.unitPrice), Number(p.taxRate)])
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <Download className="w-4 h-4" />
            <span>Exportar CSV</span>
          </button>
        )}
      </div>

      {/* Tabla editable de productos */}
      {loading ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-10 text-center text-sm text-zinc-500">
          {t.products.loading}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-12 text-center">
          <div className="w-11 h-11 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mx-auto text-zinc-500 mb-3">
            <Package className="w-5 h-5" />
          </div>
          <h3 className="text-base font-medium text-zinc-900 dark:text-zinc-100">
            {t.products.emptyTitle}
          </h3>
          <p className="text-sm text-zinc-500 mt-1">{t.products.emptySubtitle}</p>
        </div>
      ) : (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/40 text-xs font-medium uppercase tracking-wider text-zinc-500">
                  <th className="py-3 px-4">{t.products.colName}</th>
                  <th className="py-3 px-4 w-40">{t.products.colPrice}</th>
                  <th className="py-3 px-4 w-44">{t.products.colTax}</th>
                  <th className="py-3 px-4 text-right w-32">{t.products.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-sm">
                {filteredProducts.map((prod) => (
                  <tr key={prod.id} className="hover:bg-zinc-50/60 dark:hover:bg-zinc-800/30">
                    <td className="py-2.5 px-4">
                      <input
                        type="text"
                        value={prod.name}
                        onChange={(e) =>
                          setProducts((prev) =>
                            prev.map((p) =>
                              p.id === prod.id ? { ...p, name: e.target.value } : p
                            )
                          )
                        }
                        className="w-full px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm"
                      />
                      <AuditInfo record={prod} compact />
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={prod.unitPrice}
                          onChange={(e) =>
                            setProducts((prev) =>
                              prev.map((p) =>
                                p.id === prod.id ? { ...p, unitPrice: e.target.value } : p
                              )
                            )
                          }
                          className="w-full px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm font-mono"
                        />
                        <span className="text-xs text-zinc-500">€</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={prod.taxRate}
                          onChange={(e) =>
                            setProducts((prev) =>
                              prev.map((p) =>
                                p.id === prod.id ? { ...p, taxRate: e.target.value } : p
                              )
                            )
                          }
                          className="w-full px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm font-mono"
                        />
                        <span className="text-xs text-zinc-500">%</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleSaveRow(prod)}
                          title={t.products.saveTitle}
                          className="p-2 rounded-lg text-zinc-600 hover:text-emerald-600 hover:bg-emerald-50 dark:text-zinc-400 dark:hover:text-emerald-400 dark:hover:bg-emerald-950/50"
                        >
                          {savedId === prod.id ? (
                            <Check className="w-4 h-4 text-emerald-500" />
                          ) : (
                            <Save className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(prod)}
                          title={t.products.deleteTitle}
                          className="p-2 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:text-zinc-400 dark:hover:text-red-400 dark:hover:bg-red-950/50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
