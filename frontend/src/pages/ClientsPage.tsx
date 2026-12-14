import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Mail,
  Phone,
  MapPin,
  Users,
  Contact,
  ExternalLink,
  ArrowUp,
  ArrowDown,
  Building2,
} from 'lucide-react';
import { useBranding } from '../context/BrandingContext';
import {
  PHONE_PREFIXES,
  formatPhoneDisplay,
  buildTelHref,
  buildMapsHref,
  buildMailtoHref,
  formatFullAddress,
} from '../constants/phonePrefixes';
import { AddressVerifier } from '../components/AddressVerifier';
import type { ContactTypeItem, AddressTypeItem } from './SettingsPage';

export interface ClientContactItem {
  id: string;
  clientId: string;
  contactTypeId: string;
  contactType: ContactTypeItem;
  name: string;
  email: string | null;
  phonePrefix: string;
  phone: string | null;
  weight: number;
  notes: string | null;
}

export interface ClientAddressItem {
  id: string;
  clientId: string;
  addressTypeId: string;
  addressType: AddressTypeItem;
  label: string | null;
  street: string;
  postalCode: string | null;
  city: string | null;
  province: string | null;
  country: string;
  weight: number;
  notes: string | null;
}

export interface ClientItem {
  id: string;
  name: string;
  taxId: string | null;
  email: string | null;
  phonePrefix: string;
  phone: string | null;
  notes: string | null;
  createdAt: string;
  contacts: ClientContactItem[];
  addresses: ClientAddressItem[];
  _count?: {
    invoices: number;
    contacts: number;
    addresses: number;
  };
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

const emptyClientForm: ClientFormState = {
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

interface ContactFormState {
  contactTypeId: string;
  name: string;
  email: string;
  phonePrefix: string;
  phone: string;
  notes: string;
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

export const ClientsPage: React.FC = () => {
  const { t } = useBranding();

  const [clients, setClients] = useState<ClientItem[]>([]);
  const [contactTypes, setContactTypes] = useState<ContactTypeItem[]>([]);
  const [addressTypes, setAddressTypes] = useState<AddressTypeItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [bannerError, setBannerError] = useState<string | null>(null);

  // Modal Cliente
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientItem | null>(null);
  const [clientForm, setClientForm] = useState<ClientFormState>(emptyClientForm);
  const [submittingClient, setSubmittingClient] = useState(false);
  const [clientFormError, setClientFormError] = useState<string | null>(null);

  // Modal Contactos del Cliente
  const [activeContactsClient, setActiveContactsClient] = useState<ClientItem | null>(null);
  const [editingContact, setEditingContact] = useState<ClientContactItem | null>(null);
  const [showContactForm, setShowContactForm] = useState(false);
  const [contactForm, setContactForm] = useState<ContactFormState>({
    contactTypeId: '',
    name: '',
    email: '',
    phonePrefix: '+34',
    phone: '',
    notes: '',
  });
  const [savingContact, setSavingContact] = useState(false);

  // Modal Direcciones del Cliente
  const [activeAddressesClient, setActiveAddressesClient] = useState<ClientItem | null>(null);
  const [editingAddress, setEditingAddress] = useState<ClientAddressItem | null>(null);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addressForm, setAddressForm] = useState<AddressFormState>({
    addressTypeId: '',
    label: '',
    street: '',
    postalCode: '',
    city: '',
    province: '',
    country: 'España',
    notes: '',
  });
  const [savingAddress, setSavingAddress] = useState(false);

  const fetchClients = async (query = '') => {
    setLoading(true);
    try {
      const params = query.trim() ? `?search=${encodeURIComponent(query.trim())}` : '';
      const res = await fetch(`/api/clients${params}`);
      if (res.ok) {
        const data: ClientItem[] = await res.json();
        setClients(data);
        if (activeContactsClient) {
          const refreshed = data.find((c) => c.id === activeContactsClient.id);
          if (refreshed) setActiveContactsClient(refreshed);
        }
        if (activeAddressesClient) {
          const refreshed = data.find((c) => c.id === activeAddressesClient.id);
          if (refreshed) setActiveAddressesClient(refreshed);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchCatalogs = async () => {
    const [ctRes, atRes] = await Promise.all([
      fetch('/api/contact-types'),
      fetch('/api/address-types'),
    ]);
    if (ctRes.ok) setContactTypes(await ctRes.json());
    if (atRes.ok) setAddressTypes(await atRes.json());
  };

  useEffect(() => {
    fetchCatalogs();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchClients(search);
    }, 200);
    return () => clearTimeout(timer);
  }, [search]);

  // --- Handlers Cliente ---
  const openCreateClientModal = () => {
    setEditingClient(null);
    setClientForm(emptyClientForm);
    setClientFormError(null);
    setClientModalOpen(true);
  };

  const openEditClientModal = (client: ClientItem) => {
    setEditingClient(client);
    setClientForm({
      name: client.name,
      taxId: client.taxId || '',
      email: client.email || '',
      phonePrefix: client.phonePrefix || '+34',
      phone: client.phone || '',
      street: '',
      postalCode: '',
      city: '',
      province: '',
      country: 'España',
      notes: client.notes || '',
    });
    setClientFormError(null);
    setClientModalOpen(true);
  };

  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingClient(true);
    setClientFormError(null);

    try {
      const url = editingClient ? `/api/clients/${editingClient.id}` : '/api/clients';
      const method = editingClient ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(clientForm),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setClientFormError(err.error || t.clients.saveError);
        return;
      }

      setClientModalOpen(false);
      setEditingClient(null);
      await fetchClients(search);
    } catch {
      setClientFormError(t.clients.saveError);
    } finally {
      setSubmittingClient(false);
    }
  };

  const handleDeleteClient = async (client: ClientItem) => {
    if (!window.confirm(t.clients.deleteConfirm)) return;
    setBannerError(null);

    try {
      const res = await fetch(`/api/clients/${client.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        if (err.code === 'CLIENT_HAS_INVOICES') {
          setBannerError(t.clients.deleteHasInvoices);
        } else {
          setBannerError(t.clients.deleteError);
        }
        return;
      }
      setClients((prev) => prev.filter((item) => item.id !== client.id));
    } catch {
      setBannerError(t.clients.deleteError);
    }
  };

  // Helper genérico para mover en lista visual
  const moveInArray = <T,>(list: T[], fromIndex: number, toIndex: number): T[] => {
    if (toIndex < 0 || toIndex >= list.length || fromIndex === toIndex) return list;
    const copy = [...list];
    const [moved] = copy.splice(fromIndex, 1);
    copy.splice(toIndex, 0, moved);
    return copy;
  };

  // --- Handlers Contactos por Cliente ---
  const openContactsModal = (client: ClientItem) => {
    setActiveContactsClient(client);
    setShowContactForm(false);
    setEditingContact(null);
  };

  const openNewContactForm = () => {
    setEditingContact(null);
    setContactForm({
      contactTypeId: contactTypes[0]?.id || '',
      name: '',
      email: '',
      phonePrefix: '+34',
      phone: '',
      notes: '',
    });
    setShowContactForm(true);
  };

  const openEditContactForm = (contact: ClientContactItem) => {
    setEditingContact(contact);
    setContactForm({
      contactTypeId: contact.contactTypeId,
      name: contact.name,
      email: contact.email || '',
      phonePrefix: contact.phonePrefix || '+34',
      phone: contact.phone || '',
      notes: contact.notes || '',
    });
    setShowContactForm(true);
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeContactsClient) return;
    setSavingContact(true);

    try {
      const url = editingContact
        ? `/api/clients/${activeContactsClient.id}/contacts/${editingContact.id}`
        : `/api/clients/${activeContactsClient.id}/contacts`;
      const method = editingContact ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contactForm),
      });

      if (res.ok) {
        setShowContactForm(false);
        setEditingContact(null);
        await fetchClients(search);
      }
    } finally {
      setSavingContact(false);
    }
  };

  const handleReorderClientContacts = async (fromIndex: number, toIndex: number) => {
    if (!activeContactsClient) return;
    const reordered = moveInArray(activeContactsClient.contacts, fromIndex, toIndex);
    setActiveContactsClient({ ...activeContactsClient, contacts: reordered });

    const res = await fetch(
      `/api/clients/${activeContactsClient.id}/contacts/reorder`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds: reordered.map((c) => c.id) }),
      }
    );
    if (res.ok) {
      await fetchClients(search);
    }
  };

  const handleDeleteContact = async (contactId: string) => {
    if (!activeContactsClient) return;
    if (!window.confirm(t.clients.deleteContactConfirm)) return;

    const res = await fetch(
      `/api/clients/${activeContactsClient.id}/contacts/${contactId}`,
      { method: 'DELETE' }
    );
    if (res.ok) {
      await fetchClients(search);
    }
  };

  // --- Handlers Direcciones por Cliente ---
  const openAddressesModal = (client: ClientItem) => {
    setActiveAddressesClient(client);
    setShowAddressForm(false);
    setEditingAddress(null);
  };

  const openNewAddressForm = () => {
    setEditingAddress(null);
    setAddressForm({
      addressTypeId: addressTypes[0]?.id || '',
      label: '',
      street: '',
      postalCode: '',
      city: '',
      province: '',
      country: 'España',
      notes: '',
    });
    setShowAddressForm(true);
  };

  const openEditAddressForm = (address: ClientAddressItem) => {
    setEditingAddress(address);
    setAddressForm({
      addressTypeId: address.addressTypeId,
      label: address.label || '',
      street: address.street,
      postalCode: address.postalCode || '',
      city: address.city || '',
      province: address.province || '',
      country: address.country || 'España',
      notes: address.notes || '',
    });
    setShowAddressForm(true);
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAddressesClient) return;
    setSavingAddress(true);

    try {
      const url = editingAddress
        ? `/api/clients/${activeAddressesClient.id}/addresses/${editingAddress.id}`
        : `/api/clients/${activeAddressesClient.id}/addresses`;
      const method = editingAddress ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(addressForm),
      });

      if (res.ok) {
        setShowAddressForm(false);
        setEditingAddress(null);
        await fetchClients(search);
      }
    } finally {
      setSavingAddress(false);
    }
  };

  const handleReorderClientAddresses = async (fromIndex: number, toIndex: number) => {
    if (!activeAddressesClient) return;
    const reordered = moveInArray(activeAddressesClient.addresses, fromIndex, toIndex);
    setActiveAddressesClient({ ...activeAddressesClient, addresses: reordered });

    const res = await fetch(
      `/api/clients/${activeAddressesClient.id}/addresses/reorder`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds: reordered.map((a) => a.id) }),
      }
    );
    if (res.ok) {
      await fetchClients(search);
    }
  };

  const handleDeleteAddress = async (addressId: string) => {
    if (!activeAddressesClient) return;
    if (!window.confirm(t.clients.deleteAddressConfirm)) return;

    const res = await fetch(
      `/api/clients/${activeAddressesClient.id}/addresses/${addressId}`,
      { method: 'DELETE' }
    );
    if (res.ok) {
      await fetchClients(search);
    }
  };

  const getPrimaryContactDisplay = (client: ClientItem) => {
    const topContact = client.contacts?.[0];
    if (topContact) {
      return {
        label: topContact.name !== client.name ? topContact.name : null,
        typeName: topContact.contactType?.name,
        email: topContact.email || client.email,
        phonePrefix: topContact.phone ? topContact.phonePrefix : client.phonePrefix,
        phone: topContact.phone || client.phone,
      };
    }
    return {
      label: null,
      typeName: null,
      email: client.email,
      phonePrefix: client.phonePrefix,
      phone: client.phone,
    };
  };

  const getPrimaryAddressDisplay = (client: ClientItem) => {
    const topAddress = client.addresses?.[0];
    if (!topAddress) return null;
    return {
      typeName: topAddress.addressType?.name,
      fullText: formatFullAddress(topAddress),
      extraCount: Math.max(0, (client.addresses?.length ?? 0) - 1),
    };
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
            {t.clients.title}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">
            {t.clients.subtitle}
          </p>
        </div>

        <button
          onClick={openCreateClientModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium text-white transition-colors w-full sm:w-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t.clients.newClient}</span>
        </button>
      </div>

      {/* Buscador */}
      <div className="relative w-full sm:max-w-md">
        <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.clients.searchPlaceholder}
          className="w-full pl-10 pr-4 py-2.5 sm:py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500"
        />
      </div>

      {bannerError && (
        <div className="flex items-center justify-between px-4 py-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
          <span>{bannerError}</span>
          <button onClick={() => setBannerError(null)} className="p-1 hover:opacity-75">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Listado */}
      {loading ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
          {t.clients.loading}
        </div>
      ) : clients.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-10 sm:p-12 text-center">
          <div className="w-11 h-11 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mx-auto text-zinc-500 dark:text-zinc-400 mb-3">
            <Users className="w-5 h-5" />
          </div>
          <h3 className="text-base font-medium text-zinc-900 dark:text-zinc-100">
            {search ? t.clients.emptySearch : t.clients.emptyTitle}
          </h3>
          {!search && (
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              {t.clients.emptySubtitle}
            </p>
          )}
        </div>
      ) : (
        <>
          {/* VISTA MÓVIL (< md) */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {clients.map((client) => {
              const primary = getPrimaryContactDisplay(client);
              const primaryAddr = getPrimaryAddressDisplay(client);
              const fullPhone = formatPhoneDisplay(primary.phonePrefix, primary.phone);

              return (
                <div
                  key={client.id}
                  className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-base text-zinc-900 dark:text-zinc-100 truncate">
                        {client.name}
                      </h3>
                      {client.taxId && (
                        <span className="inline-block mt-1 px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-mono text-xs">
                          {client.taxId}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => openEditClientModal(client)}
                        title={t.clients.editAction}
                        className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteClient(client)}
                        title={t.clients.deleteAction}
                        className="p-2 rounded-lg text-zinc-500 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Dirección principal con Google Maps en nueva pestaña */}
                  {primaryAddr && (
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-xs">
                        {primaryAddr.typeName && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 font-medium">
                            {primaryAddr.typeName}
                          </span>
                        )}
                        {primaryAddr.extraCount > 0 && (
                          <span className="text-zinc-500 dark:text-zinc-400">
                            +{primaryAddr.extraCount}
                          </span>
                        )}
                      </div>
                      <a
                        href={buildMapsHref(primaryAddr.fullText)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={t.clients.openMapsTitle}
                        className="flex items-start gap-2 text-sm text-zinc-600 dark:text-zinc-300 hover:text-blue-600 dark:hover:text-blue-400"
                      >
                        <MapPin className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                        <span className="underline decoration-zinc-300 dark:decoration-zinc-700 underline-offset-2">
                          {primaryAddr.fullText}
                        </span>
                      </a>
                    </div>
                  )}

                  {/* Contacto principal con enlaces en nueva pestaña */}
                  <div className="space-y-2 text-sm">
                    {primary.typeName && (
                      <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 font-medium">
                          {primary.typeName}
                        </span>
                        {primary.label && <span>· {primary.label}</span>}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {fullPhone && (
                        <a
                          href={buildTelHref(primary.phonePrefix, primary.phone)}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={t.clients.callPhoneTitle}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900/60 text-xs font-medium"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>{fullPhone}</span>
                        </a>
                      )}

                      {primary.email && (
                        <a
                          href={buildMailtoHref(primary.email)}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={t.clients.sendMailTitle}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200/80 dark:border-blue-900/60 text-xs font-medium max-w-full"
                        >
                          <Mail className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{primary.email}</span>
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Accesos rápidos a Contactos y Direcciones */}
                  <div className="pt-2.5 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => openContactsModal(client)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline py-1"
                      >
                        <Contact className="w-3.5 h-3.5" />
                        <span>
                          {t.clients.manageContactsAction} ({client.contacts?.length ?? 0})
                        </span>
                      </button>

                      <button
                        onClick={() => openAddressesModal(client)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline py-1"
                      >
                        <Building2 className="w-3.5 h-3.5" />
                        <span>
                          {t.clients.manageAddressesAction} ({client.addresses?.length ?? 0})
                        </span>
                      </button>
                    </div>

                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                      {t.clients.colInvoices}: {client._count?.invoices ?? 0}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* VISTA ESCRITORIO (>= md) */}
          <div className="hidden md:block bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/40 text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    <th className="py-3 px-4">{t.clients.colName}</th>
                    <th className="py-3 px-4">{t.clients.colTaxId}</th>
                    <th className="py-3 px-4">{t.clients.colContact}</th>
                    <th className="py-3 px-4 text-center">{t.clients.colContactsCount}</th>
                    <th className="py-3 px-4 text-center">{t.clients.colAddressesCount}</th>
                    <th className="py-3 px-4 text-center">{t.clients.colInvoices}</th>
                    <th className="py-3 px-4 text-right">{t.clients.colActions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-sm">
                  {clients.map((client) => {
                    const primary = getPrimaryContactDisplay(client);
                    const primaryAddr = getPrimaryAddressDisplay(client);
                    const fullPhone = formatPhoneDisplay(
                      primary.phonePrefix,
                      primary.phone
                    );

                    return (
                      <tr
                        key={client.id}
                        className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors"
                      >
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-zinc-900 dark:text-zinc-100">
                            {client.name}
                          </div>
                          {primaryAddr && (
                            <div className="mt-1 flex items-center gap-1.5">
                              {primaryAddr.typeName && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 shrink-0">
                                  {primaryAddr.typeName}
                                </span>
                              )}
                              <a
                                href={buildMapsHref(primaryAddr.fullText)}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={t.clients.openMapsTitle}
                                className="inline-flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 group min-w-0"
                              >
                                <MapPin className="w-3 h-3 shrink-0 text-blue-600 dark:text-blue-400" />
                                <span className="truncate max-w-[230px] group-hover:underline">
                                  {primaryAddr.fullText}
                                </span>
                                <ExternalLink className="w-2.5 h-2.5 opacity-60 shrink-0" />
                              </a>
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          {client.taxId ? (
                            <span className="inline-flex px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-mono text-xs">
                              {client.taxId}
                            </span>
                          ) : (
                            <span className="text-zinc-400">—</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 space-y-1">
                          {primary.typeName && (
                            <div className="flex items-center gap-1.5">
                              <span className="px-1.5 py-0.5 rounded text-[11px] font-medium bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                                {primary.typeName}
                              </span>
                              {primary.label && (
                                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                                  {primary.label}
                                </span>
                              )}
                            </div>
                          )}

                          {primary.email && (
                            <div>
                              <a
                                href={buildMailtoHref(primary.email)}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={t.clients.sendMailTitle}
                                className="inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 hover:text-blue-600 dark:hover:text-blue-400 hover:underline"
                              >
                                <Mail className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                <span>{primary.email}</span>
                              </a>
                            </div>
                          )}

                          {fullPhone && (
                            <div>
                              <a
                                href={buildTelHref(primary.phonePrefix, primary.phone)}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={t.clients.callPhoneTitle}
                                className="inline-flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:underline"
                              >
                                <Phone className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                <span>{fullPhone}</span>
                              </a>
                            </div>
                          )}

                          {!primary.email && !fullPhone && (
                            <span className="text-zinc-400">—</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-center">
                          <button
                            onClick={() => openContactsModal(client)}
                            title={t.clients.manageContactsAction}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-zinc-100 hover:bg-blue-100 text-zinc-700 hover:text-blue-700 dark:bg-zinc-800 dark:hover:bg-blue-950 dark:text-zinc-300 dark:hover:text-blue-300 transition-colors"
                          >
                            <Contact className="w-3.5 h-3.5" />
                            <span>{client.contacts?.length ?? 0}</span>
                          </button>
                        </td>

                        <td className="py-3.5 px-4 text-center">
                          <button
                            onClick={() => openAddressesModal(client)}
                            title={t.clients.manageAddressesAction}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-zinc-100 hover:bg-amber-100 text-zinc-700 hover:text-amber-800 dark:bg-zinc-800 dark:hover:bg-amber-950 dark:text-zinc-300 dark:hover:text-amber-300 transition-colors"
                          >
                            <Building2 className="w-3.5 h-3.5" />
                            <span>{client.addresses?.length ?? 0}</span>
                          </button>
                        </td>

                        <td className="py-3.5 px-4 text-center">
                          <span className="inline-flex items-center justify-center min-w-6 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                            {client._count?.invoices ?? 0}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => openContactsModal(client)}
                              title={t.clients.manageContactsAction}
                              className="p-2 rounded-lg text-zinc-500 hover:text-blue-600 hover:bg-blue-50 dark:text-zinc-400 dark:hover:text-blue-400 dark:hover:bg-blue-950/50 transition-colors"
                            >
                              <Contact className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => openAddressesModal(client)}
                              title={t.clients.manageAddressesAction}
                              className="p-2 rounded-lg text-zinc-500 hover:text-amber-600 hover:bg-amber-50 dark:text-zinc-400 dark:hover:text-amber-400 dark:hover:bg-amber-950/50 transition-colors"
                            >
                              <Building2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => openEditClientModal(client)}
                              title={t.clients.editAction}
                              className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteClient(client)}
                              title={t.clients.deleteAction}
                              className="p-2 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:text-zinc-400 dark:hover:text-red-400 dark:hover:bg-red-950/50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* MODAL 1: Crear / Editar Cliente */}
      {clientModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 sticky top-0 bg-white dark:bg-zinc-900 z-10">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {editingClient ? t.clients.modalEditTitle : t.clients.modalNewTitle}
              </h2>
              <button
                onClick={() => setClientModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveClient} className="p-5 space-y-4">
              {!editingClient && (
                <p className="text-xs text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900/60 rounded-lg px-3 py-2">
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
                  value={clientForm.name}
                  onChange={(e) => setClientForm({ ...clientForm, name: e.target.value })}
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
                    value={clientForm.taxId}
                    onChange={(e) =>
                      setClientForm({ ...clientForm, taxId: e.target.value })
                    }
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
                    value={clientForm.email}
                    onChange={(e) =>
                      setClientForm({ ...clientForm, email: e.target.value })
                    }
                    placeholder={t.clients.fieldEmailPlaceholder}
                    className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  {t.clients.fieldPhone}
                </label>
                <div className="flex gap-2">
                  <select
                    aria-label={t.clients.fieldPrefix}
                    value={clientForm.phonePrefix}
                    onChange={(e) =>
                      setClientForm({ ...clientForm, phonePrefix: e.target.value })
                    }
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
                    value={clientForm.phone}
                    onChange={(e) =>
                      setClientForm({ ...clientForm, phone: e.target.value })
                    }
                    placeholder={t.clients.fieldPhonePlaceholder}
                    className="flex-1 min-w-0 px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Dirección inicial al dar de alta el cliente + Comprobador */}
              {!editingClient && (
                <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                    {t.clients.initialAddressSection}
                  </p>

                  <div>
                    <input
                      type="text"
                      value={clientForm.street}
                      onChange={(e) =>
                        setClientForm({ ...clientForm, street: e.target.value })
                      }
                      placeholder={t.clients.fieldStreetPlaceholder}
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={clientForm.postalCode}
                      onChange={(e) =>
                        setClientForm({ ...clientForm, postalCode: e.target.value })
                      }
                      placeholder={t.clients.fieldPostalCodePlaceholder}
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                    />
                    <input
                      type="text"
                      value={clientForm.city}
                      onChange={(e) =>
                        setClientForm({ ...clientForm, city: e.target.value })
                      }
                      placeholder={t.clients.fieldCityPlaceholder}
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={clientForm.province}
                      onChange={(e) =>
                        setClientForm({ ...clientForm, province: e.target.value })
                      }
                      placeholder={t.clients.fieldProvincePlaceholder}
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                    />
                    <input
                      type="text"
                      value={clientForm.country}
                      onChange={(e) =>
                        setClientForm({ ...clientForm, country: e.target.value })
                      }
                      placeholder={t.clients.fieldCountryPlaceholder}
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <AddressVerifier
                    query={formatFullAddress({
                      street: clientForm.street,
                      postalCode: clientForm.postalCode,
                      city: clientForm.city,
                      province: clientForm.province,
                      country: clientForm.country,
                    })}
                    onApplyNormalized={(fields) =>
                      setClientForm((prev) => ({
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
                  rows={2}
                  value={clientForm.notes}
                  onChange={(e) =>
                    setClientForm({ ...clientForm, notes: e.target.value })
                  }
                  placeholder={t.clients.fieldNotesPlaceholder}
                  className="w-full px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              {clientFormError && (
                <p className="text-sm text-red-600 dark:text-red-400">{clientFormError}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setClientModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  {t.clients.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={submittingClient}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-sm font-medium text-white transition-colors"
                >
                  {submittingClient ? t.clients.savingBtn : t.clients.saveBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Contactos del Cliente (orden visual sin enteros, recalcula 0..1000 alrededor) */}
      {activeContactsClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xl">
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 sticky top-0 bg-white dark:bg-zinc-900 z-10">
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {t.clients.contactsModalTitle} — {activeContactsClient.name}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {t.clients.contactsModalSubtitle}
                </p>
              </div>
              <button
                onClick={() => setActiveContactsClient(null)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {!showContactForm && (
                <div className="flex justify-end">
                  <button
                    onClick={openNewContactForm}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium text-white transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{t.clients.addContactBtn}</span>
                  </button>
                </div>
              )}

              {showContactForm && (
                <form
                  onSubmit={handleSaveContact}
                  className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-3.5"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {editingContact
                        ? t.clients.editContactTitle
                        : t.clients.newContactTitle}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowContactForm(false)}
                      className="text-zinc-400 hover:text-zinc-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t.clients.contactTypeLabel} *
                      </label>
                      <select
                        required
                        value={contactForm.contactTypeId}
                        onChange={(e) =>
                          setContactForm({ ...contactForm, contactTypeId: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                      >
                        {contactTypes.map((ct) => (
                          <option key={ct.id} value={ct.id}>
                            {ct.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t.clients.contactNameLabel} *
                      </label>
                      <input
                        type="text"
                        required
                        value={contactForm.name}
                        onChange={(e) =>
                          setContactForm({ ...contactForm, name: e.target.value })
                        }
                        placeholder={t.clients.contactNamePlaceholder}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t.clients.fieldEmail}
                      </label>
                      <input
                        type="email"
                        value={contactForm.email}
                        onChange={(e) =>
                          setContactForm({ ...contactForm, email: e.target.value })
                        }
                        placeholder={t.clients.fieldEmailPlaceholder}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t.clients.fieldPhone}
                      </label>
                      <div className="flex gap-2">
                        <select
                          value={contactForm.phonePrefix}
                          onChange={(e) =>
                            setContactForm({
                              ...contactForm,
                              phonePrefix: e.target.value,
                            })
                          }
                          className="w-28 shrink-0 px-2 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                        >
                          {PHONE_PREFIXES.map((p) => (
                            <option key={p.code} value={p.code}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="tel"
                          value={contactForm.phone}
                          onChange={(e) =>
                            setContactForm({ ...contactForm, phone: e.target.value })
                          }
                          placeholder={t.clients.fieldPhonePlaceholder}
                          className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      {t.clients.contactNotesLabel}
                    </label>
                    <input
                      type="text"
                      value={contactForm.notes}
                      onChange={(e) =>
                        setContactForm({ ...contactForm, notes: e.target.value })
                      }
                      placeholder={t.clients.contactNotesPlaceholder}
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowContactForm(false)}
                      className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      {t.clients.cancelBtn}
                    </button>
                    <button
                      type="submit"
                      disabled={savingContact}
                      className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white"
                    >
                      {savingContact ? t.clients.savingBtn : t.clients.saveContactBtn}
                    </button>
                  </div>
                </form>
              )}

              {activeContactsClient.contacts.length === 0 ? (
                <p className="text-sm text-center text-zinc-500 dark:text-zinc-400 py-6">
                  {t.clients.noContactsYet}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {activeContactsClient.contacts.map((contact, idx) => {
                    const phoneText = formatPhoneDisplay(
                      contact.phonePrefix,
                      contact.phone
                    );

                    return (
                      <div
                        key={contact.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              aria-label={t.settings.positionLabel}
                              value={idx}
                              onChange={(e) =>
                                handleReorderClientContacts(idx, Number(e.target.value))
                              }
                              className="px-2 py-0.5 rounded bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300"
                            >
                              {activeContactsClient.contacts.map((_, optIdx) => (
                                <option key={optIdx} value={optIdx}>
                                  {optIdx + 1}º
                                </option>
                              ))}
                            </select>

                            <span className="px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                              {contact.contactType.name}
                            </span>
                            <span className="font-medium text-sm text-zinc-900 dark:text-zinc-100">
                              {contact.name}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-xs">
                            {contact.email && (
                              <a
                                href={buildMailtoHref(contact.email)}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={t.clients.sendMailTitle}
                                className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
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
                                className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 hover:underline"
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
                            onClick={() => handleReorderClientContacts(idx, idx - 1)}
                            title={t.settings.moveUpTitle}
                            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 disabled:opacity-30 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            disabled={idx === activeContactsClient.contacts.length - 1}
                            onClick={() => handleReorderClientContacts(idx, idx + 1)}
                            title={t.settings.moveDownTitle}
                            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 disabled:opacity-30 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditContactForm(contact)}
                            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteContact(contact.id)}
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
          </div>
        </div>
      )}

      {/* MODAL 3: Direcciones del Cliente (Facturación, Entrega y personalizadas + Comprobador) */}
      {activeAddressesClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xl">
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 sticky top-0 bg-white dark:bg-zinc-900 z-10">
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {t.clients.addressesModalTitle} — {activeAddressesClient.name}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {t.clients.addressesModalSubtitle}
                </p>
              </div>
              <button
                onClick={() => setActiveAddressesClient(null)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {!showAddressForm && (
                <div className="flex justify-end">
                  <button
                    onClick={openNewAddressForm}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium text-white transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{t.clients.addAddressBtn}</span>
                  </button>
                </div>
              )}

              {showAddressForm && (
                <form
                  onSubmit={handleSaveAddress}
                  className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-3.5"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {editingAddress
                        ? t.clients.editAddressTitle
                        : t.clients.newAddressTitle}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowAddressForm(false)}
                      className="text-zinc-400 hover:text-zinc-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t.clients.addressTypeLabel} *
                      </label>
                      <select
                        required
                        value={addressForm.addressTypeId}
                        onChange={(e) =>
                          setAddressForm({ ...addressForm, addressTypeId: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                      >
                        {addressTypes.map((at) => (
                          <option key={at.id} value={at.id}>
                            {at.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t.clients.addressAliasLabel}
                      </label>
                      <input
                        type="text"
                        value={addressForm.label}
                        onChange={(e) =>
                          setAddressForm({ ...addressForm, label: e.target.value })
                        }
                        placeholder={t.clients.addressAliasPlaceholder}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      {t.clients.fieldStreet} *
                    </label>
                    <input
                      type="text"
                      required
                      value={addressForm.street}
                      onChange={(e) =>
                        setAddressForm({ ...addressForm, street: e.target.value })
                      }
                      placeholder={t.clients.fieldStreetPlaceholder}
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t.clients.fieldPostalCode}
                      </label>
                      <input
                        type="text"
                        value={addressForm.postalCode}
                        onChange={(e) =>
                          setAddressForm({ ...addressForm, postalCode: e.target.value })
                        }
                        placeholder={t.clients.fieldPostalCodePlaceholder}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t.clients.fieldCity}
                      </label>
                      <input
                        type="text"
                        value={addressForm.city}
                        onChange={(e) =>
                          setAddressForm({ ...addressForm, city: e.target.value })
                        }
                        placeholder={t.clients.fieldCityPlaceholder}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t.clients.fieldProvince}
                      </label>
                      <input
                        type="text"
                        value={addressForm.province}
                        onChange={(e) =>
                          setAddressForm({ ...addressForm, province: e.target.value })
                        }
                        placeholder={t.clients.fieldProvincePlaceholder}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                        {t.clients.fieldCountry}
                      </label>
                      <input
                        type="text"
                        value={addressForm.country}
                        onChange={(e) =>
                          setAddressForm({ ...addressForm, country: e.target.value })
                        }
                        placeholder={t.clients.fieldCountryPlaceholder}
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  {/* Comprobador en vivo de la dirección escrita */}
                  <AddressVerifier
                    query={formatFullAddress(addressForm)}
                    onApplyNormalized={(fields) =>
                      setAddressForm((prev) => ({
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
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      {t.clients.contactNotesLabel}
                    </label>
                    <input
                      type="text"
                      value={addressForm.notes}
                      onChange={(e) =>
                        setAddressForm({ ...addressForm, notes: e.target.value })
                      }
                      placeholder={t.clients.contactNotesPlaceholder}
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAddressForm(false)}
                      className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      {t.clients.cancelBtn}
                    </button>
                    <button
                      type="submit"
                      disabled={savingAddress}
                      className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white"
                    >
                      {savingAddress ? t.clients.savingBtn : t.clients.saveAddressBtn}
                    </button>
                  </div>
                </form>
              )}

              {activeAddressesClient.addresses.length === 0 ? (
                <p className="text-sm text-center text-zinc-500 dark:text-zinc-400 py-6">
                  {t.clients.noAddressesYet}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {activeAddressesClient.addresses.map((addr, idx) => {
                    const fullAddr = formatFullAddress(addr);

                    return (
                      <div
                        key={addr.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              aria-label={t.settings.positionLabel}
                              value={idx}
                              onChange={(e) =>
                                handleReorderClientAddresses(idx, Number(e.target.value))
                              }
                              className="px-2 py-0.5 rounded bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300"
                            >
                              {activeAddressesClient.addresses.map((_, optIdx) => (
                                <option key={optIdx} value={optIdx}>
                                  {optIdx + 1}º
                                </option>
                              ))}
                            </select>

                            <span className="px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                              {addr.addressType.name}
                            </span>

                            {addr.label && (
                              <span className="font-medium text-sm text-zinc-900 dark:text-zinc-100">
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
                            onClick={() => handleReorderClientAddresses(idx, idx - 1)}
                            title={t.settings.moveUpTitle}
                            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 disabled:opacity-30 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            disabled={idx === activeAddressesClient.addresses.length - 1}
                            onClick={() => handleReorderClientAddresses(idx, idx + 1)}
                            title={t.settings.moveDownTitle}
                            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 disabled:opacity-30 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditAddressForm(addr)}
                            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteAddress(addr.id)}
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
          </div>
        </div>
      )}
    </div>
  );
};
