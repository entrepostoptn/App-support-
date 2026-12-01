import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BookMarked,
  ChevronRight,
  Edit3,
  Plus,
  Search,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { computeAssetRecurrence, formatDateBR, nowTime24, todayInputDate } from '../lib/formatters';
import type {
  Asset,
  MaterialUsage,
  PhysicalCondition,
  ReplacementDestination,
  ReplacementReason,
  ServiceOrder,
  ServiceOrderStatus,
  ServiceType,
} from '../types';
import {
  PHYSICAL_CONDITION_LABELS,
  REPLACEMENT_DESTINATION_LABELS,
  REPLACEMENT_REASON_LABELS,
  SERVICE_STATUS_LABELS,
  SERVICE_TYPE_LABELS,
} from '../types';
import { BottomSheetModal, PhotoPicker, StatusLabel } from '../components/UI';

interface Props {
  initialFilter?: string;
  initialOpenCreate?: boolean;
  initialStoreId?: string;
  initialAsset?: Asset | null;
  onToast: (msg: string) => void;
}

export const ServiceOrdersModule: React.FC<Props> = ({
  initialFilter = 'all',
  initialOpenCreate,
  initialStoreId,
  initialAsset,
  onToast,
}) => {
  const { currentUser, hasPermission } = useAuth();
  const {
    serviceOrders,
    stores,
    assets,
    employees,
    assetHistory,
    inventoryItems,
    categories,
    settings,
    createServiceOrder,
    updateServiceOrder,
    registerReplacement,
    recordInventoryMovement,
    saveProcedure,
  } = useData();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(initialFilter);
  const [storeFilter, setStoreFilter] = useState<string>(initialStoreId || 'all');

  const [createOpen, setCreateOpen] = useState(Boolean(initialOpenCreate || initialAsset));
  const [quickMode, setQuickMode] = useState(true);
  const [editingOrder, setEditingOrder] = useState<ServiceOrder | null>(null);
  const [detailOrder, setDetailOrder] = useState<ServiceOrder | null>(null);

  const [replaceModalOrder, setReplaceModalOrder] = useState<ServiceOrder | null>(null);
  const [saving, setSaving] = useState(false);

  const activeEmployees = employees.filter((e) => e.active);
  const defaultTechName = currentUser?.displayName || activeEmployees[0]?.name || 'Técnico';

  const [form, setForm] = useState({
    storeId: initialAsset?.storeId || initialStoreId || stores[0]?.id || '',
    assetId: initialAsset?.id || '',
    technicianId: currentUser?.employeeId || activeEmployees[0]?.id || '',
    technicianName: defaultTechName,
    openedDate: todayInputDate(),
    openedTime: nowTime24(),
    serviceType: 'corrective' as ServiceType,
    problem: '',
    diagnosis: '',
    procedureApplied: '',
    result: '',
    materialsUsed: [] as MaterialUsage[],
    photoUrls: [] as string[],
    notes: '',
    status: 'open' as ServiceOrderStatus,
    saveAsProcedure: false,
    procedureTitle: '',
  });

  const [materialPick, setMaterialPick] = useState({ itemId: '', qty: 1 });

  const [repForm, setRepForm] = useState({
    removedAssetId: '',
    reason: 'recurrence' as ReplacementReason,
    removedCondition: 'damaged' as PhysicalCondition,
    destination: 'maintenance' as ReplacementDestination,
    installedAssetId: '',
    installedLocation: '',
    notes: '',
  });

  useEffect(() => {
    if ((initialOpenCreate || initialAsset) && !editingOrder) {
      setForm((prev) => ({
        ...prev,
        storeId: prev.storeId || initialAsset?.storeId || initialStoreId || stores[0]?.id || '',
        assetId: prev.assetId || initialAsset?.id || '',
        technicianId: prev.technicianId || currentUser?.employeeId || activeEmployees[0]?.id || '',
      }));
    }
  }, [initialOpenCreate, initialAsset, initialStoreId, editingOrder, stores, currentUser?.employeeId, activeEmployees.length]);

  const canCreate = hasPermission('createServiceOrders');
  const canEdit = hasPermission('editServiceOrders');
  const canReplace = hasPermission('manageReplacements');

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return serviceOrders.filter((o) => {
      if (storeFilter !== 'all' && o.storeId !== storeFilter) return false;
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      const stName = stores.find((s) => s.id === o.storeId)?.name || '';
      return (
        o.osNumber.toLowerCase().includes(q) ||
        o.problem.toLowerCase().includes(q) ||
        o.technicianName.toLowerCase().includes(q) ||
        stName.toLowerCase().includes(q)
      );
    });
  }, [serviceOrders, stores, search, storeFilter, statusFilter]);

  const openNewOrder = () => {
    setEditingOrder(null);
    setQuickMode(true);
    setForm({
      storeId: storeFilter !== 'all' ? storeFilter : stores[0]?.id || '',
      assetId: '',
      technicianId: currentUser?.employeeId || activeEmployees[0]?.id || '',
      technicianName: defaultTechName,
      openedDate: todayInputDate(),
      openedTime: nowTime24(),
      serviceType: 'corrective',
      problem: '',
      diagnosis: '',
      procedureApplied: '',
      result: '',
      materialsUsed: [],
      photoUrls: [],
      notes: '',
      status: 'open',
      saveAsProcedure: false,
      procedureTitle: '',
    });
    setCreateOpen(true);
  };

  const openEditOrder = (order: ServiceOrder) => {
    setEditingOrder(order);
    setQuickMode(false);
    setForm({
      storeId: order.storeId,
      assetId: order.assetId || '',
      technicianId: order.technicianId || '',
      technicianName: order.technicianName,
      openedDate: order.openedDate || todayInputDate(),
      openedTime: order.openedTime || nowTime24(),
      serviceType: order.serviceType,
      problem: order.problem,
      diagnosis: order.diagnosis || '',
      procedureApplied: order.procedureApplied || '',
      result: order.result || '',
      materialsUsed: order.materialsUsed || [],
      photoUrls: order.photoUrls || [],
      notes: order.notes || '',
      status: order.status,
      saveAsProcedure: false,
      procedureTitle: '',
    });
    setDetailOrder(null);
    setCreateOpen(true);
  };

  const selectedAssetObj = assets.find((a) => a.id === form.assetId);
  const selectedAssetHistory = useMemo(
    () => (form.assetId ? assetHistory.filter((h) => h.assetId === form.assetId).slice(0, 5) : []),
    [form.assetId, assetHistory]
  );
  const selectedAssetRecurrence = useMemo(() => {
    if (!form.assetId) return null;
    return computeAssetRecurrence(
      form.assetId,
      serviceOrders,
      assetHistory,
      settings.recurrenceThresholdCount,
      settings.recurrenceWindowDays
    );
  }, [form.assetId, serviceOrders, assetHistory, settings]);

  const storeAssets = assets.filter((a) => a.storeId === form.storeId && a.status !== 'discarded');

  const handleAddMaterial = () => {
    const item = inventoryItems.find((i) => i.id === materialPick.itemId);
    if (!item || materialPick.qty <= 0) return;
    setForm({
      ...form,
      materialsUsed: [
        ...form.materialsUsed,
        { itemId: item.id, itemName: item.name, qty: materialPick.qty, unit: item.unit },
      ],
    });
    setMaterialPick({ itemId: '', qty: 1 });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const emp = employees.find((em) => em.id === form.technicianId);
      const techName = emp?.name || form.technicianName || defaultTechName;

      if (editingOrder) {
        const previousMaterialsCount = editingOrder.materialsUsed?.length || 0;
        const newlyAddedMaterials = form.materialsUsed.slice(previousMaterialsCount);

        await updateServiceOrder(
          editingOrder.id,
          {
            storeId: form.storeId,
            assetId: form.assetId || undefined,
            technicianId: form.technicianId || undefined,
            technicianName: techName,
            openedDate: form.openedDate,
            openedTime: form.openedTime,
            serviceType: form.serviceType,
            problem: form.problem,
            diagnosis: form.diagnosis || undefined,
            procedureApplied: form.procedureApplied || undefined,
            result: form.result || undefined,
            materialsUsed: form.materialsUsed,
            photoUrls: form.photoUrls,
            notes: form.notes || undefined,
            status: form.status,
          },
          editingOrder
        );

        for (const mat of newlyAddedMaterials) {
          await recordInventoryMovement({
            itemId: mat.itemId,
            movementType: 'service_use',
            quantity: mat.qty,
            reason: `Utilizado na ${editingOrder.osNumber}`,
            serviceOrderId: editingOrder.id,
            origin: 'Estoque Técnico',
            destination: stores.find((s) => s.id === form.storeId)?.name || form.storeId,
          });
        }

        if (form.saveAsProcedure && form.procedureApplied.trim()) {
          const catId = selectedAssetObj?.categoryId || categories[0]?.id || 'cat-computadores';
          await saveProcedure({
            categoryId: catId,
            subcategoryId: selectedAssetObj?.subcategoryId,
            title: form.procedureTitle.trim() || `Procedimento: ${form.problem.slice(0, 60)}`,
            description: form.diagnosis || form.problem,
            steps: form.procedureApplied.split('\n').filter(Boolean),
            photoUrls: form.photoUrls,
            relatedModel: selectedAssetObj?.model,
            status: 'published',
          });
        }

        onToast(`OS ${editingOrder.osNumber} atualizada.`);
      } else {
        const res = await createServiceOrder({
          storeId: form.storeId,
          assetId: form.assetId || undefined,
          technicianId: form.technicianId || undefined,
          technicianName: techName,
          openedDate: form.openedDate,
          openedTime: form.openedTime,
          serviceType: form.serviceType,
          problem: form.problem,
          diagnosis: form.diagnosis || undefined,
          procedureApplied: form.procedureApplied || undefined,
          result: form.result || undefined,
          materialsUsed: form.materialsUsed,
          photoUrls: form.photoUrls,
          notes: form.notes || undefined,
          status: form.status,
        });

        if (form.saveAsProcedure && form.procedureApplied.trim()) {
          const catId = selectedAssetObj?.categoryId || categories[0]?.id || 'cat-computadores';
          await saveProcedure({
            categoryId: catId,
            subcategoryId: selectedAssetObj?.subcategoryId,
            title: form.procedureTitle.trim() || `Procedimento: ${form.problem.slice(0, 60)}`,
            description: form.diagnosis || form.problem,
            steps: form.procedureApplied.split('\n').filter(Boolean),
            photoUrls: form.photoUrls,
            relatedModel: selectedAssetObj?.model,
            status: 'published',
          });
        }

        onToast(`Atendimento ${res.osNumber} registrado.`);
      }
      setCreateOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const openReplacementForOrder = (order: ServiceOrder) => {
    setReplaceModalOrder(order);
    setRepForm({
      removedAssetId: order.assetId || '',
      reason: 'recurrence',
      removedCondition: 'damaged',
      destination: 'maintenance',
      installedAssetId: '',
      installedLocation: assets.find((a) => a.id === order.assetId)?.location || '',
      notes: '',
    });
  };

  const handleConfirmReplacement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replaceModalOrder || !repForm.removedAssetId) return;
    setSaving(true);
    try {
      const removed = assets.find((a) => a.id === repForm.removedAssetId);
      const installed = assets.find((a) => a.id === repForm.installedAssetId);

      await registerReplacement({
        serviceOrderId: replaceModalOrder.id,
        storeId: replaceModalOrder.storeId,
        removedAssetId: repForm.removedAssetId,
        removedAssetLabel: removed ? `${removed.internalId} - ${removed.name}` : repForm.removedAssetId,
        removedBrand: removed?.brand,
        removedModel: removed?.model,
        removedSerial: removed?.serialNumber,
        removedAssetTag: removed?.assetTag,
        removedLocation: removed?.location,
        reason: repForm.reason,
        removedCondition: repForm.removedCondition,
        destination: repForm.destination,
        installedAssetId: installed?.id,
        installedAssetLabel: installed ? `${installed.internalId} - ${installed.name}` : undefined,
        installedBrand: installed?.brand,
        installedModel: installed?.model,
        installedSerial: installed?.serialNumber,
        installedAssetTag: installed?.assetTag,
        installedLocation: repForm.installedLocation || removed?.location,
        replacementDate: todayInputDate(),
        technicianId: replaceModalOrder.technicianId,
        technicianName: replaceModalOrder.technicianName,
        notes: repForm.notes || undefined,
      });

      setReplaceModalOrder(null);
      setDetailOrder(null);
      onToast('Substituição patrimonial registrada com rastreabilidade.');
    } finally {
      setSaving(false);
    }
  };

  const stockReserveAssets = assets.filter((a) => a.status === 'in_stock' || a.status === 'reserve');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Atendimentos e OS</h1>
          <p className="text-xs text-slate-500 tabular-nums">{serviceOrders.length} ordem(ns) de serviço</p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={openNewOrder}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium px-4 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Nova OS</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="OS, problema, técnico, loja..."
            className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-200 bg-white text-sm"
          />
        </div>
        <select
          value={storeFilter}
          onChange={(e) => setStoreFilter(e.target.value)}
          className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm"
        >
          <option value="all">Todas as lojas</option>
          {stores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.code} - {s.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm"
        >
          <option value="all">Todos os status</option>
          {Object.entries(SERVICE_STATUS_LABELS).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </div>

      {/* Orders List */}
      <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
        {filteredOrders.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Nenhum atendimento encontrado.
          </div>
        ) : (
          filteredOrders.map((o) => {
            const store = stores.find((s) => s.id === o.storeId);
            const asset = assets.find((a) => a.id === o.assetId);
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => setDetailOrder(o)}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-blue-700">{o.osNumber}</span>
                    <span className="text-slate-400">·</span>
                    <span className="font-medium text-slate-700 truncate">{store?.name || 'Loja'}</span>
                  </div>
                  <div className="text-sm font-medium text-slate-900 line-clamp-1">{o.problem}</div>
                  <div className="text-xs text-slate-500 truncate">
                    {[
                      SERVICE_TYPE_LABELS[o.serviceType],
                      asset ? asset.internalId : null,
                      o.technicianName,
                      `${formatDateBR(o.openedDate || o.createdAt)} ${o.openedTime || ''}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusLabel
                    label={SERVICE_STATUS_LABELS[o.status]}
                    tone={
                      o.status === 'completed'
                        ? 'success'
                        : o.status === 'cancelled'
                        ? 'neutral'
                        : o.status === 'open'
                        ? 'warning'
                        : 'info'
                    }
                  />
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Order Detail Modal */}
      <BottomSheetModal
        open={Boolean(detailOrder)}
        onClose={() => setDetailOrder(null)}
        title={detailOrder?.osNumber || ''}
        subtitle={
          detailOrder
            ? `${stores.find((s) => s.id === detailOrder.storeId)?.name || ''} · ${formatDateBR(
                detailOrder.openedDate || detailOrder.createdAt
              )} ${detailOrder.openedTime || ''}`
            : ''
        }
      >
        {detailOrder && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <StatusLabel
                label={SERVICE_STATUS_LABELS[detailOrder.status]}
                tone={detailOrder.status === 'completed' ? 'success' : 'info'}
              />
              <span className="text-xs text-slate-500">{SERVICE_TYPE_LABELS[detailOrder.serviceType]}</span>
            </div>

            {detailOrder.assetId && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
                Equipamento:{' '}
                <strong className="text-slate-900">
                  {(() => {
                    const a = assets.find((x) => x.id === detailOrder.assetId);
                    return a ? `${a.internalId} - ${a.name}` : detailOrder.assetId;
                  })()}
                </strong>
              </div>
            )}

            <div className="space-y-2.5">
              <div>
                <div className="text-xs font-medium text-slate-500">Problema relatado</div>
                <div className="text-slate-900 mt-0.5">{detailOrder.problem}</div>
              </div>
              {detailOrder.diagnosis && (
                <div>
                  <div className="text-xs font-medium text-slate-500">Diagnóstico</div>
                  <div className="text-slate-900 mt-0.5">{detailOrder.diagnosis}</div>
                </div>
              )}
              {detailOrder.procedureApplied && (
                <div>
                  <div className="text-xs font-medium text-slate-500">Procedimento realizado</div>
                  <div className="text-slate-900 mt-0.5 whitespace-pre-line">{detailOrder.procedureApplied}</div>
                </div>
              )}
              {detailOrder.result && (
                <div>
                  <div className="text-xs font-medium text-slate-500">Resultado</div>
                  <div className="text-emerald-800 font-medium mt-0.5">{detailOrder.result}</div>
                </div>
              )}
            </div>

            {detailOrder.materialsUsed && detailOrder.materialsUsed.length > 0 && (
              <div className="border-t border-slate-100 pt-3">
                <div className="text-xs font-medium text-slate-500 mb-1.5">Materiais utilizados</div>
                <ul className="space-y-1 text-xs text-slate-800">
                  {detailOrder.materialsUsed.map((m, idx) => (
                    <li key={idx}>
                      • {m.itemName} — <span className="tabular-nums font-medium">{m.qty} {m.unit}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {detailOrder.photoUrls && detailOrder.photoUrls.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {detailOrder.photoUrls.map((src, idx) => (
                  <img
                    key={idx}
                    src={src}
                    alt={`Anexo ${idx + 1}`}
                    className="aspect-square rounded-xl object-cover border border-slate-200"
                  />
                ))}
              </div>
            )}

            <div className="text-xs text-slate-500 pt-2 border-t border-slate-100">
              Técnico responsável: <strong className="text-slate-800">{detailOrder.technicianName}</strong>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => openEditOrder(detailOrder)}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 text-white text-xs font-medium px-4"
                >
                  <Edit3 className="w-4 h-4" />
                  Atualizar / Concluir OS
                </button>
              )}
              {canReplace && (
                <button
                  type="button"
                  onClick={() => openReplacementForOrder(detailOrder)}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-medium px-4 hover:bg-slate-50"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                  Registrar Substituição
                </button>
              )}
            </div>
          </div>
        )}
      </BottomSheetModal>

      {/* Create / Edit Service Order Modal */}
      <BottomSheetModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={editingOrder ? `Editar ${editingOrder.osNumber}` : 'Novo Atendimento (OS)'}
        subtitle={editingOrder ? 'Atualize diagnóstico, materiais ou conclusão' : 'Registro rápido para trabalho em campo'}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {!editingOrder && (
            <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <Zap className="w-4 h-4 text-blue-700" />
                <span>{quickMode ? 'Modo Rápido (5 campos)' : 'Modo Completo'}</span>
              </div>
              <button
                type="button"
                onClick={() => setQuickMode(!quickMode)}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                {quickMode ? 'Expandir campos' : 'Usar modo rápido'}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Loja *</label>
              <select
                required
                value={form.storeId}
                onChange={(e) => setForm({ ...form, storeId: e.target.value, assetId: '' })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                <option value="">Selecione a loja...</option>
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} - {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Equipamento</label>
              <select
                value={form.assetId}
                onChange={(e) => setForm({ ...form, assetId: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                <option value="">Geral / Sem equipamento específico</option>
                {storeAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.internalId} – {a.name} {a.location ? `(${a.location})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Automatic Asset History & Recurrence Insight */}
          {selectedAssetObj && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
              {selectedAssetRecurrence?.isRecurrent && (
                <div className="flex items-start gap-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg p-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
                  <div>
                    <strong>Recorrência detectada:</strong> {selectedAssetRecurrence.recentCount} atendimento(s) nos
                    últimos {settings.recurrenceWindowDays} dias. Considere avaliar substituição.
                  </div>
                </div>
              )}
              <div className="text-xs font-semibold text-slate-800">
                Histórico recente de {selectedAssetObj.internalId}
              </div>
              {selectedAssetHistory.length === 0 ? (
                <div className="text-xs text-slate-500">Sem ocorrências anteriores para este equipamento.</div>
              ) : (
                <ul className="space-y-1 text-xs text-slate-600">
                  {selectedAssetHistory.map((h) => (
                    <li key={h.id} className="truncate">
                      • <span className="tabular-nums">{formatDateBR(h.eventDate)}</span> — {h.summary}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tipo de atendimento *</label>
              <select
                required
                value={form.serviceType}
                onChange={(e) => setForm({ ...form, serviceType: e.target.value as ServiceType })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                {Object.entries(SERVICE_TYPE_LABELS).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Técnico responsável *</label>
              {activeEmployees.length > 0 ? (
                <select
                  value={form.technicianId}
                  onChange={(e) => {
                    const emp = activeEmployees.find((em) => em.id === e.target.value);
                    setForm({
                      ...form,
                      technicianId: e.target.value,
                      technicianName: emp?.name || form.technicianName,
                    });
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
                >
                  <option value="">{defaultTechName}</option>
                  {activeEmployees.map((em) => (
                    <option key={em.id} value={em.id}>
                      {em.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  required
                  value={form.technicianName}
                  onChange={(e) => setForm({ ...form, technicianName: e.target.value })}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                />
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Problema / Solicitação *</label>
            <textarea
              required
              rows={2}
              value={form.problem}
              onChange={(e) => setForm({ ...form, problem: e.target.value })}
              placeholder="Descreva o problema encontrado..."
              className="w-full rounded-xl border border-slate-300 p-3 text-sm"
            />
          </div>

          {!quickMode && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Data</label>
                  <input
                    type="date"
                    value={form.openedDate}
                    onChange={(e) => setForm({ ...form, openedDate: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Horário (24h)</label>
                  <input
                    type="time"
                    value={form.openedTime}
                    onChange={(e) => setForm({ ...form, openedTime: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as ServiceOrderStatus })}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
                  >
                    {Object.entries(SERVICE_STATUS_LABELS).map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Diagnóstico técnico</label>
                <textarea
                  rows={2}
                  value={form.diagnosis}
                  onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Procedimento realizado</label>
                <textarea
                  rows={3}
                  value={form.procedureApplied}
                  onChange={(e) => setForm({ ...form, procedureApplied: e.target.value })}
                  placeholder="Uma etapa por linha se desejar salvar como procedimento padrão..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Resultado final</label>
                <input
                  value={form.result}
                  onChange={(e) => setForm({ ...form, result: e.target.value })}
                  placeholder="Equipamento testado e operacional"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>

              {/* Materials Used */}
              <div className="space-y-2 border border-slate-200 rounded-xl p-3">
                <label className="block text-xs font-medium text-slate-700">Materiais utilizados do estoque</label>
                <div className="flex gap-2">
                  <select
                    value={materialPick.itemId}
                    onChange={(e) => setMaterialPick({ ...materialPick, itemId: e.target.value })}
                    className="flex-1 min-h-[40px] rounded-xl border border-slate-300 px-2.5 text-xs bg-white"
                  >
                    <option value="">Selecionar item...</option>
                    {inventoryItems
                      .filter((i) => i.status === 'active' && i.quantity > 0)
                      .map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name} (Disp: {i.quantity} {i.unit})
                        </option>
                      ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={materialPick.qty}
                    onChange={(e) => setMaterialPick({ ...materialPick, qty: Number(e.target.value) })}
                    className="w-16 min-h-[40px] rounded-xl border border-slate-300 px-2 text-xs text-center"
                  />
                  <button
                    type="button"
                    onClick={handleAddMaterial}
                    className="min-h-[40px] px-3 rounded-xl bg-slate-900 text-white text-xs font-medium"
                  >
                    Adicionar
                  </button>
                </div>
                {form.materialsUsed.length > 0 && (
                  <div className="space-y-1 pt-1">
                    {form.materialsUsed.map((m, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs text-slate-700 bg-slate-50 px-2.5 py-1.5 rounded-lg">
                        <span>
                          {m.itemName} ({m.qty} {m.unit})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              materialsUsed: form.materialsUsed.filter((_, i) => i !== idx),
                            })
                          }
                          className="text-red-600 font-medium"
                        >
                          Remover
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <PhotoPicker
                photos={form.photoUrls}
                onChange={(photoUrls) => setForm({ ...form, photoUrls })}
                maxPhotos={4}
                label="Fotos do atendimento"
              />

              {form.procedureApplied.trim().length > 0 && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 space-y-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-blue-900">
                    <input
                      type="checkbox"
                      checked={form.saveAsProcedure}
                      onChange={(e) => setForm({ ...form, saveAsProcedure: e.target.checked })}
                      className="w-4 h-4"
                    />
                    <BookMarked className="w-4 h-4" />
                    <span>Salvar como procedimento padrão na Base de Conhecimento</span>
                  </label>
                  {form.saveAsProcedure && (
                    <input
                      value={form.procedureTitle}
                      onChange={(e) => setForm({ ...form, procedureTitle: e.target.value })}
                      placeholder="Título do procedimento (ex.: Configuração TM-T20X)"
                      className="w-full min-h-[40px] rounded-xl border border-blue-200 bg-white px-3 text-xs"
                    />
                  )}
                </div>
              )}
            </>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium disabled:opacity-60"
          >
            {saving ? 'Salvando...' : editingOrder ? 'Salvar atualização' : 'Registrar atendimento'}
          </button>
        </form>
      </BottomSheetModal>

      {/* Equipment Replacement Modal */}
      <BottomSheetModal
        open={Boolean(replaceModalOrder)}
        onClose={() => setReplaceModalOrder(null)}
        title="Substituição de Equipamento"
        subtitle={replaceModalOrder ? `Vinculado à ${replaceModalOrder.osNumber}` : ''}
      >
        <form onSubmit={handleConfirmReplacement} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Equipamento Retirado *</label>
            <select
              required
              value={repForm.removedAssetId}
              onChange={(e) => setRepForm({ ...repForm, removedAssetId: e.target.value })}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
            >
              <option value="">Selecione o equipamento retirado...</option>
              {assets
                .filter((a) => a.storeId === replaceModalOrder?.storeId && a.status !== 'discarded')
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.internalId} – {a.name} ({a.serialNumber || 'sem S/N'})
                  </option>
                ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Motivo</label>
              <select
                value={repForm.reason}
                onChange={(e) => setRepForm({ ...repForm, reason: e.target.value as ReplacementReason })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                {Object.entries(REPLACEMENT_REASON_LABELS).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Estado físico</label>
              <select
                value={repForm.removedCondition}
                onChange={(e) => setRepForm({ ...repForm, removedCondition: e.target.value as PhysicalCondition })}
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Destino</label>
              <select
                value={repForm.destination}
                onChange={(e) => setRepForm({ ...repForm, destination: e.target.value as ReplacementDestination })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                {Object.entries(REPLACEMENT_DESTINATION_LABELS).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Equipamento Novo / Instalado (Estoque/Reserva)</label>
            <select
              value={repForm.installedAssetId}
              onChange={(e) => setRepForm({ ...repForm, installedAssetId: e.target.value })}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
            >
              <option value="">Sem reposição imediata (apenas retirada)</option>
              {stockReserveAssets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.internalId} – {a.name} ({a.brand} {a.model})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Local de instalação na loja</label>
            <input
              value={repForm.installedLocation}
              onChange={(e) => setRepForm({ ...repForm, installedLocation: e.target.value })}
              placeholder="Ex.: Caixa 02"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Observações da troca</label>
            <textarea
              rows={2}
              value={repForm.notes}
              onChange={(e) => setRepForm({ ...repForm, notes: e.target.value })}
              className="w-full rounded-xl border border-slate-300 p-3 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium disabled:opacity-60"
          >
            {saving ? 'Registrando...' : 'Confirmar substituição patrimonial'}
          </button>
        </form>
      </BottomSheetModal>
    </div>
  );
};
