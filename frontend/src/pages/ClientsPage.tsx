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
  Building2,
} from 'lucide-react';
import { useBranding } from '../context/BrandingContext';
import {
  formatPhoneDisplay,
  buildTelHref,
  buildMapsHref,
  buildMailtoHref,
  formatFullAddress,
} from '../constants/phonePrefixes';
import { getThemedSwal } from '../utils/swal';
import { AuditInfo } from '../components/AuditInfo';
import { useAuth } from '../context/AuthContext';
import { downloadCsv } from '../utils/csv';
import { Download } from 'lucide-react';
import type { ClientItem } from '../types/crm';

interface ClientsPageProps {
  onNavigate: (path: string) => void;
}

export const ClientsPage: React.FC<ClientsPageProps> = ({ onNavigate }) => {
  const { t } = useBranding();
  const { can } = useAuth();

  const [clients, setClients] = useState<ClientItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const fetchClients = async (query = '') => {
    setLoading(true);
    try {
      const params = query.trim() ? `?search=${encodeURIComponent(query.trim())}` : '';
      const res = await fetch(`/api/clients${params}`);
      if (res.ok) {
        const data: ClientItem[] = await res.json();
        setClients(data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchClients(search);
    }, 200);
    return () => clearTimeout(timer);
  }, [search]);

  const handleDeleteClient = async (client: ClientItem) => {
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
    setBannerError(null);

    try {
      const res = await fetch(`/api/clients/${client.id}`, { method: 'DELETE' });
      if (!res.ok) {
        setBannerError(t.clients.deleteError);
        return;
      }
      setClients((prev) => prev.filter((item) => item.id !== client.id));
    } catch {
      setBannerError(t.clients.deleteError);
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

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {can('clients', 'exportCsv') && (
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  'clientes',
                  ['Nombre', 'NIF/CIF', 'Email', 'Prefijo', 'Teléfono', 'Notas'],
                  clients.map((c) => [
                    c.name,
                    c.taxId || '',
                    c.email || '',
                    c.phonePrefix,
                    c.phone || '',
                    c.notes || '',
                  ])
                )
              }
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <Download className="w-4 h-4" />
              <span>Exportar CSV</span>
            </button>
          )}
          {can('clients', 'edit') && (
        <button
          onClick={() => onNavigate('/clients/new')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium text-white transition-colors w-full sm:w-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t.clients.newClient}</span>
        </button>
          )}
        </div>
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
                    <button
                      type="button"
                      onClick={() => onNavigate(`/clients/${client.id}/edit`)}
                      className="min-w-0 text-left group"
                    >
                      <h3 className="font-semibold text-base text-zinc-900 dark:text-zinc-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate">
                        {client.name}
                      </h3>
                      {client.taxId && (
                        <span className="inline-block mt-1 px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-mono text-xs">
                          {client.taxId}
                        </span>
                      )}
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => onNavigate(`/clients/${client.id}/edit`)}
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

                  <div className="pt-2.5 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Contact className="w-3.5 h-3.5" />
                        <span>
                          {t.clients.manageContactsAction}: {client.contacts?.length ?? 0}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5" />
                        <span>
                          {t.clients.manageAddressesAction}: {client.addresses?.length ?? 0}
                        </span>
                      </span>
                    </div>

                    <span>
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
                          <button
                            type="button"
                            onClick={() => onNavigate(`/clients/${client.id}/edit`)}
                            className="font-medium text-zinc-900 dark:text-zinc-100 hover:text-blue-600 dark:hover:text-blue-400 text-left transition-colors"
                          >
                            {client.name}
                          </button>
                          <AuditInfo record={client} compact />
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
                                <span className="truncate max-w-[260px] xl:max-w-md group-hover:underline">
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
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                            <Contact className="w-3.5 h-3.5" />
                            <span>{client.contacts?.length ?? 0}</span>
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-center">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                            <Building2 className="w-3.5 h-3.5" />
                            <span>{client.addresses?.length ?? 0}</span>
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-center">
                          <span className="inline-flex items-center justify-center min-w-6 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                            {client._count?.invoices ?? 0}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => onNavigate(`/clients/${client.id}/edit`)}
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
    </div>
  );
};
