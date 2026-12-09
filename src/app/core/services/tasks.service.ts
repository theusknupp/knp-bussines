import { inject, Injectable, signal } from '@angular/core';
import {
  TaskCategory,
  TaskCategoryPayload,
  TaskItem,
  TaskPayload,
  TaskStatus,
  TaskSubtask,
} from '../models/tasks.models';
import { SupabaseService } from './supabase.service';

@Injectable({
  providedIn: 'root',
})
export class TasksService {
  private readonly supabase = inject(SupabaseService);

  readonly categories = signal<TaskCategory[]>([]);
  readonly tasks = signal<TaskItem[]>([]);
  readonly loadingCategories = signal<boolean>(false);
  readonly loadingTasks = signal<boolean>(false);
  readonly error = signal<string | null>(null);

  async loadCategories(): Promise<void> {
    this.loadingCategories.set(true);
    this.error.set(null);

    try {
      const { data, error } = await this.supabase.client
        .from('task_categories')
        .select('*')
        .order('name', { ascending: true });

      if (error) {
        this.error.set(error.message);
        return;
      }

      this.categories.set((data ?? []) as TaskCategory[]);
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'Erro ao carregar categorias de tarefas.'
      );
    } finally {
      this.loadingCategories.set(false);
    }
  }

  async createCategory(payload: TaskCategoryPayload): Promise<TaskCategory | null> {
    this.error.set(null);
    const { data, error } = await this.supabase.client
      .from('task_categories')
      .insert(payload)
      .select()
      .single();

    if (error) {
      this.error.set(error.message);
      return null;
    }

    const created = data as TaskCategory;
    this.categories.update((list) =>
      [...list, created].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    );
    return created;
  }

  async updateCategory(
    id: string,
    payload: TaskCategoryPayload
  ): Promise<TaskCategory | null> {
    this.error.set(null);
    const { data, error } = await this.supabase.client
      .from('task_categories')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      this.error.set(error.message);
      return null;
    }

    const updated = data as TaskCategory;
    this.categories.update((list) =>
      list
        .map((c) => (c.id === id ? updated : c))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    );

    this.tasks.update((list) =>
      list.map((t) =>
        t.category_id === id
          ? {
              ...t,
              category: {
                id: updated.id,
                name: updated.name,
                color: updated.color,
                icon: updated.icon,
              },
            }
          : t
      )
    );

    return updated;
  }

  async deleteCategory(id: string): Promise<boolean> {
    this.error.set(null);
    const { error } = await this.supabase.client
      .from('task_categories')
      .delete()
      .eq('id', id);

    if (error) {
      this.error.set(error.message);
      return false;
    }

    this.categories.update((list) => list.filter((c) => c.id !== id));
    this.tasks.update((list) =>
      list.map((t) =>
        t.category_id === id ? { ...t, category_id: null, category: null } : t
      )
    );
    return true;
  }

  async loadTasks(): Promise<void> {
    this.loadingTasks.set(true);
    this.error.set(null);

    try {
      const { data, error } = await this.supabase.client
        .from('tasks')
        .select(
          '*, category:task_categories(id, name, color, icon), subtasks:task_subtasks(*)'
        )
        .order('is_high_priority', { ascending: false })
        .order('due_date', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: false });

      if (error) {
        this.error.set(error.message);
        return;
      }

      const normalized = ((data ?? []) as TaskItem[]).map((t) => ({
        ...t,
        subtasks: [...(t.subtasks ?? [])].sort((a, b) =>
          a.created_at.localeCompare(b.created_at)
        ),
      }));
      this.tasks.set(normalized);
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'Erro ao carregar tarefas.'
      );
    } finally {
      this.loadingTasks.set(false);
    }
  }

  async createTask(
    payload: TaskPayload,
    subtaskTitles: string[] = []
  ): Promise<TaskItem | null> {
    this.error.set(null);
    const { data, error } = await this.supabase.client
      .from('tasks')
      .insert(payload)
      .select(
        '*, category:task_categories(id, name, color, icon), subtasks:task_subtasks(*)'
      )
      .single();

    if (error) {
      this.error.set(error.message);
      return null;
    }

    const created = data as TaskItem;
    const cleanSubs = subtaskTitles
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    if (cleanSubs.length > 0) {
      const rows = cleanSubs.map((title) => ({
        task_id: created.id,
        title,
        is_completed: false,
      }));
      const { data: subData, error: subErr } = await this.supabase.client
        .from('task_subtasks')
        .insert(rows)
        .select();

      if (!subErr && subData) {
        created.subtasks = subData as TaskSubtask[];
      }
    }

    await this.loadTasks();
    return created;
  }

  async updateTask(id: string, payload: TaskPayload): Promise<TaskItem | null> {
    this.error.set(null);
    const { data, error } = await this.supabase.client
      .from('tasks')
      .update({ ...payload, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select(
        '*, category:task_categories(id, name, color, icon), subtasks:task_subtasks(*)'
      )
      .single();

    if (error) {
      this.error.set(error.message);
      return null;
    }

    await this.loadTasks();
    return data as TaskItem;
  }

  async updateTaskStatus(id: string, status: TaskStatus): Promise<void> {
    this.error.set(null);
    const prev = this.tasks();
    this.tasks.update((list) =>
      list.map((t) => (t.id === id ? { ...t, status } : t))
    );

    const { error } = await this.supabase.client
      .from('tasks')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id);

    if (error) {
      this.error.set(error.message);
      this.tasks.set(prev);
    }
  }

  async deleteTask(id: string): Promise<boolean> {
    this.error.set(null);
    const prev = this.tasks();
    this.tasks.update((list) => list.filter((t) => t.id !== id));

    const { error } = await this.supabase.client
      .from('tasks')
      .delete()
      .eq('id', id);

    if (error) {
      this.error.set(error.message);
      this.tasks.set(prev);
      return false;
    }

    return true;
  }

  async addSubtask(taskId: string, title: string): Promise<TaskSubtask | null> {
    const trimmed = title.trim();
    if (!trimmed) {
      return null;
    }

    this.error.set(null);
    const { data, error } = await this.supabase.client
      .from('task_subtasks')
      .insert({ task_id: taskId, title: trimmed, is_completed: false })
      .select()
      .single();

    if (error) {
      this.error.set(error.message);
      return null;
    }

    const sub = data as TaskSubtask;
    this.tasks.update((list) =>
      list.map((t) =>
        t.id === taskId
          ? { ...t, subtasks: [...(t.subtasks ?? []), sub] }
          : t
      )
    );
    return sub;
  }

  async toggleSubtask(subtask: TaskSubtask): Promise<void> {
    const nextCompleted = !subtask.is_completed;
    this.error.set(null);

    this.tasks.update((list) =>
      list.map((t) =>
        t.id === subtask.task_id
          ? {
              ...t,
              subtasks: (t.subtasks ?? []).map((s) =>
                s.id === subtask.id ? { ...s, is_completed: nextCompleted } : s
              ),
            }
          : t
      )
    );

    const { error } = await this.supabase.client
      .from('task_subtasks')
      .update({ is_completed: nextCompleted })
      .eq('id', subtask.id);

    if (error) {
      this.error.set(error.message);
      await this.loadTasks();
    }
  }

  async deleteSubtask(subtask: TaskSubtask): Promise<void> {
    this.error.set(null);
    this.tasks.update((list) =>
      list.map((t) =>
        t.id === subtask.task_id
          ? {
              ...t,
              subtasks: (t.subtasks ?? []).filter((s) => s.id !== subtask.id),
            }
          : t
      )
    );

    const { error } = await this.supabase.client
      .from('task_subtasks')
      .delete()
      .eq('id', subtask.id);

    if (error) {
      this.error.set(error.message);
      await this.loadTasks();
    }
  }
}
