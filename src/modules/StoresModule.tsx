import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Edit3,
  MapPin,
  Phone,
  Plus,
  Search,
  User,
  Wifi,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { formatDateBR, formatTime24 } from '../lib/formatters';
import {
  formatElapsedTimePT,
  getEffectivePendencyColumn,
  getPendencyDisplayStatusLabel,
  isPendencyOverdue,
  parseTimeMs,
} from '../lib/pendencyHelpers';
import type { ActiveRoute, Store } from '../types';
import {
  ASSET_STATUS_LABELS,
  CONNECTION_STATUS_LABELS,
  PENDENCY_CATEGORY_LABELS,
  PENDENCY_PRIORITY_LABELS,
  PROVIDER_TICKET_STATUS_LABELS,
  SERVICE_STATUS_LABELS,
} from '../types';
import { BottomSheetModal, CategoryVisual, PhotoPicker, StatusLabel } from '../components/UI';

interface Props {
  initialFilter?: string;
  initialStoreId?: string;
  onOpenAsset: (assetId: string) => void;
  onNavigate: (route: ActiveRoute, opts?: { storeId?: string; openCreate?: boolean; filter?: string }) => void;
  onToast: (msg: string) => void;
}

export const StoresModule: React.FC<Props> = ({
  initialFilter = 'all',
  initialStoreId,
  onOpenAsset,
  onNavigate,
  onToast,
}) => {
  const { hasPermission } = useAuth();
  const {
    stores,
    categories,
    assets,
    serviceOrders,
    replacements,
    internetConnections,
    providerTickets,
    procedures,
    credentials,
    pendingTasks,
    saveStore,
  } = useData();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(initialFilter);
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(initialStoreId || null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [storeSection, setStoreSection] = useState<'overview' | 'pendencies' | 'orders' | 'internet' | 'procedures' | 'access'>('overview');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Store | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    code: '',
    name: '',
    tradeName: '',
    address: '',
    city: '',
    state: '',
    zipCode: '',
    phone: '',
    localManager: '',
    notes: '',
    status: 'active' as 'active' | 'inactive',
    photoUrls: [] as string[],
  });

  const canManage = hasPermission('manageStores');

  const filteredStores = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stores.filter((s) => {
      if (statusFilter === 'active' && s.status !== 'active') return false;
      if (statusFilter === 'inactive' && s.status !== 'inactive') return false;
      if (!q) return true;
      return (
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        (s.tradeName || '').toLowerCase().includes(q) ||
        (s.city || '').toLowerCase().includes(q)
      );
    });
  }, [stores, search, statusFilter]);

  const openCreateModal = () => {
    setEditing(null);
    setForm({
      code: '',
      name: '',
      tradeName: '',
      address: '',
      city: '',
      state: '',
      zipCode: '',
      phone: '',
      localManager: '',
      notes: '',
      status: 'active',
      photoUrls: [],
    });
    setModalOpen(true);
  };

  const openEditModal = (st: Store) => {
    setEditing(st);
    setForm({
      code: st.code,
      name: st.name,
      tradeName: st.tradeName || '',
      address: st.address || '',
      city: st.city || '',
      state: st.state || '',
      zipCode: st.zipCode || '',
      phone: st.phone || '',
      localManager: st.localManager || '',
      notes: st.notes || '',
      status: st.status,
      photoUrls: st.photoUrls || [],
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const id = await saveStore({
        ...(editing ? { id: editing.id } : {}),
        ...form,
      });
      setModalOpen(false);
      onToast(editing ? 'Loja atualizada com sucesso.' : 'Loja cadastrada com sucesso.');
      if (!editing) setSelectedStoreId(id);
    } finally {
      setSaving(false);
    }
  };

  const selectedStore = stores.find((s) => s.id === selectedStoreId) || null;

  // Store Individual Page
  if (selectedStore) {
    const storeAssets = assets.filter((a) => a.storeId === selectedStore.id && a.status !== 'discarded' && a.status !== 'in_stock');
    const storeOrders = serviceOrders.filter((o) => o.storeId === selectedStore.id);
    const storeReplacements = replacements.filter((r) => r.storeId === selectedStore.id);
    const storeConnections = internetConnections.filter((c) => c.storeId === selectedStore.id);
    const storeTickets = providerTickets.filter((t) => t.storeId === selectedStore.id);
    const storeCategoryIds = new Set(storeAssets.map((a) => a.categoryId));
    const relatedProcedures = procedures.filter((p) => storeCategoryIds.has(p.categoryId));
    const storeCredentials = credentials.filter((c) => c.storeId === selectedStore.id);
    const nowMs = Date.now();
    const storePendencies = pendingTasks.filter((t) => t.storeId === selectedStore.id);
    const storeOpenPendencies = storePendencies.filter((t) => getEffectivePendencyColumn(t, nowMs) !== 'completed');
    const storeClosedPendencies = storePendencies.filter((t) => getEffectivePendencyColumn(t, nowMs) === 'completed');

    const activeCatCards = categories
      .filter((c) => c.active)
      .map((cat) => ({
        category: cat,
        items: storeAssets.filter((a) => a.categoryId === cat.id),
      }))
      .filter((entry) => entry.items.length > 0 || storeAssets.length === 0);

    const focusedCategory = categories.find((c) => c.id === selectedCategoryId);
    const focusedAssets = focusedCategory
      ? storeAssets.filter((a) => a.categoryId === focusedCategory.id)
      : [];

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (selectedCategoryId) {
                setSelectedCategoryId(null);
              } else {
                setSelectedStoreId(null);
                setStoreSection('overview');
              }
            }}
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{selectedCategoryId ? `Voltar para ${selectedStore.name}` : 'Todas as lojas'}</span>
          </button>

          {canManage && !selectedCategoryId && (
            <button
              type="button"
              onClick={() => openEditModal(selectedStore)}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Editar loja
            </button>
          )}
        </div>

        {/* Store Header Summary */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-mono text-slate-500">{selectedStore.code}</div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900">{selectedStore.name}</h1>
              {selectedStore.tradeName && (
                <p className="text-xs text-slate-500">{selectedStore.tradeName}</p>
              )}
            </div>
            <StatusLabel
              label={selectedStore.status === 'active' ? 'Ativa' : 'Inativa'}
              tone={selectedStore.status === 'active' ? 'success' : 'neutral'}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-600 pt-1">
            {selectedStore.address && (
              <div className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">
                  {selectedStore.address}
                  {selectedStore.city ? `, ${selectedStore.city}` : ''}
                  {selectedStore.state ? `/${selectedStore.state}` : ''}
                </span>
              </div>
            )}
            {selectedStore.phone && (
              <div className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="tabular-nums">{selectedStore.phone}</span>
              </div>
            )}
            {selectedStore.localManager && (
              <div className="flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">Resp.: {selectedStore.localManager}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 text-xs text-slate-600">
            <span>
              <strong className="text-slate-900 tabular-nums">{storeAssets.length}</strong> equipamentos
            </span>
            <span>
              <strong className="text-slate-900 tabular-nums">{storeOpenPendencies.length}</strong> pendências abertas
            </span>
            <span>
              <strong className="text-slate-900 tabular-nums">{storeOrders.length}</strong> atendimentos
            </span>
            <span>
              <strong className="text-slate-900 tabular-nums">{storeReplacements.length}</strong> trocas
            </span>
            <span>
              <strong className="text-slate-900 tabular-nums">{storeConnections.length}</strong> links internet
            </span>
          </div>
        </div>

        {/* Category Drill-down View */}
        {focusedCategory ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {focusedCategory.name} ({focusedAssets.length})
              </h2>
              {hasPermission('manageAssets') && (
                <button
                  type="button"
                  onClick={() => onNavigate('assets', { storeId: selectedStore.id, openCreate: true })}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-blue-700 text-white text-xs font-medium px-3"
                >
                  <Plus className="w-4 h-4" />
                  Novo equipamento
                </button>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
              {focusedAssets.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  Nenhum equipamento cadastrado nesta categoria para esta loja.
                </div>
              ) : (
                focusedAssets.map((asset) => (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => onOpenAsset(asset.id)}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        <span className="font-mono text-xs text-blue-700 mr-1.5">{asset.internalId}</span>
                        {asset.name}
                      </div>
                      <div className="text-xs text-slate-500 truncate mt-0.5">
                        {[asset.brand, asset.model, asset.location || asset.station].filter(Boolean).join(' · ') || 'Sem localização'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusLabel
                        label={ASSET_STATUS_LABELS[asset.status]}
                        tone={
                          asset.status === 'active'
                            ? 'success'
                            : asset.status === 'awaiting_replacement'
                            ? 'danger'
                            : 'warning'
                        }
                      />
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Store Module Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {[
                { key: 'overview', label: 'Inventário' },
                ...(hasPermission('viewPendencies') ? [{ key: 'pendencies', label: `Pendências (${storeOpenPendencies.length})` }] : []),
                { key: 'orders', label: `Atendimentos (${storeOrders.length})` },
                { key: 'internet', label: `Internet (${storeConnections.length})` },
                { key: 'procedures', label: `Procedimentos (${relatedProcedures.length})` },
                ...(hasPermission('viewCredentials') ? [{ key: 'access', label: `Acessos (${storeCredentials.length})` }] : []),
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setStoreSection(t.key as typeof storeSection)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    storeSection === t.key
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {storeSection === 'overview' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">Equipamentos por Categoria</h2>
                  {hasPermission('manageAssets') && (
                    <button
                      type="button"
                      onClick={() => onNavigate('assets', { storeId: selectedStore.id, openCreate: true })}
                      className="min-h-[38px] inline-flex items-center gap-1 rounded-xl bg-blue-700 text-white text-xs font-medium px-3"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Equipamento
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {activeCatCards.map(({ category, items }) => (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => setSelectedCategoryId(category.id)}
                      className="bg-white border border-slate-200 hover:border-slate-300 rounded-2xl overflow-hidden text-left transition-colors active:scale-[0.98]"
                    >
                      <CategoryVisual
                        imageUrl={category.imageUrl}
                        iconKey={category.iconKey}
                        alt={category.name}
                        className="w-full h-24"
                      />
                      <div className="p-3">
                        <div className="text-xs font-semibold text-slate-900 truncate">{category.name}</div>
                        <div className="text-lg font-bold text-blue-700 tabular-nums mt-0.5">{items.length}</div>
                      </div>
                    </button>
                  ))}
                </div>

                {selectedStore.notes && (
                  <div className="bg-white border border-slate-200 rounded-2xl p-4">
                    <h3 className="text-xs font-semibold text-slate-900 mb-1">Observações da loja</h3>
                    <p className="text-xs text-slate-600 whitespace-pre-line">{selectedStore.notes}</p>
                  </div>
                )}

                {selectedStore.photoUrls && selectedStore.photoUrls.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {selectedStore.photoUrls.map((src, i) => (
                      <img
                        key={i}
                        src={src}
                        alt={`Foto ${selectedStore.name} ${i + 1}`}
                        className="aspect-video w-full object-cover rounded-xl border border-slate-200"
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {storeSection === 'pendencies' && hasPermission('viewPendencies') && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Pendências de TI da Loja ({storeOpenPendencies.length} abertas)
                  </h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate('pendencies', { storeId: selectedStore.id })}
                      className="min-h-[38px] inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-medium px-3"
                    >
                      Abrir no Kanban
                    </button>
                    {hasPermission('managePendencies') && (
                      <button
                        type="button"
                        onClick={() => onNavigate('pendencies', { storeId: selectedStore.id, openCreate: true })}
                        className="min-h-[38px] inline-flex items-center gap-1 rounded-xl bg-blue-700 text-white text-xs font-medium px-3"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Nova pendência
                      </button>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
                  {storeOpenPendencies.length === 0 ? (
                    <div className="p-5 text-center text-xs text-slate-500">
                      Nenhuma pendência em aberto nesta loja.
                    </div>
                  ) : (
                    storeOpenPendencies.map((t) => {
                      const col = getEffectivePendencyColumn(t, nowMs);
                      const overdue = isPendencyOverdue(t, nowMs);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => onNavigate('pendencies', { storeId: selectedStore.id })}
                          className="w-full p-4 text-left hover:bg-slate-50 space-y-1 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900 truncate">{t.title}</span>
                            <StatusLabel
                              label={getPendencyDisplayStatusLabel(t, nowMs)}
                              tone={col === 'alert' ? 'danger' : col === 'in_progress' ? 'info' : 'warning'}
                            />
                          </div>
                          {t.description && (
                            <div className="text-xs text-slate-600 line-clamp-2">{t.description}</div>
                          )}
                          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                            <span>{PENDENCY_CATEGORY_LABELS[t.category]}</span>
                            <span>Resp.: {t.responsibleName}</span>
                            <span>Prioridade: {PENDENCY_PRIORITY_LABELS[t.priority]}</span>
                            <span className={`tabular-nums ${overdue ? 'text-red-700 font-semibold' : ''}`}>
                              {formatDateBR(t.openedAt)} · {formatElapsedTimePT(t.openedAt, nowMs)}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                {storeClosedPendencies.length > 0 && (
                  <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
                    <div className="px-4 py-3 text-xs font-semibold text-slate-900">
                      Histórico concluído nesta loja ({storeClosedPendencies.length})
                    </div>
                    {storeClosedPendencies.slice(0, 10).map((t) => (
                      <div key={t.id} className="p-4 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900 truncate">{t.title}</span>
                          <StatusLabel
                            label={t.status === 'completed' ? 'Concluído' : 'Cancelado'}
                            tone={t.status === 'completed' ? 'success' : 'neutral'}
                          />
                        </div>
                        <div className="text-slate-500">
                          {PENDENCY_CATEGORY_LABELS[t.category]} · Concluída em{' '}
                          {formatDateBR(t.completedAt || t.updatedAt)} {formatTime24(t.completedAt || t.updatedAt)} por{' '}
                          {t.completedByName || t.responsibleName}
                          {t.completedAt && t.openedAt
                            ? ` (${formatElapsedTimePT(t.openedAt, parseTimeMs(t.completedAt))})`
                            : ''}
                        </div>
                        {t.completionNotes && (
                          <div className="text-slate-600">{t.completionNotes}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {storeSection === 'orders' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">Histórico de Atendimentos & Trocas</h2>
                  {hasPermission('createServiceOrders') && (
                    <button
                      type="button"
                      onClick={() => onNavigate('serviceOrders', { storeId: selectedStore.id, openCreate: true })}
                      className="min-h-[38px] inline-flex items-center gap-1 rounded-xl bg-blue-700 text-white text-xs font-medium px-3"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Nova OS
                    </button>
                  )}
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
                  {storeOrders.length === 0 ? (
                    <div className="p-5 text-center text-xs text-slate-500">Sem atendimentos nesta loja.</div>
                  ) : (
                    storeOrders.map((o) => (
                      <div key={o.id} className="p-4 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-blue-700">{o.osNumber}</span>
                          <StatusLabel
                            label={SERVICE_STATUS_LABELS[o.status]}
                            tone={o.status === 'completed' ? 'success' : o.status === 'open' ? 'warning' : 'info'}
                          />
                        </div>
                        <div className="text-sm font-medium text-slate-900">{o.problem}</div>
                        <div className="text-xs text-slate-500">
                          {formatDateBR(o.openedDate || o.createdAt)} · {o.technicianName}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {storeReplacements.length > 0 && (
                  <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
                    <div className="px-4 py-3 text-xs font-semibold text-slate-900">Equipamentos substituídos</div>
                    {storeReplacements.map((r) => (
                      <div key={r.id} className="p-4 text-xs space-y-0.5">
                        <div className="font-medium text-slate-900">
                          Retirado: {r.removedAssetLabel || r.removedAssetId} → Instalado:{' '}
                          {r.installedAssetLabel || 'Sem reposição imediata'}
                        </div>
                        <div className="text-slate-500">
                          {formatDateBR(r.replacementDate || r.createdAt)} · {r.technicianName}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {storeSection === 'internet' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">Internet / Operadoras</h2>
                  {hasPermission('manageInternet') && (
                    <button
                      type="button"
                      onClick={() => onNavigate('internet', { storeId: selectedStore.id, openCreate: true })}
                      className="min-h-[38px] inline-flex items-center gap-1 rounded-xl bg-blue-700 text-white text-xs font-medium px-3"
                    >
                      <Wifi className="w-3.5 h-3.5" />
                      Novo chamado
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {storeConnections.length === 0 ? (
                    <div className="col-span-full bg-white border border-slate-200 rounded-2xl p-5 text-center text-xs text-slate-500">
                      Nenhuma conexão cadastrada nesta loja.
                    </div>
                  ) : (
                    storeConnections.map((conn) => (
                      <div key={conn.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <div className="text-sm font-semibold text-slate-900">{conn.name}</div>
                          <StatusLabel
                            label={CONNECTION_STATUS_LABELS[conn.status]}
                            tone={conn.status === 'active' ? 'success' : conn.status === 'down' ? 'danger' : 'warning'}
                          />
                        </div>
                        <div className="text-xs text-slate-600">
                          Operadora: <strong>{conn.provider}</strong>
                          {conn.connectionType ? ` · ${conn.connectionType}` : ''}
                        </div>
                        {conn.ip && <div className="text-xs font-mono text-slate-500">IP: {conn.ip}</div>}
                      </div>
                    ))
                  )}
                </div>

                {storeTickets.length > 0 && (
                  <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
                    <div className="px-4 py-3 text-xs font-semibold text-slate-900">Últimos chamados de operadoras</div>
                    {storeTickets.map((t) => (
                      <div key={t.id} className="p-4 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900">
                            {t.provider} · Protocolo <span className="font-mono">{t.protocol}</span>
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            {formatDateBR(t.openedDate || t.createdAt)} · {t.reason}
                          </div>
                        </div>
                        <StatusLabel
                          label={PROVIDER_TICKET_STATUS_LABELS[t.status]}
                          tone={t.status === 'resolved' || t.status === 'closed' ? 'success' : 'warning'}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {storeSection === 'procedures' && (
              <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
                {relatedProcedures.length === 0 ? (
                  <div className="p-5 text-center text-xs text-slate-500">
                    Nenhum procedimento vinculado às categorias desta loja.
                  </div>
                ) : (
                  relatedProcedures.map((proc) => (
                    <button
                      key={proc.id}
                      type="button"
                      onClick={() => onNavigate('procedures')}
                      className="w-full p-4 text-left hover:bg-slate-50 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">{proc.title}</div>
                        <div className="text-xs text-slate-500">
                          v{proc.version} · {proc.steps.length} etapas
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  ))
                )}
              </div>
            )}

            {storeSection === 'access' && hasPermission('viewCredentials') && (
              <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
                {storeCredentials.length === 0 ? (
                  <div className="p-5 text-center text-xs text-slate-500">Nenhuma credencial vinculada a esta loja.</div>
                ) : (
                  storeCredentials.map((cred) => (
                    <button
                      key={cred.id}
                      type="button"
                      onClick={() => onNavigate('credentials')}
                      className="w-full p-4 text-left hover:bg-slate-50 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-sm font-medium text-slate-900">{cred.name}</div>
                        <div className="text-xs text-slate-500">
                          {cred.category} {cred.username ? `· Usuário: ${cred.username}` : ''}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </button>
                  ))
                )}
              </div>
            )}
          </>
        )}

        {/* Store Edit Modal */}
        <BottomSheetModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={editing ? 'Editar Loja' : 'Nova Loja'}
        >
          <form id="store-form" onSubmit={handleSave} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Código *</label>
                <input
                  required
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="LJ-01"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Nome da Loja *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Loja 01 - Centro"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nome Fantasia</label>
                <input
                  value={form.tradeName}
                  onChange={(e) => setForm({ ...form, tradeName: e.target.value })}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as 'active' | 'inactive' })}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
                >
                  <option value="active">Ativa</option>
                  <option value="inactive">Inativa</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Endereço</label>
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Cidade</label>
                <input
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">UF</label>
                <input
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  placeholder="SP"
                  maxLength={2}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">CEP</label>
                <input
                  value={form.zipCode}
                  onChange={(e) => setForm({ ...form, zipCode: e.target.value })}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Telefone</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Responsável Local</label>
                <input
                  value={form.localManager}
                  onChange={(e) => setForm({ ...form, localManager: e.target.value })}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Observações</label>
              <textarea
                rows={3}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full rounded-xl border border-slate-300 p-3 text-sm"
              />
            </div>

            <PhotoPicker
              photos={form.photoUrls}
              onChange={(photoUrls) => setForm({ ...form, photoUrls })}
              maxPhotos={4}
              label="Fotos da unidade (opcional)"
            />

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[46px] rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium disabled:opacity-60"
            >
              {saving ? 'Salvando...' : editing ? 'Salvar alterações' : 'Cadastrar loja'}
            </button>
          </form>
        </BottomSheetModal>
      </div>
    );
  }

  // Stores List View
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Lojas e Unidades</h1>
          <p className="text-xs text-slate-500 tabular-nums">{stores.length} unidade(s) cadastrada(s)</p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium px-4 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Nova loja</span>
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por código, nome ou cidade..."
            className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl self-start">
          {[
            { k: 'all', l: 'Todas' },
            { k: 'active', l: 'Ativas' },
            { k: 'inactive', l: 'Inativas' },
          ].map((f) => (
            <button
              key={f.k}
              type="button"
              onClick={() => setStatusFilter(f.k)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors ${
                statusFilter === f.k ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {f.l}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filteredStores.length === 0 ? (
          <div className="col-span-full bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
            Nenhuma loja encontrada.
          </div>
        ) : (
          filteredStores.map((st) => {
            const count = assets.filter((a) => a.storeId === st.id && a.status !== 'discarded' && a.status !== 'in_stock').length;
            const openOs = serviceOrders.filter((o) => o.storeId === st.id && o.status !== 'completed' && o.status !== 'cancelled').length;
            const openPend = pendingTasks.filter((t) => t.storeId === st.id && getEffectivePendencyColumn(t) !== 'completed').length;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setSelectedStoreId(st.id)}
                className="bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-4 text-left space-y-2.5 transition-colors active:scale-[0.99]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-mono text-slate-500">{st.code}</div>
                    <div className="text-base font-semibold text-slate-900 truncate">{st.name}</div>
                  </div>
                  <StatusLabel
                    label={st.status === 'active' ? 'Ativa' : 'Inativa'}
                    tone={st.status === 'active' ? 'success' : 'neutral'}
                  />
                </div>
                {(st.city || st.localManager) && (
                  <div className="text-xs text-slate-500 truncate">
                    {[st.city ? `${st.city}${st.state ? `/${st.state}` : ''}` : null, st.localManager].filter(Boolean).join(' · ')}
                  </div>
                )}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                  <span className="tabular-nums truncate">
                    <strong>{count}</strong> equip. · <strong>{openOs}</strong> OS ·{' '}
                    <strong className={openPend > 0 ? 'text-amber-700' : ''}>{openPend}</strong> pend.
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Store Create/Edit Modal */}
      <BottomSheetModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar Loja' : 'Nova Loja'}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Código *</label>
              <input
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="LJ-01"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Nome da Loja *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Loja 01 - Centro"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nome Fantasia</label>
              <input
                value={form.tradeName}
                onChange={(e) => setForm({ ...form, tradeName: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as 'active' | 'inactive' })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                <option value="active">Ativa</option>
                <option value="inactive">Inativa</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Endereço</label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Cidade</label>
              <input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">UF</label>
              <input
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                maxLength={2}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">CEP</label>
              <input
                value={form.zipCode}
                onChange={(e) => setForm({ ...form, zipCode: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Telefone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Responsável Local</label>
              <input
                value={form.localManager}
                onChange={(e) => setForm({ ...form, localManager: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Observações</label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full rounded-xl border border-slate-300 p-3 text-sm"
            />
          </div>

          <PhotoPicker
            photos={form.photoUrls}
            onChange={(photoUrls) => setForm({ ...form, photoUrls })}
            maxPhotos={4}
            label="Fotos da unidade (opcional)"
          />

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium disabled:opacity-60"
          >
            {saving ? 'Salvando...' : 'Cadastrar loja'}
          </button>
        </form>
      </BottomSheetModal>
    </div>
  );
};
