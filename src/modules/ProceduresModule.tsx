import React, { useMemo, useState } from 'react';
import { ArrowLeft, ChevronRight, Edit3, History, Plus, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { formatDateBR, formatTime24 } from '../lib/formatters';
import type { Procedure } from '../types';
import { BottomSheetModal, PhotoPicker, StatusLabel } from '../components/UI';

export const ProceduresModule: React.FC<{ onToast: (m: string) => void }> = ({ onToast }) => {
  const { hasPermission } = useAuth();
  const { procedures, procedureVersions, categories, subcategories, saveProcedure } = useData();

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [selectedProcId, setSelectedProcId] = useState<string | null>(null);
  const [showVersions, setShowVersions] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Procedure | null>(null);
  const [form, setForm] = useState({
    categoryId: categories[0]?.id || '',
    subcategoryId: '',
    title: '',
    description: '',
    stepsText: '',
    linksText: '',
    relatedModel: '',
    photoUrls: [] as string[],
    status: 'published' as 'draft' | 'published' | 'archived',
    changeNotes: '',
  });

  const canManage = hasPermission('manageProcedures');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return procedures.filter((p) => {
      if (!canManage && p.status !== 'published') return false;
      if (catFilter !== 'all' && p.categoryId !== catFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.relatedModel || '').toLowerCase().includes(q) ||
        p.steps.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [procedures, search, catFilter, canManage]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      categoryId: categories[0]?.id || '',
      subcategoryId: '',
      title: '',
      description: '',
      stepsText: '',
      linksText: '',
      relatedModel: '',
      photoUrls: [],
      status: 'published',
      changeNotes: 'Versão inicial',
    });
    setModalOpen(true);
  };

  const openEdit = (p: Procedure) => {
    setEditing(p);
    setForm({
      categoryId: p.categoryId,
      subcategoryId: p.subcategoryId || '',
      title: p.title,
      description: p.description || '',
      stepsText: p.steps.join('\n'),
      linksText: (p.links || []).join('\n'),
      relatedModel: p.relatedModel || '',
      photoUrls: p.photoUrls || [],
      status: p.status,
      changeNotes: '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = await saveProcedure({
      ...(editing ? { id: editing.id } : {}),
      categoryId: form.categoryId,
      subcategoryId: form.subcategoryId || undefined,
      title: form.title,
      description: form.description || undefined,
      steps: form.stepsText.split('\n').map((s) => s.trim()).filter(Boolean),
      links: form.linksText.split('\n').map((l) => l.trim()).filter(Boolean),
      relatedModel: form.relatedModel || undefined,
      photoUrls: form.photoUrls,
      status: form.status,
      changeNotes: form.changeNotes,
    });
    setModalOpen(false);
    setSelectedProcId(id);
    onToast(editing ? 'Nova versão do procedimento salva.' : 'Procedimento criado.');
  };

  const selectedProc = procedures.find((p) => p.id === selectedProcId) || null;
  const subOptions = subcategories.filter((s) => s.categoryId === form.categoryId);

  if (selectedProc) {
    const cat = categories.find((c) => c.id === selectedProc.categoryId);
    const sub = subcategories.find((s) => s.id === selectedProc.subcategoryId);
    const versions = procedureVersions.filter((v) => v.procedureId === selectedProc.id);

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedProcId(null);
              setShowVersions(false);
            }}
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-slate-700"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Todos os procedimentos</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowVersions(!showVersions)}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800"
            >
              <History className="w-3.5 h-3.5" />
              <span>Versões ({versions.length})</span>
            </button>
            {canManage && (
              <button
                type="button"
                onClick={() => openEdit(selectedProc)}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-slate-900 text-white px-3 text-xs font-medium"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Nova versão</span>
              </button>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs text-slate-500">
                {[cat?.name, sub?.name, selectedProc.relatedModel].filter(Boolean).join(' · ')} · v{selectedProc.version}
              </div>
              <h1 className="text-lg font-bold text-slate-900 mt-0.5">{selectedProc.title}</h1>
            </div>
            <StatusLabel
              label={
                selectedProc.status === 'published'
                  ? 'Publicado'
                  : selectedProc.status === 'draft'
                  ? 'Rascunho'
                  : 'Arquivado'
              }
              tone={selectedProc.status === 'published' ? 'success' : 'neutral'}
            />
          </div>

          {selectedProc.description && <p className="text-sm text-slate-600">{selectedProc.description}</p>}

          <div className="space-y-2">
            <h2 className="text-xs font-semibold text-slate-900">Etapas do procedimento</h2>
            <ol className="space-y-2">
              {selectedProc.steps.map((step, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-800"
                >
                  <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          {selectedProc.photoUrls && selectedProc.photoUrls.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {selectedProc.photoUrls.map((src, idx) => (
                <img
                  key={idx}
                  src={src}
                  alt={`Etapa ${idx + 1}`}
                  className="aspect-video object-cover rounded-xl border border-slate-200"
                />
              ))}
            </div>
          )}

          {selectedProc.links && selectedProc.links.length > 0 && (
            <div className="space-y-1">
              <div className="text-xs font-semibold text-slate-900">Links de referência</div>
              {selectedProc.links.map((l, idx) => (
                <a
                  key={idx}
                  href={l.startsWith('http') ? l : `https://${l}`}
                  target="_blank"
                  rel="noreferrer"
                  className="block text-xs text-blue-700 underline truncate"
                >
                  {l}
                </a>
              ))}
            </div>
          )}

          <div className="text-xs text-slate-500 pt-2 border-t border-slate-100">
            Atualizado em {formatDateBR(selectedProc.updatedAt)} por {selectedProc.authorName}
          </div>
        </div>

        {showVersions && (
          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
            <div className="px-4 py-3 text-xs font-semibold text-slate-900">Histórico de Versões</div>
            {versions.map((v) => (
              <div key={v.id} className="p-4 text-xs space-y-1">
                <div className="flex items-center justify-between font-semibold text-slate-900">
                  <span>
                    Versão {v.version} · {v.title}
                  </span>
                  <span className="text-slate-500 tabular-nums">
                    {formatDateBR(v.createdAt)} {formatTime24(v.createdAt)}
                  </span>
                </div>
                <div className="text-slate-600">
                  {v.changeNotes || 'Atualização registrada'} · por {v.authorName}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Procedimentos Técnicos</h1>
          <p className="text-xs text-slate-500">Base de conhecimento versionada para campo</p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={openCreate}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-blue-700 text-white text-sm font-medium px-4 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Novo</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar palavra-chave, modelo, etapa..."
            className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-200 bg-white text-sm"
          />
        </div>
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
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">Nenhum procedimento cadastrado.</div>
        ) : (
          filtered.map((p) => {
            const cat = categories.find((c) => c.id === p.categoryId);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedProcId(p.id)}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate">{p.title}</div>
                  <div className="text-xs text-slate-500 truncate mt-0.5">
                    {cat?.name || 'Categoria'} · v{p.version} · {p.steps.length} etapas · {formatDateBR(p.updatedAt)}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusLabel
                    label={p.status === 'published' ? 'Publicado' : p.status === 'draft' ? 'Rascunho' : 'Arquivado'}
                    tone={p.status === 'published' ? 'success' : 'neutral'}
                  />
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              </button>
            );
          })
        )}
      </div>

      <BottomSheetModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Nova Versão (v${editing.version + 1})` : 'Novo Procedimento Técnico'}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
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
                <option value="">Opcional...</option>
                {subOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Título *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Configuração da impressora Epson TM-T20X"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as 'draft' | 'published' | 'archived' })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                <option value="published">Publicado</option>
                <option value="draft">Rascunho</option>
                <option value="archived">Arquivado</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Descrição resumida</label>
            <input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Etapas (uma por linha) *</label>
            <textarea
              required
              rows={5}
              value={form.stepsText}
              onChange={(e) => setForm({ ...form, stepsText: e.target.value })}
              placeholder={'Verificar conexão\nVerificar cabo USB/Rede\nVerificar driver\nRealizar impressão de teste'}
              className="w-full rounded-xl border border-slate-300 p-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Modelo relacionado</label>
              <input
                value={form.relatedModel}
                onChange={(e) => setForm({ ...form, relatedModel: e.target.value })}
                placeholder="TM-T20X, Prix 5 Plus..."
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Links (um por linha)</label>
              <input
                value={form.linksText}
                onChange={(e) => setForm({ ...form, linksText: e.target.value })}
                placeholder="https://..."
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          {editing && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nota desta versão</label>
              <input
                value={form.changeNotes}
                onChange={(e) => setForm({ ...form, changeNotes: e.target.value })}
                placeholder="O que mudou nesta revisão?"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          )}

          <PhotoPicker
            photos={form.photoUrls}
            onChange={(photoUrls) => setForm({ ...form, photoUrls })}
            maxPhotos={4}
            label="Fotos ilustrativas"
          />

          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-blue-700 text-white text-sm font-medium">
            {editing ? `Publicar v${editing.version + 1}` : 'Salvar procedimento'}
          </button>
        </form>
      </BottomSheetModal>
    </div>
  );
};
