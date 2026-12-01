import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useData } from '../context/DataContext';
import {
  computeAssetRecurrence,
  exportRowsToCsv,
  exportRowsToExcel,
  formatDateBR,
} from '../lib/formatters';
import {
  ASSET_STATUS_LABELS,
  INVENTORY_CATEGORY_LABELS,
  PROVIDER_TICKET_STATUS_LABELS,
  REPLACEMENT_DESTINATION_LABELS,
  REPLACEMENT_REASON_LABELS,
  SERVICE_STATUS_LABELS,
  SERVICE_TYPE_LABELS,
} from '../types';

export const ReportsModule: React.FC<{ initialFilter?: string }> = ({ initialFilter }) => {
  const {
    stores,
    categories,
    assets,
    serviceOrders,
    assetHistory,
    replacements,
    inventoryItems,
    inventoryMovements,
    providerTickets,
    settings,
  } = useData();

  const [reportTab, setReportTab] = useState<'orders' | 'assets' | 'inventory' | 'internet'>(
    initialFilter === 'replacements' ? 'assets' : 'orders'
  );
  const [storeFilter, setStoreFilter] = useState('all');
  const [catFilter, setCatFilter] = useState('all');
  const [techFilter, setTechFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [providerFilter, setProviderFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const technicians = useMemo(
    () => Array.from(new Set(serviceOrders.map((o) => o.technicianName).filter(Boolean))).sort(),
    [serviceOrders]
  );

  const providers = useMemo(
    () => Array.from(new Set(providerTickets.map((t) => t.provider).filter(Boolean))).sort(),
    [providerTickets]
  );

  const inRange = (isoOrDate?: string) => {
    if (!isoOrDate) return true;
    const d = isoOrDate.slice(0, 10);
    if (dateFrom && d < dateFrom) return false;
    if (dateTo && d > dateTo) return false;
    return true;
  };

  const filteredOrders = useMemo(() => {
    return serviceOrders.filter((o) => {
      if (storeFilter !== 'all' && o.storeId !== storeFilter) return false;
      if (techFilter !== 'all' && o.technicianName !== techFilter) return false;
      if (typeFilter !== 'all' && o.serviceType !== typeFilter) return false;
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (catFilter !== 'all') {
        const asset = assets.find((a) => a.id === o.assetId);
        if (!asset || asset.categoryId !== catFilter) return false;
      }
      return inRange(o.openedDate || o.createdAt);
    });
  }, [serviceOrders, storeFilter, techFilter, typeFilter, statusFilter, catFilter, assets, dateFrom, dateTo]);

  const ordersByStore = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of filteredOrders) {
      const name = stores.find((s) => s.id === o.storeId)?.name || 'Outros';
      map.set(name, (map.get(name) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [filteredOrders, stores]);

  const ordersByTech = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of filteredOrders) {
      map.set(o.technicianName, (map.get(o.technicianName) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [filteredOrders]);

  const recurrentAssets = useMemo(() => {
    return assets
      .filter((a) => (storeFilter === 'all' || a.storeId === storeFilter) && (catFilter === 'all' || a.categoryId === catFilter))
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
      .filter((x) => x.rec.recentCount > 0)
      .sort((a, b) => b.rec.recentCount - a.rec.recentCount);
  }, [assets, serviceOrders, assetHistory, settings, storeFilter, catFilter]);

  const filteredTickets = useMemo(() => {
    return providerTickets.filter((t) => {
      if (storeFilter !== 'all' && t.storeId !== storeFilter) return false;
      if (providerFilter !== 'all' && t.provider !== providerFilter) return false;
      return inRange(t.openedDate || t.createdAt);
    });
  }, [providerTickets, storeFilter, providerFilter, dateFrom, dateTo]);

  const handleExport = (format: 'csv' | 'xls') => {
    let headers: string[] = [];
    let rows: (string | number)[][] = [];
    let filename = 'relatorio-techfield';

    if (reportTab === 'orders') {
      filename = 'relatorio-atendimentos';
      headers = ['OS', 'Data', 'Hora', 'Loja', 'Equipamento', 'Tipo', 'Técnico', 'Status', 'Problema', 'Resultado'];
      rows = filteredOrders.map((o) => [
        o.osNumber,
        formatDateBR(o.openedDate || o.createdAt),
        o.openedTime || '',
        stores.find((s) => s.id === o.storeId)?.name || '',
        assets.find((a) => a.id === o.assetId)?.internalId || '',
        SERVICE_TYPE_LABELS[o.serviceType],
        o.technicianName,
        SERVICE_STATUS_LABELS[o.status],
        o.problem,
        o.result || '',
      ]);
    } else if (reportTab === 'assets') {
      filename = 'relatorio-patrimonio-substituicoes';
      headers = ['ID Interno', 'Equipamento', 'Loja', 'Status', 'Série', 'Patrimônio', 'Ocorrências recentes'];
      rows = recurrentAssets.map(({ asset, rec }) => [
        asset.internalId,
        asset.name,
        stores.find((s) => s.id === asset.storeId)?.name || 'Estoque',
        ASSET_STATUS_LABELS[asset.status],
        asset.serialNumber || '',
        asset.assetTag || '',
        rec.recentCount,
      ]);
    } else if (reportTab === 'inventory') {
      filename = 'relatorio-estoque';
      headers = ['Item', 'Categoria', 'Quantidade', 'Unidade', 'Mínimo', 'Local'];
      rows = inventoryItems.map((i) => [
        i.name,
        INVENTORY_CATEGORY_LABELS[i.category],
        i.quantity,
        i.unit,
        i.minStock,
        i.storageLocation || '',
      ]);
    } else {
      filename = 'relatorio-operadoras';
      headers = ['Protocolo', 'Data', 'Loja', 'Operadora', 'Motivo', 'Status', 'Técnico'];
      rows = filteredTickets.map((t) => [
        t.protocol,
        formatDateBR(t.openedDate || t.createdAt),
        stores.find((s) => s.id === t.storeId)?.name || '',
        t.provider,
        t.reason,
        PROVIDER_TICKET_STATUS_LABELS[t.status],
        t.technicianName,
      ]);
    }

    if (format === 'csv') {
      exportRowsToCsv(filename, headers, rows);
    } else {
      exportRowsToExcel(filename, 'Relatorio', headers, rows);
    }
  };

  const renderBars = (entries: [string, number][]) => {
    const max = Math.max(1, ...entries.map((e) => e[1]));
    if (entries.length === 0) {
      return <div className="text-xs text-slate-500 py-3">Sem registros para os filtros selecionados.</div>;
    }
    return (
      <div className="space-y-2.5">
        {entries.slice(0, 8).map(([label, count]) => (
          <div key={label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-800 truncate">{label}</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">{count}</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-blue-700 rounded-full"
                style={{ width: `${Math.round((count / max) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Relatórios Operacionais</h1>
          <p className="text-xs text-slate-500">Indicadores gerenciais com exportação CSV e Excel</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleExport('csv')}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => handleExport('xls')}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-slate-900 text-white px-3 text-xs font-medium hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Excel</span>
          </button>
        </div>
      </div>

      {/* Report Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { k: 'orders', l: 'Atendimentos' },
          { k: 'assets', l: 'Patrimônio e Recorrência' },
          { k: 'inventory', l: 'Estoque' },
          { k: 'internet', l: 'Operadoras' },
        ].map((t) => (
          <button
            key={t.k}
            type="button"
            onClick={() => setReportTab(t.k as typeof reportTab)}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 ${
              reportTab === t.k ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            {t.l}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <select
          value={storeFilter}
          onChange={(e) => setStoreFilter(e.target.value)}
          className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
        >
          <option value="all">Todas as lojas</option>
          {stores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.code} - {s.name}
            </option>
          ))}
        </select>

        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
        >
          <option value="all">Todas categorias</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={techFilter}
          onChange={(e) => setTechFilter(e.target.value)}
          className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
        >
          <option value="all">Todos técnicos</option>
          {technicians.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
        >
          <option value="all">Todos os tipos</option>
          {Object.entries(SERVICE_TYPE_LABELS).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="min-h-[40px] rounded-xl border border-slate-200 px-2.5 text-xs"
          aria-label="Data inicial"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="min-h-[40px] rounded-xl border border-slate-200 px-2.5 text-xs"
          aria-label="Data final"
        />
      </div>

      {reportTab === 'orders' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              Atendimentos por Loja ({filteredOrders.length})
            </h2>
            {renderBars(ordersByStore)}
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Atendimentos por Técnico</h2>
            {renderBars(ordersByTech)}
          </div>
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div>
              <div className="text-xl font-bold tabular-nums text-slate-900">
                {filteredOrders.filter((o) => o.serviceType === 'preventive').length}
              </div>
              <div className="text-xs text-slate-500">Preventivas</div>
            </div>
            <div>
              <div className="text-xl font-bold tabular-nums text-slate-900">
                {filteredOrders.filter((o) => o.serviceType === 'corrective').length}
              </div>
              <div className="text-xs text-slate-500">Corretivas</div>
            </div>
            <div>
              <div className="text-xl font-bold tabular-nums text-emerald-700">
                {filteredOrders.filter((o) => o.status === 'completed').length}
              </div>
              <div className="text-xs text-slate-500">Concluídos</div>
            </div>
            <div>
              <div className="text-xl font-bold tabular-nums text-amber-700">
                {filteredOrders.filter((o) => o.status !== 'completed' && o.status !== 'cancelled').length}
              </div>
              <div className="text-xs text-slate-500">Pendentes</div>
            </div>
          </div>
        </div>
      )}

      {reportTab === 'assets' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
            <div className="px-4 py-3 text-sm font-bold text-slate-900">
              Equipamentos com Ocorrências ({recurrentAssets.length})
            </div>
            {recurrentAssets.length === 0 ? (
              <div className="p-5 text-xs text-slate-500">Nenhum equipamento com ocorrências recentes.</div>
            ) : (
              recurrentAssets.map(({ asset, rec }) => (
                <div key={asset.id} className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">
                      <span className="font-mono text-blue-700 mr-1.5">{asset.internalId}</span>
                      {asset.name}
                    </div>
                    <div className="text-slate-500">
                      {stores.find((s) => s.id === asset.storeId)?.name || 'Estoque'} · {ASSET_STATUS_LABELS[asset.status]}
                    </div>
                  </div>
                  <div className={`font-mono font-bold tabular-nums ${rec.isRecurrent ? 'text-red-700' : 'text-slate-800'}`}>
                    {rec.recentCount} OS / {settings.recurrenceWindowDays}d
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
            <div className="px-4 py-3 text-sm font-bold text-slate-900">
              Substituições Registradas ({replacements.length})
            </div>
            {replacements.length === 0 ? (
              <div className="p-5 text-xs text-slate-500">Nenhuma substituição registrada.</div>
            ) : (
              replacements.map((r) => (
                <div key={r.id} className="px-4 py-3 text-xs space-y-0.5">
                  <div className="font-semibold text-slate-900">
                    Retirado: {r.removedAssetLabel || r.removedAssetId} → Instalado:{' '}
                    {r.installedAssetLabel || 'Sem reposição'}
                  </div>
                  <div className="text-slate-500">
                    {formatDateBR(r.replacementDate || r.createdAt)} · {REPLACEMENT_REASON_LABELS[r.reason]} · Destino:{' '}
                    {REPLACEMENT_DESTINATION_LABELS[r.destination]} · {r.technicianName}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {reportTab === 'inventory' && (
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
          <div className="px-4 py-3 text-sm font-bold text-slate-900">
            Posição Atual de Estoque ({inventoryItems.length}) · {inventoryMovements.length} movimentações
          </div>
          {inventoryItems.map((i) => (
            <div key={i.id} className="px-4 py-3 flex items-center justify-between text-xs">
              <div>
                <div className="font-semibold text-slate-900">{i.name}</div>
                <div className="text-slate-500">
                  {INVENTORY_CATEGORY_LABELS[i.category]} · Mínimo: {i.minStock} {i.unit}
                </div>
              </div>
              <div className={`font-mono font-bold tabular-nums ${i.quantity <= i.minStock ? 'text-red-700' : 'text-slate-900'}`}>
                {i.quantity} {i.unit}
              </div>
            </div>
          ))}
        </div>
      )}

      {reportTab === 'internet' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Chamados por Operadora ({filteredTickets.length})</h2>
              <select
                value={providerFilter}
                onChange={(e) => setProviderFilter(e.target.value)}
                className="min-h-[36px] rounded-lg border border-slate-200 px-2.5 text-xs bg-white"
              >
                <option value="all">Todas operadoras</option>
                {providers.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            {renderBars(
              Array.from(
                filteredTickets.reduce((acc, t) => {
                  acc.set(t.provider, (acc.get(t.provider) || 0) + 1);
                  return acc;
                }, new Map<string, number>())
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
};
