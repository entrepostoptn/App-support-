import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  ClipboardPlus,
  Edit3,
  Plus,
  Search,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { computeAssetRecurrence, formatDateBR, formatTime24, todayInputDate } from '../lib/formatters';
import type { Asset, AssetStatus, PhysicalCondition } from '../types';
import { ASSET_STATUS_LABELS, PHYSICAL_CONDITION_LABELS } from '../types';
import { BottomSheetModal, CategoryVisual, PhotoPicker, StatusLabel } from '../components/UI';

interface Props {
  initialFilter?: string;
  initialAssetId?: string;
  initialStoreId?: string;
  initialOpenCreate?: boolean;
  onOpenServiceOrderForAsset: (asset: Asset) => void;
  onToast: (msg: string) => void;
}

export const AssetsModule: React.FC<Props> = ({
  initialFilter = 'all',
  initialAssetId,
  initialStoreId,
  initialOpenCreate,
  onOpenServiceOrderForAsset,
  onToast,
}) => {
  const { hasPermission } = useAuth();
  const {
    assets,
    stores,
    categories,
    subcategories,
    serviceOrders,
    assetHistory,
    settings,
    saveAsset,
  } = useData();

  const [search, setSearch] = useState('');
  const [storeFilter, setStoreFilter] = useState<string>(initialStoreId || 'all');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>(initialFilter);
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(initialAssetId || null);

  const [modalOpen, setModalOpen] = useState(Boolean(initialOpenCreate));
  const [editing, setEditing] = useState<Asset | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    categoryId: categories[0]?.id || '',
    subcategoryId: '',
    brand: '',
    model: '',
    serialNumber: '',
    assetTag: '',
    internalId: '',
    storeId: initialStoreId || '',
    location: '',
    station: '',
    ip: '',
    installedAt: todayInputDate(),
    acquiredAt: '',
    status: 'active' as AssetStatus,
    physicalCondition: 'good' as PhysicalCondition,
    photoUrl: '',
    notes: '',
  });

  useEffect(() => {
    if (initialAssetId) setSelectedAssetId(initialAssetId);
  }, [initialAssetId]);

  useEffect(() => {
    if (initialOpenCreate && !editing) {
      setForm((prev) => ({
        ...prev,
        internalId: prev.internalId || `EQP-${String(assets.length + 1).padStart(3, '0')}`,
        categoryId: prev.categoryId || categories[0]?.id || '',
        storeId: prev.storeId || initialStoreId || stores[0]?.id || '',
      }));
    }
  }, [initialOpenCreate, editing, assets.length, categories, stores, initialStoreId]);

  const canManage = hasPermission('manageAssets');

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (storeFilter !== 'all' && (a.storeId || '') !== storeFilter) return false;
      if (catFilter !== 'all' && a.categoryId !== catFilter) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.internalId.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        (a.serialNumber || '').toLowerCase().includes(q) ||
        (a.assetTag || '').toLowerCase().includes(q) ||
        (a.ip || '').toLowerCase().includes(q) ||
        (a.model || '').toLowerCase().includes(q)
      );
    });
  }, [assets, search, storeFilter, catFilter, statusFilter]);

  const openCreateModal = () => {
    setEditing(null);
    const defaultCat = categories[0]?.id || '';
    setForm({
      name: '',
      categoryId: defaultCat,
      subcategoryId: '',
      brand: '',
      model: '',
      serialNumber: '',
      assetTag: '',
      internalId: `EQP-${String(assets.length + 1).padStart(3, '0')}`,
      storeId: storeFilter !== 'all' ? storeFilter : stores[0]?.id || '',
      location: '',
      station: '',
      ip: '',
      installedAt: todayInputDate(),
      acquiredAt: '',
      status: 'active',
      physicalCondition: 'good',
      photoUrl: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (a: Asset) => {
    setEditing(a);
    setForm({
      name: a.name,
      categoryId: a.categoryId,
      subcategoryId: a.subcategoryId || '',
      brand: a.brand || '',
      model: a.model || '',
      serialNumber: a.serialNumber || '',
      assetTag: a.assetTag || '',
      internalId: a.internalId,
      storeId: a.storeId || '',
      location: a.location || '',
      station: a.station || '',
      ip: a.ip || '',
      installedAt: a.installedAt || '',
      acquiredAt: a.acquiredAt || '',
      status: a.status,
      physicalCondition: a.physicalCondition || 'good',
      photoUrl: a.photoUrl || '',
      notes: a.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const id = await saveAsset({
        ...(editing ? { id: editing.id } : {}),
        ...form,
      });
      setModalOpen(false);
      onToast(editing ? 'Equipamento atualizado.' : 'Equipamento cadastrado.');
      if (!editing) setSelectedAssetId(id);
    } finally {
      setSaving(false);
    }
  };

  const activeCategoryObj = categories.find((c) => c.id === form.categoryId);
  const applicableFields = activeCategoryObj?.applicableFields || ['serialNumber', 'assetTag', 'station', 'ip', 'acquiredAt'];
  const subOptions = subcategories.filter((s) => s.categoryId === form.categoryId && s.active);

  const selectedAsset = assets.find((a) => a.id === selectedAssetId) || null;

  const modalElement = (
    <BottomSheetModal
      open={modalOpen}
      onClose={() => setModalOpen(false)}
      title={editing ? 'Editar Equipamento' : 'Cadastrar Equipamento'}
    >
      <form onSubmit={handleSave} className="space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">ID Interno *</label>
            <input
              required
              value={form.internalId}
              onChange={(e) => setForm({ ...form, internalId: e.target.value })}
              placeholder="IMP-001"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Nome / Descrição *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Impressora Caixa 01"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Categoria *</label>
            <select
              required
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value, subcategoryId: '' })}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Subcategoria</label>
            <select
              value={form.subcategoryId}
              onChange={(e) => setForm({ ...form, subcategoryId: e.target.value })}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
            >
              <option value="">Selecione...</option>
              {subOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Marca</label>
            <input
              value={form.brand}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              placeholder="Epson, Elgin, Dell..."
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Modelo</label>
            <input
              value={form.model}
              onChange={(e) => setForm({ ...form, model: e.target.value })}
              placeholder="TM-T20X, L42 Pro..."
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Loja / Unidade</label>
            <select
              value={form.storeId}
              onChange={(e) => setForm({ ...form, storeId: e.target.value })}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
            >
              <option value="">Estoque Técnico (Sem loja)</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} - {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Localização física</label>
            <input
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="Caixa 01, Açougue, Rack..."
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {applicableFields.includes('serialNumber') && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Número de Série</label>
              <input
                value={form.serialNumber}
                onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono"
              />
            </div>
          )}
          {applicableFields.includes('assetTag') && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Patrimônio</label>
              <input
                value={form.assetTag}
                onChange={(e) => setForm({ ...form, assetTag: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono"
              />
            </div>
          )}
          {applicableFields.includes('station') && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Caixa / Estação</label>
              <input
                value={form.station}
                onChange={(e) => setForm({ ...form, station: e.target.value })}
                placeholder="PDV-01"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          )}
          {applicableFields.includes('ip') && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">IP</label>
              <input
                value={form.ip}
                onChange={(e) => setForm({ ...form, ip: e.target.value })}
                placeholder="192.168.1.50"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono"
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as AssetStatus })}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
            >
              {Object.entries(ASSET_STATUS_LABELS).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Estado físico</label>
            <select
              value={form.physicalCondition}
              onChange={(e) => setForm({ ...form, physicalCondition: e.target.value as PhysicalCondition })}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
            >
              {Object.entries(PHYSICAL_CONDITION_LABELS).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Data de instalação</label>
            <input
              type="date"
              value={form.installedAt}
              onChange={(e) => setForm({ ...form, installedAt: e.target.value })}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Observações</label>
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            className="w-full rounded-xl border border-slate-300 p-3 text-sm"
          />
        </div>

        <PhotoPicker
          photos={form.photoUrl ? [form.photoUrl] : []}
          onChange={(arr) => setForm({ ...form, photoUrl: arr[0] || '' })}
          maxPhotos={1}
          label="Foto do equipamento (opcional)"
        />

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[46px] rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium disabled:opacity-60"
        >
          {saving ? 'Salvando...' : editing ? 'Salvar alterações' : 'Cadastrar equipamento'}
        </button>
      </form>
    </BottomSheetModal>
  );

  // Individual Equipment Record (Ficha Individual)
  if (selectedAsset) {
    const cat = categories.find((c) => c.id === selectedAsset.categoryId);
    const sub = subcategories.find((s) => s.id === selectedAsset.subcategoryId);
    const store = stores.find((s) => s.id === selectedAsset.storeId);
    const timeline = assetHistory.filter((h) => h.assetId === selectedAsset.id);
    const recurrence = computeAssetRecurrence(
      selectedAsset.id,
      serviceOrders,
      assetHistory,
      settings.recurrenceThresholdCount,
      settings.recurrenceWindowDays
    );

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSelectedAssetId(null)}
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar para equipamentos</span>
          </button>

          <div className="flex items-center gap-2">
            {hasPermission('createServiceOrders') && (
              <button
                type="button"
                onClick={() => onOpenServiceOrderForAsset(selectedAsset)}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-blue-700 text-white text-xs font-medium px-3"
              >
                <ClipboardPlus className="w-3.5 h-3.5" />
                Abrir OS
              </button>
            )}
            {canManage && (
              <button
                type="button"
                onClick={() => openEditModal(selectedAsset)}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-medium px-3"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Editar
              </button>
            )}
          </div>
        </div>

        {/* Recurrence Alert Banner */}
        {recurrence.isRecurrent && (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="text-sm font-bold text-red-900">
                Alerta de Recorrência ({recurrence.recentCount} ocorrências nos últimos {settings.recurrenceWindowDays} dias)
              </div>
              <p className="text-xs text-red-800">
                Este equipamento ultrapassou o limite configurado ({settings.recurrenceThresholdCount} atendimentos).
                Avalie uma substituição preventiva ou definitiva durante o atendimento.
              </p>
            </div>
          </div>
        )}

        {/* Asset Profile Card */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="grid grid-cols-1 sm:grid-cols-3">
            <div className="sm:col-span-1 bg-slate-100">
              <CategoryVisual
                imageUrl={selectedAsset.photoUrl || cat?.imageUrl}
                iconKey={cat?.iconKey}
                alt={selectedAsset.name}
                className="w-full h-48 sm:h-full"
              />
            </div>
            <div className="sm:col-span-2 p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-mono font-semibold text-blue-700">{selectedAsset.internalId}</div>
                  <h1 className="text-lg font-bold text-slate-900">{selectedAsset.name}</h1>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {[cat?.name, sub?.name].filter(Boolean).join(' · ')}
                  </div>
                </div>
                <StatusLabel
                  label={ASSET_STATUS_LABELS[selectedAsset.status]}
                  tone={
                    selectedAsset.status === 'active'
                      ? 'success'
                      : selectedAsset.status === 'awaiting_replacement' || selectedAsset.status === 'discarded'
                      ? 'danger'
                      : 'warning'
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs pt-2 border-t border-slate-100">
                <div>
                  <span className="text-slate-500">Marca / Modelo</span>
                  <div className="font-medium text-slate-900">
                    {[selectedAsset.brand, selectedAsset.model].filter(Boolean).join(' ') || '—'}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Número de Série</span>
                  <div className="font-mono text-slate-900">{selectedAsset.serialNumber || '—'}</div>
                </div>
                <div>
                  <span className="text-slate-500">Patrimônio</span>
                  <div className="font-mono text-slate-900">{selectedAsset.assetTag || '—'}</div>
                </div>
                <div>
                  <span className="text-slate-500">Loja Atual</span>
                  <div className="font-medium text-slate-900">
                    {store ? `${store.code} - ${store.name}` : selectedAsset.status === 'in_stock' ? 'Estoque Técnico' : '—'}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Localização / Estação</span>
                  <div className="font-medium text-slate-900">
                    {[selectedAsset.location, selectedAsset.station].filter(Boolean).join(' · ') || '—'}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">IP / Instalação</span>
                  <div className="font-mono text-slate-900">
                    {selectedAsset.ip || '—'} · {formatDateBR(selectedAsset.installedAt)}
                  </div>
                </div>
              </div>

              {selectedAsset.notes && (
                <div className="text-xs text-slate-600 bg-slate-50 rounded-xl p-3 border border-slate-100">
                  {selectedAsset.notes}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Full Chronological Timeline */}
        <section className="space-y-2.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Linha do Tempo Patrimonial ({timeline.length})
          </h2>
          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
            {timeline.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Nenhum evento histórico registrado para este equipamento.
              </div>
            ) : (
              timeline.map((ev) => (
                <div key={ev.id} className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-900">{ev.summary}</span>
                    <span className="text-slate-500 tabular-nums shrink-0">
                      {formatDateBR(ev.eventDate || ev.createdAt)} · {formatTime24(ev.createdAt)}
                    </span>
                  </div>
                  {ev.problem && <div className="text-xs text-slate-700">Problema: {ev.problem}</div>}
                  {ev.diagnosis && <div className="text-xs text-slate-700">Diagnóstico: {ev.diagnosis}</div>}
                  {ev.solution && <div className="text-xs text-emerald-800">Solução: {ev.solution}</div>}
                  <div className="text-[11px] text-slate-500">Técnico: {ev.technicianName}</div>
                  {ev.photoUrls && ev.photoUrls.length > 0 && (
                    <div className="flex gap-2 pt-1 overflow-x-auto">
                      {ev.photoUrls.map((src, idx) => (
                        <img
                          key={idx}
                          src={src}
                          alt="Registro"
                          className="w-16 h-16 rounded-lg object-cover border border-slate-200 shrink-0"
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
        {modalElement}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Equipamentos e Patrimônio</h1>
          <p className="text-xs text-slate-500 tabular-nums">{assets.length} equipamento(s) rastreado(s)</p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium px-4 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Novo</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ID, série, patrimônio, IP..."
            className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-200 bg-white text-sm"
          />
        </div>
        <select
          value={storeFilter}
          onChange={(e) => setStoreFilter(e.target.value)}
          className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm"
        >
          <option value="all">Todas as lojas</option>
          <option value="">Sem loja / Estoque</option>
          {stores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.code} - {s.name}
            </option>
          ))}
        </select>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm"
        >
          <option value="all">Todas as categorias</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm"
        >
          <option value="all">Todos os status</option>
          {Object.entries(ASSET_STATUS_LABELS).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </div>

      {/* Assets List */}
      <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
        {filteredAssets.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Nenhum equipamento encontrado com os filtros selecionados.
          </div>
        ) : (
          filteredAssets.map((a) => {
            const store = stores.find((s) => s.id === a.storeId);
            const cat = categories.find((c) => c.id === a.categoryId);
            const rec = computeAssetRecurrence(
              a.id,
              serviceOrders,
              assetHistory,
              settings.recurrenceThresholdCount,
              settings.recurrenceWindowDays
            );
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => setSelectedAssetId(a.id)}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <CategoryVisual
                    imageUrl={a.photoUrl || cat?.imageUrl}
                    iconKey={cat?.iconKey}
                    alt={a.name}
                    className="w-12 h-12 rounded-xl shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate flex items-center gap-1.5">
                      <span className="font-mono text-xs text-blue-700">{a.internalId}</span>
                      <span className="truncate">{a.name}</span>
                      {rec.isRecurrent && (
                        <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" aria-label="Recorrência" />
                      )}
                    </div>
                    <div className="text-xs text-slate-500 truncate mt-0.5">
                      {[
                        store ? `${store.code} - ${store.name}` : 'Estoque Técnico',
                        a.location || a.station,
                        a.serialNumber ? `S/N ${a.serialNumber}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusLabel
                    label={ASSET_STATUS_LABELS[a.status]}
                    tone={
                      a.status === 'active'
                        ? 'success'
                        : a.status === 'awaiting_replacement' || a.status === 'discarded'
                        ? 'danger'
                        : 'warning'
                    }
                  />
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              </button>
            );
          })
        )}
      </div>

      {modalElement}
    </div>
  );
};
