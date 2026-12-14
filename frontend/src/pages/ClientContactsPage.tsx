import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  Mail,
  Phone,
  ArrowUp,
  ArrowDown,
  Contact,
} from 'lucide-react';
import { useBranding } from '../context/BrandingContext';
import {
  PHONE_PREFIXES,
  formatPhoneDisplay,
  buildTelHref,
  buildMailtoHref,
} from '../constants/phonePrefixes';
import type {
  ClientItem,
  ClientContactItem,
  ContactTypeItem,
} from '../types/crm';

interface ClientContactsPageProps {
  clientId: string;
  onNavigate: (path: string) => void;
}

interface ContactFormState {
  contactTypeId: string;
  name: string;
  email: string;
  phonePrefix: string;
  phone: string;
  notes: string;
}

export const ClientContactsPage: React.FC<ClientContactsPageProps> = ({
  clientId,
  onNavigate,
}) => {
  const { fullWidth, t } = useBranding();

  const [client, setClient] = useState<ClientItem | null>(null);
  const [contactTypes, setContactTypes] = useState<ContactTypeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Vista activa dentro de la pantalla: listado o formulario dedicado (sin popups)
  const [formMode, setFormMode] = useState<'list' | 'create' | 'edit'>('list');
  const [editingContact, setEditingContact] = useState<ClientContactItem | null>(null);
  const [form, setForm] = useState<ContactFormState>({
    contactTypeId: '',
    name: '',
    email: '',
    phonePrefix: '+34',
    phone: '',
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [clientRes, typesRes] = await Promise.all([
        fetch(`/api/clients/${clientId}`),
        fetch('/api/contact-types'),
      ]);

      if (!clientRes.ok) {
        setNotFound(true);
        return;
      }

      setClient(await clientRes.json());
      if (typesRes.ok) {
        setContactTypes(await typesRes.json());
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
    setEditingContact(null);
    setForm({
      contactTypeId: contactTypes[0]?.id || '',
      name: '',
      email: '',
      phonePrefix: '+34',
      phone: '',
      notes: '',
    });
    setFormMode('create');
  };

  const openEditView = (contact: ClientContactItem) => {
    setEditingContact(contact);
    setForm({
      contactTypeId: contact.contactTypeId,
      name: contact.name,
      email: contact.email || '',
      phonePrefix: contact.phonePrefix || '+34',
      phone: contact.phone || '',
      notes: contact.notes || '',
    });
    setFormMode('edit');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const url = editingContact
        ? `/api/clients/${clientId}/contacts/${editingContact.id}`
        : `/api/clients/${clientId}/contacts`;
      const method = editingContact ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      if (res.ok) {
        setFormMode('list');
        setEditingContact(null);
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleReorder = async (fromIndex: number, toIndex: number) => {
    if (!client) return;
    const reordered = moveInArray(client.contacts, fromIndex, toIndex);
    setClient({ ...client, contacts: reordered });

    const res = await fetch(`/api/clients/${clientId}/contacts/reorder`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds: reordered.map((c) => c.id) }),
    });
    if (res.ok) {
      const updatedContacts: ClientContactItem[] = await res.json();
      setClient((prev) => (prev ? { ...prev, contacts: updatedContacts } : prev));
    }
  };

  const handleDelete = async (contactId: string) => {
    if (!window.confirm(t.clients.deleteContactConfirm)) return;
    const res = await fetch(`/api/clients/${clientId}/contacts/${contactId}`, {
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
            {t.clients.manageContactsAction}
          </span>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setFormMode('list')}
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            >
              {t.clients.manageContactsAction}
            </button>
            <span>/</span>
            <span className="font-medium text-zinc-900 dark:text-zinc-100">
              {formMode === 'edit'
                ? t.clients.editContactTitle
                : t.clients.newContactTitle}
            </span>
          </>
        )}
      </div>

      {/* Cabecera de pantalla */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
            {formMode === 'list'
              ? `${t.clients.contactsModalTitle} — ${client.name}`
              : formMode === 'edit'
                ? t.clients.editContactTitle
                : t.clients.newContactTitle}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            {t.clients.contactsModalSubtitle}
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
                <span>{t.clients.addContactBtn}</span>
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
                {t.clients.contactTypeLabel} *
              </label>
              <select
                required
                value={form.contactTypeId}
                onChange={(e) => setForm({ ...form, contactTypeId: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
              >
                {contactTypes.map((ct) => (
                  <option key={ct.id} value={ct.id}>
                    {ct.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t.clients.contactNameLabel} *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={t.clients.contactNamePlaceholder}
                className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

            <div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t.clients.fieldPhone}
              </label>
              <div className="flex gap-2">
                <select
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
          </div>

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
              {saving ? t.clients.savingBtn : t.clients.saveContactBtn}
            </button>
          </div>
        </form>
      ) : client.contacts.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-12 text-center">
          <div className="w-11 h-11 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mx-auto text-zinc-500 dark:text-zinc-400 mb-3">
            <Contact className="w-5 h-5" />
          </div>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {t.clients.noContactsYet}
          </p>
        </div>
      ) : (
        /* VISTA 2: Listado de contactos con flechas de prioridad */
        <div className="space-y-3">
          {client.contacts.map((contact, idx) => {
            const phoneText = formatPhoneDisplay(contact.phonePrefix, contact.phone);

            return (
              <div
                key={contact.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                      {contact.contactType.name}
                    </span>
                    <span className="font-semibold text-sm sm:text-base text-zinc-900 dark:text-zinc-100">
                      {contact.name}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
                    {contact.email && (
                      <a
                        href={buildMailtoHref(contact.email)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={t.clients.sendMailTitle}
                        className="inline-flex items-center gap-1.5 text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>{contact.email}</span>
                      </a>
                    )}

                    {phoneText && (
                      <a
                        href={buildTelHref(contact.phonePrefix, contact.phone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={t.clients.callPhoneTitle}
                        className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 hover:underline"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{phoneText}</span>
                      </a>
                    )}
                  </div>

                  {contact.notes && (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {contact.notes}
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
                    disabled={idx === client.contacts.length - 1}
                    onClick={() => handleReorder(idx, idx + 1)}
                    title={t.settings.moveDownTitle}
                    className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 disabled:opacity-30 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditView(contact)}
                    title={t.clients.editContactTitle}
                    className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(contact.id)}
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
