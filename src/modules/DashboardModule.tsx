import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  ClipboardPlus,
  HardDrive,
  Kanban,
  PlusCircle,
  Search,
  Store as StoreIcon,
  Wifi,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { computeAssetRecurrence, formatDateBR, formatTime24 } from '../lib/formatters';
import {
  formatElapsedTimePT,
  getEffectivePendencyColumn,
  getPendencyDisplayStatusLabel,
} from '../lib/pendencyHelpers';
import type { ActiveRoute } from '../types';
import { SERVICE_STATUS_LABELS, PROVIDER_TICKET_STATUS_LABELS } from '../types';

interface Props {
  onNavigate: (route: ActiveRoute, opts?: { openCreate?: boolean; filter?: string; assetId?: string; storeId?: string }) => void;
}

export const DashboardModule: React.FC<Props> = ({ onNavigate }) => {
  const { hasPermission } = useAuth();
  const {
    stores,
    assets,
    serviceOrders,
    assetHistory,
    replacements,
    inventoryItems,
    inventoryMovements,
    procedures,
    providerTickets,
    pendingTasks,
    settings,
  } = useData();

  const now = new Date();
  const nowMs = now.getTime();
  const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const activeStores = stores.filter((s) => s.status === 'active');
  const activeAssets = assets.filter((a) => a.status === 'active');
  const maintenanceAssets = assets.filter((a) => a.status === 'maintenance' || a.status === 'awaiting_repair');
  const awaitingRepAssets = assets.filter((a) => a.status === 'awaiting_replacement');
  const inStockAssets = assets.filter((a) => a.status === 'in_stock' || a.status === 'reserve');

  const openOrders = serviceOrders.filter((o) => o.status === 'open');
  const inProgressOrders = serviceOrders.filter(
    (o) => o.status === 'in_progress' || o.status === 'awaiting_part' || o.status === 'awaiting_equipment' || o.status === 'awaiting_third_party'
  );
  const completedOrders = serviceOrders.filter((o) => o.status === 'completed');

  const openPendencies = pendingTasks.filter((t) => getEffectivePendencyColumn(t, nowMs) !== 'completed');
  const alertPendencies = pendingTasks.filter((t) => getEffectivePendencyColumn(t, nowMs) === 'alert');
  const monthlyCompletedPendencies = pendingTasks.filter(
    (t) => t.status === 'completed' && (t.completedAt || '').startsWith(currentMonthPrefix)
  );

  const openProviderTickets = providerTickets.filter((t) => t.status === 'open' || t.status === 'in_progress');
  const awaitingProviderTickets = providerTickets.filter((t) => t.status === 'awaiting_provider');

  const monthlyMaintenances = serviceOrders.filter(
    (o) => (o.openedDate || o.createdAt).startsWith(currentMonthPrefix) && o.status !== 'cancelled'
  );
  const monthlyReplacements = replacements.filter((r) =>
    (r.replacementDate || r.createdAt).startsWith(currentMonthPrefix)
  );

  // Operational Alerts
  const recurrentAssets = assets
    .map((a) => ({
      asset: a,
      rec: computeAssetRecurrence(
        a.id,
        serviceOrders,
        assetHistory,
        settings.recurrenceThresholdCount,
        settings.recurrenceWindowDays
      ),
    }))
    .filter((item) => item.rec.isRecurrent);

  const lowStockItems = inventoryItems.filter((i) => i.status === 'active' && i.quantity <= i.minStock);

  const preventiveDueAssets = activeAssets.filter((a) => {
    const assetPreventives = serviceOrders.filter(
      (o) => o.assetId === a.id && o.serviceType === 'preventive' && o.status === 'completed'
    );
    const latestDate = assetPreventives[0]?.openedDate || a.installedAt;
    if (!latestDate) return false;
    const diffDays = (Date.now() - new Date(latestDate).getTime()) / (1000 * 60 * 60 * 24);
    return diffDays >= settings.preventiveIntervalDays;
  });

  const kpis: {
    label: string;
    value: number;
    route: ActiveRoute;
    filter?: string;
    tone?: 'default' | 'warning' | 'danger' | 'success';
  }[] = [
    { label: 'Total de lojas', value: stores.length, route: 'stores', filter: 'all' },
    { label: 'Lojas ativas', value: activeStores.length, route: 'stores', filter: 'active', tone: 'success' },
    { label: 'Total de equipamentos', value: assets.length, route: 'assets', filter: 'all' },
    { label: 'Equipamentos ativos', value: activeAssets.length, route: 'assets', filter: 'active', tone: 'success' },
    { label: 'Em manutenção', value: maintenanceAssets.length, route: 'assets', filter: 'maintenance', tone: maintenanceAssets.length > 0 ? 'warning' : 'default' },
    { label: 'Aguardando substituição', value: awaitingRepAssets.length, route: 'assets', filter: 'awaiting_replacement', tone: awaitingRepAssets.length > 0 ? 'danger' : 'default' },
    { label: 'Equipamentos em estoque', value: inStockAssets.length, route: 'assets', filter: 'in_stock' },
    { label: 'Atendimentos abertos', value: openOrders.length, route: 'serviceOrders', filter: 'open', tone: openOrders.length > 0 ? 'warning' : 'default' },
    { label: 'Pendências TI abertas', value: openPendencies.length, route: 'pendencies', filter: 'pending', tone: alertPendencies.length > 0 ? 'danger' : openPendencies.length > 0 ? 'warning' : 'default' },
    { label: 'Pendências em alerta (+3d)', value: alertPendencies.length, route: 'pendencies', filter: 'alert', tone: alertPendencies.length > 0 ? 'danger' : 'default' },
    { label: 'Em andamento / espera', value: inProgressOrders.length, route: 'serviceOrders', filter: 'in_progress' },
    { label: 'Atendimentos concluídos', value: completedOrders.length, route: 'serviceOrders', filter: 'completed' },
    { label: 'Pendências concluídas (mês)', value: monthlyCompletedPendencies.length, route: 'pendencies', filter: 'completed', tone: 'success' },
    { label: 'Chamados operadoras abertos', value: openProviderTickets.length, route: 'internet', filter: 'open', tone: openProviderTickets.length > 0 ? 'danger' : 'default' },
    { label: 'Aguardando operadora', value: awaitingProviderTickets.length, route: 'internet', filter: 'awaiting_provider', tone: awaitingProviderTickets.length > 0 ? 'warning' : 'default' },
    { label: 'Manutenções no mês', value: monthlyMaintenances.length, route: 'serviceOrders', filter: 'all' },
    { label: 'Substituições no mês', value: monthlyReplacements.length, route: 'reports', filter: 'replacements' },
    { label: 'Procedimentos cadastrados', value: procedures.length, route: 'procedures', filter: 'all' },
  ];

  // Unified recent activity stream
  const recentFeed = [
    ...pendingTasks.slice(0, 4).map((t) => ({
      id: `pend-${t.id}`,
      title: `Pendência · ${getPendencyDisplayStatusLabel(t, nowMs)}`,
      sub: `${stores.find((s) => s.id === t.storeId)?.name || 'Loja'} · ${t.title}`,
      date: formatDateBR(t.openedAt),
      time: formatElapsedTimePT(t.openedAt, nowMs),
      sortKey: t.updatedAt,
      onClick: () => onNavigate('pendencies'),
    })),
    ...serviceOrders.slice(0, 4).map((o) => ({
      id: `os-${o.id}`,
      title: `${o.osNumber} · ${SERVICE_STATUS_LABELS[o.status]}`,
      sub: `${stores.find((s) => s.id === o.storeId)?.name || 'Loja'} · ${o.problem}`,
      date: formatDateBR(o.openedDate || o.createdAt),
      time: o.openedTime || formatTime24(o.createdAt),
      sortKey: o.updatedAt,
      onClick: () => onNavigate('serviceOrders'),
    })),
    ...replacements.slice(0, 3).map((r) => ({
      id: `rep-${r.id}`,
      title: `Substituição: ${r.removedAssetLabel || r.removedAssetId}`,
      sub: `${stores.find((s) => s.id === r.storeId)?.name || 'Loja'} · ${r.technicianName}`,
      date: formatDateBR(r.replacementDate || r.createdAt),
      time: formatTime24(r.createdAt),
      sortKey: r.createdAt,
      onClick: () => onNavigate('assets', { assetId: r.removedAssetId }),
    })),
    ...inventoryMovements.slice(0, 3).map((m) => ({
      id: `mov-${m.id}`,
      title: `Estoque: ${m.itemName} (${m.quantity})`,
      sub: `${m.reason || m.movementType} · ${m.responsibleName}`,
      date: formatDateBR(m.movementDate || m.createdAt),
      time: formatTime24(m.createdAt),
      sortKey: m.createdAt,
      onClick: () => onNavigate('inventory'),
    })),
    ...providerTickets.slice(0, 3).map((t) => ({
      id: `isp-${t.id}`,
      title: `${t.provider} · Protocolo ${t.protocol}`,
      sub: `${PROVIDER_TICKET_STATUS_LABELS[t.status]} · ${t.reason}`,
      date: formatDateBR(t.openedDate || t.createdAt),
      time: t.openedTime || formatTime24(t.createdAt),
      sortKey: t.updatedAt,
      onClick: () => onNavigate('internet'),
    })),
  ]
    .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
    .slice(0, 8);

  return (
    <div className="space-y-6">
      {/* Quick Field Shortcuts */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Operação em Campo</h1>
          <span className="text-xs text-slate-500 tabular-nums">{formatDateBR(now.toISOString())}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {hasPermission('createServiceOrders') && (
            <button
              type="button"
              onClick={() => onNavigate('serviceOrders', { openCreate: true })}
              className="min-h-[68px] rounded-2xl bg-blue-700 hover:bg-blue-800 text-white p-3.5 flex flex-col items-start justify-between text-left transition-colors active:scale-[0.98]"
            >
              <ClipboardPlus className="w-5 h-5" />
              <span className="text-xs font-semibold mt-2 leading-tight">Novo atendimento</span>
            </button>
          )}

          {hasPermission('viewStores') && (
            <button
              type="button"
              onClick={() => onNavigate('stores')}
              className="min-h-[68px] rounded-2xl bg-white border border-slate-200 hover:border-slate-300 text-slate-900 p-3.5 flex flex-col items-start justify-between text-left transition-colors active:scale-[0.98]"
            >
              <StoreIcon className="w-5 h-5 text-slate-700" />
              <span className="text-xs font-semibold mt-2 leading-tight">Consultar loja</span>
            </button>
          )}

          {hasPermission('viewAssets') && (
            <button
              type="button"
              onClick={() => onNavigate('assets')}
              className="min-h-[68px] rounded-2xl bg-white border border-slate-200 hover:border-slate-300 text-slate-900 p-3.5 flex flex-col items-start justify-between text-left transition-colors active:scale-[0.98]"
            >
              <Search className="w-5 h-5 text-slate-700" />
              <span className="text-xs font-semibold mt-2 leading-tight">Consultar equipamento</span>
            </button>
          )}

          {(hasPermission('manageInternet') || hasPermission('createServiceOrders')) && (
            <button
              type="button"
              onClick={() => onNavigate('internet', { openCreate: true })}
              className="min-h-[68px] rounded-2xl bg-white border border-slate-200 hover:border-slate-300 text-slate-900 p-3.5 flex flex-col items-start justify-between text-left transition-colors active:scale-[0.98]"
            >
              <Wifi className="w-5 h-5 text-slate-700" />
              <span className="text-xs font-semibold mt-2 leading-tight">Chamado de internet</span>
            </button>
          )}

          {hasPermission('viewProcedures') && (
            <button
              type="button"
              onClick={() => onNavigate('procedures')}
              className="min-h-[68px] rounded-2xl bg-white border border-slate-200 hover:border-slate-300 text-slate-900 p-3.5 flex flex-col items-start justify-between text-left transition-colors active:scale-[0.98]"
            >
              <BookOpen className="w-5 h-5 text-slate-700" />
              <span className="text-xs font-semibold mt-2 leading-tight">Procedimentos</span>
            </button>
          )}

          {hasPermission('viewPendencies') && (
            <button
              type="button"
              onClick={() => onNavigate('pendencies')}
              className="min-h-[68px] rounded-2xl bg-white border border-slate-200 hover:border-slate-300 text-slate-900 p-3.5 flex flex-col items-start justify-between text-left transition-colors active:scale-[0.98]"
            >
              <Kanban className="w-5 h-5 text-blue-700" />
              <span className="text-xs font-semibold mt-2 leading-tight">Pendências de TI</span>
            </button>
          )}

          {hasPermission('manageAssets') && (
            <button
              type="button"
              onClick={() => onNavigate('assets', { openCreate: true })}
              className="min-h-[68px] rounded-2xl bg-white border border-slate-200 hover:border-slate-300 text-slate-900 p-3.5 flex flex-col items-start justify-between text-left transition-colors active:scale-[0.98]"
            >
              <PlusCircle className="w-5 h-5 text-slate-700" />
              <span className="text-xs font-semibold mt-2 leading-tight">Cadastrar equipamento</span>
            </button>
          )}
        </div>
      </section>

      {/* Operational Alerts */}
      {(alertPendencies.length > 0 ||
        recurrentAssets.length > 0 ||
        awaitingRepAssets.length > 0 ||
        openOrders.length > 0 ||
        openProviderTickets.length > 0 ||
        lowStockItems.length > 0 ||
        preventiveDueAssets.length > 0) && (
        <section className="space-y-2.5">
          <h2 className="text-sm font-semibold text-slate-900">Alertas Operacionais</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {alertPendencies.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('pendencies', { filter: 'alert' })}
                className="rounded-2xl bg-red-50 border border-red-200 p-3.5 text-left flex items-start gap-3 hover:bg-red-100/70 transition-colors"
              >
                <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-red-900">
                    {alertPendencies.length} pendência(s) em alerta (+3 dias)
                  </div>
                  <div className="text-xs text-red-700 mt-0.5 truncate">
                    {alertPendencies[0].title}
                  </div>
                </div>
              </button>
            )}
            {recurrentAssets.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('assets', { assetId: recurrentAssets[0].asset.id })}
                className="rounded-2xl bg-red-50 border border-red-200 p-3.5 text-left flex items-start gap-3 hover:bg-red-100/70 transition-colors"
              >
                <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-red-900">
                    {recurrentAssets.length} equipamento(s) com recorrência
                  </div>
                  <div className="text-xs text-red-700 mt-0.5 truncate">
                    Ex.: {recurrentAssets[0].asset.internalId} ({recurrentAssets[0].rec.recentCount} OS em{' '}
                    {settings.recurrenceWindowDays}d)
                  </div>
                </div>
              </button>
            )}

            {awaitingRepAssets.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('assets', { filter: 'awaiting_replacement' })}
                className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-left flex items-start gap-3 hover:bg-amber-100/70 transition-colors"
              >
                <HardDrive className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-amber-900">
                    {awaitingRepAssets.length} aguardando substituição
                  </div>
                  <div className="text-xs text-amber-800 mt-0.5">Avaliar troca patrimonial</div>
                </div>
              </button>
            )}

            {openOrders.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('serviceOrders', { filter: 'open' })}
                className="rounded-2xl bg-blue-50 border border-blue-200 p-3.5 text-left flex items-start gap-3 hover:bg-blue-100/70 transition-colors"
              >
                <AlertTriangle className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-blue-900">
                    {openOrders.length} atendimento(s) pendente(s)
                  </div>
                  <div className="text-xs text-blue-800 mt-0.5">Toque para visualizar a fila</div>
                </div>
              </button>
            )}

            {openProviderTickets.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('internet', { filter: 'open' })}
                className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-left flex items-start gap-3 hover:bg-amber-100/70 transition-colors"
              >
                <Wifi className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-amber-900">
                    {openProviderTickets.length} chamado(s) de internet aberto(s)
                  </div>
                  <div className="text-xs text-amber-800 mt-0.5">Acompanhar protocolos</div>
                </div>
              </button>
            )}

            {lowStockItems.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('inventory', { filter: 'low' })}
                className="rounded-2xl bg-red-50 border border-red-200 p-3.5 text-left flex items-start gap-3 hover:bg-red-100/70 transition-colors"
              >
                <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-red-900">
                    {lowStockItems.length} item(ns) abaixo do estoque mínimo
                  </div>
                  <div className="text-xs text-red-700 mt-0.5 truncate">{lowStockItems[0].name}</div>
                </div>
              </button>
            )}

            {preventiveDueAssets.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('serviceOrders', { openCreate: true })}
                className="rounded-2xl bg-slate-100 border border-slate-200 p-3.5 text-left flex items-start gap-3 hover:bg-slate-200/70 transition-colors"
              >
                <AlertTriangle className="w-5 h-5 text-slate-700 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900">
                    {preventiveDueAssets.length} preventiva(s) programada(s)
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    Ciclo acima de {settings.preventiveIntervalDays} dias
                  </div>
                </div>
              </button>
            )}
          </div>
        </section>
      )}

      {/* KPI Indicators Grid */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-semibold text-slate-900">Indicadores da Operação</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {kpis.map((kpi) => {
            const valueColor =
              kpi.tone === 'danger'
                ? 'text-red-700'
                : kpi.tone === 'warning'
                ? 'text-amber-700'
                : kpi.tone === 'success'
                ? 'text-emerald-700'
                : 'text-slate-900';

            return (
              <button
                key={kpi.label}
                type="button"
                onClick={() => onNavigate(kpi.route, kpi.filter ? { filter: kpi.filter } : undefined)}
                className="bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-3.5 text-left transition-colors active:scale-[0.98]"
              >
                <div className={`text-2xl font-bold tabular-nums ${valueColor}`}>{kpi.value}</div>
                <div className="text-xs text-slate-600 mt-1 line-clamp-2 leading-snug">{kpi.label}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Activities */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-semibold text-slate-900">Últimas Atividades</h2>
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
          {recentFeed.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Nenhuma atividade registrada ainda. Comece cadastrando uma loja ou abrindo um atendimento.
            </div>
          ) : (
            recentFeed.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className="w-full px-4 py-3.5 flex items-start justify-between gap-3 text-left hover:bg-slate-50 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate">{item.title}</div>
                  <div className="text-xs text-slate-500 truncate mt-0.5">{item.sub}</div>
                </div>
                <div className="text-right shrink-0 text-[11px] text-slate-500 tabular-nums">
                  <div>{item.date}</div>
                  <div>{item.time}</div>
                </div>
              </button>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
