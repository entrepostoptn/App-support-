import React, { useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NavigationShell } from './components/NavigationShell';
import { ToastBanner } from './components/UI';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DataProvider, useData } from './context/DataContext';
import { AuditModule, EmployeesModule, SettingsModule, UsersModule } from './modules/AdminModule';
import { AssetsModule } from './modules/AssetsModule';
import { CategoriesModule } from './modules/CategoriesModule';
import { CredentialsModule } from './modules/CredentialsModule';
import { DashboardModule } from './modules/DashboardModule';
import { InternetModule } from './modules/InternetModule';
import { InventoryModule } from './modules/InventoryModule';
import { PendenciesModule } from './modules/PendenciesModule';
import { ProceduresModule } from './modules/ProceduresModule';
import { ReportsModule } from './modules/ReportsModule';
import { ServiceOrdersModule } from './modules/ServiceOrdersModule';
import { StoresModule } from './modules/StoresModule';
import type { ActiveRoute, Asset } from './types';

interface NavOptions {
  openCreate?: boolean;
  filter?: string;
  assetId?: string;
  storeId?: string;
}

const AppWorkspace: React.FC = () => {
  const { currentUser, authLoading } = useAuth();
  const { loadingData } = useData();

  const [activeRoute, setActiveRoute] = useState<ActiveRoute>('dashboard');
  const [navOpts, setNavOpts] = useState<NavOptions>({});
  const [preselectedAssetForOs, setPreselectedAssetForOs] = useState<Asset | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone?: 'success' | 'error' } | null>(null);

  const showToast = (msg: string, tone: 'success' | 'error' = 'success') => {
    setToast({ msg, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3500);
  };

  const navigate = (route: ActiveRoute, opts: NavOptions = {}) => {
    setPreselectedAssetForOs(null);
    setNavOpts(opts);
    setActiveRoute(route);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-slate-300 border-t-slate-900 rounded-full animate-spin mx-auto" />
          <p className="text-xs font-medium text-slate-600">Carregando sessão...</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <AuthScreen />;
  }

  return (
    <>
      <NavigationShell activeRoute={activeRoute} onNavigate={(r) => navigate(r)}>
        {loadingData ? (
          <div className="space-y-3">
            <div className="h-24 rounded-2xl bg-slate-200/70 animate-pulse" />
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="h-20 rounded-2xl bg-slate-200/70 animate-pulse" />
              <div className="h-20 rounded-2xl bg-slate-200/70 animate-pulse" />
              <div className="h-20 rounded-2xl bg-slate-200/70 animate-pulse" />
            </div>
          </div>
        ) : (
          <>
            {activeRoute === 'dashboard' && <DashboardModule onNavigate={navigate} />}

            {activeRoute === 'stores' && (
              <StoresModule
                key={`stores-${navOpts.storeId || ''}-${navOpts.filter || ''}`}
                initialFilter={navOpts.filter}
                initialStoreId={navOpts.storeId}
                onOpenAsset={(assetId) => navigate('assets', { assetId })}
                onNavigate={navigate}
                onToast={(m) => showToast(m)}
              />
            )}

            {activeRoute === 'assets' && (
              <AssetsModule
                key={`assets-${navOpts.assetId || ''}-${navOpts.storeId || ''}-${navOpts.filter || ''}-${navOpts.openCreate ? '1' : '0'}`}
                initialFilter={navOpts.filter}
                initialAssetId={navOpts.assetId}
                initialStoreId={navOpts.storeId}
                initialOpenCreate={navOpts.openCreate}
                onOpenServiceOrderForAsset={(asset) => {
                  setPreselectedAssetForOs(asset);
                  setNavOpts({ openCreate: true, storeId: asset.storeId });
                  setActiveRoute('serviceOrders');
                }}
                onToast={(m) => showToast(m)}
              />
            )}

            {activeRoute === 'serviceOrders' && (
              <ServiceOrdersModule
                key={`os-${navOpts.storeId || ''}-${navOpts.filter || ''}-${navOpts.openCreate ? '1' : '0'}-${preselectedAssetForOs?.id || ''}`}
                initialFilter={navOpts.filter}
                initialOpenCreate={navOpts.openCreate}
                initialStoreId={navOpts.storeId}
                initialAsset={preselectedAssetForOs}
                onToast={(m) => showToast(m)}
              />
            )}

            {activeRoute === 'pendencies' && (
              <PendenciesModule
                key={`pend-${navOpts.storeId || ''}-${navOpts.filter || ''}-${navOpts.openCreate ? '1' : '0'}`}
                initialFilter={navOpts.filter}
                initialStoreId={navOpts.storeId}
                initialOpenCreate={navOpts.openCreate}
                onToast={(m, tone) => showToast(m, tone)}
              />
            )}

            {activeRoute === 'inventory' && (
              <InventoryModule
                key={`inv-${navOpts.filter || ''}`}
                initialFilter={navOpts.filter}
                onToast={(m) => showToast(m)}
              />
            )}

            {activeRoute === 'procedures' && <ProceduresModule onToast={(m) => showToast(m)} />}

            {activeRoute === 'internet' && (
              <InternetModule
                key={`net-${navOpts.storeId || ''}-${navOpts.filter || ''}-${navOpts.openCreate ? '1' : '0'}`}
                initialFilter={navOpts.filter}
                initialOpenCreate={navOpts.openCreate}
                initialStoreId={navOpts.storeId}
                onToast={(m) => showToast(m)}
              />
            )}

            {activeRoute === 'credentials' && <CredentialsModule onToast={(m) => showToast(m)} />}

            {activeRoute === 'reports' && <ReportsModule initialFilter={navOpts.filter} />}

            {activeRoute === 'categories' && <CategoriesModule onToast={(m) => showToast(m)} />}

            {activeRoute === 'employees' && <EmployeesModule onToast={(m) => showToast(m)} />}

            {activeRoute === 'users' && <UsersModule onToast={(m) => showToast(m)} />}

            {activeRoute === 'audit' && <AuditModule />}

            {activeRoute === 'settings' && <SettingsModule onToast={(m) => showToast(m)} />}
          </>
        )}
      </NavigationShell>

      <ToastBanner
        message={toast?.msg || null}
        tone={toast?.tone}
        onClear={() => setToast(null)}
      />
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <DataProvider>
          <AppWorkspace />
        </DataProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
