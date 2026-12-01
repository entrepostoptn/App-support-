import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowDownUp, Edit3, Plus, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { formatDateBR, formatTime24 } from '../lib/formatters';
import type { InventoryCategory, InventoryItem, MovementType } from '../types';
import { INVENTORY_CATEGORY_LABELS, MOVEMENT_TYPE_LABELS } from '../types';
import { BottomSheetModal, StatusLabel } from '../components/UI';

export const InventoryModule: React.FC<{ initialFilter?: string; onToast: (m: string) => void }> = ({
  initialFilter = 'all',
  onToast,
}) => {
  const { hasPermission } = useAuth();
  const { inventoryItems, inventoryMovements, saveInventoryItem, recordInventoryMovement } = useData();

  const [tab, setTab] = useState<'items' | 'movements'>('items');
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState(initialFilter);

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [itemForm, setItemForm] = useState({
    name: '',
    category: 'parts' as InventoryCategory,
    subcategory: '',
    brand: '',
    model: '',
    serialNumber: '',
    quantity: 0,
    unit: 'un',
    storageLocation: '',
    minStock: 1,
    status: 'active' as 'active' | 'inactive',
    notes: '',
  });

  const [movModalItem, setMovModalItem] = useState<InventoryItem | null>(null);
  const [movForm, setMovForm] = useState({
    movementType: 'in' as MovementType,
    quantity: 1,
    reason: '',
    origin: '',
    destination: '',
  });

  const canManage = hasPermission('manageInventory');

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventoryItems.filter((i) => {
      if (filterMode === 'low' && i.quantity > i.minStock) return false;
      if (!q) return true;
      return (
        i.name.toLowerCase().includes(q) ||
        (i.brand || '').toLowerCase().includes(q) ||
        (i.model || '').toLowerCase().includes(q) ||
        (i.storageLocation || '').toLowerCase().includes(q)
      );
    });
  }, [inventoryItems, search, filterMode]);

  const lowCount = inventoryItems.filter((i) => i.status === 'active' && i.quantity <= i.minStock).length;

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveInventoryItem({
      ...(editingItem ? { id: editingItem.id } : {}),
      ...itemForm,
    });
    setItemModalOpen(false);
    onToast(editingItem ? 'Item atualizado.' : 'Item adicionado ao estoque.');
  };

  const handleSaveMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!movModalItem) return;
    await recordInventoryMovement({
      itemId: movModalItem.id,
      ...movForm,
    });
    setMovModalItem(null);
    onToast('Movimentação registrada.');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Estoque Técnico</h1>
          <p className="text-xs text-slate-500 tabular-nums">
            {inventoryItems.length} item(ns) · {lowCount} abaixo do mínimo
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setItemForm({
                name: '',
                category: 'parts',
                subcategory: '',
                brand: '',
                model: '',
                serialNumber: '',
                quantity: 0,
                unit: 'un',
                storageLocation: '',
                minStock: 1,
                status: 'active',
                notes: '',
              });
              setItemModalOpen(true);
            }}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-blue-700 text-white text-sm font-medium px-4 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Novo item</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setTab('items')}
          className={`min-h-[38px] px-4 rounded-lg text-xs font-medium ${
            tab === 'items' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          Itens em Estoque
        </button>
        <button
          type="button"
          onClick={() => setTab('movements')}
          className={`min-h-[38px] px-4 rounded-lg text-xs font-medium ${
            tab === 'movements' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          Movimentações ({inventoryMovements.length})
        </button>
      </div>

      {tab === 'items' ? (
        <>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar peça, cabo, marca, local..."
                className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => setFilterMode(filterMode === 'low' ? 'all' : 'low')}
              className={`min-h-[44px] px-4 rounded-xl text-xs font-medium border ${
                filterMode === 'low'
                  ? 'bg-red-50 border-red-300 text-red-800'
                  : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              Abaixo do mínimo ({lowCount})
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
            {filteredItems.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">Nenhum item encontrado.</div>
            ) : (
              filteredItems.map((item) => {
                const isLow = item.quantity <= item.minStock;
                return (
                  <div key={item.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                        <span className="truncate">{item.name}</span>
                        {isLow && <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {INVENTORY_CATEGORY_LABELS[item.category]}
                        {item.storageLocation ? ` · ${item.storageLocation}` : ''} · Mínimo:{' '}
                        <span className="tabular-nums">{item.minStock}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right mr-1">
                        <div className={`text-base font-bold tabular-nums ${isLow ? 'text-red-700' : 'text-slate-900'}`}>
                          {item.quantity} <span className="text-xs font-normal text-slate-500">{item.unit}</span>
                        </div>
                      </div>
                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setMovModalItem(item);
                              setMovForm({ movementType: 'in', quantity: 1, reason: '', origin: '', destination: '' });
                            }}
                            className="min-h-[40px] px-3 rounded-xl bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1"
                          >
                            <ArrowDownUp className="w-3.5 h-3.5" />
                            <span>Movimentar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingItem(item);
                              setItemForm({
                                name: item.name,
                                category: item.category,
                                subcategory: item.subcategory || '',
                                brand: item.brand || '',
                                model: item.model || '',
                                serialNumber: item.serialNumber || '',
                                quantity: item.quantity,
                                unit: item.unit,
                                storageLocation: item.storageLocation || '',
                                minStock: item.minStock,
                                status: item.status,
                                notes: item.notes || '',
                              });
                              setItemModalOpen(true);
                            }}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-600"
                            aria-label="Editar item"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
          {inventoryMovements.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">Nenhuma movimentação registrada.</div>
          ) : (
            inventoryMovements.map((m) => (
              <div key={m.id} className="p-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900">
                    {m.itemName} · <span className="tabular-nums">{m.quantity}</span>
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    <StatusLabel
                      label={MOVEMENT_TYPE_LABELS[m.movementType]}
                      tone={m.movementType === 'in' || m.movementType === 'return' ? 'success' : 'warning'}
                    />
                    {m.reason ? ` · ${m.reason}` : ''}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Responsável: {m.responsibleName}</div>
                </div>
                <div className="text-right text-xs text-slate-500 tabular-nums shrink-0">
                  <div>{formatDateBR(m.movementDate || m.createdAt)}</div>
                  <div>{formatTime24(m.createdAt)}</div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Create/Edit Item Modal */}
      <BottomSheetModal open={itemModalOpen} onClose={() => setItemModalOpen(false)} title={editingItem ? 'Editar Item' : 'Novo Item de Estoque'}>
        <form onSubmit={handleSaveItem} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nome do item *</label>
            <input
              required
              value={itemForm.name}
              onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
              placeholder="SSD 240GB SATA, Cabo de rede Cat6..."
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Categoria *</label>
              <select
                value={itemForm.category}
                onChange={(e) => setItemForm({ ...itemForm, category: e.target.value as InventoryCategory })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                {Object.entries(INVENTORY_CATEGORY_LABELS).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Local de armazenamento</label>
              <input
                value={itemForm.storageLocation}
                onChange={(e) => setItemForm({ ...itemForm, storageLocation: e.target.value })}
                placeholder="Sala TI / Prateleira B2"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Quantidade</label>
              <input
                type="number"
                min={0}
                value={itemForm.quantity}
                onChange={(e) => setItemForm({ ...itemForm, quantity: Number(e.target.value) })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Unidade</label>
              <input
                required
                value={itemForm.unit}
                onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })}
                placeholder="un, m, cx"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mínimo</label>
              <input
                type="number"
                min={0}
                value={itemForm.minStock}
                onChange={(e) => setItemForm({ ...itemForm, minStock: Number(e.target.value) })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>
          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-blue-700 text-white text-sm font-medium">
            Salvar item
          </button>
        </form>
      </BottomSheetModal>

      {/* Movement Modal */}
      <BottomSheetModal
        open={Boolean(movModalItem)}
        onClose={() => setMovModalItem(null)}
        title={`Movimentar: ${movModalItem?.name || ''}`}
        subtitle={`Saldo atual: ${movModalItem?.quantity ?? 0} ${movModalItem?.unit ?? ''}`}
      >
        <form onSubmit={handleSaveMovement} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tipo *</label>
              <select
                value={movForm.movementType}
                onChange={(e) => setMovForm({ ...movForm, movementType: e.target.value as MovementType })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                {Object.entries(MOVEMENT_TYPE_LABELS).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {movForm.movementType === 'adjustment' ? 'Novo saldo total *' : 'Quantidade *'}
              </label>
              <input
                type="number"
                min={0}
                required
                value={movForm.quantity}
                onChange={(e) => setMovForm({ ...movForm, quantity: Number(e.target.value) })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Motivo / Observação</label>
            <input
              value={movForm.reason}
              onChange={(e) => setMovForm({ ...movForm, reason: e.target.value })}
              placeholder="Compra, reposição na Loja 02..."
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Origem</label>
              <input
                value={movForm.origin}
                onChange={(e) => setMovForm({ ...movForm, origin: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Destino</label>
              <input
                value={movForm.destination}
                onChange={(e) => setMovForm({ ...movForm, destination: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>
          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-blue-700 text-white text-sm font-medium">
            Confirmar movimentação
          </button>
        </form>
      </BottomSheetModal>
    </div>
  );
};
