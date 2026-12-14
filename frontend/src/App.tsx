import { useState } from 'react';
import { BrandingProvider, useBranding } from './context/BrandingContext';
import { Layout, type TabId } from './components/Layout';
import { ClientsPage } from './pages/ClientsPage';
import { SettingsPage } from './pages/SettingsPage';

function AppContent() {
  const [activeTab, setActiveTab] = useState<TabId>('clients');
  const { t } = useBranding();

  return (
    <Layout activeTab={activeTab} onSelectTab={setActiveTab}>
      {activeTab === 'clients' && <ClientsPage />}

      {activeTab === 'invoices' && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 shadow-xs">
          <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
            {t.invoices.title}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            {t.invoices.subtitle}
          </p>
        </div>
      )}

      {activeTab === 'settings' && <SettingsPage />}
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
