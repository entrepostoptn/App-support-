import type { PendencyStatus, PendingTask } from '../types';

export const PENDENCY_ALERT_THRESHOLD_MS = 3 * 24 * 60 * 60 * 1000; // 72 hours (3 days)

export type KanbanColumnId = 'pending' | 'alert' | 'in_progress' | 'completed';

export function parseTimeMs(iso?: string): number {
  if (!iso) return 0;
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

export function getElapsedMs(task: Pick<PendingTask, 'openedAt' | 'completedAt' | 'status'>, nowMs = Date.now()): number {
  const openedMs = parseTimeMs(task.openedAt);
  if (!openedMs) return 0;
  const endMs =
    task.status === 'completed' || task.status === 'cancelled'
      ? parseTimeMs(task.completedAt) || nowMs
      : nowMs;
  return Math.max(0, endMs - openedMs);
}

/**
 * Deterministic Kanban column computation:
 * - Completed/cancelled -> 'completed' (excluded from active operational board)
 * - In progress -> stays in 'in_progress'
 * - Pending/alert -> automatically enters 'alert' once 3 days (72h) have elapsed since original openedAt
 */
export function getEffectivePendencyColumn(task: PendingTask, nowMs = Date.now()): KanbanColumnId {
  if (task.status === 'completed' || task.status === 'cancelled') return 'completed';
  if (task.status === 'in_progress') return 'in_progress';
  if (task.status === 'alert') return 'alert';
  const elapsedMs = getElapsedMs(task, nowMs);
  return elapsedMs >= PENDENCY_ALERT_THRESHOLD_MS ? 'alert' : 'pending';
}

export function isPastThreeDays(task: PendingTask, nowMs = Date.now()): boolean {
  if (task.status === 'completed' || task.status === 'cancelled') return false;
  return getElapsedMs(task, nowMs) >= PENDENCY_ALERT_THRESHOLD_MS;
}

export function isPastDueDate(task: PendingTask, nowMs = Date.now()): boolean {
  if (task.status === 'completed' || task.status === 'cancelled') return false;
  if (!task.dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)) return false;
  const dueEnd = new Date(`${task.dueDate}T23:59:59`).getTime();
  return !Number.isNaN(dueEnd) && nowMs > dueEnd;
}

export function isPendencyOverdue(task: PendingTask, nowMs = Date.now()): boolean {
  return isPastThreeDays(task, nowMs) || isPastDueDate(task, nowMs);
}

export function formatElapsedTimePT(fromIso: string, endMs = Date.now()): string {
  const startMs = parseTimeMs(fromIso);
  if (!startMs) return '—';
  const diffMs = Math.max(0, endMs - startMs);
  const totalMinutes = Math.floor(diffMs / 60000);
  if (totalMinutes < 1) return 'agora';
  if (totalMinutes < 60) return `${totalMinutes}min`;

  const totalHours = Math.floor(totalMinutes / 60);
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;

  if (days === 0) return `${totalHours}h`;
  if (days < 7 && remHours > 0) return `${days}d ${remHours}h`;
  return days === 1 ? '1 dia' : `${days} dias`;
}

export function formatDurationMsPT(durationMs: number): string {
  if (!Number.isFinite(durationMs) || durationMs <= 0) return '—';
  const totalHours = Math.round(durationMs / (1000 * 60 * 60));
  if (totalHours < 24) return `${Math.max(1, totalHours)}h`;
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

export function getPendencyDisplayStatusLabel(task: PendingTask, nowMs = Date.now()): string {
  const col = getEffectivePendencyColumn(task, nowMs);
  if (task.status === 'cancelled') return 'Cancelado';
  if (col === 'completed') return 'Concluído';
  if (col === 'in_progress') return 'Em andamento';
  if (col === 'alert') return 'Em alerta';
  return 'Pendente';
}

export function normalizeTargetStatusForMove(
  currentTask: PendingTask,
  targetCol: KanbanColumnId,
  nowMs = Date.now()
): PendencyStatus {
  if (targetCol === 'completed') return 'completed';
  if (targetCol === 'in_progress') return 'in_progress';
  if (targetCol === 'alert') return 'alert';
  // If user tries to move back to 'pending' when > 3 days already elapsed, keep effective status honest
  return getElapsedMs(currentTask, nowMs) >= PENDENCY_ALERT_THRESHOLD_MS ? 'alert' : 'pending';
}
