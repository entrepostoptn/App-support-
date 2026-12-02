import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  History,
  Kanban,
  MoveRight,
  Plus,
  Search,
  Store as StoreIcon,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import {
  exportRowsToCsv,
  exportRowsToExcel,
  formatDateBR,
  formatTime24,
} from '../lib/formatters';
import {
  formatDurationMsPT,
  formatElapsedTimePT,
  getEffectivePendencyColumn,
  getElapsedMs,
  getPendencyDisplayStatusLabel,
  isPastDueDate,
  isPastThreeDays,
  isPendencyOverdue,
  parseTimeMs,
  type KanbanColumnId,
} from '../lib/pendencyHelpers';
import type {
  PendencyCategory,
  PendencyPriority,
  PendingTask,
} from '../types';
import {
  PENDENCY_CATEGORY_LABELS,
  PENDENCY_PRIORITY_LABELS,
} from '../types';
import { BottomSheetModal, PhotoPicker, StatusLabel } from '../components/UI';

interface Props {
  initialFilter?: string;
  initialStoreId?: string;
  initialOpenCreate?: boolean;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

const KANBAN_COLUMNS: {
  id: KanbanColumnId;
  title: string;
  subtitle: string;
  headerBg: string;
  headerText: string;
  dotColor: string;
}[] = [
  {
    id: 'pending',
    title: 'Pendentes',
    subtitle: '0 a 3 dias da abertura',
    headerBg: 'bg-slate-100',
    headerText: 'text-slate-900',
    dotColor: 'bg-slate-500',
  },
  {
    id: 'alert',
    title: 'Em alerta',
    subtitle: '+3 dias sem conclusão',
    headerBg: 'bg-red-50',
    headerText: 'text-red-900',
    dotColor: 'bg-red-600',
  },
  {
    id: 'in_progress',
    title: 'Em andamento',
    subtitle: 'Em execução pela equipe',
    headerBg: 'bg-blue-50',
    headerText: 'text-blue-900',
    dotColor: 'bg-blue-600',
  },
  {
    id: 'completed',
    title: 'Concluídos',
    subtitle: 'Finalizar e arquivar no histórico',
    headerBg: 'bg-emerald-50',
    headerText: 'text-emerald-900',
    dotColor: 'bg-emerald-600',
  },
];

const PRIORITY_STYLE: Record<PendencyPriority, { text: string; dot: string; tone: 'neutral' | 'info' | 'warning' | 'danger' }> = {
  low: { text: 'text-slate-600', dot: 'bg-slate-400', tone: 'neutral' },
  normal: { text: 'text-blue-700', dot: 'bg-blue-600', tone: 'info' },
  high: { text: 'text-amber-700', dot: 'bg-amber-600', tone: 'warning' },
  urgent: { text: 'text-red-700', dot: 'bg-red-600', tone: 'danger' },
};

export const PendenciesModule: React.FC<Props> = ({
  initialFilter,
  initialStoreId,
  initialOpenCreate,
  onToast,
}) => {
  const { currentUser, hasPermission } = useAuth();
  const {
    stores,
    employees,
    users,
    pendingTasks,
    pendencyEvents,
    createPendingTask,
    updatePendingTask,
    movePendingTaskColumn,
    completePendingTask,
  } = useData();

  const canManage = hasPermission('managePendencies');

  // Live clock so the 3-day SLA rule and elapsed counters auto-update without manual refresh
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNowMs(Date.now());
    const id = window.setInterval(tick, 60_000);
    const onFocus = () => tick();
    const onVis = () => {
      if (document.visibilityState === 'visible') tick();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Sub-views
  const [activeTab, setActiveTab] = useState<'kanban' | 'history' | 'reports'>(
    initialFilter === 'completed' || initialFilter === 'history' ? 'history' : 'kanban'
  );
  const [mobileColumn, setMobileColumn] = useState<KanbanColumnId>(
    initialFilter === 'alert'
      ? 'alert'
      : initialFilter === 'in_progress'
      ? 'in_progress'
      : 'pending'
  );

  // Kanban quick filters
  const [boardSearch, setBoardSearch] = useState('');
  const [boardStoreFilter, setBoardStoreFilter] = useState(initialStoreId || 'all');

  // Drag and Drop state
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<KanbanColumnId | null>(null);

  // Create / Edit Form Modal
  const [formOpen, setFormOpen] = useState(Boolean(initialOpenCreate && canManage));
  const [editingTask, setEditingTask] = useState<PendingTask | null>(null);
  const [saving, setSaving] = useState(false);

  const defaultResponsible = useMemo(() => {
    const linked = employees.find((e) => e.id === currentUser?.employeeId);
    return linked?.name || currentUser?.displayName || '';
  }, [employees, currentUser]);

  const [form, setForm] = useState<{
    storeId: string;
    category: PendencyCategory;
    title: string;
    description: string;
    responsibleId: string;
    responsibleName: string;
    priority: PendencyPriority;
    dueDate: string;
    photoUrls: string[];
  }>({
    storeId: initialStoreId || '',
    category: 'pdv',
    title: '',
    description: '',
    responsibleId: currentUser?.employeeId || '',
    responsibleName: defaultResponsible,
    priority: 'normal',
    dueDate: '',
    photoUrls: [],
  });

  // Mobile quick move sheet
  const [moveSheetTask, setMoveSheetTask] = useState<PendingTask | null>(null);

  // Completion confirmation modal
  const [completeTarget, setCompleteTarget] = useState<PendingTask | null>(null);
  const [completionNotes, setCompletionNotes] = useState('');
  const [completing, setCompleting] = useState(false);

  // Task Detail modal & photo lightbox
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  // History filters
  const [histSearch, setHistSearch] = useState('');
  const [histStore, setHistStore] = useState(initialStoreId || 'all');
  const [histCategory, setHistCategory] = useState('all');
  const [histResponsible, setHistResponsible] = useState('all');
  const [histStatus, setHistStatus] = useState(
    initialFilter === 'completed' ? 'completed' : 'all'
  );
  const [histDateFrom, setHistDateFrom] = useState('');
  const [histDateTo, setHistDateTo] = useState('');
  const [histOnlyCompleted, setHistOnlyCompleted] = useState(initialFilter === 'completed');
  const [histOnlyOverdue, setHistOnlyOverdue] = useState(false);

  // Reports filters
  const [reportPeriod, setReportPeriod] = useState<'all' | '7d' | '30d' | 'month' | 'custom'>('30d');
  const [reportFrom, setReportFrom] = useState('');
  const [reportTo, setReportTo] = useState('');

  // Unique responsible suggestions from employees, users, and existing tasks
  const responsibleOptions = useMemo(() => {
    const names = new Set<string>();
    employees.filter((e) => e.active).forEach((e) => names.add(e.name));
    users.filter((u) => u.active).forEach((u) => names.add(u.displayName));
    pendingTasks.forEach((t) => {
      if (t.responsibleName) names.add(t.responsibleName);
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [employees, users, pendingTasks]);

  const storeMap = useMemo(() => {
    const m = new Map<string, (typeof stores)[number]>();
    stores.forEach((s) => m.set(s.id, s));
    return m;
  }, [stores]);

  const getStoreLabel = (storeId: string) => {
    const st = storeMap.get(storeId);
    return st ? `${st.code} · ${st.name}` : 'Loja não encontrada';
  };

  // Core Summary Metrics
  const metrics = useMemo(() => {
    const nowDate = new Date(nowMs);
    const monthPrefix = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}`;
    const todayPrefix = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(nowDate.getDate()).padStart(2, '0')}`;

    let openTotal = 0;
    let alertTotal = 0;
    let inProgressTotal = 0;
    let completedMonth = 0;
    let completedToday = 0;

    for (const task of pendingTasks) {
      const col = getEffectivePendencyColumn(task, nowMs);
      if (col === 'completed') {
        if (task.status === 'completed' && task.completedAt) {
          if (task.completedAt.startsWith(monthPrefix)) completedMonth += 1;
          if (task.completedAt.startsWith(todayPrefix)) completedToday += 1;
        }
      } else {
        openTotal += 1;
        if (col === 'alert') alertTotal += 1;
        if (col === 'in_progress') inProgressTotal += 1;
      }
    }

    return { openTotal, alertTotal, inProgressTotal, completedMonth, completedToday };
  }, [pendingTasks, nowMs]);

  // Active Kanban Tasks grouped by effective column
  const boardColumns = useMemo(() => {
    const q = boardSearch.trim().toLowerCase();
    const groups: Record<KanbanColumnId, PendingTask[]> = {
      pending: [],
      alert: [],
      in_progress: [],
      completed: [],
    };

    const priorityWeight: Record<PendencyPriority, number> = {
      urgent: 0,
      high: 1,
      normal: 2,
      low: 3,
    };

    for (const task of pendingTasks) {
      const col = getEffectivePendencyColumn(task, nowMs);
      if (col === 'completed') continue; // Completed tasks are removed from active board & live in History
      if (boardStoreFilter !== 'all' && task.storeId !== boardStoreFilter) continue;
      if (q) {
        const st = storeMap.get(task.storeId);
        const hay = `${st?.code || ''} ${st?.name || ''} ${task.title} ${task.description || ''} ${task.responsibleName} ${PENDENCY_CATEGORY_LABELS[task.category]}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      groups[col].push(task);
    }

    // Sort cards within each column: overdue/urgent first, then oldest first in alert or newest first in pending
    (['pending', 'alert', 'in_progress'] as KanbanColumnId[]).forEach((colId) => {
      groups[colId].sort((a, b) => {
        const pw = priorityWeight[a.priority] - priorityWeight[b.priority];
        if (pw !== 0) return pw;
        return parseTimeMs(a.openedAt) - parseTimeMs(b.openedAt);
      });
    });

    return groups;
  }, [pendingTasks, nowMs, boardSearch, boardStoreFilter, storeMap]);

  // Completed & archived count
  const completedTasks = useMemo(
    () => pendingTasks.filter((t) => t.status === 'completed' || t.status === 'cancelled'),
    [pendingTasks]
  );

  // History filtered list
  const filteredHistory = useMemo(() => {
    const q = histSearch.trim().toLowerCase();
    return pendingTasks.filter((t) => {
      const col = getEffectivePendencyColumn(t, nowMs);
      if (histStore !== 'all' && t.storeId !== histStore) return false;
      if (histCategory !== 'all' && t.category !== histCategory) return false;
      if (histResponsible !== 'all' && t.responsibleName !== histResponsible) return false;

      if (histOnlyCompleted && t.status !== 'completed') return false;
      if (histOnlyOverdue && !isPendencyOverdue(t, nowMs)) return false;

      if (!histOnlyCompleted && histStatus !== 'all') {
        if (histStatus === 'cancelled') {
          if (t.status !== 'cancelled') return false;
        } else if (col !== histStatus) {
          return false;
        }
      }

      const refDate = (t.openedAt || t.createdAt).slice(0, 10);
      if (histDateFrom && refDate < histDateFrom) return false;
      if (histDateTo && refDate > histDateTo) return false;

      if (q) {
        const st = storeMap.get(t.storeId);
        const hay = `${st?.code || ''} ${st?.name || ''} ${t.title} ${t.description || ''} ${t.responsibleName} ${t.completionNotes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    pendingTasks,
    nowMs,
    histSearch,
    histStore,
    histCategory,
    histResponsible,
    histStatus,
    histDateFrom,
    histDateTo,
    histOnlyCompleted,
    histOnlyOverdue,
    storeMap,
  ]);

  // Reports analytics
  const reportData = useMemo(() => {
    const monthPrefix = `${new Date(nowMs).getFullYear()}-${String(new Date(nowMs).getMonth() + 1).padStart(2, '0')}`;
    const cutoffMs =
      reportPeriod === '7d'
        ? nowMs - 7 * 86_400_000
        : reportPeriod === '30d'
        ? nowMs - 30 * 86_400_000
        : 0;

    const tasksInPeriod = pendingTasks.filter((t) => {
      const openedMs = parseTimeMs(t.openedAt);
      if (reportPeriod === '7d' || reportPeriod === '30d') {
        return openedMs >= cutoffMs;
      }
      if (reportPeriod === 'month') {
        return t.openedAt.startsWith(monthPrefix);
      }
      if (reportPeriod === 'custom') {
        const d = t.openedAt.slice(0, 10);
        if (reportFrom && d < reportFrom) return false;
        if (reportTo && d > reportTo) return false;
      }
      return true;
    });

    const completedInPeriod = tasksInPeriod.filter((t) => t.status === 'completed');

    // Average resolution time
    const resolutionDurations = completedInPeriod
      .map((t) => {
        const start = parseTimeMs(t.openedAt);
        const end = parseTimeMs(t.completedAt);
        return start && end && end >= start ? end - start : 0;
      })
      .filter((d) => d > 0);
    const avgResolutionMs =
      resolutionDurations.length > 0
        ? resolutionDurations.reduce((acc, v) => acc + v, 0) / resolutionDurations.length
        : 0;

    // Stores with most pendencies (all tasks in period + active count)
    const byStoreMap = new Map<string, { label: string; total: number; open: number }>();
    for (const t of tasksInPeriod) {
      const existing = byStoreMap.get(t.storeId) || {
        label: getStoreLabel(t.storeId),
        total: 0,
        open: 0,
      };
      existing.total += 1;
      if (getEffectivePendencyColumn(t, nowMs) !== 'completed') existing.open += 1;
      byStoreMap.set(t.storeId, existing);
    }
    const byStore = Array.from(byStoreMap.values()).sort((a, b) => b.total - a.total);

    // Categories with most occurrences
    const byCatMap = new Map<PendencyCategory, number>();
    for (const t of tasksInPeriod) {
      byCatMap.set(t.category, (byCatMap.get(t.category) || 0) + 1);
    }
    const byCategory = Array.from(byCatMap.entries())
      .map(([cat, count]) => ({ label: PENDENCY_CATEGORY_LABELS[cat], count }))
      .sort((a, b) => b.count - a.count);

    // By responsible
    const byRespMap = new Map<
      string,
      { name: string; open: number; alert: number; completed: number; total: number }
    >();
    for (const t of tasksInPeriod) {
      const key = t.responsibleName || 'Não atribuído';
      const entry = byRespMap.get(key) || { name: key, open: 0, alert: 0, completed: 0, total: 0 };
      entry.total += 1;
      const col = getEffectivePendencyColumn(t, nowMs);
      if (col === 'completed') {
        if (t.status === 'completed') entry.completed += 1;
      } else {
        entry.open += 1;
        if (col === 'alert') entry.alert += 1;
      }
      byRespMap.set(key, entry);
    }
    const byResponsible = Array.from(byRespMap.values()).sort((a, b) => b.open - a.open || b.total - a.total);

    // Oldest currently open pendencies (not restricted by period filter so nothing forgotten)
    const oldestOpen = pendingTasks
      .filter((t) => getEffectivePendencyColumn(t, nowMs) !== 'completed')
      .sort((a, b) => parseTimeMs(a.openedAt) - parseTimeMs(b.openedAt))
      .slice(0, 10);

    // Completed breakdown by windows (overall, for quick visibility)
    const allCompleted = pendingTasks.filter((t) => t.status === 'completed' && t.completedAt);
    const completed7d = allCompleted.filter((t) => parseTimeMs(t.completedAt) >= nowMs - 7 * 86_400_000).length;
    const completed30d = allCompleted.filter((t) => parseTimeMs(t.completedAt) >= nowMs - 30 * 86_400_000).length;

    return {
      tasksInPeriod,
      completedInPeriod,
      avgResolutionMs,
      byStore,
      byCategory,
      byResponsible,
      oldestOpen,
      completed7d,
      completed30d,
    };
  }, [pendingTasks, nowMs, reportPeriod, reportFrom, reportTo, storeMap]);

  // Form helpers
  const openCreateModal = (preselectedStoreId?: string) => {
    setEditingTask(null);
    setForm({
      storeId: preselectedStoreId || (boardStoreFilter !== 'all' ? boardStoreFilter : stores[0]?.id || ''),
      category: 'pdv',
      title: '',
      description: '',
      responsibleId: currentUser?.employeeId || '',
      responsibleName: defaultResponsible,
      priority: 'normal',
      dueDate: '',
      photoUrls: [],
    });
    setFormOpen(true);
  };

  const openEditModal = (task: PendingTask) => {
    setEditingTask(task);
    setForm({
      storeId: task.storeId,
      category: task.category,
      title: task.title,
      description: task.description || '',
      responsibleId: task.responsibleId || '',
      responsibleName: task.responsibleName,
      priority: task.priority,
      dueDate: task.dueDate || '',
      photoUrls: task.photoUrls || [],
    });
    setFormOpen(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.storeId) {
      onToast('Selecione uma loja cadastrada.', 'error');
      return;
    }
    if (!form.title.trim()) {
      onToast('Informe o título da pendência.', 'error');
      return;
    }
    if (!form.responsibleName.trim()) {
      onToast('Informe o responsável.', 'error');
      return;
    }

    setSaving(true);
    try {
      const matchedEmp = employees.find(
        (emp) => emp.name.trim().toLowerCase() === form.responsibleName.trim().toLowerCase()
      );
      if (editingTask) {
        await updatePendingTask(editingTask, {
          storeId: form.storeId,
          category: form.category,
          title: form.title,
          description: form.description,
          responsibleId: matchedEmp?.id || form.responsibleId || undefined,
          responsibleName: form.responsibleName,
          priority: form.priority,
          dueDate: form.dueDate,
          photoUrls: form.photoUrls,
        });
        onToast('Pendência atualizada com sucesso.');
      } else {
        await createPendingTask({
          storeId: form.storeId,
          category: form.category,
          title: form.title,
          description: form.description || undefined,
          responsibleId: matchedEmp?.id || undefined,
          responsibleName: form.responsibleName,
          priority: form.priority,
          dueDate: form.dueDate || undefined,
          photoUrls: form.photoUrls.length > 0 ? form.photoUrls : undefined,
        });
        onToast('Pendência registrada no quadro Kanban.');
        setMobileColumn('pending');
      }
      setFormOpen(false);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erro ao salvar pendência.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleMoveRequest = async (task: PendingTask, targetCol: KanbanColumnId) => {
    if (!canManage) return;
    if (targetCol === 'completed') {
      setMoveSheetTask(null);
      setCompletionNotes('');
      setCompleteTarget(task);
      return;
    }
    const currentCol = getEffectivePendencyColumn(task, nowMs);
    if (currentCol === targetCol) {
      setMoveSheetTask(null);
      return;
    }
    if (targetCol === 'pending' && isPastThreeDays(task, nowMs)) {
      onToast('Pendência com mais de 3 dias permanece automaticamente em alerta.', 'error');
      setMoveSheetTask(null);
      return;
    }
    try {
      await movePendingTaskColumn(task, targetCol);
      setMoveSheetTask(null);
      const targetTitle = KANBAN_COLUMNS.find((c) => c.id === targetCol)?.title || targetCol;
      onToast(`Movida para ${targetTitle}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Não foi possível mover a pendência.', 'error');
    }
  };

  const handleConfirmComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeTarget) return;
    setCompleting(true);
    try {
      await completePendingTask(completeTarget, {
        completionNotes,
        outcome: 'completed',
      });
      setCompleteTarget(null);
      setCompletionNotes('');
      if (detailTaskId === completeTarget.id) setDetailTaskId(null);
      onToast('Pendência concluída e arquivada no histórico.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erro ao concluir pendência.', 'error');
    } finally {
      setCompleting(false);
    }
  };

  const handleExport = (format: 'csv' | 'xls') => {
    const source = activeTab === 'reports' ? reportData.tasksInPeriod : filteredHistory;
    const headers = [
      'Loja',
      'Categoria',
      'Título',
      'Descrição',
      'Responsável',
      'Prioridade',
      'Status',
      'Abertura',
      'Tempo decorrido',
      'Prazo previsto',
      'Conclusão',
      'Concluído por',
      'Observação final',
    ];
    const rows = source.map((t) => [
      getStoreLabel(t.storeId),
      PENDENCY_CATEGORY_LABELS[t.category],
      t.title,
      t.description || '',
      t.responsibleName,
      PENDENCY_PRIORITY_LABELS[t.priority],
      getPendencyDisplayStatusLabel(t, nowMs),
      `${formatDateBR(t.openedAt)} ${formatTime24(t.openedAt)}`,
      formatElapsedTimePT(t.openedAt, t.completedAt ? parseTimeMs(t.completedAt) : nowMs),
      t.dueDate ? formatDateBR(t.dueDate) : '',
      t.completedAt ? `${formatDateBR(t.completedAt)} ${formatTime24(t.completedAt)}` : '',
      t.completedByName || '',
      t.completionNotes || '',
    ]);
    const filename = activeTab === 'reports' ? 'relatorio-pendencias-ti' : 'historico-pendencias-ti';
    if (format === 'csv') exportRowsToCsv(filename, headers, rows);
    else exportRowsToExcel(filename, 'PendenciasTI', headers, rows);
  };

  const detailTask = useMemo(
    () => pendingTasks.find((t) => t.id === detailTaskId) || null,
    [pendingTasks, detailTaskId]
  );

  const detailEvents = useMemo(
    () =>
      pendencyEvents
        .filter((ev) => ev.taskId === detailTaskId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [pendencyEvents, detailTaskId]
  );

  // Reusable Kanban Card
  const renderTaskCard = (task: PendingTask) => {
    const overdue = isPendencyOverdue(task, nowMs);
    const over3Days = isPastThreeDays(task, nowMs);
    const pastDue = isPastDueDate(task, nowMs);
    const effectiveCol = getEffectivePendencyColumn(task, nowMs);
    const prio = PRIORITY_STYLE[task.priority];
    const elapsed = formatElapsedTimePT(task.openedAt, nowMs);

    return (
      <div
        key={task.id}
        draggable={canManage}
        onDragStart={(e) => {
          if (!canManage) return;
          setDraggedTaskId(task.id);
          e.dataTransfer.setData('text/plain', task.id);
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragEnd={() => {
          setDraggedTaskId(null);
          setDragOverColumn(null);
        }}
        className={`bg-white border rounded-2xl p-3.5 space-y-2.5 transition-all select-none ${
          draggedTaskId === task.id
            ? 'opacity-50 scale-[0.98] border-blue-400'
            : overdue
            ? 'border-red-200 hover:border-red-300'
            : 'border-slate-200 hover:border-slate-300'
        }`}
      >
        {/* Top Row: Store + Priority */}
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => setDetailTaskId(task.id)}
            className="text-left min-w-0 flex-1"
          >
            <div className="text-[11px] font-semibold text-blue-700 truncate flex items-center gap-1">
              <StoreIcon className="w-3 h-3 shrink-0" />
              <span className="truncate">{getStoreLabel(task.storeId)}</span>
            </div>
          </button>
          <StatusLabel label={PENDENCY_PRIORITY_LABELS[task.priority]} tone={prio.tone} />
        </div>

        {/* Title & Brief Description */}
        <button
          type="button"
          onClick={() => setDetailTaskId(task.id)}
          className="w-full text-left space-y-1 block"
        >
          <div className="text-sm font-semibold text-slate-900 leading-snug line-clamp-2">
            {task.title}
          </div>
          {task.description && (
            <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{task.description}</p>
          )}
        </button>

        {/* Overdue Indicator (visible whenever > 3 days or past dueDate, even in Em andamento) */}
        {overdue && (
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-2 py-1">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {over3Days && pastDue
                ? `Atrasada (+3 dias e prazo vencido · ${elapsed})`
                : over3Days
                ? `Atrasada (+3 dias · ${elapsed})`
                : `Prazo previsto vencido (${formatDateBR(task.dueDate)})`}
            </span>
          </div>
        )}

        {/* Essential Metadata: Responsible · Opening date · Elapsed */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 pt-0.5">
          <span className="inline-flex items-center gap-1 text-slate-700 font-medium truncate max-w-[160px]">
            <User className="w-3 h-3 text-slate-400 shrink-0" />
            <span className="truncate">{task.responsibleName}</span>
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
            <span>{formatDateBR(task.openedAt)}</span>
          </span>
          <span
            className={`inline-flex items-center gap-1 tabular-nums font-medium ${
              overdue ? 'text-red-700' : 'text-slate-600'
            }`}
          >
            <Clock className="w-3 h-3 shrink-0" />
            <span>{elapsed}</span>
          </span>
        </div>

        {/* Mobile-first Quick Action Row (no drag required) */}
        {canManage && (
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
            {effectiveCol === 'in_progress' ? (
              <button
                type="button"
                onClick={() => handleMoveRequest(task, 'completed')}
                className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium px-2.5 transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Concluir</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleMoveRequest(task, 'in_progress')}
                className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-medium px-2.5 transition-colors"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>Iniciar</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMoveSheetTask(task)}
              className="min-h-[38px] inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium px-3 transition-colors"
              aria-label="Mover coluna"
            >
              <MoveRight className="w-3.5 h-3.5" />
              <span>Mover</span>
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header + Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Gestão de Pendências de TI</h1>
          <p className="text-xs text-slate-500">
            Quadro Kanban em tempo real com alerta automático após 3 dias
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => openCreateModal()}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold px-4 whitespace-nowrap shrink-0 active:scale-[0.99] transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Nova pendência</span>
          </button>
        )}
      </div>

      {/* Top Operational Summary Indicators */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => {
            setActiveTab('kanban');
            setMobileColumn('pending');
          }}
          className="bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-3.5 text-left transition-colors"
        >
          <div className="text-2xl font-bold tabular-nums text-slate-900">{metrics.openTotal}</div>
          <div className="text-xs text-slate-600 mt-0.5">Total abertas</div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('kanban');
            setMobileColumn('alert');
          }}
          className={`border rounded-2xl p-3.5 text-left transition-colors ${
            metrics.alertTotal > 0
              ? 'bg-red-50 border-red-200 hover:border-red-300'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div
            className={`text-2xl font-bold tabular-nums ${
              metrics.alertTotal > 0 ? 'text-red-700' : 'text-slate-900'
            }`}
          >
            {metrics.alertTotal}
          </div>
          <div className={`text-xs mt-0.5 ${metrics.alertTotal > 0 ? 'text-red-800 font-medium' : 'text-slate-600'}`}>
            Em alerta (+3 dias)
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('kanban');
            setMobileColumn('in_progress');
          }}
          className="bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-3.5 text-left transition-colors"
        >
          <div className="text-2xl font-bold tabular-nums text-blue-700">{metrics.inProgressTotal}</div>
          <div className="text-xs text-slate-600 mt-0.5">Em andamento</div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('history');
            setHistOnlyCompleted(true);
            setHistStatus('completed');
          }}
          className="bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-3.5 text-left transition-colors"
        >
          <div className="text-2xl font-bold tabular-nums text-emerald-700">{metrics.completedMonth}</div>
          <div className="text-xs text-slate-600 mt-0.5">Concluídas no mês</div>
        </button>
      </div>

      {/* Sub-navigation: Kanban / Histórico / Relatórios */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
          {[
            { id: 'kanban' as const, label: 'Quadro Kanban', icon: <Kanban className="w-3.5 h-3.5" /> },
            { id: 'history' as const, label: `Histórico (${pendingTasks.length})`, icon: <History className="w-3.5 h-3.5" /> },
            { id: 'reports' as const, label: 'Relatórios', icon: <Clock className="w-3.5 h-3.5" /> },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {activeTab !== 'kanban' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleExport('csv')}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport('xls')}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-slate-900 text-white px-3 text-xs font-medium hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>
          </div>
        )}
      </div>

      {/* ================= KANBAN VIEW ================= */}
      {activeTab === 'kanban' && (
        <div className="space-y-3.5">
          {/* Quick Board Filter */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="relative sm:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={boardSearch}
                onChange={(e) => setBoardSearch(e.target.value)}
                placeholder="Buscar pendência, loja, categoria ou responsável..."
                className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <select
              value={boardStoreFilter}
              onChange={(e) => setBoardStoreFilter(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="all">Todas as lojas</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} - {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Mobile Column Selector (< lg) */}
          <div className="lg:hidden grid grid-cols-4 gap-1.5 bg-white border border-slate-200 rounded-2xl p-1.5">
            {KANBAN_COLUMNS.map((col) => {
              const count =
                col.id === 'completed' ? metrics.completedToday : boardColumns[col.id].length;
              const active = mobileColumn === col.id;
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => setMobileColumn(col.id)}
                  className={`min-h-[44px] rounded-xl px-1.5 py-1.5 flex flex-col items-center justify-center text-center transition-colors ${
                    active
                      ? col.id === 'alert'
                        ? 'bg-red-600 text-white'
                        : 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="text-[11px] font-semibold leading-tight truncate max-w-full">
                    {col.title}
                  </span>
                  <span
                    className={`text-[11px] font-bold tabular-nums mt-0.5 ${
                      active ? 'opacity-95' : col.id === 'alert' && count > 0 ? 'text-red-700' : 'text-slate-500'
                    }`}
                  >
                    {col.id === 'completed' ? `${completedTasks.length} hist.` : count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 4-Column Board (On mobile shows selected column cleanly; on lg+ renders 4 columns side-by-side with Drag & Drop) */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-3.5 items-start">
            {KANBAN_COLUMNS.map((col) => {
              const items = boardColumns[col.id];
              const isDropActive = dragOverColumn === col.id;
              const hiddenOnMobile = mobileColumn !== col.id ? 'hidden lg:flex' : 'flex';

              return (
                <section
                  key={col.id}
                  onDragOver={(e) => {
                    if (!canManage || !draggedTaskId) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverColumn !== col.id) setDragOverColumn(col.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverColumn === col.id) setDragOverColumn(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverColumn(null);
                    const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
                    setDraggedTaskId(null);
                    const dropped = pendingTasks.find((t) => t.id === taskId);
                    if (dropped) void handleMoveRequest(dropped, col.id);
                  }}
                  className={`${hiddenOnMobile} flex-col rounded-2xl border transition-colors min-h-[260px] ${
                    isDropActive
                      ? 'border-blue-500 ring-2 ring-blue-500/20 bg-blue-50/40'
                      : 'border-slate-200 bg-slate-100/70'
                  }`}
                >
                  {/* Column Header */}
                  <div className={`px-3.5 py-3 rounded-t-2xl border-b border-slate-200/80 ${col.headerBg}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${col.dotColor}`} />
                        <h2 className={`text-sm font-bold truncate ${col.headerText}`}>{col.title}</h2>
                      </div>
                      <span className="text-xs font-bold tabular-nums text-slate-700 bg-white/80 border border-slate-200/80 rounded-lg px-2 py-0.5">
                        {col.id === 'completed' ? metrics.completedToday : items.length}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">{col.subtitle}</p>
                  </div>

                  {/* Column Body */}
                  <div className="p-2.5 space-y-2.5 flex-1">
                    {col.id === 'completed' ? (
                      <div
                        className={`rounded-2xl border border-dashed p-5 text-center space-y-3 transition-colors ${
                          isDropActive
                            ? 'border-emerald-500 bg-emerald-50'
                            : 'border-slate-300 bg-white/80'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
                          <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                          <div className="text-xs font-semibold text-slate-900">
                            {isDropActive
                              ? 'Solte aqui para concluir'
                              : 'Arraste um cartão ou toque em "Concluir"'}
                          </div>
                          <p className="text-[11px] text-slate-500 leading-relaxed">
                            Ao confirmar a conclusão, o cartão sai do quadro ativo e permanece salvo no histórico completo.
                          </p>
                        </div>

                        <div className="pt-1 border-t border-slate-100 flex flex-col gap-2">
                          <div className="text-[11px] text-slate-600 tabular-nums">
                            Concluídas hoje: <strong className="text-slate-900">{metrics.completedToday}</strong> · No mês:{' '}
                            <strong className="text-slate-900">{metrics.completedMonth}</strong>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('history');
                              setHistOnlyCompleted(true);
                              setHistStatus('completed');
                            }}
                            className="min-h-[38px] w-full rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800"
                          >
                            Ver histórico concluído ({completedTasks.length})
                          </button>
                        </div>
                      </div>
                    ) : items.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-300/80 bg-white/60 p-5 text-center text-xs text-slate-500">
                        {col.id === 'alert'
                          ? 'Nenhuma pendência com mais de 3 dias em aberto.'
                          : col.id === 'in_progress'
                          ? 'Nenhuma pendência em execução no momento.'
                          : 'Nenhuma pendência recente neste filtro.'}
                      </div>
                    ) : (
                      items.map((task) => renderTaskCard(task))
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= HISTORY TAB ================= */}
      {activeTab === 'history' && (
        <div className="space-y-3.5">
          {/* Filters */}
          <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={histSearch}
                  onChange={(e) => setHistSearch(e.target.value)}
                  placeholder="Buscar título, loja, observação..."
                  className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-slate-200 text-xs"
                />
              </div>

              <select
                value={histStore}
                onChange={(e) => setHistStore(e.target.value)}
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
                value={histCategory}
                onChange={(e) => setHistCategory(e.target.value)}
                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="all">Todas as categorias</option>
                {Object.entries(PENDENCY_CATEGORY_LABELS).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>

              <select
                value={histResponsible}
                onChange={(e) => setHistResponsible(e.target.value)}
                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="all">Todos os responsáveis</option>
                {responsibleOptions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-center">
              <select
                value={histStatus}
                onChange={(e) => {
                  const v = e.target.value;
                  setHistStatus(v);
                  setHistOnlyCompleted(v === 'completed');
                }}
                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="all">Todos os status</option>
                <option value="pending">Pendentes</option>
                <option value="alert">Em alerta</option>
                <option value="in_progress">Em andamento</option>
                <option value="completed">Concluídas</option>
                <option value="cancelled">Canceladas</option>
              </select>

              <input
                type="date"
                value={histDateFrom}
                onChange={(e) => setHistDateFrom(e.target.value)}
                className="min-h-[40px] rounded-xl border border-slate-200 px-2.5 text-xs"
                aria-label="Data inicial"
              />

              <input
                type="date"
                value={histDateTo}
                onChange={(e) => setHistDateTo(e.target.value)}
                className="min-h-[40px] rounded-xl border border-slate-200 px-2.5 text-xs"
                aria-label="Data final"
              />

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    const next = !histOnlyCompleted;
                    setHistOnlyCompleted(next);
                    if (next) setHistStatus('completed');
                    else if (histStatus === 'completed') setHistStatus('all');
                  }}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-medium border transition-colors ${
                    histOnlyCompleted
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Somente concluídas
                </button>
                <button
                  type="button"
                  onClick={() => setHistOnlyOverdue((v) => !v)}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-medium border transition-colors ${
                    histOnlyOverdue
                      ? 'bg-red-600 text-white border-red-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Somente atrasadas
                </button>
              </div>
            </div>
          </div>

          {/* History List */}
          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
            {filteredHistory.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Nenhuma pendência encontrada para os filtros selecionados.
              </div>
            ) : (
              filteredHistory.map((task) => {
                const col = getEffectivePendencyColumn(task, nowMs);
                const overdue = isPendencyOverdue(task, nowMs);
                const statusTone =
                  task.status === 'completed'
                    ? 'success'
                    : task.status === 'cancelled'
                    ? 'neutral'
                    : col === 'alert'
                    ? 'danger'
                    : col === 'in_progress'
                    ? 'info'
                    : 'warning';

                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => setDetailTaskId(task.id)}
                    className="w-full p-4 text-left hover:bg-slate-50 transition-colors space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-blue-700 truncate">
                          {getStoreLabel(task.storeId)} · {PENDENCY_CATEGORY_LABELS[task.category]}
                        </div>
                        <div className="text-sm font-semibold text-slate-900 mt-0.5">{task.title}</div>
                      </div>
                      <StatusLabel label={getPendencyDisplayStatusLabel(task, nowMs)} tone={statusTone} />
                    </div>

                    {task.description && (
                      <p className="text-xs text-slate-600 line-clamp-2">{task.description}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                      <span>Resp.: <strong className="text-slate-700">{task.responsibleName}</strong></span>
                      <span>Prioridade: {PENDENCY_PRIORITY_LABELS[task.priority]}</span>
                      <span className="tabular-nums">
                        Abertura: {formatDateBR(task.openedAt)} {formatTime24(task.openedAt)}
                      </span>
                      {task.completedAt ? (
                        <span className="text-emerald-700 font-medium tabular-nums">
                          Concluída em {formatDateBR(task.completedAt)} {formatTime24(task.completedAt)} por{' '}
                          {task.completedByName}
                        </span>
                      ) : (
                        <span className={`tabular-nums ${overdue ? 'text-red-700 font-semibold' : ''}`}>
                          Tempo aberto: {formatElapsedTimePT(task.openedAt, nowMs)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ================= REPORTS TAB ================= */}
      {activeTab === 'reports' && (
        <div className="space-y-4">
          {/* Period Filter Bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { id: 'all' as const, label: 'Todo o histórico' },
                { id: '7d' as const, label: 'Últimos 7 dias' },
                { id: '30d' as const, label: 'Últimos 30 dias' },
                { id: 'month' as const, label: 'Mês atual' },
                { id: 'custom' as const, label: 'Personalizado' },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setReportPeriod(p.id)}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-medium transition-colors ${
                    reportPeriod === p.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {reportPeriod === 'custom' && (
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={reportFrom}
                  onChange={(e) => setReportFrom(e.target.value)}
                  className="min-h-[36px] rounded-xl border border-slate-200 px-2.5 text-xs"
                  aria-label="Início do período"
                />
                <input
                  type="date"
                  value={reportTo}
                  onChange={(e) => setReportTo(e.target.value)}
                  className="min-h-[36px] rounded-xl border border-slate-200 px-2.5 text-xs"
                  aria-label="Fim do período"
                />
              </div>
            )}
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-2xl font-bold tabular-nums text-slate-900">
                {reportData.tasksInPeriod.length}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Abertas no período</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-2xl font-bold tabular-nums text-emerald-700">
                {reportData.completedInPeriod.length}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Concluídas no período</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-2xl font-bold tabular-nums text-blue-700">
                {formatDurationMsPT(reportData.avgResolutionMs)}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Tempo médio de resolução</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-2xl font-bold tabular-nums text-slate-900">
                {reportData.completed7d} / {reportData.completed30d}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Concluídas (7d / 30d)</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Stores with most pendencies */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Lojas com maior número de pendências</h2>
              {reportData.byStore.length === 0 ? (
                <p className="text-xs text-slate-500">Sem registros no período.</p>
              ) : (
                <div className="space-y-2.5">
                  {reportData.byStore.slice(0, 8).map((item) => {
                    const max = Math.max(1, reportData.byStore[0]?.total || 1);
                    return (
                      <div key={item.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-medium text-slate-800 truncate">{item.label}</span>
                          <span className="tabular-nums text-slate-600 shrink-0">
                            <strong className="text-slate-900">{item.total}</strong> total · {item.open} abertas
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full bg-blue-700 rounded-full"
                            style={{ width: `${Math.round((item.total / max) * 100)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Categories with most occurrences */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Categorias com mais ocorrências</h2>
              {reportData.byCategory.length === 0 ? (
                <p className="text-xs text-slate-500">Sem registros no período.</p>
              ) : (
                <div className="space-y-2.5">
                  {reportData.byCategory.slice(0, 8).map((item) => {
                    const max = Math.max(1, reportData.byCategory[0]?.count || 1);
                    return (
                      <div key={item.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-medium text-slate-800 truncate">{item.label}</span>
                          <span className="font-semibold tabular-nums text-slate-900">{item.count}</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full bg-slate-900 rounded-full"
                            style={{ width: `${Math.round((item.count / max) * 100)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* By Responsible */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100">
                <h2 className="text-sm font-bold text-slate-900">Pendências por responsável</h2>
              </div>
              {reportData.byResponsible.length === 0 ? (
                <div className="p-4 text-xs text-slate-500">Sem registros no período.</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {reportData.byResponsible.map((r) => (
                    <div key={r.name} className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 truncate">{r.name}</span>
                      <div className="flex items-center gap-3 tabular-nums shrink-0">
                        <span className="text-slate-600">{r.open} abertas</span>
                        {r.alert > 0 && <span className="text-red-700 font-semibold">{r.alert} alerta</span>}
                        <span className="text-emerald-700 font-medium">{r.completed} concl.</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Oldest Open Pendencies */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100">
                <h2 className="text-sm font-bold text-slate-900">Pendências mais antigas em aberto</h2>
              </div>
              {reportData.oldestOpen.length === 0 ? (
                <div className="p-4 text-xs text-slate-500">Nenhuma pendência em aberto no momento.</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {reportData.oldestOpen.map((t) => {
                    const over3 = isPastThreeDays(t, nowMs);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setDetailTaskId(t.id)}
                        className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-slate-50 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 truncate">{t.title}</div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {getStoreLabel(t.storeId)} · {t.responsibleName}
                          </div>
                        </div>
                        <span
                          className={`text-xs font-bold tabular-nums shrink-0 ${
                            over3 ? 'text-red-700' : 'text-slate-700'
                          }`}
                        >
                          {formatElapsedTimePT(t.openedAt, nowMs)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= QUICK CREATE / EDIT MODAL ================= */}
      <BottomSheetModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingTask ? 'Editar Pendência' : 'Nova Pendência de TI'}
        subtitle={
          editingTask
            ? `Aberta em ${formatDateBR(editingTask.openedAt)} ${formatTime24(editingTask.openedAt)}`
            : 'Cadastro rápido para controle em campo'
        }
      >
        <form onSubmit={handleSaveForm} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Loja *</label>
              <select
                required
                value={form.storeId}
                onChange={(e) => setForm({ ...form, storeId: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Categoria *</label>
              <select
                required
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as PendencyCategory })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                {Object.entries(PENDENCY_CATEGORY_LABELS).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Título da pendência *</label>
            <input
              required
              maxLength={160}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Ex.: Trocar fonte do PDV 02 / Reconfigurar câmera caixa"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Descrição curta (opcional)</label>
            <textarea
              rows={2}
              maxLength={1500}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Detalhes objetivos para quem for executar..."
              className="w-full rounded-xl border border-slate-300 p-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Responsável *</label>
              <input
                required
                maxLength={120}
                list="pendency-responsible-list"
                value={form.responsibleName}
                onChange={(e) => setForm({ ...form, responsibleName: e.target.value })}
                placeholder="Nome do técnico"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
              <datalist id="pendency-responsible-list">
                {responsibleOptions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Prazo ou retorno previsto (opcional)
              </label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Prioridade</label>
            <div className="grid grid-cols-4 gap-1.5">
              {(['low', 'normal', 'high', 'urgent'] as PendencyPriority[]).map((p) => {
                const active = form.priority === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setForm({ ...form, priority: p })}
                    className={`min-h-[42px] rounded-xl text-xs font-semibold border transition-colors ${
                      active
                        ? p === 'urgent'
                          ? 'bg-red-600 text-white border-red-600'
                          : p === 'high'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : p === 'normal'
                          ? 'bg-blue-700 text-white border-blue-700'
                          : 'bg-slate-800 text-white border-slate-800'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {PENDENCY_PRIORITY_LABELS[p]}
                  </button>
                );
              })}
            </div>
          </div>

          {!editingTask && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-600 flex items-center justify-between">
              <span>Data de abertura (automática)</span>
              <strong className="text-slate-900 tabular-nums">
                {formatDateBR(new Date().toISOString())} {formatTime24(new Date().toISOString())}
              </strong>
            </div>
          )}

          <PhotoPicker
            photos={form.photoUrls}
            onChange={(photoUrls) => setForm({ ...form, photoUrls })}
            maxPhotos={3}
            label="Anexar foto (opcional)"
          />

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold disabled:opacity-60"
          >
            {saving
              ? 'Salvando...'
              : editingTask
              ? 'Salvar alterações'
              : 'Registrar pendência'}
          </button>
        </form>
      </BottomSheetModal>

      {/* ================= MOBILE QUICK MOVE SHEET ================= */}
      <BottomSheetModal
        open={Boolean(moveSheetTask)}
        onClose={() => setMoveSheetTask(null)}
        title="Mover pendência para..."
        subtitle={moveSheetTask ? `${getStoreLabel(moveSheetTask.storeId)} · ${moveSheetTask.title}` : undefined}
        maxWidth="sm:max-w-md"
      >
        {moveSheetTask && (
          <div className="space-y-2">
            {KANBAN_COLUMNS.map((col) => {
              const currentCol = getEffectivePendencyColumn(moveSheetTask, nowMs);
              const isCurrent = currentCol === col.id;
              const lockedPending = col.id === 'pending' && isPastThreeDays(moveSheetTask, nowMs);
              return (
                <button
                  key={col.id}
                  type="button"
                  disabled={lockedPending}
                  onClick={() => void handleMoveRequest(moveSheetTask, col.id)}
                  className={`w-full min-h-[52px] px-4 py-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
                    isCurrent
                      ? 'border-blue-600 bg-blue-50/70 text-blue-950'
                      : lockedPending
                      ? 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'
                      : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-900'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${col.dotColor}`} />
                      <span>{col.title}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {lockedPending
                        ? 'Indisponível após 3 dias em aberto (regra automática)'
                        : col.subtitle}
                    </div>
                  </div>
                  {isCurrent && (
                    <span className="text-[11px] font-semibold text-blue-700 shrink-0">Atual</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </BottomSheetModal>

      {/* ================= COMPLETION CONFIRMATION MODAL ================= */}
      <BottomSheetModal
        open={Boolean(completeTarget)}
        onClose={() => setCompleteTarget(null)}
        title="Concluir Pendência"
        subtitle={completeTarget ? getStoreLabel(completeTarget.storeId) : undefined}
        maxWidth="sm:max-w-md"
      >
        {completeTarget && (
          <form onSubmit={handleConfirmComplete} className="space-y-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
              <div className="text-sm font-semibold text-slate-900">{completeTarget.title}</div>
              <div className="text-xs text-slate-600">
                Aberta em {formatDateBR(completeTarget.openedAt)} · Tempo total:{' '}
                <strong className="text-slate-900 tabular-nums">
                  {formatElapsedTimePT(completeTarget.openedAt, nowMs)}
                </strong>
              </div>
              <div className="text-xs text-slate-600">
                Concluída por: <strong className="text-slate-900">{currentUser?.displayName}</strong> ·{' '}
                <span className="tabular-nums">
                  {formatDateBR(new Date().toISOString())} {formatTime24(new Date().toISOString())}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Observação final (opcional)
              </label>
              <textarea
                rows={3}
                maxLength={1500}
                value={completionNotes}
                onChange={(e) => setCompletionNotes(e.target.value)}
                placeholder="Descreva brevemente o que foi feito para resolver..."
                className="w-full rounded-xl border border-slate-300 p-3 text-sm"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCompleteTarget(null)}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-medium"
              >
                Voltar
              </button>
              <button
                type="submit"
                disabled={completing}
                className="flex-1 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                {completing ? 'Concluindo...' : 'Confirmar conclusão'}
              </button>
            </div>
          </form>
        )}
      </BottomSheetModal>

      {/* ================= TASK DETAIL & AUDIT TIMELINE MODAL ================= */}
      <BottomSheetModal
        open={Boolean(detailTask)}
        onClose={() => setDetailTaskId(null)}
        title={detailTask?.title || 'Detalhes da Pendência'}
        subtitle={detailTask ? `${getStoreLabel(detailTask.storeId)} · ${PENDENCY_CATEGORY_LABELS[detailTask.category]}` : undefined}
      >
        {detailTask && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <StatusLabel
                  label={getPendencyDisplayStatusLabel(detailTask, nowMs)}
                  tone={
                    detailTask.status === 'completed'
                      ? 'success'
                      : getEffectivePendencyColumn(detailTask, nowMs) === 'alert'
                      ? 'danger'
                      : getEffectivePendencyColumn(detailTask, nowMs) === 'in_progress'
                      ? 'info'
                      : 'warning'
                  }
                />
                <StatusLabel
                  label={`Prioridade ${PENDENCY_PRIORITY_LABELS[detailTask.priority]}`}
                  tone={PRIORITY_STYLE[detailTask.priority].tone}
                />
              </div>

              {canManage && detailTask.status !== 'completed' && detailTask.status !== 'cancelled' && (
                <button
                  type="button"
                  onClick={() => {
                    const target = detailTask;
                    setDetailTaskId(null);
                    openEditModal(target);
                  }}
                  className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Editar</span>
                </button>
              )}
            </div>

            {isPendencyOverdue(detailTask, nowMs) && (
              <div className="rounded-xl bg-red-50 border border-red-200 p-3 flex items-center gap-2 text-xs font-medium text-red-800">
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
                <span>
                  Pendência em atraso ({formatElapsedTimePT(detailTask.openedAt, nowMs)} desde a abertura).
                </span>
              </div>
            )}

            {detailTask.description && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <div className="text-[11px] font-semibold text-slate-500 mb-1">Descrição</div>
                <p className="text-sm text-slate-800 whitespace-pre-line">{detailTask.description}</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs bg-white border border-slate-200 rounded-xl p-3.5">
              <div>
                <span className="text-slate-500">Responsável:</span>{' '}
                <strong className="text-slate-900">{detailTask.responsibleName}</strong>
              </div>
              <div>
                <span className="text-slate-500">Aberto por:</span>{' '}
                <strong className="text-slate-900">{detailTask.createdByName}</strong>
              </div>
              <div>
                <span className="text-slate-500">Data de abertura:</span>{' '}
                <strong className="text-slate-900 tabular-nums">
                  {formatDateBR(detailTask.openedAt)} {formatTime24(detailTask.openedAt)}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Tempo decorrido:</span>{' '}
                <strong className="text-slate-900 tabular-nums">
                  {formatElapsedTimePT(
                    detailTask.openedAt,
                    detailTask.completedAt ? parseTimeMs(detailTask.completedAt) : nowMs
                  )}
                </strong>
              </div>
              {detailTask.dueDate && (
                <div>
                  <span className="text-slate-500">Prazo previsto:</span>{' '}
                  <strong className="text-slate-900 tabular-nums">{formatDateBR(detailTask.dueDate)}</strong>
                </div>
              )}
              {detailTask.completedAt && (
                <>
                  <div>
                    <span className="text-slate-500">Concluída em:</span>{' '}
                    <strong className="text-emerald-700 tabular-nums">
                      {formatDateBR(detailTask.completedAt)} {formatTime24(detailTask.completedAt)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Concluída por:</span>{' '}
                    <strong className="text-slate-900">{detailTask.completedByName}</strong>
                  </div>
                </>
              )}
            </div>

            {detailTask.completionNotes && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
                <div className="text-[11px] font-semibold text-emerald-800 mb-1">Observação final</div>
                <p className="text-sm text-emerald-950 whitespace-pre-line">{detailTask.completionNotes}</p>
              </div>
            )}

            {detailTask.photoUrls && detailTask.photoUrls.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-700">Fotos anexadas</div>
                <div className="grid grid-cols-3 gap-2">
                  {detailTask.photoUrls.map((src, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setLightboxSrc(src)}
                      className="aspect-square rounded-xl overflow-hidden border border-slate-200 bg-slate-100"
                    >
                      <img src={src} alt={`Anexo ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quick Status Movement Controls inside Detail */}
            {canManage && detailTask.status !== 'completed' && detailTask.status !== 'cancelled' && (
              <div className="space-y-2 pt-1">
                <div className="text-xs font-semibold text-slate-700">Alterar status</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {KANBAN_COLUMNS.map((col) => {
                    const isCurrent = getEffectivePendencyColumn(detailTask, nowMs) === col.id;
                    const lockedPending = col.id === 'pending' && isPastThreeDays(detailTask, nowMs);
                    return (
                      <button
                        key={col.id}
                        type="button"
                        disabled={isCurrent || lockedPending}
                        onClick={() => void handleMoveRequest(detailTask, col.id)}
                        className={`min-h-[40px] rounded-xl text-xs font-medium px-2.5 border transition-colors ${
                          isCurrent
                            ? 'bg-slate-900 text-white border-slate-900'
                            : col.id === 'completed'
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                            : lockedPending
                            ? 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed'
                            : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-300'
                        }`}
                      >
                        {col.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Immutable Change Timeline */}
            <div className="space-y-2 pt-2 border-t border-slate-200">
              <div className="text-xs font-semibold text-slate-900">
                Histórico de movimentações ({detailEvents.length})
              </div>
              {detailEvents.length === 0 ? (
                <p className="text-xs text-slate-500">Sem eventos detalhados.</p>
              ) : (
                <div className="space-y-2">
                  {detailEvents.map((ev) => (
                    <div key={ev.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{ev.summary}</span>
                        <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                          {formatDateBR(ev.createdAt)} {formatTime24(ev.createdAt)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">Por: {ev.actorName}</div>
                      {ev.note && <div className="text-xs text-slate-700 pt-0.5">{ev.note}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </BottomSheetModal>

      {/* Photo Lightbox */}
      {lightboxSrc && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4"
          onClick={() => setLightboxSrc(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center"
            aria-label="Fechar imagem"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxSrc}
            alt="Foto ampliada"
            className="max-w-full max-h-[85vh] rounded-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};
