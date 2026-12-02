import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ClipboardList,
  CloudOff,
  FolderTree,
  HardDrive,
  Home,
  Kanban,
  KeyRound,
  LogOut,
  Menu,
  Package,
  RefreshCw,
  Settings,
  ShieldCheck,
  Store as StoreIcon,
  UserCheck,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { ActiveRoute } from '../types';
import { PWAInstallButton } from './UI';

interface Props {
  activeRoute: ActiveRoute;
  onNavigate: (route: ActiveRoute) => void;
  children: React.ReactNode;
}

export const NavigationShell: React.FC<Props> = ({ activeRoute, onNavigate, children }) => {
  const { currentUser, hasPermission, isAdmin, logout } = useAuth();
  const { settings, hasPendingSync } = useData();
  const isOnline = useOnlineStatus();
  const [accountOpen, setAccountOpen] = useState(false);

  const allMenuModules: {
    route: ActiveRoute;
    label: string;
    desc: string;
    icon: React.ReactNode;
    visible: boolean;
  }[] = [
    {
      route: 'pendencies',
      label: 'Pendências de TI',
      desc: 'Quadro Kanban em lojas, alertas +3 dias e histórico',
      icon: <Kanban className="w-5 h-5" />,
      visible: hasPermission('viewPendencies') || hasPermission('managePendencies'),
    },
    {
      route: 'inventory',
      label: 'Estoque Técnico',
      desc: 'Peças, cabos, reservas e movimentações',
      icon: <Package className="w-5 h-5" />,
      visible: hasPermission('viewInventory') || hasPermission('manageInventory'),
    },
    {
      route: 'procedures',
      label: 'Procedimentos',
      desc: 'Base de conhecimento com versionamento',
      icon: <BookOpen className="w-5 h-5" />,
      visible: hasPermission('viewProcedures') || hasPermission('manageProcedures'),
    },
    {
      route: 'internet',
      label: 'Internet e Operadoras',
      desc: 'Conexões das lojas e protocolos ISP',
      icon: <Wifi className="w-5 h-5" />,
      visible: hasPermission('viewInternet') || hasPermission('manageInternet'),
    },
    {
      route: 'credentials',
      label: 'Senhas e Acessos',
      desc: 'Cofre criptografado de credenciais técnicas',
      icon: <KeyRound className="w-5 h-5" />,
      visible: hasPermission('viewCredentials') || hasPermission('manageCredentials'),
    },
    {
      route: 'reports',
      label: 'Relatórios',
      desc: 'Indicadores, recorrências e exportação CSV/Excel',
      icon: <BarChart3 className="w-5 h-5" />,
      visible: hasPermission('viewReports'),
    },
    {
      route: 'categories',
      label: 'Categorias e Modelos',
      desc: 'Estrutura de equipamentos e subcategorias',
      icon: <FolderTree className="w-5 h-5" />,
      visible: hasPermission('manageCategories'),
    },
    {
      route: 'employees',
      label: 'Funcionários',
      desc: 'Equipe técnica e responsáveis em campo',
      icon: <UserCheck className="w-5 h-5" />,
      visible: hasPermission('manageEmployees'),
    },
    {
      route: 'users',
      label: 'Usuários e Permissões',
      desc: 'Contas de login e controle granular de acessos',
      icon: <Users className="w-5 h-5" />,
      visible: isAdmin || hasPermission('manageUsers'),
    },
    {
      route: 'audit',
      label: 'Auditoria',
      desc: 'Registro imutável de alterações e acessos',
      icon: <ShieldCheck className="w-5 h-5" />,
      visible: isAdmin || hasPermission('viewAudit'),
    },
    {
      route: 'settings',
      label: 'Configurações',
      desc: 'Nome do aplicativo e regras de recorrência',
      icon: <Settings className="w-5 h-5" />,
      visible: isAdmin || hasPermission('manageSettings'),
    },
  ];
  const menuModules = allMenuModules.filter((m) => m.visible);

  const primaryTabs: { route: ActiveRoute; label: string; icon: React.ReactNode }[] = [
    { route: 'dashboard', label: 'Início', icon: <Home className="w-5 h-5" /> },
    { route: 'serviceOrders', label: 'Atendimentos', icon: <ClipboardList className="w-5 h-5" /> },
    { route: 'stores', label: 'Lojas', icon: <StoreIcon className="w-5 h-5" /> },
    { route: 'assets', label: 'Equipamentos', icon: <HardDrive className="w-5 h-5" /> },
    { route: 'menu', label: 'Menu', icon: <Menu className="w-5 h-5" /> },
  ];

  const userInitial = (currentUser?.displayName || currentUser?.email || 'T').charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-14 px-5 flex items-center gap-2.5 border-b border-slate-200 shrink-0">
          <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0">
            <img src="/mark-app-180.png" alt={settings.appName} className="w-full h-full object-cover" />
          </div>
          <span className="font-display font-bold text-sm text-slate-900 truncate">
            {settings.appName}
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <p className="px-3 pb-1 text-[11px] font-medium text-slate-400">Operação principal</p>
          {primaryTabs.slice(0, 4).map((item) => {
            const active = activeRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigate(item.route)}
                className={`w-full min-h-[42px] flex items-center gap-3 px-3 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          {menuModules.length > 0 && (
            <>
              <p className="px-3 pt-4 pb-1 text-[11px] font-medium text-slate-400">Módulos do sistema</p>
              {menuModules.map((item) => {
                const active = activeRoute === item.route;
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => onNavigate(item.route)}
                    className={`w-full min-h-[40px] flex items-center gap-3 px-3 rounded-xl text-sm font-medium transition-colors ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </>
          )}
        </nav>

        <div className="p-3 border-t border-slate-200 space-y-2">
          <div className="px-2 py-1.5 flex items-center justify-between text-xs text-slate-600">
            <span className="truncate font-medium">{currentUser?.displayName}</span>
            <button
              type="button"
              onClick={logout}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-red-700"
              title="Sair"
              aria-label="Sair"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Compact Sticky Top Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-xs pt-safe">
          <div className="h-14 px-4 lg:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="lg:hidden w-8 h-8 rounded-lg overflow-hidden shrink-0">
                <img src="/mark-app-180.png" alt={settings.appName} className="w-full h-full object-cover" />
              </div>
              <span className="font-display font-bold text-sm sm:text-base text-slate-900 truncate">
                {settings.appName}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!isOnline && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1 whitespace-nowrap">
                  <CloudOff className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Modo Offline</span>
                </span>
              )}
              {isOnline && hasPendingSync && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-2.5 py-1 whitespace-nowrap">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span className="hidden sm:inline">Sincronizando</span>
                </span>
              )}

              <PWAInstallButton compact />

              <button
                type="button"
                onClick={() => setAccountOpen(true)}
                className="w-9 h-9 rounded-full bg-slate-900 text-white text-xs font-semibold flex items-center justify-center shrink-0"
                aria-label="Conta do usuário"
              >
                {userInitial}
              </button>
            </div>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 px-4 pt-5 pb-24 sm:px-6 sm:py-6 lg:pb-8 max-w-7xl w-full mx-auto">
          {activeRoute === 'menu' ? (
            <div className="space-y-4">
              <div>
                <h1 className="text-xl font-bold text-slate-900">Módulos e Gestão</h1>
                <p className="text-sm text-slate-500 mt-0.5">
                  Acesse estoque, procedimentos, operadoras, segurança e administração.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {menuModules.map((item) => (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => onNavigate(item.route)}
                    className="min-h-[72px] bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-4 flex items-center gap-3.5 text-left transition-colors active:scale-[0.99]"
                  >
                    <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center shrink-0">
                      {item.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">{item.label}</div>
                      <div className="text-xs text-slate-500 line-clamp-1 mt-0.5">{item.desc}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Fixed Bottom Tab Bar (Mobile First - 5 destinations) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 shadow-[0_-1px_3px_rgba(15,23,42,0.05)] pb-safe"
        aria-label="Navegação principal"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {primaryTabs.map((tab) => {
            const isMenuActive =
              tab.route === 'menu' &&
              !['dashboard', 'serviceOrders', 'stores', 'assets'].includes(activeRoute);
            const active = activeRoute === tab.route || isMenuActive;
            return (
              <button
                key={tab.route}
                type="button"
                onClick={() => onNavigate(tab.route)}
                className={`h-full flex flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-blue-700' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {tab.icon}
                <span className={`text-[10px] tracking-tight ${active ? 'font-semibold' : 'font-medium'}`}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Account Quick Drawer */}
      {accountOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">{currentUser?.displayName}</h3>
                <p className="text-xs text-slate-500">{currentUser?.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setAccountOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
              <div>
                Perfil: <strong className="text-slate-900">{currentUser?.role}</strong>
              </div>
              <div>
                Conexão: <strong className="text-slate-900">{isOnline ? 'Online (Tempo real)' : 'Offline (Cache local)'}</strong>
              </div>
            </div>
            {(isAdmin || hasPermission('manageUsers')) && (
              <button
                type="button"
                onClick={() => {
                  setAccountOpen(false);
                  onNavigate('users');
                }}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 text-slate-800 text-sm font-medium hover:bg-slate-50"
              >
                Alterar senha / Usuários
              </button>
            )}
            <button
              type="button"
              onClick={logout}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-medium"
            >
              <LogOut className="w-4 h-4" />
              Sair da conta
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
