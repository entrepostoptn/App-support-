import React, { useMemo, useState } from 'react';
import { Copy, Edit3, Eye, EyeOff, KeyRound, Plus, Search, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { decryptSecret } from '../lib/cryptoVault';
import { formatDateBR } from '../lib/formatters';
import { CREDENTIAL_CATEGORIES, type Credential } from '../types';
import { BottomSheetModal } from '../components/UI';

export const CredentialsModule: React.FC<{ onToast: (m: string) => void }> = ({ onToast }) => {
  const { hasPermission } = useAuth();
  const { credentials, stores, assets, saveCredential, logCredentialView } = useData();

  const [search, setSearch] = useState('');
  const [storeFilter, setStoreFilter] = useState('all');
  const [catFilter, setCatFilter] = useState('all');

  const [revealedMap, setRevealedMap] = useState<Record<string, string>>({});
  const [loadingRevealId, setLoadingRevealId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Credential | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    category: CREDENTIAL_CATEGORIES[0],
    subcategory: '',
    storeId: '',
    assetId: '',
    systemName: '',
    username: '',
    plainPassword: '',
    ip: '',
    port: '',
    url: '',
    notes: '',
  });

  const canView = hasPermission('viewCredentials');
  const canManage = hasPermission('manageCredentials');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return credentials.filter((c) => {
      if (storeFilter !== 'all' && (c.storeId || '') !== storeFilter) return false;
      if (catFilter !== 'all' && c.category !== catFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        (c.username || '').toLowerCase().includes(q) ||
        (c.ip || '').toLowerCase().includes(q) ||
        (c.systemName || '').toLowerCase().includes(q)
      );
    });
  }, [credentials, search, storeFilter, catFilter]);

  if (!canView && !canManage) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
        <ShieldCheck className="w-8 h-8 text-slate-400 mx-auto" />
        <h2 className="text-base font-bold text-slate-900">Acesso Restrito</h2>
        <p className="text-xs text-slate-500">
          Você não possui permissão para visualizar credenciais técnicas. Solicite liberação ao administrador.
        </p>
      </div>
    );
  }

  const handleToggleReveal = async (cred: Credential) => {
    if (revealedMap[cred.id] !== undefined) {
      const next = { ...revealedMap };
      delete next[cred.id];
      setRevealedMap(next);
      return;
    }
    if (!cred.encryptedPassword || !cred.iv) {
      onToast('Esta credencial não possui senha armazenada.');
      return;
    }
    setLoadingRevealId(cred.id);
    try {
      const plain = await decryptSecret(cred.encryptedPassword, cred.iv);
      setRevealedMap((prev) => ({ ...prev, [cred.id]: plain }));
      await logCredentialView(cred);
    } catch (err) {
      console.error(err);
      onToast('Não foi possível descriptografar esta credencial.');
    } finally {
      setLoadingRevealId(null);
    }
  };

  const handleCopy = async (cred: Credential) => {
    try {
      let secret = revealedMap[cred.id];
      if (secret === undefined && cred.encryptedPassword && cred.iv) {
        secret = await decryptSecret(cred.encryptedPassword, cred.iv);
        await logCredentialView(cred);
      }
      if (!secret) {
        onToast('Nenhuma senha para copiar.');
        return;
      }
      await navigator.clipboard.writeText(secret);
      onToast('Senha copiada para a área de transferência (auditoria registrada).');
    } catch {
      onToast('Falha ao copiar senha.');
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      category: CREDENTIAL_CATEGORIES[0],
      subcategory: '',
      storeId: stores[0]?.id || '',
      assetId: '',
      systemName: '',
      username: '',
      plainPassword: '',
      ip: '',
      port: '',
      url: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (c: Credential) => {
    setEditing(c);
    setForm({
      name: c.name,
      category: c.category,
      subcategory: c.subcategory || '',
      storeId: c.storeId || '',
      assetId: c.assetId || '',
      systemName: c.systemName || '',
      username: c.username || '',
      plainPassword: '',
      ip: c.ip || '',
      port: c.port || '',
      url: c.url || '',
      notes: c.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveCredential({
        ...(editing ? { id: editing.id, encryptedPassword: editing.encryptedPassword, iv: editing.iv } : {}),
        name: form.name,
        category: form.category,
        subcategory: form.subcategory || undefined,
        storeId: form.storeId || undefined,
        assetId: form.assetId || undefined,
        systemName: form.systemName || undefined,
        username: form.username || undefined,
        plainPassword: form.plainPassword || undefined,
        ip: form.ip || undefined,
        port: form.port || undefined,
        url: form.url || undefined,
        notes: form.notes || undefined,
      });
      setModalOpen(false);
      onToast(editing ? 'Credencial atualizada com criptografia.' : 'Credencial salva com criptografia AES-256.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Senhas e Acessos</h1>
          <p className="text-xs text-slate-500">Cofre criptografado AES-256-GCM com auditoria de visualização</p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={openCreate}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-blue-700 text-white text-sm font-medium px-4 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Nova credencial</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nome, sistema, usuário, IP..."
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
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm"
        >
          <option value="all">Todas as categorias</option>
          {CREDENTIAL_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {filtered.length === 0 ? (
          <div className="col-span-full bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
            Nenhuma credencial cadastrada.
          </div>
        ) : (
          filtered.map((cred) => {
            const store = stores.find((s) => s.id === cred.storeId);
            const isRevealed = revealedMap[cred.id] !== undefined;
            return (
              <div key={cred.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500">
                      {cred.category} {store ? `· ${store.name}` : ''}
                    </div>
                    <div className="text-base font-bold text-slate-900 truncate">{cred.name}</div>
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => openEdit(cred)}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-600"
                      aria-label="Editar credencial"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                  {cred.systemName && (
                    <div>
                      Sistema: <strong className="text-slate-900">{cred.systemName}</strong>
                    </div>
                  )}
                  {cred.username && (
                    <div>
                      Usuário: <strong className="font-mono text-slate-900">{cred.username}</strong>
                    </div>
                  )}
                  {cred.ip && (
                    <div className="font-mono">
                      IP: {cred.ip}
                      {cred.port ? `:${cred.port}` : ''}
                    </div>
                  )}
                  {cred.url && <div className="truncate">URL: {cred.url}</div>}
                </div>

                {cred.encryptedPassword && (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <KeyRound className="w-4 h-4 text-slate-500 shrink-0" />
                      <span className="font-mono text-xs text-slate-900 truncate">
                        {isRevealed ? revealedMap[cred.id] : '••••••••••••'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleReveal(cred)}
                        disabled={loadingRevealId === cred.id}
                        className="min-h-[36px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 inline-flex items-center gap-1"
                      >
                        {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{isRevealed ? 'Ocultar' : 'Revelar'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(cred)}
                        className="min-h-[36px] px-2.5 rounded-lg bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar</span>
                      </button>
                    </div>
                  </div>
                )}

                {cred.notes && <p className="text-xs text-slate-500">{cred.notes}</p>}

                <div className="text-[11px] text-slate-400">
                  Alterado em {formatDateBR(cred.lastChangedAt)} · {cred.responsibleName}
                </div>
              </div>
            );
          })
        )}
      </div>

      <BottomSheetModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar Credencial' : 'Nova Credencial Técnica'}
        subtitle="Senhas são criptografadas com AES-256 antes do envio ao banco"
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nome / Identificação *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Wi-Fi Corporativo Loja 01"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Categoria *</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                {CREDENTIAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Loja</label>
              <select
                value={form.storeId}
                onChange={(e) => setForm({ ...form, storeId: e.target.value, assetId: '' })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                <option value="">Geral / Matriz</option>
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} - {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Equipamento vinculado</label>
              <select
                value={form.assetId}
                onChange={(e) => setForm({ ...form, assetId: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                <option value="">Opcional...</option>
                {assets
                  .filter((a) => !form.storeId || a.storeId === form.storeId)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.internalId} - {a.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Usuário / Login</label>
              <input
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {editing ? 'Nova senha (deixe vazio para manter)' : 'Senha'}
              </label>
              <input
                type="password"
                value={form.plainPassword}
                onChange={(e) => setForm({ ...form, plainPassword: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">IP / Host</label>
              <input
                value={form.ip}
                onChange={(e) => setForm({ ...form, ip: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Porta</label>
              <input
                value={form.port}
                onChange={(e) => setForm({ ...form, port: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">URL / Sistema</label>
            <input
              value={form.url}
              onChange={(e) => setForm({ ...form, url: e.target.value })}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
            />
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

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] rounded-xl bg-blue-700 text-white text-sm font-medium disabled:opacity-60"
          >
            {saving ? 'Criptografando e salvando...' : 'Salvar credencial'}
          </button>
        </form>
      </BottomSheetModal>
    </div>
  );
};
