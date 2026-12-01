import React, { useMemo, useState } from 'react';
import { ChevronRight, Plus, Wifi } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { formatDateBR, nowTime24, todayInputDate } from '../lib/formatters';
import type { InternetConnection, ProviderTicket, ProviderTicketStatus } from '../types';
import { CONNECTION_STATUS_LABELS, PROVIDER_TICKET_STATUS_LABELS } from '../types';
import { BottomSheetModal, StatusLabel } from '../components/UI';

interface Props {
  initialFilter?: string;
  initialOpenCreate?: boolean;
  initialStoreId?: string;
  onToast: (m: string) => void;
}

export const InternetModule: React.FC<Props> = ({
  initialFilter = 'all',
  initialOpenCreate,
  initialStoreId,
  onToast,
}) => {
  const { currentUser, hasPermission } = useAuth();
  const {
    internetConnections,
    providerTickets,
    providerTicketUpdates,
    stores,
    assets,
    employees,
    saveInternetConnection,
    createProviderTicket,
    addProviderTicketUpdate,
  } = useData();

  const [tab, setTab] = useState<'tickets' | 'connections'>('tickets');
  const [storeFilter, setStoreFilter] = useState<string>(initialStoreId || 'all');
  const [statusFilter, setStatusFilter] = useState<string>(initialFilter);
  const [providerFilter, setProviderFilter] = useState<string>('all');

  const [connModalOpen, setConnModalOpen] = useState(false);
  const [editingConn, setEditingConn] = useState<InternetConnection | null>(null);
  const [connForm, setConnForm] = useState({
    name: '',
    storeId: initialStoreId || stores[0]?.id || '',
    provider: '',
    connectionType: 'Fibra',
    contractNumber: '',
    modemId: '',
    linkedAssetId: '',
    ip: '',
    notes: '',
    status: 'active' as InternetConnection['status'],
  });

  const [ticketModalOpen, setTicketModalOpen] = useState(Boolean(initialOpenCreate));
  const [ticketForm, setTicketForm] = useState({
    storeId: initialStoreId || stores[0]?.id || '',
    connectionId: '',
    provider: '',
    protocol: '',
    openedDate: todayInputDate(),
    openedTime: nowTime24(),
    reason: '',
    description: '',
    attendantName: '',
    estimatedResolution: '',
    status: 'open' as ProviderTicketStatus,
    technicianName: currentUser?.displayName || employees[0]?.name || 'Técnico',
    notes: '',
  });

  const [selectedTicket, setSelectedTicket] = useState<ProviderTicket | null>(null);
  const [updateNote, setUpdateNote] = useState('');
  const [updateStatus, setUpdateStatus] = useState<ProviderTicketStatus>('awaiting_provider');

  const canManage = hasPermission('manageInternet');
  const canCreateTicket = canManage || hasPermission('createServiceOrders');

  const providersList = useMemo(
    () => Array.from(new Set(internetConnections.map((c) => c.provider))).sort(),
    [internetConnections]
  );

  const filteredTickets = useMemo(() => {
    return providerTickets.filter((t) => {
      if (storeFilter !== 'all' && t.storeId !== storeFilter) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (providerFilter !== 'all' && t.provider !== providerFilter) return false;
      return true;
    });
  }, [providerTickets, storeFilter, statusFilter, providerFilter]);

  const filteredConnections = useMemo(() => {
    return internetConnections.filter((c) => {
      if (storeFilter !== 'all' && c.storeId !== storeFilter) return false;
      if (providerFilter !== 'all' && c.provider !== providerFilter) return false;
      return true;
    });
  }, [internetConnections, storeFilter, providerFilter]);

  const handleSaveConnection = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveInternetConnection({
      ...(editingConn ? { id: editingConn.id } : {}),
      ...connForm,
    });
    setConnModalOpen(false);
    onToast(editingConn ? 'Conexão atualizada.' : 'Conexão cadastrada.');
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const conn = internetConnections.find((c) => c.id === ticketForm.connectionId);
    await createProviderTicket({
      ...ticketForm,
      provider: ticketForm.provider || conn?.provider || 'Operadora',
    });
    setTicketModalOpen(false);
    onToast(`Protocolo ${ticketForm.protocol} registrado.`);
  };

  const handleAddUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !updateNote.trim()) return;
    await addProviderTicketUpdate(selectedTicket.id, updateNote, updateStatus);
    setUpdateNote('');
    onToast('Atualização adicionada ao protocolo.');
  };

  const storeConnectionsForForm = internetConnections.filter((c) => c.storeId === ticketForm.storeId);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Internet e Operadoras</h1>
          <p className="text-xs text-slate-500">Links de internet e histórico de protocolos</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {tab === 'connections' && canManage ? (
            <button
              type="button"
              onClick={() => {
                setEditingConn(null);
                setConnForm({
                  name: '',
                  storeId: storeFilter !== 'all' ? storeFilter : stores[0]?.id || '',
                  provider: '',
                  connectionType: 'Fibra',
                  contractNumber: '',
                  modemId: '',
                  linkedAssetId: '',
                  ip: '',
                  notes: '',
                  status: 'active',
                });
                setConnModalOpen(true);
              }}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-blue-700 text-white text-sm font-medium px-4"
            >
              <Plus className="w-4 h-4" />
              <span>Nova conexão</span>
            </button>
          ) : (
            canCreateTicket && (
              <button
                type="button"
                onClick={() => {
                  const defaultStore = storeFilter !== 'all' ? storeFilter : stores[0]?.id || '';
                  const firstConn = internetConnections.find((c) => c.storeId === defaultStore);
                  setTicketForm({
                    storeId: defaultStore,
                    connectionId: firstConn?.id || '',
                    provider: firstConn?.provider || '',
                    protocol: '',
                    openedDate: todayInputDate(),
                    openedTime: nowTime24(),
                    reason: '',
                    description: '',
                    attendantName: '',
                    estimatedResolution: '',
                    status: 'open',
                    technicianName: currentUser?.displayName || 'Técnico',
                    notes: '',
                  });
                  setTicketModalOpen(true);
                }}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-blue-700 text-white text-sm font-medium px-4"
              >
                <Wifi className="w-4 h-4" />
                <span>Abrir protocolo</span>
              </button>
            )
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setTab('tickets')}
          className={`min-h-[38px] px-4 rounded-lg text-xs font-medium ${
            tab === 'tickets' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          Chamados ({providerTickets.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('connections')}
          className={`min-h-[38px] px-4 rounded-lg text-xs font-medium ${
            tab === 'connections' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          Conexões ({internetConnections.length})
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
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
          value={providerFilter}
          onChange={(e) => setProviderFilter(e.target.value)}
          className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm"
        >
          <option value="all">Todas as operadoras</option>
          {providersList.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        {tab === 'tickets' && (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm"
          >
            <option value="all">Todos os status</option>
            {Object.entries(PROVIDER_TICKET_STATUS_LABELS).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        )}
      </div>

      {tab === 'tickets' ? (
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
          {filteredTickets.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">Nenhum chamado de operadora registrado.</div>
          ) : (
            filteredTickets.map((t) => {
              const store = stores.find((s) => s.id === t.storeId);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setSelectedTicket(t);
                    setUpdateStatus(t.status);
                  }}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-semibold text-slate-900">
                      {store?.name || 'Loja'} – {t.provider} · <span className="font-mono text-blue-700">#{t.protocol}</span>
                    </div>
                    <div className="text-sm font-medium text-slate-900 truncate">{t.reason}</div>
                    <div className="text-xs text-slate-500">
                      {formatDateBR(t.openedDate || t.createdAt)} {t.openedTime || ''} · {t.technicianName}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusLabel
                      label={PROVIDER_TICKET_STATUS_LABELS[t.status]}
                      tone={
                        t.status === 'resolved' || t.status === 'closed'
                          ? 'success'
                          : t.status === 'open'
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
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filteredConnections.length === 0 ? (
            <div className="col-span-full bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
              Nenhuma conexão cadastrada.
            </div>
          ) : (
            filteredConnections.map((c) => {
              const store = stores.find((s) => s.id === c.storeId);
              const linkedAsset = assets.find((a) => a.id === c.linkedAssetId);
              return (
                <div key={c.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs text-slate-500">{store?.name || 'Loja'}</div>
                      <div className="text-sm font-bold text-slate-900">{c.name}</div>
                    </div>
                    <StatusLabel
                      label={CONNECTION_STATUS_LABELS[c.status]}
                      tone={c.status === 'active' ? 'success' : c.status === 'down' ? 'danger' : 'warning'}
                    />
                  </div>
                  <div className="text-xs text-slate-600 space-y-0.5">
                    <div>
                      Operadora: <strong>{c.provider}</strong> {c.connectionType ? `(${c.connectionType})` : ''}
                    </div>
                    {c.contractNumber && <div>Contrato: {c.contractNumber}</div>}
                    {c.ip && <div className="font-mono">IP: {c.ip}</div>}
                    {linkedAsset && (
                      <div>
                        Equipamento vinculado: <strong>{linkedAsset.internalId} - {linkedAsset.name}</strong>
                      </div>
                    )}
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingConn(c);
                        setConnForm({
                          name: c.name,
                          storeId: c.storeId,
                          provider: c.provider,
                          connectionType: c.connectionType || 'Fibra',
                          contractNumber: c.contractNumber || '',
                          modemId: c.modemId || '',
                          linkedAssetId: c.linkedAssetId || '',
                          ip: c.ip || '',
                          notes: c.notes || '',
                          status: c.status,
                        });
                        setConnModalOpen(true);
                      }}
                      className="text-xs font-medium text-blue-700 hover:underline pt-1"
                    >
                      Editar conexão
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Connection Modal */}
      <BottomSheetModal open={connModalOpen} onClose={() => setConnModalOpen(false)} title={editingConn ? 'Editar Conexão' : 'Nova Conexão de Internet'}>
        <form onSubmit={handleSaveConnection} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Loja *</label>
              <select
                required
                value={connForm.storeId}
                onChange={(e) => setConnForm({ ...connForm, storeId: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} - {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nome da conexão *</label>
              <input
                required
                value={connForm.name}
                onChange={(e) => setConnForm({ ...connForm, name: e.target.value })}
                placeholder="Internet 01 - Vivo"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Operadora *</label>
              <input
                required
                value={connForm.provider}
                onChange={(e) => setConnForm({ ...connForm, provider: e.target.value })}
                placeholder="Vivo, Claro..."
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tipo</label>
              <input
                value={connForm.connectionType}
                onChange={(e) => setConnForm({ ...connForm, connectionType: e.target.value })}
                placeholder="Fibra, Link Dedicado"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={connForm.status}
                onChange={(e) => setConnForm({ ...connForm, status: e.target.value as InternetConnection['status'] })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                {Object.entries(CONNECTION_STATUS_LABELS).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Equipamento de rede (inventário)</label>
              <select
                value={connForm.linkedAssetId}
                onChange={(e) => setConnForm({ ...connForm, linkedAssetId: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                <option value="">Opcional...</option>
                {assets
                  .filter((a) => a.storeId === connForm.storeId)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.internalId} - {a.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">IP / Contrato</label>
              <input
                value={connForm.ip}
                onChange={(e) => setConnForm({ ...connForm, ip: e.target.value })}
                placeholder="IP ou nº contrato"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono"
              />
            </div>
          </div>
          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-blue-700 text-white text-sm font-medium">
            Salvar conexão
          </button>
        </form>
      </BottomSheetModal>

      {/* Open Provider Ticket Modal */}
      <BottomSheetModal open={ticketModalOpen} onClose={() => setTicketModalOpen(false)} title="Registrar Chamado de Operadora">
        <form onSubmit={handleCreateTicket} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Loja *</label>
              <select
                required
                value={ticketForm.storeId}
                onChange={(e) => {
                  const stId = e.target.value;
                  const first = internetConnections.find((c) => c.storeId === stId);
                  setTicketForm({
                    ...ticketForm,
                    storeId: stId,
                    connectionId: first?.id || '',
                    provider: first?.provider || '',
                  });
                }}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} - {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Conexão *</label>
              <select
                required
                value={ticketForm.connectionId}
                onChange={(e) => {
                  const c = internetConnections.find((x) => x.id === e.target.value);
                  setTicketForm({
                    ...ticketForm,
                    connectionId: e.target.value,
                    provider: c?.provider || ticketForm.provider,
                  });
                }}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                <option value="">Selecione a conexão...</option>
                {storeConnectionsForForm.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.provider})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Número do Protocolo *</label>
              <input
                required
                value={ticketForm.protocol}
                onChange={(e) => setTicketForm({ ...ticketForm, protocol: e.target.value })}
                placeholder="Ex.: 202612018899"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Motivo *</label>
              <input
                required
                value={ticketForm.reason}
                onChange={(e) => setTicketForm({ ...ticketForm, reason: e.target.value })}
                placeholder="Internet sem conexão / Oscilação"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Atendente (opcional)</label>
              <input
                value={ticketForm.attendantName}
                onChange={(e) => setTicketForm({ ...ticketForm, attendantName: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Previsão</label>
              <input
                value={ticketForm.estimatedResolution}
                onChange={(e) => setTicketForm({ ...ticketForm, estimatedResolution: e.target.value })}
                placeholder="Ex.: 4 horas / Hoje 18:00"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Descrição</label>
            <textarea
              rows={2}
              value={ticketForm.description}
              onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })}
              className="w-full rounded-xl border border-slate-300 p-3 text-sm"
            />
          </div>

          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-blue-700 text-white text-sm font-medium">
            Registrar protocolo
          </button>
        </form>
      </BottomSheetModal>

      {/* Protocol Detail + Immutable Update History */}
      <BottomSheetModal
        open={Boolean(selectedTicket)}
        onClose={() => setSelectedTicket(null)}
        title={`Protocolo #${selectedTicket?.protocol || ''}`}
        subtitle={selectedTicket ? `${selectedTicket.provider} · ${selectedTicket.reason}` : ''}
      >
        {selectedTicket && (
          <div className="space-y-4">
            <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
              <div>
                Loja: <strong className="text-slate-900">{stores.find((s) => s.id === selectedTicket.storeId)?.name}</strong>
              </div>
              <div>
                Abertura:{' '}
                <strong className="text-slate-900 tabular-nums">
                  {formatDateBR(selectedTicket.openedDate || selectedTicket.createdAt)} {selectedTicket.openedTime || ''}
                </strong>
              </div>
              {selectedTicket.attendantName && <div>Atendente: {selectedTicket.attendantName}</div>}
              {selectedTicket.estimatedResolution && <div>Previsão: {selectedTicket.estimatedResolution}</div>}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-900">Histórico de Atualizações</div>
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                {providerTicketUpdates
                  .filter((u) => u.ticketId === selectedTicket.id)
                  .map((u) => (
                    <div key={u.id} className="p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between font-medium text-slate-900">
                        <span>{PROVIDER_TICKET_STATUS_LABELS[u.newStatus]}</span>
                        <span className="text-slate-500 tabular-nums">
                          {formatDateBR(u.updateDate)} {u.updateTime}
                        </span>
                      </div>
                      <div className="text-slate-700">{u.note}</div>
                      <div className="text-[11px] text-slate-500">Por {u.responsibleName}</div>
                    </div>
                  ))}
              </div>
            </div>

            {canManage && (
              <form onSubmit={handleAddUpdate} className="space-y-2.5 pt-2 border-t border-slate-200">
                <div className="text-xs font-semibold text-slate-900">Adicionar atualização ao protocolo</div>
                <select
                  value={updateStatus}
                  onChange={(e) => setUpdateStatus(e.target.value as ProviderTicketStatus)}
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
                >
                  {Object.entries(PROVIDER_TICKET_STATUS_LABELS).map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </select>
                <textarea
                  required
                  rows={2}
                  value={updateNote}
                  onChange={(e) => setUpdateNote(e.target.value)}
                  placeholder="Novo contato com a operadora, retorno técnico..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                />
                <button type="submit" className="w-full min-h-[44px] rounded-xl bg-slate-900 text-white text-sm font-medium">
                  Registrar atualização
                </button>
              </form>
            )}
          </div>
        )}
      </BottomSheetModal>
    </div>
  );
};
