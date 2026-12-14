import { useEffect, useState } from 'react';
import { BrandingProvider, useBranding } from './context/BrandingContext';
import { Layout, type TabId } from './components/Layout';
import { ClientsPage } from './pages/ClientsPage';
import { ClientEditPage } from './pages/ClientEditPage';
import { ClientContactsPage } from './pages/ClientContactsPage';
import { ClientAddressesPage } from './pages/ClientAddressesPage';
import { SettingsPage } from './pages/SettingsPage';

type RouteMatch =
  | { tab: 'clients'; view: 'list' }
  | { tab: 'clients'; view: 'create' }
  | { tab: 'clients'; view: 'edit'; clientId: string }
  | { tab: 'clients'; view: 'contacts'; clientId: string }
  | { tab: 'clients'; view: 'addresses'; clientId: string }
  | { tab: 'invoices' }
  | { tab: 'settings' };

function parsePathname(pathname: string): RouteMatch {
  const clean = pathname.replace(/\/+$/, '') || '/clients';

  if (clean === '/settings') return { tab: 'settings' };
  if (clean === '/invoices') return { tab: 'invoices' };
  if (clean === '/clients/new') return { tab: 'clients', view: 'create' };

  const contactsMatch = clean.match(/^\/clients\/([^/]+)\/contacts$/);
  if (contactsMatch) {
    return { tab: 'clients', view: 'contacts', clientId: contactsMatch[1] };
  }

  const addressesMatch = clean.match(/^\/clients\/([^/]+)\/addresses$/);
  if (addressesMatch) {
    return { tab: 'clients', view: 'addresses', clientId: addressesMatch[1] };
  }

  const editMatch = clean.match(/^\/clients\/([^/]+)(?:\/edit)?$/);
  if (editMatch && editMatch[1] !== 'new') {
    return { tab: 'clients', view: 'edit', clientId: editMatch[1] };
  }

  return { tab: 'clients', view: 'list' };
}

function AppContent() {
  const { t } = useBranding();
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/clients');

  useEffect(() => {
    if (window.location.pathname === '/') {
      window.history.replaceState(null, '', '/clients');
      setPathname('/clients');
    }

    const handlePopState = () => {
      setPathname(window.location.pathname || '/clients');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (to: string) => {
    if (to === window.location.pathname) return;
    window.history.pushState(null, '', to);
    setPathname(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTab = (tab: TabId) => {
    if (tab === 'clients') navigate('/clients');
    else if (tab === 'invoices') navigate('/invoices');
    else if (tab === 'settings') navigate('/settings');
  };

  const route = parsePathname(pathname);

  return (
    <Layout activeTab={route.tab} onSelectTab={handleSelectTab}>
      {route.tab === 'clients' && route.view === 'list' && (
        <ClientsPage onNavigate={navigate} />
      )}

      {route.tab === 'clients' && route.view === 'create' && (
        <ClientEditPage onNavigate={navigate} />
      )}

      {route.tab === 'clients' && route.view === 'edit' && (
        <ClientEditPage clientId={route.clientId} onNavigate={navigate} />
      )}

      {route.tab === 'clients' && route.view === 'contacts' && (
        <ClientContactsPage clientId={route.clientId} onNavigate={navigate} />
      )}

      {route.tab === 'clients' && route.view === 'addresses' && (
        <ClientAddressesPage clientId={route.clientId} onNavigate={navigate} />
      )}

      {route.tab === 'invoices' && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 shadow-xs">
          <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
            {t.invoices.title}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            {t.invoices.subtitle}
          </p>
        </div>
      )}

      {route.tab === 'settings' && <SettingsPage />}
    </Layout>
  );
}

export function App() {
  return (
    <BrandingProvider>
      <AppContent />
    </BrandingProvider>
  );
}

export default App;
