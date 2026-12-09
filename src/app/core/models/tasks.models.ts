export type TaskStatus =
  | 'concluido'
  | 'em_andamento'
  | 'pendente_usuario'
  | 'aguardando'
  | 'cancelado';

export interface TaskStatusMeta {
  value: TaskStatus;
  label: string;
  badgeClass: string;
}

export const TASK_STATUS_LIST: readonly TaskStatusMeta[] = [
  { value: 'em_andamento', label: 'Em andamento', badgeClass: 'badge-status-progress' },
  { value: 'pendente_usuario', label: 'Pendente usuário', badgeClass: 'badge-meal' },
  { value: 'aguardando', label: 'Aguardando', badgeClass: 'badge-neutral' },
  { value: 'concluido', label: 'Concluído', badgeClass: 'badge-income' },
  { value: 'cancelado', label: 'Cancelado', badgeClass: 'badge-expense' },
];

export function getTaskStatusMeta(status: TaskStatus): TaskStatusMeta {
  return (
    TASK_STATUS_LIST.find((s) => s.value === status) ?? TASK_STATUS_LIST[0]
  );
}

export interface TaskCategory {
  id: string;
  user_id: string;
  name: string;
  color: string;
  icon: string;
  created_at: string;
}

export interface TaskCategoryPayload {
  name: string;
  color: string;
  icon: string;
}

export interface TaskCategorySummary {
  id: string;
  name: string;
  color: string;
  icon: string;
}

export interface TaskSubtask {
  id: string;
  task_id: string;
  user_id: string;
  title: string;
  is_completed: boolean;
  created_at: string;
}

export interface TaskItem {
  id: string;
  user_id: string;
  category_id: string | null;
  title: string;
  notes: string | null;
  status: TaskStatus;
  is_high_priority: boolean;
  due_date: string | null;
  created_at: string;
  updated_at: string;
  category?: TaskCategorySummary | null;
  subtasks?: TaskSubtask[];
}

export interface TaskPayload {
  category_id: string | null;
  title: string;
  notes: string | null;
  status: TaskStatus;
  is_high_priority: boolean;
  due_date: string | null;
}

export type PomodoroMode = 'focus' | 'short_break' | 'long_break';

export interface PomodoroSession {
  id: string;
  user_id: string;
  task_id: string | null;
  mode: PomodoroMode;
  duration_minutes: number;
  completed_at: string;
  task?: { id: string; title: string } | null;
}
