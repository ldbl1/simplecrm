import { useEffect, useState } from 'react';
import { BrandingProvider } from './context/BrandingContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout, type TabId } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { ClientsPage } from './pages/ClientsPage';
import { ClientEditPage } from './pages/ClientEditPage';
import { ClientContactsPage } from './pages/ClientContactsPage';
import { ClientAddressesPage } from './pages/ClientAddressesPage';
import { ProductsPage } from './pages/ProductsPage';
import { QuotesPage } from './pages/QuotesPage';
import { QuoteDetailPage } from './pages/QuoteDetailPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { InvoiceDetailPage } from './pages/InvoiceDetailPage';
import { DocumentEditorPage } from './pages/DocumentEditorPage';
import { UsersRolesPage } from './pages/UsersRolesPage';
import { SettingsPage } from './pages/SettingsPage';

type RouteMatch =
  | { tab: 'clients'; view: 'list' }
  | { tab: 'clients'; view: 'create' }
  | { tab: 'clients'; view: 'edit'; clientId: string }
  | { tab: 'clients'; view: 'contacts'; clientId: string }
  | { tab: 'clients'; view: 'addresses'; clientId: string }
  | { tab: 'products' }
  | { tab: 'quotes'; view: 'list' }
  | { tab: 'quotes'; view: 'create' }
  | { tab: 'quotes'; view: 'detail'; quoteId: string }
  | { tab: 'quotes'; view: 'edit'; quoteId: string }
  | { tab: 'invoices'; view: 'list' }
  | { tab: 'invoices'; view: 'create' }
  | { tab: 'invoices'; view: 'detail'; invoiceId: string }
  | { tab: 'users' }
  | { tab: 'settings' };

function parsePathname(pathname: string): RouteMatch {
  const clean = pathname.replace(/\/+$/, '') || '/clients';

  if (clean === '/settings') return { tab: 'settings' };
  if (clean === '/users') return { tab: 'users' };
  if (clean === '/products') return { tab: 'products' };

  if (clean === '/quotes') return { tab: 'quotes', view: 'list' };
  if (clean === '/quotes/new') return { tab: 'quotes', view: 'create' };
  const quoteEditMatch = clean.match(/^\/quotes\/([^/]+)\/edit$/);
  if (quoteEditMatch) {
    return { tab: 'quotes', view: 'edit', quoteId: quoteEditMatch[1] };
  }
  const quoteDetailMatch = clean.match(/^\/quotes\/([^/]+)$/);
  if (quoteDetailMatch) {
    return { tab: 'quotes', view: 'detail', quoteId: quoteDetailMatch[1] };
  }

  if (clean === '/invoices') return { tab: 'invoices', view: 'list' };
  if (clean === '/invoices/new') return { tab: 'invoices', view: 'create' };
  const invoiceDetailMatch = clean.match(/^\/invoices\/([^/]+)$/);
  if (invoiceDetailMatch) {
    return { tab: 'invoices', view: 'detail', invoiceId: invoiceDetailMatch[1] };
  }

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

function AuthenticatedApp() {
  const { user, loading } = useAuth();
  const [pathname, setPathname] = useState<string>(
    () => window.location.pathname || '/clients'
  );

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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-500">
        Cargando...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const navigate = (to: string) => {
    if (to === window.location.pathname) return;
    window.history.pushState(null, '', to);
    setPathname(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTab = (tab: TabId) => {
    if (tab === 'clients') navigate('/clients');
    else if (tab === 'products') navigate('/products');
    else if (tab === 'quotes') navigate('/quotes');
    else if (tab === 'invoices') navigate('/invoices');
    else if (tab === 'users') navigate('/users');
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

      {route.tab === 'products' && <ProductsPage />}

      {route.tab === 'quotes' && route.view === 'list' && (
        <QuotesPage onNavigate={navigate} />
      )}
      {route.tab === 'quotes' && route.view === 'create' && (
        <DocumentEditorPage mode="quote-create" onNavigate={navigate} />
      )}
      {route.tab === 'quotes' && route.view === 'edit' && (
        <DocumentEditorPage
          mode="quote-edit"
          quoteId={route.quoteId}
          onNavigate={navigate}
        />
      )}
      {route.tab === 'quotes' && route.view === 'detail' && (
        <QuoteDetailPage quoteId={route.quoteId} onNavigate={navigate} />
      )}

      {route.tab === 'invoices' && route.view === 'list' && (
        <InvoicesPage onNavigate={navigate} />
      )}
      {route.tab === 'invoices' && route.view === 'create' && (
        <DocumentEditorPage mode="invoice-create" onNavigate={navigate} />
      )}
      {route.tab === 'invoices' && route.view === 'detail' && (
        <InvoiceDetailPage invoiceId={route.invoiceId} onNavigate={navigate} />
      )}

      {route.tab === 'users' && <UsersRolesPage />}

      {route.tab === 'settings' && <SettingsPage />}
    </Layout>
  );
}

export function App() {
  return (
    <BrandingProvider>
      <AuthProvider>
        <AuthenticatedApp />
      </AuthProvider>
    </BrandingProvider>
  );
}

export default App;
