import React, { useState } from 'react';
import { Edit3, FolderPlus, Plus } from 'lucide-react';
import { useData } from '../context/DataContext';
import { slugify } from '../lib/formatters';
import type { Category, Subcategory } from '../types';
import { BottomSheetModal, CategoryVisual, StatusLabel } from '../components/UI';

const FIELD_OPTIONS = [
  { key: 'serialNumber', label: 'Número de série' },
  { key: 'assetTag', label: 'Patrimônio' },
  { key: 'station', label: 'Caixa / Estação' },
  { key: 'ip', label: 'Endereço IP' },
  { key: 'acquiredAt', label: 'Data de aquisição' },
];

export const CategoriesModule: React.FC<{ onToast: (m: string) => void }> = ({ onToast }) => {
  const { categories, subcategories, equipmentModels, saveCategory, saveSubcategory, saveEquipmentModel } = useData();

  const [tab, setTab] = useState<'categories' | 'models'>('categories');
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catForm, setCatForm] = useState({
    name: '',
    iconKey: 'box',
    order: 10,
    active: true,
    applicableFields: ['serialNumber', 'assetTag', 'station'] as string[],
  });

  const [subModalOpen, setSubModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<Subcategory | null>(null);
  const [subForm, setSubForm] = useState({ categoryId: '', name: '', order: 1, active: true });

  const [modelModalOpen, setModelModalOpen] = useState(false);
  const [modelForm, setModelForm] = useState({
    categoryId: '',
    subcategoryId: '',
    brand: '',
    modelName: '',
    specs: '',
    active: true,
  });

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveCategory({
      ...(editingCat ? { id: editingCat.id, imageUrl: editingCat.imageUrl } : {}),
      name: catForm.name,
      slug: slugify(catForm.name),
      iconKey: catForm.iconKey,
      order: catForm.order,
      active: catForm.active,
      applicableFields: catForm.applicableFields,
    });
    setCatModalOpen(false);
    onToast(editingCat ? 'Categoria atualizada.' : 'Categoria criada.');
  };

  const handleSaveSubcategory = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveSubcategory({
      ...(editingSub ? { id: editingSub.id } : {}),
      ...subForm,
    });
    setSubModalOpen(false);
    onToast(editingSub ? 'Subcategoria atualizada.' : 'Subcategoria criada.');
  };

  const handleSaveModel = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveEquipmentModel(modelForm);
    setModelModalOpen(false);
    onToast('Modelo cadastrado.');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Categorias e Modelos</h1>
          <p className="text-xs text-slate-500">Estruture categorias, subcategorias e modelos de equipamentos</p>
        </div>
        {tab === 'categories' ? (
          <button
            type="button"
            onClick={() => {
              setEditingCat(null);
              setCatForm({
                name: '',
                iconKey: 'box',
                order: categories.length + 1,
                active: true,
                applicableFields: ['serialNumber', 'assetTag', 'station'],
              });
              setCatModalOpen(true);
            }}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-blue-700 text-white text-sm font-medium px-4 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Nova categoria</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setModelForm({
                categoryId: categories[0]?.id || '',
                subcategoryId: '',
                brand: '',
                modelName: '',
                specs: '',
                active: true,
              });
              setModelModalOpen(true);
            }}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-blue-700 text-white text-sm font-medium px-4 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Novo modelo</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setTab('categories')}
          className={`min-h-[38px] px-4 rounded-lg text-xs font-medium ${
            tab === 'categories' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          Categorias e Subcategorias
        </button>
        <button
          type="button"
          onClick={() => setTab('models')}
          className={`min-h-[38px] px-4 rounded-lg text-xs font-medium ${
            tab === 'models' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          Catálogo de Modelos ({equipmentModels.length})
        </button>
      </div>

      {tab === 'categories' ? (
        <div className="space-y-3">
          {categories.map((cat) => {
            const subs = subcategories.filter((s) => s.categoryId === cat.id);
            return (
              <div key={cat.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <CategoryVisual
                      imageUrl={cat.imageUrl}
                      iconKey={cat.iconKey}
                      alt={cat.name}
                      className="w-12 h-12 rounded-xl shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate">
                        {cat.order}. {cat.name}
                      </div>
                      <StatusLabel label={cat.active ? 'Ativa' : 'Inativa'} tone={cat.active ? 'success' : 'neutral'} />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSub(null);
                        setSubForm({ categoryId: cat.id, name: '', order: subs.length + 1, active: true });
                        setSubModalOpen(true);
                      }}
                      className="min-h-[38px] inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <FolderPlus className="w-3.5 h-3.5" />
                      Subcategoria
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCat(cat);
                        setCatForm({
                          name: cat.name,
                          iconKey: cat.iconKey || 'box',
                          order: cat.order,
                          active: cat.active,
                          applicableFields: cat.applicableFields || ['serialNumber', 'assetTag', 'station'],
                        });
                        setCatModalOpen(true);
                      }}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50"
                      aria-label="Editar categoria"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {subs.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {subs.map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => {
                          setEditingSub(sub);
                          setSubForm({
                            categoryId: sub.categoryId,
                            name: sub.name,
                            order: sub.order,
                            active: sub.active,
                          });
                          setSubModalOpen(true);
                        }}
                        className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs text-left hover:bg-slate-100"
                      >
                        <span className={`font-medium ${sub.active ? 'text-slate-800' : 'text-slate-400 line-through'}`}>
                          {sub.name}
                        </span>
                        <Edit3 className="w-3 h-3 text-slate-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
          {equipmentModels.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">Nenhum modelo padronizado cadastrado ainda.</div>
          ) : (
            equipmentModels.map((m) => (
              <div key={m.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {m.brand} {m.modelName}
                  </div>
                  <div className="text-xs text-slate-500">
                    {categories.find((c) => c.id === m.categoryId)?.name || 'Categoria'}
                    {m.specs ? ` · ${m.specs}` : ''}
                  </div>
                </div>
                <StatusLabel label={m.active ? 'Ativo' : 'Inativo'} tone={m.active ? 'success' : 'neutral'} />
              </div>
            ))
          )}
        </div>
      )}

      {/* Category Modal */}
      <BottomSheetModal open={catModalOpen} onClose={() => setCatModalOpen(false)} title={editingCat ? 'Editar Categoria' : 'Nova Categoria'}>
        <form onSubmit={handleSaveCategory} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nome da categoria *</label>
            <input
              required
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Ordem de exibição</label>
              <input
                type="number"
                value={catForm.order}
                onChange={(e) => setCatForm({ ...catForm, order: Number(e.target.value) })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={catForm.active ? 'true' : 'false'}
                onChange={(e) => setCatForm({ ...catForm, active: e.target.value === 'true' })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                <option value="true">Ativa</option>
                <option value="false">Inativa</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">Campos aplicáveis no inventário</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {FIELD_OPTIONS.map((opt) => {
                const checked = catForm.applicableFields.includes(opt.key);
                return (
                  <label key={opt.key} className="flex items-center gap-2.5 text-xs text-slate-700 p-2 rounded-xl border border-slate-200">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setCatForm({
                          ...catForm,
                          applicableFields: checked
                            ? catForm.applicableFields.filter((k) => k !== opt.key)
                            : [...catForm.applicableFields, opt.key],
                        })
                      }
                      className="w-4 h-4"
                    />
                    <span>{opt.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-blue-700 text-white text-sm font-medium">
            Salvar categoria
          </button>
        </form>
      </BottomSheetModal>

      {/* Subcategory Modal */}
      <BottomSheetModal open={subModalOpen} onClose={() => setSubModalOpen(false)} title={editingSub ? 'Editar Subcategoria' : 'Nova Subcategoria'}>
        <form onSubmit={handleSaveSubcategory} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nome da subcategoria *</label>
            <input
              required
              value={subForm.name}
              onChange={(e) => setSubForm({ ...subForm, name: e.target.value })}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Ordem</label>
              <input
                type="number"
                value={subForm.order}
                onChange={(e) => setSubForm({ ...subForm, order: Number(e.target.value) })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={subForm.active ? 'true' : 'false'}
                onChange={(e) => setSubForm({ ...subForm, active: e.target.value === 'true' })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                <option value="true">Ativa</option>
                <option value="false">Inativa</option>
              </select>
            </div>
          </div>
          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-blue-700 text-white text-sm font-medium">
            Salvar subcategoria
          </button>
        </form>
      </BottomSheetModal>

      {/* Model Modal */}
      <BottomSheetModal open={modelModalOpen} onClose={() => setModelModalOpen(false)} title="Novo Modelo de Equipamento">
        <form onSubmit={handleSaveModel} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Categoria *</label>
            <select
              required
              value={modelForm.categoryId}
              onChange={(e) => setModelForm({ ...modelForm, categoryId: e.target.value, subcategoryId: '' })}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Marca *</label>
              <input
                required
                value={modelForm.brand}
                onChange={(e) => setModelForm({ ...modelForm, brand: e.target.value })}
                placeholder="Ex.: Epson"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Modelo *</label>
              <input
                required
                value={modelForm.modelName}
                onChange={(e) => setModelForm({ ...modelForm, modelName: e.target.value })}
                placeholder="Ex.: TM-T20X"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Especificações</label>
            <textarea
              rows={2}
              value={modelForm.specs}
              onChange={(e) => setModelForm({ ...modelForm, specs: e.target.value })}
              className="w-full rounded-xl border border-slate-300 p-3 text-sm"
            />
          </div>
          <button type="submit" className="w-full min-h-[46px] rounded-xl bg-blue-700 text-white text-sm font-medium">
            Cadastrar modelo
          </button>
        </form>
      </BottomSheetModal>
    </div>
  );
};
