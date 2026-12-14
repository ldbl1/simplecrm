import React from 'react';
import { Users, FileText, Settings, Layers } from 'lucide-react';
import { useBranding } from '../context/BrandingContext';

export type TabId = 'clients' | 'invoices' | 'settings';

interface LayoutProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ activeTab, onSelectTab, children }) => {
  const { appName, logoUrl, t } = useBranding();

  const navItems: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: 'clients', label: t.nav.clients, icon: <Users className="w-4 h-4 shrink-0" /> },
    { id: 'invoices', label: t.nav.invoices, icon: <FileText className="w-4 h-4 shrink-0" /> },
    { id: 'settings', label: t.nav.settings, icon: <Settings className="w-4 h-4 shrink-0" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 transition-colors duration-150">
      <header className="border-b border-zinc-200 dark:border-zinc-800 bg-white/85 dark:bg-zinc-900/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 h-16 flex items-center justify-between gap-2">
          <button
            onClick={() => onSelectTab('clients')}
            className="flex items-center gap-2.5 text-left focus:outline-none group min-w-0"
          >
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={appName}
                className="h-8 sm:h-9 w-auto max-w-[110px] sm:max-w-[140px] object-contain rounded shrink-0"
              />
            ) : (
              <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-blue-600 flex items-center justify-center text-white shrink-0">
                <Layers className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
            )}
            <span className="font-semibold text-base sm:text-lg tracking-tight text-zinc-900 dark:text-zinc-100 group-hover:text-blue-600 dark:group-hover:text-white transition-colors truncate">
              {appName}
            </span>
          </button>

          <nav className="flex items-center gap-1 shrink-0">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                    active
                      ? 'bg-zinc-200/80 text-zinc-950 dark:bg-zinc-800 dark:text-white'
                      : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-200 dark:hover:bg-zinc-800/50'
                  }`}
                >
                  {item.icon}
                  <span className="hidden xs:inline sm:inline">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-4 py-6 sm:py-8">
        {children}
      </main>
    </div>
  );
};
