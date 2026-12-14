import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  MapPin,
  ExternalLink,
  ArrowUp,
  ArrowDown,
  Building2,
} from 'lucide-react';
import { useBranding } from '../context/BrandingContext';
import { buildMapsHref, formatFullAddress } from '../constants/phonePrefixes';
import { AddressVerifier } from '../components/AddressVerifier';
import type {
  ClientItem,
  ClientAddressItem,
  AddressTypeItem,
} from '../types/crm';

interface ClientAddressesPageProps {
  clientId: string;
  onNavigate: (path: string) => void;
}

interface AddressFormState {
  addressTypeId: string;
  label: string;
  street: string;
  postalCode: string;
  city: string;
  province: string;
  country: string;
  notes: string;
}

export const ClientAddressesPage: React.FC<ClientAddressesPageProps> = ({
  clientId,
  onNavigate,
}) => {
  const { fullWidth, t } = useBranding();

  const [client, setClient] = useState<ClientItem | null>(null);
  const [addressTypes, setAddressTypes] = useState<AddressTypeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Vista activa dentro de la pantalla: listado o formulario dedicado (sin popups)
  const [formMode, setFormMode] = useState<'list' | 'create' | 'edit'>('list');
  const [editingAddress, setEditingAddress] = useState<ClientAddressItem | null>(null);
  const [form, setForm] = useState<AddressFormState>({
    addressTypeId: '',
    label: '',
    street: '',
    postalCode: '',
    city: '',
    province: '',
    country: 'España',
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [clientRes, typesRes] = await Promise.all([
        fetch(`/api/clients/${clientId}`),
        fetch('/api/address-types'),
      ]);

      if (!clientRes.ok) {
        setNotFound(true);
        return;
      }

      setClient(await clientRes.json());
      if (typesRes.ok) {
        setAddressTypes(await typesRes.json());
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [clientId]);

  const moveInArray = <T,>(list: T[], fromIndex: number, toIndex: number): T[] => {
    if (toIndex < 0 || toIndex >= list.length || fromIndex === toIndex) return list;
    const copy = [...list];
    const [moved] = copy.splice(fromIndex, 1);
    copy.splice(toIndex, 0, moved);
    return copy;
  };

  const openCreateView = () => {
    setEditingAddress(null);
    setForm({
      addressTypeId: addressTypes[0]?.id || '',
      label: '',
      street: '',
      postalCode: '',
      city: '',
      province: '',
      country: 'España',
      notes: '',
    });
    setFormMode('create');
  };

  const openEditView = (address: ClientAddressItem) => {
    setEditingAddress(address);
    setForm({
      addressTypeId: address.addressTypeId,
      label: address.label || '',
      street: address.street,
      postalCode: address.postalCode || '',
      city: address.city || '',
      province: address.province || '',
      country: address.country || 'España',
      notes: address.notes || '',
    });
    setFormMode('edit');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const url = editingAddress
        ? `/api/clients/${clientId}/addresses/${editingAddress.id}`
        : `/api/clients/${clientId}/addresses`;
      const method = editingAddress ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      if (res.ok) {
        setFormMode('list');
        setEditingAddress(null);
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleReorder = async (fromIndex: number, toIndex: number) => {
    if (!client) return;
    const reordered = moveInArray(client.addresses, fromIndex, toIndex);
    setClient({ ...client, addresses: reordered });

    const res = await fetch(`/api/clients/${clientId}/addresses/reorder`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds: reordered.map((a) => a.id) }),
    });
    if (res.ok) {
      const updatedAddresses: ClientAddressItem[] = await res.json();
      setClient((prev) => (prev ? { ...prev, addresses: updatedAddresses } : prev));
    }
  };

  const handleDelete = async (addressId: string) => {
    if (!window.confirm(t.clients.deleteAddressConfirm)) return;
    const res = await fetch(`/api/clients/${clientId}/addresses/${addressId}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      await loadData();
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
        {t.clients.loadingClient}
      </div>
    );
  }

  if (notFound || !client) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => onNavigate('/clients')}
          className="inline-flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.clients.backToClients}</span>
        </button>
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
          {t.clients.clientNotFound}
        </div>
      </div>
    );
  }

  return (
    <div className={`${fullWidth ? 'w-full' : 'max-w-4xl'} space-y-6`}>
      {/* Migas de pan */}
      <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
        <button
          type="button"
          onClick={() => onNavigate('/clients')}
          className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
        >
          {t.nav.clients}
        </button>
        <span>/</span>
        <button
          type="button"
          onClick={() => onNavigate(`/clients/${clientId}/edit`)}
          className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors truncate max-w-[180px] sm:max-w-xs"
        >
          {client.name}
        </button>
        <span>/</span>
        {formMode === 'list' ? (
          <span className="font-medium text-zinc-900 dark:text-zinc-100">
            {t.clients.manageAddressesAction}
          </span>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setFormMode('list')}
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            >
              {t.clients.manageAddressesAction}
            </button>
            <span>/</span>
            <span className="font-medium text-zinc-900 dark:text-zinc-100">
              {formMode === 'edit'
                ? t.clients.editAddressTitle
                : t.clients.newAddressTitle}
            </span>
          </>
        )}
      </div>

      {/* Cabecera de pantalla */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
            {formMode === 'list'
              ? `${t.clients.addressesModalTitle} — ${client.name}`
              : formMode === 'edit'
                ? t.clients.editAddressTitle
                : t.clients.newAddressTitle}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            {t.clients.addressesModalSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {formMode === 'list' ? (
            <>
              <button
                type="button"
                onClick={() => onNavigate(`/clients/${clientId}/edit`)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{t.clients.backToClientEdit}</span>
              </button>
              <button
                type="button"
                onClick={openCreateView}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium text-white transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>{t.clients.addAddressBtn}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setFormMode('list')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t.clients.backToList}</span>
            </button>
          )}
        </div>
      </div>

      {/* VISTA 1: Formulario en pantalla completa */}
      {formMode !== 'list' ? (
        <form
          onSubmit={handleSave}
          className="space-y-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 sm:p-6 shadow-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t.clients.addressTypeLabel} *
              </label>
              <select
                required
                value={form.addressTypeId}
                onChange={(e) => setForm({ ...form, addressTypeId: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
              >
                {addressTypes.map((at) => (
                  <option key={at.id} value={at.id}>
                    {at.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t.clients.addressAliasLabel}
              </label>
              <input
                type="text"
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
                placeholder={t.clients.addressAliasPlaceholder}
                className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              {t.clients.fieldStreet} *
            </label>
            <input
              type="text"
              required
              value={form.street}
              onChange={(e) => setForm({ ...form, street: e.target.value })}
              placeholder={t.clients.fieldStreetPlaceholder}
              className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t.clients.fieldPostalCode}
              </label>
              <input
                type="text"
                value={form.postalCode}
                onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                placeholder={t.clients.fieldPostalCodePlaceholder}
                className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t.clients.fieldCity}
              </label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder={t.clients.fieldCityPlaceholder}
                className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t.clients.fieldProvince}
              </label>
              <input
                type="text"
                value={form.province}
                onChange={(e) => setForm({ ...form, province: e.target.value })}
                placeholder={t.clients.fieldProvincePlaceholder}
                className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t.clients.fieldCountry}
              </label>
              <input
                type="text"
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                placeholder={t.clients.fieldCountryPlaceholder}
                className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <AddressVerifier
            currentStreet={form.street}
            query={formatFullAddress(form)}
            onApplyNormalized={(fields) =>
              setForm((prev) => ({
                ...prev,
                street: fields.street || prev.street,
                postalCode: fields.postalCode || prev.postalCode,
                city: fields.city || prev.city,
                province: fields.province || prev.province,
                country: fields.country || prev.country,
              }))
            }
          />

          <div>
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              {t.clients.contactNotesLabel}
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder={t.clients.contactNotesPlaceholder}
              className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setFormMode('list')}
              className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              {t.clients.cancelBtn}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-sm font-medium text-white"
            >
              {saving ? t.clients.savingBtn : t.clients.saveAddressBtn}
            </button>
          </div>
        </form>
      ) : client.addresses.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-12 text-center">
          <div className="w-11 h-11 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mx-auto text-zinc-500 dark:text-zinc-400 mb-3">
            <Building2 className="w-5 h-5" />
          </div>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {t.clients.noAddressesYet}
          </p>
        </div>
      ) : (
        /* VISTA 2: Listado de direcciones con flechas de prioridad */
        <div className="space-y-3">
          {client.addresses.map((addr, idx) => {
            const fullAddr = formatFullAddress(addr);

            return (
              <div
                key={addr.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      {addr.addressType.name}
                    </span>

                    {addr.label && (
                      <span className="font-semibold text-sm text-zinc-900 dark:text-zinc-100">
                        {addr.label}
                      </span>
                    )}
                  </div>

                  <a
                    href={buildMapsHref(fullAddr)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={t.clients.openMapsTitle}
                    className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>{fullAddr}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>

                  {addr.notes && (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {addr.notes}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleReorder(idx, idx - 1)}
                    title={t.settings.moveUpTitle}
                    className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 disabled:opacity-30 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    disabled={idx === client.addresses.length - 1}
                    onClick={() => handleReorder(idx, idx + 1)}
                    title={t.settings.moveDownTitle}
                    className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 disabled:opacity-30 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditView(addr)}
                    title={t.clients.editAddressTitle}
                    className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(addr.id)}
                    title={t.clients.deleteAction}
                    className="p-2 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:text-zinc-400 dark:hover:text-red-400 dark:hover:bg-red-950/50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
