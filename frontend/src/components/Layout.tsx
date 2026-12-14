import React, { useState } from 'react';
import {
  Users,
  FileText,
  Settings,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
} from 'lucide-react';
import { useBranding } from '../context/BrandingContext';

export type TabId = 'clients' | 'invoices' | 'settings';

interface LayoutProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ activeTab, onSelectTab, children }) => {
  const { appName, logoUrl, fullWidth, t } = useBranding();

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    const saved = localStorage.getItem('simplecrm_sidebar_collapsed');
    return saved === null ? true : saved === 'true';
  });

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('simplecrm_sidebar_collapsed', String(next));
      return next;
    });
  };

  const handleSelectNav = (tab: TabId) => {
    onSelectTab(tab);
    setMobileDrawerOpen(false);
  };

  const navItems: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: 'clients', label: t.nav.clients, icon: <Users className="w-5 h-5 shrink-0" /> },
    { id: 'invoices', label: t.nav.invoices, icon: <FileText className="w-5 h-5 shrink-0" /> },
    { id: 'settings', label: t.nav.settings, icon: <Settings className="w-5 h-5 shrink-0" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 transition-colors duration-150">
      {/* Cabecera móvil (< md) */}
      <header className="md:hidden border-b border-zinc-200 dark:border-zinc-800 bg-white/90 dark:bg-zinc-900/90 backdrop-blur sticky top-0 z-30 h-14 px-3 flex items-center justify-between">
        <button
          onClick={() => handleSelectNav('clients')}
          className="flex items-center gap-2.5 min-w-0"
        >
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={appName}
              className="h-8 w-auto max-w-[120px] object-contain rounded shrink-0"
            />
          ) : (
            <div className="h-8 w-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shrink-0">
              <Layers className="w-4 h-4" />
            </div>
          )}
          <span className="font-semibold text-base tracking-tight truncate">
            {appName}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMobileDrawerOpen((v) => !v)}
          aria-label={mobileDrawerOpen ? t.nav.closeMenu : t.nav.openMenu}
          className="p-2 rounded-lg text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          {mobileDrawerOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Fondo oscuro al desplegar menú en móvil */}
      {mobileDrawerOpen && (
        <div
          onClick={() => setMobileDrawerOpen(false)}
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-xs md:hidden"
        />
      )}

      {/* Menú lateral izquierdo (plegado por defecto en escritorio) */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-40 h-screen shrink-0 border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col transition-all duration-200 ${
          mobileDrawerOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        } ${collapsed ? 'w-64 md:w-[68px]' : 'w-64'}`}
      >
        {/* Marca / Logo arriba del menú */}
        <div
          className={`h-16 border-b border-zinc-200 dark:border-zinc-800 flex items-center px-3.5 ${
            collapsed ? 'md:justify-center' : 'justify-between'
          }`}
        >
          <button
            onClick={() => handleSelectNav('clients')}
            title={appName}
            className="flex items-center gap-3 min-w-0 focus:outline-none group"
          >
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={appName}
                className="h-8 w-8 object-contain rounded shrink-0"
              />
            ) : (
              <div className="h-9 w-9 rounded-lg bg-blue-600 flex items-center justify-center text-white shrink-0">
                <Layers className="w-5 h-5" />
              </div>
            )}
            <span
              className={`font-semibold text-base tracking-tight text-zinc-900 dark:text-zinc-100 group-hover:text-blue-600 dark:group-hover:text-white truncate ${
                collapsed ? 'md:hidden' : ''
              }`}
            >
              {appName}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            className="md:hidden p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Enlaces verticales de navegación */}
        <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelectNav(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  collapsed ? 'md:justify-center md:px-0' : ''
                } ${
                  active
                    ? 'bg-blue-600/10 text-blue-600 dark:bg-zinc-800 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-200 dark:hover:bg-zinc-800/50'
                }`}
              >
                {item.icon}
                <span className={collapsed ? 'md:hidden' : 'truncate'}>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Botón para plegar / desplegar menú en escritorio */}
        <div className="hidden md:block p-2.5 border-t border-zinc-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={toggleCollapsed}
            title={collapsed ? t.nav.expandMenu : t.nav.collapseMenu}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors ${
              collapsed ? 'justify-center px-0' : ''
            }`}
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4 shrink-0" />
            ) : (
              <>
                <PanelLeftClose className="w-4 h-4 shrink-0" />
                <span>{t.nav.collapseMenu}</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Contenedor principal con ancho configurable */}
      <main className="flex-1 min-w-0 px-3 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className={fullWidth ? 'w-full' : 'max-w-6xl mx-auto'}>{children}</div>
      </main>
    </div>
  );
};
