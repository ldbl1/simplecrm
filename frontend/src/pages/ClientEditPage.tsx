import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Contact,
  Building2,
  ChevronRight,
  Trash2,
} from 'lucide-react';
import { useBranding } from '../context/BrandingContext';
import { PHONE_PREFIXES, formatFullAddress } from '../constants/phonePrefixes';
import { AddressVerifier } from '../components/AddressVerifier';
import { getThemedSwal } from '../utils/swal';
import type { ClientItem } from '../types/crm';

interface ClientEditPageProps {
  clientId?: string;
  onNavigate: (path: string) => void;
}

interface ClientFormState {
  name: string;
  taxId: string;
  email: string;
  phonePrefix: string;
  phone: string;
  street: string;
  postalCode: string;
  city: string;
  province: string;
  country: string;
  notes: string;
}

const emptyForm: ClientFormState = {
  name: '',
  taxId: '',
  email: '',
  phonePrefix: '+34',
  phone: '',
  street: '',
  postalCode: '',
  city: '',
  province: '',
  country: 'España',
  notes: '',
};

export const ClientEditPage: React.FC<ClientEditPageProps> = ({
  clientId,
  onNavigate,
}) => {
  const { fullWidth, t } = useBranding();
  const isEditing = Boolean(clientId);

  const [client, setClient] = useState<ClientItem | null>(null);
  const [form, setForm] = useState<ClientFormState>(emptyForm);
  const [loading, setLoading] = useState<boolean>(isEditing);
  const [notFound, setNotFound] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [savedToast, setSavedToast] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!clientId) {
      setClient(null);
      setForm(emptyForm);
      setLoading(false);
      setNotFound(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setNotFound(false);

    fetch(`/api/clients/${clientId}`)
      .then(async (res) => {
        if (!res.ok) {
          if (!cancelled) setNotFound(true);
          return;
        }
        const data: ClientItem = await res.json();
        if (cancelled) return;
        setClient(data);
        setForm({
          name: data.name,
          taxId: data.taxId || '',
          email: data.email || '',
          phonePrefix: data.phonePrefix || '+34',
          phone: data.phone || '',
          street: '',
          postalCode: '',
          city: '',
          province: '',
          country: 'España',
          notes: data.notes || '',
        });
      })
      .catch(() => {
        if (!cancelled) setNotFound(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [clientId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSavedToast(false);

    try {
      const url = isEditing ? `/api/clients/${clientId}` : '/api/clients';
      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.error || t.clients.saveError);
        return;
      }

      const savedClient: ClientItem = await res.json();

      if (!isEditing) {
        onNavigate(`/clients/${savedClient.id}/edit`);
        return;
      }

      setClient(savedClient);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 3000);
    } catch {
      setErrorMsg(t.clients.saveError);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteClient = async () => {
    if (!clientId) return;
    const swal = getThemedSwal();
    const confirm = await swal.fire({
      icon: 'warning',
      title: t.clients.deleteRgpdTitle,
      text: t.clients.deleteRgpdText,
      showCancelButton: true,
      confirmButtonText: t.clients.deleteRgpdConfirmBtn,
      cancelButtonText: t.clients.cancelBtn,
      confirmButtonColor: '#dc2626',
    });
    if (!confirm.isConfirmed) return;
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/clients/${clientId}`, { method: 'DELETE' });
      if (!res.ok) {
        setErrorMsg(t.clients.deleteError);
        return;
      }
      onNavigate('/clients');
    } catch {
      setErrorMsg(t.clients.deleteError);
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
        {t.clients.loadingClient}
      </div>
    );
  }

  if (isEditing && notFound) {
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
      {/* Breadcrumb y botón volver */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
          <button
            type="button"
            onClick={() => onNavigate('/clients')}
            className="inline-flex items-center gap-1.5 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.nav.clients}</span>
          </button>
          <span>/</span>
          <span className="font-medium text-zinc-900 dark:text-zinc-100 truncate max-w-[240px] sm:max-w-md">
            {isEditing ? client?.name || t.clients.modalEditTitle : t.clients.modalNewTitle}
          </span>
        </div>

        {isEditing && (
          <button
            type="button"
            onClick={handleDeleteClient}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t.clients.deleteAction}</span>
          </button>
        )}
      </div>

      {/* Título */}
      <div>
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          {isEditing ? client?.name || t.clients.modalEditTitle : t.clients.modalNewTitle}
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
          {t.clients.subtitle}
        </p>
      </div>

      {/* Accesos directos a pantallas de Contactos y Direcciones (al editar un cliente) */}
      {isEditing && clientId && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <button
            type="button"
            onClick={() => onNavigate(`/clients/${clientId}/contacts`)}
            className="flex items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-blue-500 dark:hover:border-blue-500 text-left transition-colors shadow-xs group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="h-10 w-10 rounded-lg bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Contact className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-zinc-900 dark:text-zinc-100">
                    {t.clients.manageContactsAction}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    {client?.contacts?.length ?? 0}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                  {t.clients.manageContactsDesc}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate(`/clients/${clientId}/addresses`)}
            className="flex items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-amber-500 dark:hover:border-amber-500 text-left transition-colors shadow-xs group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="h-10 w-10 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-zinc-900 dark:text-zinc-100">
                    {t.clients.manageAddressesAction}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                    {client?.addresses?.length ?? 0}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                  {t.clients.manageAddressesDesc}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-amber-600 dark:group-hover:text-amber-400 shrink-0" />
          </button>
        </div>
      )}

      {/* Formulario principal en página completa */}
      <form
        onSubmit={handleSubmit}
        className="space-y-5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 sm:p-6 shadow-xs"
      >
        {!isEditing && (
          <p className="text-xs text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900/60 rounded-lg px-3.5 py-2.5">
            {t.clients.autoDefaultContactHint}
          </p>
        )}

        <div>
          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
            {t.clients.fieldName} *
          </label>
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder={t.clients.fieldNamePlaceholder}
            className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              {t.clients.fieldTaxId}
            </label>
            <input
              type="text"
              value={form.taxId}
              onChange={(e) => setForm({ ...form, taxId: e.target.value })}
              placeholder={t.clients.fieldTaxIdPlaceholder}
              className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              {t.clients.fieldEmail}
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder={t.clients.fieldEmailPlaceholder}
              className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
            {t.clients.fieldPhone}
          </label>
          <div className="flex gap-2 max-w-md">
            <select
              aria-label={t.clients.fieldPrefix}
              value={form.phonePrefix}
              onChange={(e) => setForm({ ...form, phonePrefix: e.target.value })}
              className="w-32 shrink-0 px-2.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
            >
              {PHONE_PREFIXES.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.label}
                </option>
              ))}
            </select>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder={t.clients.fieldPhonePlaceholder}
              className="flex-1 min-w-0 px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Dirección inicial al crear un cliente nuevo */}
        {!isEditing && (
          <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              {t.clients.initialAddressSection}
            </p>

            <div>
              <input
                type="text"
                value={form.street}
                onChange={(e) => setForm({ ...form, street: e.target.value })}
                placeholder={t.clients.fieldStreetPlaceholder}
                className="w-full px-3.5 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={form.postalCode}
                onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                placeholder={t.clients.fieldPostalCodePlaceholder}
                className="w-full px-3.5 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
              />
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder={t.clients.fieldCityPlaceholder}
                className="w-full px-3.5 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={form.province}
                onChange={(e) => setForm({ ...form, province: e.target.value })}
                placeholder={t.clients.fieldProvincePlaceholder}
                className="w-full px-3.5 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
              />
              <input
                type="text"
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                placeholder={t.clients.fieldCountryPlaceholder}
                className="w-full px-3.5 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            <AddressVerifier
              currentStreet={form.street}
              query={formatFullAddress({
                street: form.street,
                postalCode: form.postalCode,
                city: form.city,
                province: form.province,
                country: form.country,
              })}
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
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
            {t.clients.fieldNotes}
          </label>
          <textarea
            rows={3}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder={t.clients.fieldNotesPlaceholder}
            className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-zinc-200 dark:border-zinc-800">
          {savedToast ? (
            <span className="inline-flex items-center gap-1.5 text-sm text-emerald-600 dark:text-emerald-400">
              <Check className="w-4 h-4" /> {t.clients.clientSavedToast}
            </span>
          ) : errorMsg ? (
            <span className="text-sm text-red-600 dark:text-red-400">{errorMsg}</span>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => onNavigate('/clients')}
              className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              {t.clients.cancelBtn}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-sm font-medium text-white transition-colors"
            >
              {submitting ? t.clients.savingBtn : t.clients.saveBtn}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
