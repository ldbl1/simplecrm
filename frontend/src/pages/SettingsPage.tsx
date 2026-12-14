import React, { useEffect, useState } from 'react';
import {
  Upload,
  Trash2,
  Check,
  Layers,
  Moon,
  Sun,
  Languages,
  Plus,
  Save,
  Tag,
  MapPin,
  ArrowUp,
  ArrowDown,
  Lock,
  Building,
  Pencil,
} from 'lucide-react';
import { useBranding } from '../context/BrandingContext';
import { PHONE_PREFIXES } from '../constants/phonePrefixes';
import type { Language, Theme } from '../i18n/translations';
import type { CompanyItem } from '../types/crm';

export interface ContactTypeItem {
  id: string;
  name: string;
  weight: number;
  isDefault: boolean;
  _count?: { contacts: number };
}

export interface AddressTypeItem {
  id: string;
  name: string;
  weight: number;
  isProtected: boolean;
  isDefault: boolean;
  _count?: { addresses: number };
}

interface CompanyFormState {
  name: string;
  taxId: string;
  email: string;
  phonePrefix: string;
  phone: string;
  address: string;
  postalCode: string;
  city: string;
  province: string;
  country: string;
  legalInfo: string;
  quoteSeries: string;
  invoiceSeries: string;
  isDefault: boolean;
}

const emptyCompanyForm: CompanyFormState = {
  name: '',
  taxId: '',
  email: '',
  phonePrefix: '+34',
  phone: '',
  address: '',
  postalCode: '',
  city: '',
  province: '',
  country: 'España',
  legalInfo: '',
  quoteSeries: 'P-2026',
  invoiceSeries: 'F-2026',
  isDefault: false,
};

export const SettingsPage: React.FC = () => {
  const {
    appName,
    theme,
    language,
    fullWidth,
    logoUrl,
    faviconUrl,
    t,
    updateBrandingState,
  } = useBranding();

  // Branding global
  const [nameInput, setNameInput] = useState(appName);
  const [themeInput, setThemeInput] = useState<Theme>(theme);
  const [languageInput, setLanguageInput] = useState<Language>(language);
  const [fullWidthInput, setFullWidthInput] = useState<boolean>(fullWidth);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Empresas emisoras
  const [companies, setCompanies] = useState<CompanyItem[]>([]);
  const [companyEditorMode, setCompanyEditorMode] = useState<'list' | 'create' | 'edit'>('list');
  const [editingCompany, setEditingCompany] = useState<CompanyItem | null>(null);
  const [companyForm, setCompanyForm] = useState<CompanyFormState>(emptyCompanyForm);
  const [companyLogoFile, setCompanyLogoFile] = useState<File | null>(null);
  const [companyLogoPreview, setCompanyLogoPreview] = useState<string | null>(null);
  const [removeCompanyLogo, setRemoveCompanyLogo] = useState(false);
  const [savingCompany, setSavingCompany] = useState(false);
  const [companyError, setCompanyError] = useState<string | null>(null);

  // Catálogos de tipos
  const [contactTypes, setContactTypes] = useState<ContactTypeItem[]>([]);
  const [newContactTypeName, setNewContactTypeName] = useState('');
  const [contactTypeError, setContactTypeError] = useState<string | null>(null);
  const [contactTypeSavedId, setContactTypeSavedId] = useState<string | null>(null);

  const [addressTypes, setAddressTypes] = useState<AddressTypeItem[]>([]);
  const [newAddressTypeName, setNewAddressTypeName] = useState('');
  const [addressTypeError, setAddressTypeError] = useState<string | null>(null);
  const [addressTypeSavedId, setAddressTypeSavedId] = useState<string | null>(null);

  useEffect(() => {
    setNameInput(appName);
    setThemeInput(theme);
    setLanguageInput(language);
    setFullWidthInput(fullWidth);
  }, [appName, theme, language, fullWidth]);

  const fetchCompanies = async () => {
    const res = await fetch('/api/companies');
    if (res.ok) setCompanies(await res.json());
  };

  const fetchContactTypes = async () => {
    const res = await fetch('/api/contact-types');
    if (res.ok) setContactTypes(await res.json());
  };

  const fetchAddressTypes = async () => {
    const res = await fetch('/api/address-types');
    if (res.ok) setAddressTypes(await res.json());
  };

  useEffect(() => {
    fetchCompanies();
    fetchContactTypes();
    fetchAddressTypes();
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setRemoveLogo(false);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleRemoveLogo = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setRemoveLogo(true);
  };

  const handleSubmitBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedToast(false);
    setErrorMsg(null);

    try {
      const formData = new FormData();
      formData.append('appName', nameInput);
      formData.append('theme', themeInput);
      formData.append('language', languageInput);
      formData.append('fullWidth', String(fullWidthInput));

      if (selectedFile) formData.append('logo', selectedFile);
      if (removeLogo) formData.append('removeLogo', 'true');

      const res = await fetch('/api/settings', {
        method: 'PUT',
        body: formData,
      });

      if (!res.ok) {
        setErrorMsg(t.settings.saveError);
        return;
      }

      const updated = await res.json();
      updateBrandingState(updated);
      setSelectedFile(null);
      setPreviewUrl(null);
      setRemoveLogo(false);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 3000);
    } catch {
      setErrorMsg(t.settings.saveError);
    } finally {
      setSaving(false);
    }
  };

  // --- Handlers Empresas Emisoras ---
  const openCreateCompany = () => {
    setEditingCompany(null);
    setCompanyForm(emptyCompanyForm);
    setCompanyLogoFile(null);
    setCompanyLogoPreview(null);
    setRemoveCompanyLogo(false);
    setCompanyError(null);
    setCompanyEditorMode('create');
  };

  const openEditCompany = (c: CompanyItem) => {
    setEditingCompany(c);
    setCompanyForm({
      name: c.name,
      taxId: c.taxId || '',
      email: c.email || '',
      phonePrefix: c.phonePrefix || '+34',
      phone: c.phone || '',
      address: c.address || '',
      postalCode: c.postalCode || '',
      city: c.city || '',
      province: c.province || '',
      country: c.country || 'España',
      legalInfo: c.legalInfo || '',
      quoteSeries: c.quoteSeries || 'P-2026',
      invoiceSeries: c.invoiceSeries || 'F-2026',
      isDefault: c.isDefault,
    });
    setCompanyLogoFile(null);
    setCompanyLogoPreview(c.logoUrl);
    setRemoveCompanyLogo(false);
    setCompanyError(null);
    setCompanyEditorMode('edit');
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCompany(true);
    setCompanyError(null);

    try {
      const formData = new FormData();
      Object.entries(companyForm).forEach(([k, v]) => {
        formData.append(k, String(v));
      });
      if (companyLogoFile) formData.append('logo', companyLogoFile);
      if (removeCompanyLogo) formData.append('removeLogo', 'true');

      const url = editingCompany
        ? `/api/companies/${editingCompany.id}`
        : '/api/companies';
      const method = editingCompany ? 'PUT' : 'POST';

      const res = await fetch(url, { method, body: formData });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setCompanyError(err.error || 'Error');
        return;
      }

      setCompanyEditorMode('list');
      setEditingCompany(null);
      await fetchCompanies();
    } finally {
      setSavingCompany(false);
    }
  };

  const handleDeleteCompany = async (id: string) => {
    if (!window.confirm(t.settings.deleteCompanyConfirm)) return;
    setCompanyError(null);
    const res = await fetch(`/api/companies/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setCompanyError(err.error || 'Error');
      return;
    }
    await fetchCompanies();
  };

  // --- Reordenación de catálogos ---
  const moveItemToIndex = <T extends { id: string }>(
    list: T[],
    fromIndex: number,
    toIndex: number
  ): T[] => {
    if (toIndex < 0 || toIndex >= list.length || fromIndex === toIndex) return list;
    const copy = [...list];
    const [moved] = copy.splice(fromIndex, 1);
    copy.splice(toIndex, 0, moved);
    return copy;
  };

  const handleReorderContactTypes = async (fromIndex: number, toIndex: number) => {
    const reordered = moveItemToIndex(contactTypes, fromIndex, toIndex);
    setContactTypes(reordered);
    const res = await fetch('/api/contact-types/reorder', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds: reordered.map((i) => i.id) }),
    });
    if (res.ok) setContactTypes(await res.json());
  };

  const handleAddContactType = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactTypeError(null);
    if (!newContactTypeName.trim()) return;
    const res = await fetch('/api/contact-types', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newContactTypeName.trim() }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setContactTypeError(err.error || 'Error');
      return;
    }
    setNewContactTypeName('');
    await fetchContactTypes();
  };

  const handleSaveContactTypeName = async (item: ContactTypeItem) => {
    setContactTypeError(null);
    const res = await fetch(`/api/contact-types/${item.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: item.name }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setContactTypeError(err.error || 'Error');
      return;
    }
    setContactTypeSavedId(item.id);
    setTimeout(() => setContactTypeSavedId(null), 2000);
    await fetchContactTypes();
  };

  const handleDeleteContactType = async (id: string) => {
    if (!window.confirm(t.settings.deleteTypeConfirm)) return;
    setContactTypeError(null);
    const res = await fetch(`/api/contact-types/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setContactTypeError(err.error || 'Error');
      return;
    }
    await fetchContactTypes();
  };

  const handleReorderAddressTypes = async (fromIndex: number, toIndex: number) => {
    const reordered = moveItemToIndex(addressTypes, fromIndex, toIndex);
    setAddressTypes(reordered);
    const res = await fetch('/api/address-types/reorder', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds: reordered.map((i) => i.id) }),
    });
    if (res.ok) setAddressTypes(await res.json());
  };

  const handleAddAddressType = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddressTypeError(null);
    if (!newAddressTypeName.trim()) return;
    const res = await fetch('/api/address-types', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newAddressTypeName.trim() }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setAddressTypeError(err.error || 'Error');
      return;
    }
    setNewAddressTypeName('');
    await fetchAddressTypes();
  };

  const handleSaveAddressTypeName = async (item: AddressTypeItem) => {
    setAddressTypeError(null);
    const res = await fetch(`/api/address-types/${item.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: item.name }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setAddressTypeError(err.error || 'Error');
      return;
    }
    setAddressTypeSavedId(item.id);
    setTimeout(() => setAddressTypeSavedId(null), 2000);
    await fetchAddressTypes();
  };

  const handleDeleteAddressType = async (id: string) => {
    if (!window.confirm(t.settings.deleteAddressTypeConfirm)) return;
    setAddressTypeError(null);
    const res = await fetch(`/api/address-types/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setAddressTypeError(err.error || 'Error');
      return;
    }
    await fetchAddressTypes();
  };

  const activeLogoPreview = removeLogo ? null : previewUrl || logoUrl;

  return (
    <div className={`${fullWidth ? 'w-full' : 'max-w-4xl'} space-y-8`}>
      <div>
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          {t.settings.title}
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
          {t.settings.subtitle}
        </p>
      </div>

      {/* 1. Apariencia, Idioma y Marca */}
      <form
        onSubmit={handleSubmitBranding}
        className="space-y-6 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 sm:p-6 shadow-xs"
      >
        <div>
          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">
            {t.settings.appNameLabel}
          </label>
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            required
            maxLength={50}
            className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
            placeholder="simplecrm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">
              {t.settings.themeLabel}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setThemeInput('dark')}
                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-colors ${
                  themeInput === 'dark'
                    ? 'bg-blue-600/10 border-blue-600 text-blue-600 dark:text-blue-400'
                    : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-300 dark:border-zinc-800 text-zinc-700 dark:text-zinc-400'
                }`}
              >
                <Moon className="w-4 h-4 shrink-0" />
                <span>{t.settings.themeDark}</span>
              </button>

              <button
                type="button"
                onClick={() => setThemeInput('light')}
                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-colors ${
                  themeInput === 'light'
                    ? 'bg-blue-600/10 border-blue-600 text-blue-600 dark:text-blue-400'
                    : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-300 dark:border-zinc-800 text-zinc-700 dark:text-zinc-400'
                }`}
              >
                <Sun className="w-4 h-4 shrink-0" />
                <span>{t.settings.themeLight}</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">
              {t.settings.languageLabel}
            </label>
            <div className="relative">
              <Languages className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={languageInput}
                onChange={(e) => setLanguageInput(e.target.value as Language)}
                className="w-full pl-9 pr-3.5 py-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
              >
                <option value="es">{t.settings.languageEs}</option>
                <option value="en">{t.settings.languageEn}</option>
              </select>
            </div>
          </div>
        </div>

        <div>
          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={fullWidthInput}
              onChange={(e) => setFullWidthInput(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              {t.settings.useFullWidthLabel}
            </span>
          </label>
        </div>

        <div>
          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
            {t.settings.logoLabel}
          </label>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-2.5">
            {t.settings.logoHint}
          </p>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6 p-4 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800/80">
            <div className="flex items-center gap-3">
              {activeLogoPreview ? (
                <img
                  src={activeLogoPreview}
                  alt="Logo preview"
                  className="h-14 w-auto max-w-[180px] object-contain rounded border border-zinc-200 dark:border-zinc-800 p-1 bg-white dark:bg-zinc-900"
                />
              ) : (
                <div className="h-14 w-14 rounded-lg bg-blue-600 flex items-center justify-center text-white">
                  <Layers className="w-7 h-7" />
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5 px-3 py-2 rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-700 dark:text-zinc-300">
              <img
                src={previewUrl || faviconUrl}
                alt="Favicon"
                className="w-4 h-4 object-contain"
              />
              <span className="truncate max-w-[120px]">{nameInput || 'simplecrm'}</span>
            </div>

            <div className="flex items-center gap-2 sm:ml-auto">
              <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-zinc-200/80 hover:bg-zinc-300/80 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-sm font-medium text-zinc-900 dark:text-zinc-100 transition-colors">
                <Upload className="w-4 h-4" />
                <span>{t.settings.uploadBtn}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              {activeLogoPreview && (
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  title={t.settings.removeLogoTitle}
                  className="p-2 rounded-lg bg-zinc-200/60 hover:bg-red-100 dark:bg-zinc-800/70 dark:hover:bg-red-950/60 text-zinc-500 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-zinc-200 dark:border-zinc-800">
          {savedToast ? (
            <span className="inline-flex items-center gap-1.5 text-sm text-emerald-600 dark:text-emerald-400">
              <Check className="w-4 h-4" /> {t.settings.savedToast}
            </span>
          ) : errorMsg ? (
            <span className="text-sm text-red-600 dark:text-red-400">{errorMsg}</span>
          ) : (
            <span />
          )}

          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-sm font-medium text-white transition-colors"
          >
            {saving ? t.settings.savingBtn : t.settings.saveBtn}
          </button>
        </div>
      </form>

      {/* 2. Empresas emisoras */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Building className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {t.settings.companiesTitle}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-1">
              {t.settings.companiesSubtitle}
            </p>
          </div>

          {companyEditorMode === 'list' && (
            <button
              type="button"
              onClick={openCreateCompany}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium text-white shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{t.settings.newCompanyBtn}</span>
            </button>
          )}
        </div>

        {companyError && (
          <p className="text-sm text-red-600 dark:text-red-400">{companyError}</p>
        )}

        {companyEditorMode !== 'list' ? (
          <form
            onSubmit={handleSaveCompany}
            className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800 space-y-4"
          >
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {companyEditorMode === 'edit'
                ? t.settings.editCompanyTitle
                : t.settings.newCompanyTitle}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.settings.companyNameLabel} *
                </label>
                <input
                  type="text"
                  required
                  value={companyForm.name}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, name: e.target.value })
                  }
                  placeholder={t.settings.companyNamePlaceholder}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.settings.companyTaxIdLabel}
                </label>
                <input
                  type="text"
                  value={companyForm.taxId}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, taxId: e.target.value })
                  }
                  placeholder={t.settings.companyTaxIdPlaceholder}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.settings.companyEmailLabel}
                </label>
                <input
                  type="email"
                  value={companyForm.email}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, email: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.settings.companyPhoneLabel}
                </label>
                <div className="flex gap-2">
                  <select
                    value={companyForm.phonePrefix}
                    onChange={(e) =>
                      setCompanyForm({ ...companyForm, phonePrefix: e.target.value })
                    }
                    className="w-28 shrink-0 px-2 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm"
                  >
                    {PHONE_PREFIXES.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    value={companyForm.phone}
                    onChange={(e) =>
                      setCompanyForm({ ...companyForm, phone: e.target.value })
                    }
                    className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                {t.settings.companyAddressLabel}
              </label>
              <input
                type="text"
                value={companyForm.address}
                onChange={(e) =>
                  setCompanyForm({ ...companyForm, address: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.settings.companyPostalCodeLabel}
                </label>
                <input
                  type="text"
                  value={companyForm.postalCode}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, postalCode: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.settings.companyCityLabel}
                </label>
                <input
                  type="text"
                  value={companyForm.city}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, city: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.settings.companyProvinceLabel}
                </label>
                <input
                  type="text"
                  value={companyForm.province}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, province: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.settings.companyCountryLabel}
                </label>
                <input
                  type="text"
                  value={companyForm.country}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, country: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.settings.companyQuoteSeriesLabel}
                </label>
                <input
                  type="text"
                  required
                  value={companyForm.quoteSeries}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, quoteSeries: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  {t.settings.companyInvoiceSeriesLabel}
                </label>
                <input
                  type="text"
                  required
                  value={companyForm.invoiceSeries}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, invoiceSeries: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                {t.settings.companyLegalInfoLabel}
              </label>
              <textarea
                rows={2}
                value={companyForm.legalInfo}
                onChange={(e) =>
                  setCompanyForm({ ...companyForm, legalInfo: e.target.value })
                }
                placeholder={t.settings.companyLegalInfoPlaceholder}
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-4">
              {!removeCompanyLogo && companyLogoPreview ? (
                <img
                  src={companyLogoPreview}
                  alt="Company logo"
                  className="h-12 w-auto max-w-[160px] object-contain rounded border border-zinc-300 dark:border-zinc-700 p-1 bg-white dark:bg-zinc-900"
                />
              ) : (
                <div className="h-12 w-12 rounded-lg bg-blue-600/15 text-blue-600 flex items-center justify-center">
                  <Building className="w-6 h-6" />
                </div>
              )}

              <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-200/80 hover:bg-zinc-300/80 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-xs font-medium">
                <Upload className="w-3.5 h-3.5" />
                <span>{t.settings.companyLogoLabel}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setCompanyLogoFile(f);
                    setRemoveCompanyLogo(false);
                    setCompanyLogoPreview(URL.createObjectURL(f));
                  }}
                  className="hidden"
                />
              </label>

              {!removeCompanyLogo && companyLogoPreview && (
                <button
                  type="button"
                  onClick={() => {
                    setCompanyLogoFile(null);
                    setCompanyLogoPreview(null);
                    setRemoveCompanyLogo(true);
                  }}
                  className="p-1.5 rounded text-zinc-500 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}

              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer ml-auto">
                <input
                  type="checkbox"
                  checked={companyForm.isDefault}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, isDefault: e.target.checked })
                  }
                  className="h-4 w-4 rounded"
                />
                <span>{t.settings.companyIsDefaultLabel}</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setCompanyEditorMode('list')}
                className="px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium"
              >
                {t.clients.cancelBtn}
              </button>
              <button
                type="submit"
                disabled={savingCompany}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white"
              >
                {savingCompany ? t.settings.savingBtn : t.settings.saveCompanyBtn}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-2.5">
            {companies.map((c) => (
              <div
                key={c.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-50/70 dark:bg-zinc-950/50 border border-zinc-200 dark:border-zinc-800"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {c.logoUrl ? (
                    <img
                      src={c.logoUrl}
                      alt={c.name}
                      className="h-10 w-auto max-w-[100px] object-contain rounded bg-white dark:bg-zinc-900 p-1 border border-zinc-200 dark:border-zinc-800 shrink-0"
                    />
                  ) : (
                    <div className="h-10 w-10 rounded-lg bg-blue-600/15 text-blue-600 flex items-center justify-center shrink-0">
                      <Building className="w-5 h-5" />
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-zinc-900 dark:text-zinc-100 truncate">
                        {c.name}
                      </span>
                      {c.taxId && (
                        <span className="px-2 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-800 font-mono text-xs">
                          {c.taxId}
                        </span>
                      )}
                      {c.isDefault && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                          {t.settings.defaultBadge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500 mt-0.5 font-mono">
                      Series: {c.quoteSeries} / {c.invoiceSeries}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditCompany(c)}
                    className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  {companies.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCompany(c.id)}
                      className="p-2 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:text-zinc-400 dark:hover:text-red-400 dark:hover:bg-red-950/50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Catálogo: Tipos de Contacto */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 sm:p-6 shadow-xs space-y-5">
        <div>
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {t.settings.contactTypesTitle}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            {t.settings.contactTypesSubtitle}
          </p>
        </div>

        <form onSubmit={handleAddContactType} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            required
            value={newContactTypeName}
            onChange={(e) => setNewContactTypeName(e.target.value)}
            placeholder={t.settings.contactTypeNamePlaceholder}
            className="flex-1 px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium text-white whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t.settings.addContactTypeBtn}</span>
          </button>
        </form>

        {contactTypeError && (
          <p className="text-sm text-red-600 dark:text-red-400">{contactTypeError}</p>
        )}

        <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
          {contactTypes.map((ct, idx) => (
            <div
              key={ct.id}
              className="flex items-center justify-between gap-2.5 p-3 bg-zinc-50/50 dark:bg-zinc-950/40"
            >
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <input
                  type="text"
                  value={ct.name}
                  onChange={(e) =>
                    setContactTypes((prev) =>
                      prev.map((item) =>
                        item.id === ct.id ? { ...item, name: e.target.value } : item
                      )
                    )
                  }
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm"
                />
                {ct.isDefault && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 shrink-0">
                    {t.settings.defaultBadge}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => handleReorderContactTypes(idx, idx - 1)}
                  title={t.settings.moveUpTitle}
                  className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60 disabled:opacity-30 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={idx === contactTypes.length - 1}
                  onClick={() => handleReorderContactTypes(idx, idx + 1)}
                  title={t.settings.moveDownTitle}
                  className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60 disabled:opacity-30 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveContactTypeName(ct)}
                  title={t.settings.saveTypeTitle}
                  className="p-2 rounded-lg text-zinc-600 hover:text-emerald-600 hover:bg-emerald-50 dark:text-zinc-400 dark:hover:text-emerald-400 dark:hover:bg-emerald-950/50"
                >
                  {contactTypeSavedId === ct.id ? (
                    <Check className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                </button>
                {!ct.isDefault && (
                  <button
                    type="button"
                    onClick={() => handleDeleteContactType(ct.id)}
                    title={t.settings.deleteTypeTitle}
                    className="p-2 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:text-zinc-400 dark:hover:text-red-400 dark:hover:bg-red-950/50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Catálogo: Tipos de Dirección */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 sm:p-6 shadow-xs space-y-5">
        <div>
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {t.settings.addressTypesTitle}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            {t.settings.addressTypesSubtitle}
          </p>
        </div>

        <form onSubmit={handleAddAddressType} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            required
            value={newAddressTypeName}
            onChange={(e) => setNewAddressTypeName(e.target.value)}
            placeholder={t.settings.addressTypeNamePlaceholder}
            className="flex-1 px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium text-white whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t.settings.addContactTypeBtn}</span>
          </button>
        </form>

        {addressTypeError && (
          <p className="text-sm text-red-600 dark:text-red-400">{addressTypeError}</p>
        )}

        <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
          {addressTypes.map((at, idx) => (
            <div
              key={at.id}
              className="flex items-center justify-between gap-2.5 p-3 bg-zinc-50/50 dark:bg-zinc-950/40"
            >
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <input
                  type="text"
                  value={at.name}
                  onChange={(e) =>
                    setAddressTypes((prev) =>
                      prev.map((item) =>
                        item.id === at.id ? { ...item, name: e.target.value } : item
                      )
                    )
                  }
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm"
                />
                {at.isProtected && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 shrink-0">
                    <Lock className="w-3 h-3" />
                    {t.settings.protectedBadge}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => handleReorderAddressTypes(idx, idx - 1)}
                  title={t.settings.moveUpTitle}
                  className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60 disabled:opacity-30 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={idx === addressTypes.length - 1}
                  onClick={() => handleReorderAddressTypes(idx, idx + 1)}
                  title={t.settings.moveDownTitle}
                  className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60 disabled:opacity-30 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveAddressTypeName(at)}
                  title={t.settings.saveTypeTitle}
                  className="p-2 rounded-lg text-zinc-600 hover:text-emerald-600 hover:bg-emerald-50 dark:text-zinc-400 dark:hover:text-emerald-400 dark:hover:bg-emerald-950/50"
                >
                  {addressTypeSavedId === at.id ? (
                    <Check className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                </button>
                {!at.isProtected && (
                  <button
                    type="button"
                    onClick={() => handleDeleteAddressType(at.id)}
                    title={t.settings.deleteTypeTitle}
                    className="p-2 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:text-zinc-400 dark:hover:text-red-400 dark:hover:bg-red-950/50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
