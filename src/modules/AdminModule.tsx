import React, { useEffect, useMemo, useState } from 'react';
import { Edit3, KeyRound, Plus, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { formatDateBR, formatTime24 } from '../lib/formatters';
import type { AppUser, Employee, PermissionsMap, UserRole } from '../types';
import { buildDefaultPermissions, PERMISSION_LABELS, ROLE_LABELS } from '../types';
import { BottomSheetModal, PWAInstallButton, StatusLabel } from '../components/UI';

// ---------------- EMPLOYEES ----------------
export const EmployeesModule: React.FC<{ onToast: (m: string) => void }> = ({ onToast }) => {
  const { employees, saveEmployee } = useData();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [form, setForm] = useState({
    name: '',
    roleTitle: 'Técnico de Campo',
    phone: '',
    email: '',
    department: 'TI / Suporte',
    notes: '',
    active: true,
  });

  const filtered = employees.filter((e) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return e.name.toLowerCase().includes(q) || e.roleTitle.toLowerCase().includes(q);
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveEmployee({ ...(editing ? { id: editing.id } : {}), ...form });
    setModalOpen(false);
    onToast(editing ? 'Funcionário atualizado.' : 'Funcionário cadastrado.');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Funcionários</h1>
          <p className="text-xs text-slate-500">Cadastro operacional independente de contas de login</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setForm({
              name: '',
              roleTitle: 'Técnico de Campo',
              phone: '',
              email: '',
              department: 'TI / Suporte',
              notes: '',
              active: true,
            });
            setModalOpen(true);
          }}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-blue-700 text-white text-sm font-medium px-4 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Novo funcionário</span>
        </button>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome ou cargo..."
          className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-200 bg-white text-sm"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">Nenhum funcionário cadastrado.</div>
        ) : (
          filtered.map((emp) => (
            <div key={emp.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 truncate">{emp.name}</div>
                <div className="text-xs text-slate-500 truncate">
                  {emp.roleTitle} {emp.department ? `· ${emp.department}` : ''} {emp.phone ? `· ${emp.phone}` : ''}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <StatusLabel label={emp.active ? 'Ativo' : 'Inativo'} tone={emp.active ? 'success' : 'neutral'} />
                <button
                  type="button"
                  onClick={() => {
                    setEditing(emp);
                    setForm({
                      name: emp.name,
                      roleTitle: emp.roleTitle,
                      phone: emp.phone || '',
                      email: emp.email || '',
                      department: emp.department || '',
                      notes: emp.notes || '',
                      active: emp.active,
                    });
                    setModalOpen(true);
                  }}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-600"
                  aria-label="Editar funcionário"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <BottomSheetModal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Funcionário' : 'Novo Funcionário'}>
        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nome completo *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Cargo *</label>
              <input
                required
                value={form.roleTitle}
                onChange={(e) => setForm({ ...form, roleTitle: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Departamento</label>
              <input
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={form.active ? 'true' : 'false'}
                onChange={(e) => setForm({ ...form, active: e.target.value === 'true' })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                <option value="true">Ativo</option>
                <option value="false">Inativo</option>
              </select>
            </div>
          </div>
          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-blue-700 text-white text-sm font-medium">
            Salvar funcionário
          </button>
        </form>
      </BottomSheetModal>
    </div>
  );
};

// ---------------- USERS & PERMISSIONS ----------------
export const UsersModule: React.FC<{ onToast: (m: string) => void }> = ({ onToast }) => {
  const { changeOwnPassword } = useAuth();
  const { users, userInvites, employees, saveUserInvite, deleteUserInvite, updateAppUser } = useData();

  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [newPwd, setNewPwd] = useState('');

  const [form, setForm] = useState<{
    email: string;
    displayName: string;
    role: UserRole;
    employeeId: string;
    active: boolean;
    permissions: PermissionsMap;
  }>({
    email: '',
    displayName: '',
    role: 'technician',
    employeeId: '',
    active: true,
    permissions: buildDefaultPermissions('technician'),
  });

  const openNewInvite = () => {
    setEditingUser(null);
    setForm({
      email: '',
      displayName: '',
      role: 'technician',
      employeeId: '',
      active: true,
      permissions: buildDefaultPermissions('technician'),
    });
    setInviteModalOpen(true);
  };

  const openEditUser = (u: AppUser) => {
    setEditingUser(u);
    setForm({
      email: u.email,
      displayName: u.displayName,
      role: u.role,
      employeeId: u.employeeId || '',
      active: u.active,
      permissions: { ...buildDefaultPermissions(u.role), ...u.permissions },
    });
    setInviteModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingUser) {
      await updateAppUser(
        editingUser.id,
        {
          displayName: form.displayName,
          role: form.role,
          employeeId: form.employeeId || undefined,
          active: form.active,
          permissions: form.permissions,
        },
        editingUser
      );
      onToast('Permissões do usuário atualizadas.');
    } else {
      await saveUserInvite({
        email: form.email,
        displayName: form.displayName,
        role: form.role,
        employeeId: form.employeeId || undefined,
        active: form.active,
        permissions: form.permissions,
      });
      onToast('Usuário autorizado. Ele já pode acessar com este e-mail.');
    }
    setInviteModalOpen(false);
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await changeOwnPassword(newPwd);
      setPwdModalOpen(false);
      setNewPwd('');
      onToast('Senha alterada com sucesso.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Para alterar a senha, faça login recente com e-mail/senha.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Usuários e Permissões</h1>
          <p className="text-xs text-slate-500">Controle individual de acessos por módulo</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPwdModalOpen(true)}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-medium px-3.5"
          >
            <KeyRound className="w-4 h-4" />
            <span>Minha senha</span>
          </button>
          <button
            type="button"
            onClick={openNewInvite}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-blue-700 text-white text-sm font-medium px-4"
          >
            <Plus className="w-4 h-4" />
            <span>Autorizar usuário</span>
          </button>
        </div>
      </div>

      {/* Active Users */}
      <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
        <div className="px-4 py-3 text-xs font-semibold text-slate-900">Usuários Ativos / Registrados ({users.length})</div>
        {users.map((u) => (
          <div key={u.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 truncate">{u.displayName}</div>
              <div className="text-xs text-slate-500 truncate">
                {u.email} · {ROLE_LABELS[u.role]}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <StatusLabel label={u.active ? 'Ativo' : 'Desativado'} tone={u.active ? 'success' : 'danger'} />
              <button
                type="button"
                onClick={() => openEditUser(u)}
                className="min-h-[38px] px-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-800"
              >
                Permissões
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Pre-Authorized Invites */}
      {userInvites.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
          <div className="px-4 py-3 text-xs font-semibold text-slate-900">
            Pré-autorizações por E-mail ({userInvites.length})
          </div>
          {userInvites.map((inv) => (
            <div key={inv.id} className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900 truncate">{inv.displayName}</div>
                <div className="text-xs text-slate-500 truncate">
                  {inv.email} · {ROLE_LABELS[inv.role]}
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await deleteUserInvite(inv.email);
                  onToast('Convite removido.');
                }}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-red-600 hover:bg-red-50"
                aria-label="Remover convite"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* User / Permission Matrix Modal */}
      <BottomSheetModal
        open={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        title={editingUser ? `Editar ${editingUser.displayName}` : 'Autorizar Novo Usuário'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editingUser && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 mb-1">E-mail de acesso *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="tecnico@empresa.com"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
              <p className="text-[11px] text-slate-500">
                Após autorizar, o usuário entra pelo Google ou define a própria senha na aba &quot;Ativar convite&quot; da tela de login.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nome de exibição *</label>
              <input
                required
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Vincular funcionário</label>
              <select
                value={form.employeeId}
                onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                <option value="">Sem vínculo</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Perfil base</label>
              <select
                value={form.role}
                onChange={(e) => {
                  const role = e.target.value as UserRole;
                  setForm({ ...form, role, permissions: buildDefaultPermissions(role) });
                }}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                {Object.entries(ROLE_LABELS).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={form.active ? 'true' : 'false'}
                onChange={(e) => setForm({ ...form, active: e.target.value === 'true' })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                <option value="true">Ativo</option>
                <option value="false">Desativado</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-900">Permissões Granulares por Módulo</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
              {PERMISSION_LABELS.map((perm) => (
                <label
                  key={perm.key}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 cursor-pointer hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(form.permissions[perm.key])}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        permissions: { ...form.permissions, [perm.key]: e.target.checked },
                      })
                    }
                    className="w-4 h-4 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-medium truncate">{perm.label}</div>
                    <div className="text-[10px] text-slate-400">{perm.group}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-blue-700 text-white text-sm font-medium">
            Salvar usuário e permissões
          </button>
        </form>
      </BottomSheetModal>

      <BottomSheetModal open={pwdModalOpen} onClose={() => setPwdModalOpen(false)} title="Alterar Minha Senha">
        <form onSubmit={handlePasswordChange} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nova senha (mín. 6 caracteres)</label>
            <input
              type="password"
              required
              minLength={6}
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-slate-900 text-white text-sm font-medium">
            Atualizar senha
          </button>
        </form>
      </BottomSheetModal>
    </div>
  );
};

// ---------------- AUDIT TRAIL ----------------
export const AuditModule: React.FC = () => {
  const { auditLogs } = useData();
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('all');

  const modules = useMemo(() => Array.from(new Set(auditLogs.map((l) => l.module))).sort(), [auditLogs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLogs.filter((l) => {
      if (moduleFilter !== 'all' && l.module !== moduleFilter) return false;
      if (!q) return true;
      return (
        l.action.toLowerCase().includes(q) ||
        l.userName.toLowerCase().includes(q) ||
        (l.recordLabel || '').toLowerCase().includes(q)
      );
    });
  }, [auditLogs, search, moduleFilter]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg sm:text-xl font-bold text-slate-900">Auditoria do Sistema</h1>
        <p className="text-xs text-slate-500">Registro imutável de operações, trocas, estoque e acessos</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar ação, usuário ou registro..."
            className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-200 bg-white text-sm"
          />
        </div>
        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm"
        >
          <option value="all">Todos os módulos</option>
          {modules.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">Nenhum evento de auditoria encontrado.</div>
        ) : (
          filtered.slice(0, 120).map((log) => (
            <div key={log.id} className="p-4 flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <div className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-slate-500 shrink-0" />
                  <span className="truncate">{log.action}</span>
                </div>
                <div className="text-xs text-slate-600 truncate">
                  {log.module} {log.recordLabel ? `· ${log.recordLabel}` : ''}
                </div>
                <div className="text-[11px] text-slate-500">
                  Responsável: {log.employeeName || log.userName} ({log.userEmail || log.userId})
                </div>
              </div>
              <div className="text-right text-xs text-slate-500 tabular-nums shrink-0">
                <div>{formatDateBR(log.actionDate || log.createdAt)}</div>
                <div>{log.actionTime || formatTime24(log.createdAt)}</div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

// ---------------- SETTINGS ----------------
export const SettingsModule: React.FC<{ onToast: (m: string) => void }> = ({ onToast }) => {
  const { settings, updateSettings } = useData();
  const [appName, setAppName] = useState(settings.appName);
  const [companyName, setCompanyName] = useState(settings.companyName || '');
  const [threshold, setThreshold] = useState(settings.recurrenceThresholdCount);
  const [windowDays, setWindowDays] = useState(settings.recurrenceWindowDays);
  const [preventiveDays, setPreventiveDays] = useState(settings.preventiveIntervalDays);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setAppName(settings.appName);
    setCompanyName(settings.companyName || '');
    setThreshold(settings.recurrenceThresholdCount);
    setWindowDays(settings.recurrenceWindowDays);
    setPreventiveDays(settings.preventiveIntervalDays);
  }, [
    settings.appName,
    settings.companyName,
    settings.recurrenceThresholdCount,
    settings.recurrenceWindowDays,
    settings.preventiveIntervalDays,
  ]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings({
        appName,
        companyName,
        recurrenceThresholdCount: threshold,
        recurrenceWindowDays: windowDays,
        preventiveIntervalDays: preventiveDays,
      });
      onToast('Configurações salvas e sincronizadas.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 max-w-2xl">
      <div>
        <h1 className="text-lg sm:text-xl font-bold text-slate-900">Configurações do Sistema</h1>
        <p className="text-xs text-slate-500">Identidade do aplicativo e parâmetros de alerta técnico</p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Nome do Aplicativo *</label>
          <input
            required
            value={appName}
            onChange={(e) => setAppName(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
          />
          <p className="text-[11px] text-slate-500 mt-1">Exibido no cabeçalho para todos os técnicos em campo.</p>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Empresa / Operação</label>
          <input
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Nome da rede ou departamento de TI"
            className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Alerta de recorrência (OS)</label>
            <input
              type="number"
              min={2}
              max={50}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Janela recorrência (dias)</label>
            <input
              type="number"
              min={7}
              max={365}
              value={windowDays}
              onChange={(e) => setWindowDays(Number(e.target.value))}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Ciclo preventiva (dias)</label>
            <input
              type="number"
              min={7}
              max={365}
              value={preventiveDays}
              onChange={(e) => setPreventiveDays(Number(e.target.value))}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto min-h-[44px] rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium px-6 disabled:opacity-60"
        >
          {saving ? 'Salvando...' : 'Salvar configurações'}
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-slate-900">Aplicativo Instalável (PWA)</div>
          <div className="text-xs text-slate-500">Instale no celular para acesso rápido e cache offline em campo.</div>
        </div>
        <PWAInstallButton />
      </div>
    </div>
  );
};
