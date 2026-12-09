import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PomodoroMode } from '../../core/models/tasks.models';
import { AuthService } from '../../core/services/auth.service';
import { PomodoroService } from '../../core/services/pomodoro.service';
import { TasksService } from '../../core/services/tasks.service';

@Component({
  selector: 'app-pomodoro',
  imports: [DatePipe, FormsModule, RouterLink],
  template: `
    <section class="page-container">
      <header class="page-header">
        <div>
          <h1 class="page-title">Pomodoro</h1>
          <p class="page-subtitle">
            Controle seus ciclos de foco e pausa com vínculo opcional às suas tarefas
          </p>
        </div>

        <div class="today-stats">
          <div class="card stat-pill tabular-nums">
            <span>Sessões hoje</span>
            <strong>{{ pomodoro.todayFocusSessions().length }}</strong>
          </div>
          <div class="card stat-pill tabular-nums">
            <span>Foco hoje</span>
            <strong class="text-income">{{ pomodoro.todayFocusMinutes() }} min</strong>
          </div>
        </div>
      </header>

      @if (!canEdit()) {
        <div class="alert alert-warning" role="status">
          <i class="bi bi-eye"></i>
          <div>
            <strong>Modo somente leitura:</strong> esta tela é aberta para visualização do histórico Pomodoro.
            <a routerLink="/auth" class="inline-login-link">Faça login</a> para iniciar ciclos ou registrar sessões.
          </div>
        </div>
      }

      @if (pomodoro.error()) {
        <div class="alert alert-error" role="alert">
          <i class="bi bi-exclamation-circle-fill"></i>
          <span>{{ pomodoro.error() }}</span>
        </div>
      }

      @if (pomodoro.lastCycleMessage()) {
        <div class="alert alert-success" role="status">
          <i class="bi bi-check-circle-fill"></i>
          <span>{{ pomodoro.lastCycleMessage() }}</span>
        </div>
      }

      <div class="pomodoro-grid">
        <!-- Timer Principal -->
        <article class="card card-padded timer-card">
          <div class="mode-tabs" role="tablist">
            <button
              type="button"
              class="pill-btn"
              [disabled]="!canEdit()"
              [class.pill-btn--active]="pomodoro.mode() === 'focus'"
              (click)="selectMode('focus')"
            >
              Foco ({{ pomodoro.focusMinutes() }}m)
            </button>
            <button
              type="button"
              class="pill-btn"
              [disabled]="!canEdit()"
              [class.pill-btn--active]="pomodoro.mode() === 'short_break'"
              (click)="selectMode('short_break')"
            >
              Pausa Curta ({{ pomodoro.shortBreakMinutes() }}m)
            </button>
            <button
              type="button"
              class="pill-btn"
              [disabled]="!canEdit()"
              [class.pill-btn--active]="pomodoro.mode() === 'long_break'"
              (click)="selectMode('long_break')"
            >
              Pausa Longa ({{ pomodoro.longBreakMinutes() }}m)
            </button>
          </div>

          <div class="clock-display tabular-nums">
            {{ formattedTime() }}
          </div>

          <div class="timer-progress-track">
            <div
              class="timer-progress-fill"
              [class.timer-progress-fill--break]="pomodoro.mode() !== 'focus'"
              [style.width.%]="pomodoro.progressPct()"
            ></div>
          </div>

          @if (canEdit()) {
            <div class="timer-controls">
              @if (pomodoro.isRunning()) {
                <button type="button" class="btn btn-secondary btn-lg" (click)="pomodoro.pause()">
                  <i class="bi bi-pause-fill"></i>
                  <span>Pausar</span>
                </button>
              } @else {
                <button type="button" class="btn btn-primary btn-lg" (click)="pomodoro.start()">
                  <i class="bi bi-play-fill"></i>
                  <span>Iniciar</span>
                </button>
              }

              <button type="button" class="btn btn-secondary" (click)="pomodoro.reset()">
                <i class="bi bi-arrow-counterclockwise"></i>
                <span>Reiniciar</span>
              </button>

              <button type="button" class="btn btn-income" (click)="pomodoro.finishCycle(true)">
                <i class="bi bi-check2"></i>
                <span>Concluir Ciclo</span>
              </button>
            </div>

            <!-- Vínculo opcional com Tarefa -->
            <div class="task-link-box">
              <label class="form-label" for="pomodoro-task">
                Tarefa vinculada (opcional)
              </label>
              <select
                id="pomodoro-task"
                class="form-control"
                [ngModel]="pomodoro.linkedTaskId() ?? ''"
                (ngModelChange)="pomodoro.linkedTaskId.set($event || null)"
              >
                <option value="">Sem tarefa vinculada (foco livre)</option>
                @for (task of activeTasks(); track task.id) {
                  <option [value]="task.id">
                    {{ task.is_high_priority ? '★ ' : '' }}{{ task.title }}
                  </option>
                }
              </select>

              @if (linkedTask(); as lt) {
                <div class="linked-task-preview">
                  <div class="linked-task-head">
                    <strong>{{ lt.title }}</strong>
                    @if (lt.category) {
                      <span class="cat-chip">
                        <span class="cat-dot" [style.background-color]="lt.category.color"></span>
                        {{ lt.category.name }}
                      </span>
                    }
                  </div>
                  @if (lt.notes) {
                    <p>{{ lt.notes }}</p>
                  }
                </div>
              }
            </div>

            <!-- Configuração de tempos -->
            <details class="duration-settings">
              <summary>Ajustar duração dos ciclos (minutos)</summary>
              <div class="duration-grid">
                <div class="form-group">
                  <label class="form-label" for="dur-focus">Foco</label>
                  <input
                    id="dur-focus"
                    type="number"
                    min="1"
                    max="120"
                    class="form-control tabular-nums"
                    [ngModel]="draftFocus()"
                    (ngModelChange)="draftFocus.set(+$event)"
                  />
                </div>
                <div class="form-group">
                  <label class="form-label" for="dur-short">Pausa Curta</label>
                  <input
                    id="dur-short"
                    type="number"
                    min="1"
                    max="60"
                    class="form-control tabular-nums"
                    [ngModel]="draftShort()"
                    (ngModelChange)="draftShort.set(+$event)"
                  />
                </div>
                <div class="form-group">
                  <label class="form-label" for="dur-long">Pausa Longa</label>
                  <input
                    id="dur-long"
                    type="number"
                    min="1"
                    max="60"
                    class="form-control tabular-nums"
                    [ngModel]="draftLong()"
                    (ngModelChange)="draftLong.set(+$event)"
                  />
                </div>
                <button type="button" class="btn btn-secondary" (click)="applyDurations()">
                  Aplicar
                </button>
              </div>
            </details>
          } @else {
            <p class="muted readonly-hint">
              Controles do cronômetro desabilitados no modo somente leitura.
            </p>
          }
        </article>

        <!-- Histórico de Sessões -->
        <article class="card card-padded sessions-card">
          <div class="sessions-head">
            <h2>Sessões Registradas</h2>
            <p>Últimos ciclos concluídos e salvos no Supabase</p>
          </div>

          @if (pomodoro.loading()) {
            <p class="loading-text">Carregando sessões...</p>
          } @else if (pomodoro.sessions().length === 0) {
            <div class="empty-state">
              <i class="bi bi-stopwatch"></i>
              <p>Conclua seu primeiro ciclo Pomodoro para registrar seu histórico de foco.</p>
            </div>
          } @else {
            <ul class="session-list">
              @for (s of pomodoro.sessions(); track s.id) {
                <li class="session-item">
                  <div class="session-left">
                    <span
                      class="badge"
                      [class.badge-income]="s.mode === 'focus'"
                      [class.badge-neutral]="s.mode !== 'focus'"
                    >
                      {{ modeLabel(s.mode) }} · {{ s.duration_minutes }}m
                    </span>
                    <strong class="session-task">
                      {{ s.task?.title || 'Foco livre' }}
                    </strong>
                    <span class="session-date tabular-nums">
                      {{ s.completed_at | date: 'dd/MM/yyyy HH:mm' }}
                    </span>
                  </div>
                  @if (canEdit()) {
                    <button
                      type="button"
                      class="btn btn-danger-ghost btn-icon"
                      aria-label="Excluir sessão"
                      (click)="pomodoro.deleteSession(s.id)"
                    >
                      <i class="bi bi-trash3"></i>
                    </button>
                  }
                </li>
              }
            </ul>
          }
        </article>
      </div>
    </section>
  `,
  styles: `
    .today-stats {
      display: flex;
      gap: 0.75rem;
    }

    .stat-pill {
      padding: 0.5rem 0.875rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;

      span {
        font-size: 0.78rem;
        color: var(--text-secondary);
        font-weight: 600;
      }

      strong {
        font-size: 1rem;
        color: var(--text-strong);
      }
    }

    .pomodoro-grid {
      display: grid;
      grid-template-columns: 1.2fr 0.8fr;
      gap: 1rem;
      align-items: start;
    }

    .timer-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1.25rem;
    }

    .mode-tabs {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.375rem;
    }

    .clock-display {
      font-family: var(--font-display);
      font-size: 4.5rem;
      font-weight: 800;
      letter-spacing: -0.04em;
      color: var(--text-strong);
      line-height: 1;
      padding: 0.5rem 0;
    }

    .timer-progress-track {
      width: 100%;
      height: 8px;
      border-radius: 999px;
      background-color: var(--bg-muted);
      overflow: hidden;
    }

    .timer-progress-fill {
      height: 100%;
      background-color: var(--accent-primary);
      border-radius: 999px;
      transition: width 300ms linear;

      &--break {
        background-color: var(--color-meal);
      }
    }

    .timer-controls {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.625rem;
    }

    .btn-lg {
      min-width: 140px;
    }

    .task-link-box {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      padding-top: 0.75rem;
      border-top: 1px solid var(--border-hairline);
    }

    .linked-task-preview {
      padding: 0.75rem;
      border-radius: var(--radius-sm);
      background-color: var(--bg-elevated);
      border: 1px solid var(--border-hairline);
      display: flex;
      flex-direction: column;
      gap: 0.25rem;

      p {
        font-size: 0.8125rem;
        color: var(--text-secondary);
      }
    }

    .linked-task-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.5rem;

      strong {
        color: var(--text-strong);
      }
    }

    .duration-settings {
      width: 100%;
      font-size: 0.8125rem;
      color: var(--text-secondary);

      summary {
        cursor: pointer;
        font-weight: 600;
      }
    }

    .duration-grid {
      margin-top: 0.75rem;
      display: grid;
      grid-template-columns: repeat(3, 1fr) auto;
      align-items: end;
      gap: 0.5rem;
    }

    .sessions-card {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .sessions-head {
      h2 {
        font-size: 1.05rem;
        font-weight: 700;
        color: var(--text-strong);
      }

      p {
        font-size: 0.75rem;
        color: var(--text-secondary);
      }
    }

    .session-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      max-height: 440px;
      overflow-y: auto;
    }

    .session-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      padding: 0.625rem 0.75rem;
      border-radius: var(--radius-sm);
      background-color: var(--bg-elevated);
      border: 1px solid var(--border-hairline);
    }

    .session-left {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 0.2rem;
      min-width: 0;
    }

    .session-task {
      font-size: 0.84rem;
      color: var(--text-strong);
    }

    .session-date {
      font-size: 0.72rem;
      color: var(--text-secondary);
    }

    .inline-login-link {
      color: inherit;
      font-weight: 700;
      text-decoration: underline;
    }

    .readonly-hint {
      font-size: 0.8125rem;
      text-align: center;
    }

    @media (max-width: 900px) {
      .pomodoro-grid {
        grid-template-columns: 1fr;
      }
    }

    @media (max-width: 540px) {
      .clock-display {
        font-size: 3.5rem;
      }

      .duration-grid {
        grid-template-columns: 1fr 1fr;
      }
    }
  `,
})
export class PomodoroComponent implements OnInit {
  private readonly auth = inject(AuthService);
  readonly pomodoro = inject(PomodoroService);
  readonly tasksService = inject(TasksService);

  readonly canEdit = this.auth.isAuthenticated;

  readonly draftFocus = signal<number>(this.pomodoro.focusMinutes());
  readonly draftShort = signal<number>(this.pomodoro.shortBreakMinutes());
  readonly draftLong = signal<number>(this.pomodoro.longBreakMinutes());

  readonly formattedTime = computed(() => {
    const total = this.pomodoro.secondsLeft();
    const min = Math.floor(total / 60);
    const sec = total % 60;
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  });

  readonly activeTasks = computed(() =>
    this.tasksService
      .tasks()
      .filter((t) => t.status !== 'concluido' && t.status !== 'cancelado')
  );

  readonly linkedTask = computed(() => {
    const id = this.pomodoro.linkedTaskId();
    if (!id) return null;
    return this.tasksService.tasks().find((t) => t.id === id) ?? null;
  });

  ngOnInit(): void {
    void Promise.all([
      this.tasksService.loadTasks(),
      this.pomodoro.loadSessions(),
    ]);
  }

  selectMode(mode: PomodoroMode): void {
    if (!this.canEdit()) return;
    this.pomodoro.setMode(mode);
  }

  applyDurations(): void {
    if (!this.canEdit()) return;
    this.pomodoro.updateDurations(
      this.draftFocus(),
      this.draftShort(),
      this.draftLong()
    );
  }

  modeLabel(mode: PomodoroMode): string {
    switch (mode) {
      case 'focus':
        return 'Foco';
      case 'short_break':
        return 'Pausa Curta';
      case 'long_break':
        return 'Pausa Longa';
    }
  }
}
