import { computed, inject, Injectable, signal } from '@angular/core';
import { PomodoroMode, PomodoroSession } from '../models/tasks.models';
import { todayIsoDate } from '../utils/date.utils';
import { SupabaseService } from './supabase.service';

@Injectable({
  providedIn: 'root',
})
export class PomodoroService {
  private readonly supabase = inject(SupabaseService);

  readonly mode = signal<PomodoroMode>('focus');
  readonly focusMinutes = signal<number>(25);
  readonly shortBreakMinutes = signal<number>(5);
  readonly longBreakMinutes = signal<number>(15);

  readonly secondsLeft = signal<number>(25 * 60);
  readonly isRunning = signal<boolean>(false);
  readonly linkedTaskId = signal<string | null>(null);

  readonly sessions = signal<PomodoroSession[]>([]);
  readonly loading = signal<boolean>(false);
  readonly error = signal<string | null>(null);
  readonly lastCycleMessage = signal<string | null>(null);

  private intervalId: ReturnType<typeof setInterval> | null = null;

  readonly currentModeTotalSeconds = computed(() => {
    switch (this.mode()) {
      case 'focus':
        return this.focusMinutes() * 60;
      case 'short_break':
        return this.shortBreakMinutes() * 60;
      case 'long_break':
        return this.longBreakMinutes() * 60;
    }
  });

  readonly progressPct = computed(() => {
    const total = this.currentModeTotalSeconds();
    if (total <= 0) return 0;
    return Math.min(100, Math.max(0, ((total - this.secondsLeft()) / total) * 100));
  });

  readonly todayFocusSessions = computed(() => {
    const today = todayIsoDate();
    return this.sessions().filter(
      (s) => s.mode === 'focus' && s.completed_at.slice(0, 10) === today
    );
  });

  readonly todayFocusMinutes = computed(() =>
    this.todayFocusSessions().reduce((acc, s) => acc + s.duration_minutes, 0)
  );

  setMode(next: PomodoroMode): void {
    this.pause();
    this.mode.set(next);
    this.secondsLeft.set(this.currentModeTotalSeconds());
    this.lastCycleMessage.set(null);
  }

  updateDurations(focus: number, shortBreak: number, longBreak: number): void {
    this.focusMinutes.set(Math.max(1, Math.min(120, Math.round(focus))));
    this.shortBreakMinutes.set(Math.max(1, Math.min(60, Math.round(shortBreak))));
    this.longBreakMinutes.set(Math.max(1, Math.min(60, Math.round(longBreak))));
    if (!this.isRunning()) {
      this.secondsLeft.set(this.currentModeTotalSeconds());
    }
  }

  start(): void {
    if (this.isRunning()) {
      return;
    }
    this.lastCycleMessage.set(null);
    this.isRunning.set(true);

    this.intervalId = setInterval(() => {
      const next = this.secondsLeft() - 1;
      if (next <= 0) {
        this.secondsLeft.set(0);
        void this.finishCycle(true);
      } else {
        this.secondsLeft.set(next);
      }
    }, 1000);
  }

  pause(): void {
    this.isRunning.set(false);
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  reset(): void {
    this.pause();
    this.secondsLeft.set(this.currentModeTotalSeconds());
    this.lastCycleMessage.set(null);
  }

  async finishCycle(record = true): Promise<void> {
    this.pause();
    const finishedMode = this.mode();
    const duration =
      finishedMode === 'focus'
        ? this.focusMinutes()
        : finishedMode === 'short_break'
          ? this.shortBreakMinutes()
          : this.longBreakMinutes();

    if (record) {
      await this.recordSession(finishedMode, duration, this.linkedTaskId());
    }

    if (finishedMode === 'focus') {
      this.lastCycleMessage.set('Ciclo de foco concluído! Hora da pausa.');
      this.mode.set('short_break');
    } else {
      this.lastCycleMessage.set('Pausa finalizada! Pronto para o próximo foco.');
      this.mode.set('focus');
    }

    this.secondsLeft.set(this.currentModeTotalSeconds());
  }

  async loadSessions(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);

    try {
      const { data, error } = await this.supabase.client
        .from('pomodoro_sessions')
        .select('*, task:tasks(id, title)')
        .order('completed_at', { ascending: false })
        .limit(25);

      if (error) {
        this.error.set(error.message);
        return;
      }

      this.sessions.set((data ?? []) as PomodoroSession[]);
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'Erro ao carregar sessões Pomodoro.'
      );
    } finally {
      this.loading.set(false);
    }
  }

  async recordSession(
    mode: PomodoroMode,
    durationMinutes: number,
    taskId: string | null
  ): Promise<void> {
    this.error.set(null);
    const { data, error } = await this.supabase.client
      .from('pomodoro_sessions')
      .insert({
        mode,
        duration_minutes: durationMinutes,
        task_id: taskId || null,
      })
      .select('*, task:tasks(id, title)')
      .single();

    if (error) {
      this.error.set(error.message);
      return;
    }

    if (data) {
      this.sessions.update((list) => [data as PomodoroSession, ...list].slice(0, 25));
    }
  }

  async deleteSession(id: string): Promise<void> {
    const prev = this.sessions();
    this.sessions.update((list) => list.filter((s) => s.id !== id));

    const { error } = await this.supabase.client
      .from('pomodoro_sessions')
      .delete()
      .eq('id', id);

    if (error) {
      this.error.set(error.message);
      this.sessions.set(prev);
    }
  }
}
