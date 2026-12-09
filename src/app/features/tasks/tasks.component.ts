import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  getTaskStatusMeta,
  TASK_STATUS_LIST,
  TaskItem,
  TaskStatus,
  TaskSubtask,
} from '../../core/models/tasks.models';
import { AuthService } from '../../core/services/auth.service';
import { TasksService } from '../../core/services/tasks.service';
import { todayIsoDate } from '../../core/utils/date.utils';

@Component({
  selector: 'app-tasks',
  imports: [DatePipe, FormsModule, ReactiveFormsModule, RouterLink],
  template: `
    <section class="page-container">
      <header class="page-header">
        <div>
          <h1 class="page-title">Tarefas</h1>
          <p class="page-subtitle">
            @if (canEdit()) {
              Gerencie demandas, subtarefas, prioridades e anotações em lista ou quadros
            } @else {
              Visualização pública de tarefas em modo somente leitura
            }
          </p>
        </div>

        <div class="header-actions">
          <div class="view-toggle" role="group" aria-label="Modo de exibição">
            <button
              type="button"
              class="pill-btn"
              [class.pill-btn--active]="viewMode() === 'list'"
              (click)="viewMode.set('list')"
            >
              <i class="bi bi-list-ul"></i> Lista
            </button>
            <button
              type="button"
              class="pill-btn"
              [class.pill-btn--active]="viewMode() === 'board'"
              (click)="viewMode.set('board')"
            >
              <i class="bi bi-kanban"></i> Quadros
            </button>
          </div>

          @if (canEdit()) {
            <button type="button" class="btn btn-primary" (click)="openCreate()">
              <i class="bi bi-plus-lg"></i>
              <span>Nova Tarefa</span>
            </button>
          }
        </div>
      </header>

      @if (!canEdit()) {
        <div class="alert alert-warning" role="status">
          <i class="bi bi-eye"></i>
          <div>
            <strong>Modo somente leitura:</strong> esta tela é aberta para visualização.
            <a routerLink="/auth" class="inline-login-link">Faça login</a> para criar, editar ou concluir tarefas.
          </div>
        </div>
      }

      @if (tasksService.error()) {
        <div class="alert alert-error" role="alert">
          <i class="bi bi-exclamation-circle-fill"></i>
          <span>{{ tasksService.error() }}</span>
        </div>
      }

      <!-- Filtros: busca, categoria e data -->
      <div class="card filters-card">
        <div class="filter-field">
          <label class="form-label" for="task-search">Buscar</label>
          <input
            id="task-search"
            type="text"
            class="form-control"
            placeholder="Título ou anotação..."
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
          />
        </div>

        <div class="filter-field">
          <label class="form-label" for="task-cat-filter">Categoria</label>
          <select
            id="task-cat-filter"
            class="form-control"
            [ngModel]="categoryFilter()"
            (ngModelChange)="categoryFilter.set($event)"
          >
            <option value="all">Todas as categorias</option>
            <option value="none">Sem categoria</option>
            @for (cat of tasksService.categories(); track cat.id) {
              <option [value]="cat.id">{{ cat.name }}</option>
            }
          </select>
        </div>

        <div class="filter-field">
          <label class="form-label" for="task-date-mode">Data</label>
          <select
            id="task-date-mode"
            class="form-control"
            [ngModel]="dateFilterMode()"
            (ngModelChange)="dateFilterMode.set($event)"
          >
            <option value="all">Todas as datas</option>
            <option value="today">Hoje</option>
            <option value="specific">Data específica</option>
            <option value="no_date">Sem data definida</option>
          </select>
        </div>

        @if (dateFilterMode() === 'specific') {
          <div class="filter-field">
            <label class="form-label" for="task-date-val">Selecionar dia</label>
            <input
              id="task-date-val"
              type="date"
              class="form-control"
              [ngModel]="specificDate()"
              (ngModelChange)="specificDate.set($event)"
            />
          </div>
        }
      </div>

      @if (tasksService.loadingTasks()) {
        <div class="card card-padded">
          <p class="loading-text">Carregando tarefas...</p>
        </div>
      } @else if (filteredTasks().length === 0) {
        <div class="card empty-state">
          <i class="bi bi-check2-square"></i>
          <p>Nenhuma tarefa encontrada para os filtros selecionados.</p>
          @if (canEdit()) {
            <button type="button" class="btn btn-primary" (click)="openCreate()">
              Criar Tarefa
            </button>
          }
        </div>
      } @else if (viewMode() === 'list') {
        <!-- VISUALIZAÇÃO EM LISTA -->
        <div class="task-list">
          @for (task of filteredTasks(); track task.id) {
            <article class="card task-row" [class.task-row--priority]="task.is_high_priority">
              <div class="task-row-top">
                <div class="task-title-group">
                  @if (task.is_high_priority) {
                    <span class="badge badge-expense">
                      <i class="bi bi-flag-fill"></i> Alta prioridade
                    </span>
                  }
                  <strong class="task-title" [class.task-title--done]="task.status === 'concluido'">
                    {{ task.title }}
                  </strong>
                </div>

                <div class="task-controls">
                  @if (task.category) {
                    <span class="cat-chip">
                      <span class="cat-dot" [style.background-color]="task.category.color"></span>
                      {{ task.category.name }}
                    </span>
                  }

                  @if (task.due_date) {
                    <span class="badge badge-neutral tabular-nums">
                      <i class="bi bi-calendar-event"></i>
                      {{ task.due_date | date: 'dd/MM/yyyy' }}
                    </span>
                  }

                  @if (canEdit()) {
                    <select
                      class="form-control status-select"
                      aria-label="Status da tarefa"
                      [ngModel]="task.status"
                      (ngModelChange)="changeStatus(task, $event)"
                    >
                      @for (st of statusList; track st.value) {
                        <option [value]="st.value">{{ st.label }}</option>
                      }
                    </select>
                  } @else {
                    <span class="badge" [class]="statusMeta(task.status).badgeClass">
                      {{ statusMeta(task.status).label }}
                    </span>
                  }

                  <button
                    type="button"
                    class="btn btn-secondary btn-icon"
                    [attr.aria-label]="isExpanded(task.id) ? 'Recolher detalhes' : 'Expandir detalhes'"
                    (click)="toggleExpand(task.id)"
                  >
                    <i
                      class="bi"
                      [class.bi-chevron-up]="isExpanded(task.id)"
                      [class.bi-chevron-down]="!isExpanded(task.id)"
                    ></i>
                  </button>

                  @if (canEdit()) {
                    <button
                      type="button"
                      class="btn btn-secondary btn-icon"
                      aria-label="Editar tarefa"
                      (click)="openEdit(task)"
                    >
                      <i class="bi bi-pencil"></i>
                    </button>
                    <button
                      type="button"
                      class="btn btn-danger-ghost btn-icon"
                      aria-label="Excluir tarefa"
                      (click)="deleteTask(task)"
                    >
                      <i class="bi bi-trash3"></i>
                    </button>
                  }
                </div>
              </div>

              @if ((task.subtasks?.length ?? 0) > 0 || task.notes) {
                <div class="task-quick-meta">
                  @if ((task.subtasks?.length ?? 0) > 0) {
                    <span class="meta-chip tabular-nums">
                      <i class="bi bi-list-check"></i>
                      {{ completedSubtasks(task) }}/{{ task.subtasks?.length }} subtarefas
                    </span>
                  }
                  @if (task.notes) {
                    <span class="meta-chip">
                      <i class="bi bi-journal-text"></i>
                      Possui anotações
                    </span>
                  }
                </div>
              }

              @if (isExpanded(task.id)) {
                <div class="task-details">
                  @if (task.notes) {
                    <div class="notes-box">
                      <span class="details-label">Anotações</span>
                      <p>{{ task.notes }}</p>
                    </div>
                  }

                  <div class="subtasks-box">
                    <span class="details-label">Subtarefas</span>

                    @if ((task.subtasks?.length ?? 0) === 0) {
                      <p class="muted">Nenhuma subtarefa adicionada.</p>
                    } @else {
                      <ul class="subtask-list">
                        @for (sub of task.subtasks ?? []; track sub.id) {
                          <li class="subtask-item" [class.subtask-item--done]="sub.is_completed">
                            @if (canEdit()) {
                              <label class="subtask-label">
                                <input
                                  type="checkbox"
                                  [checked]="sub.is_completed"
                                  (change)="tasksService.toggleSubtask(sub)"
                                />
                                <span>{{ sub.title }}</span>
                              </label>
                              <button
                                type="button"
                                class="btn btn-danger-ghost btn-icon"
                                aria-label="Remover subtarefa"
                                (click)="tasksService.deleteSubtask(sub)"
                              >
                                <i class="bi bi-x-lg"></i>
                              </button>
                            } @else {
                              <span class="subtask-readonly">
                                <i
                                  class="bi"
                                  [class.bi-check-square-fill]="sub.is_completed"
                                  [class.bi-square]="!sub.is_completed"
                                ></i>
                                <span>{{ sub.title }}</span>
                              </span>
                            }
                          </li>
                        }
                      </ul>
                    }

                    @if (canEdit()) {
                      <div class="subtask-add-row">
                        <input
                          type="text"
                          class="form-control"
                          placeholder="Adicionar nova subtarefa..."
                          [ngModel]="newSubtaskText(task.id)"
                          (ngModelChange)="setNewSubtaskText(task.id, $event)"
                          (keyup.enter)="addSubtask(task.id)"
                        />
                        <button
                          type="button"
                          class="btn btn-secondary"
                          (click)="addSubtask(task.id)"
                        >
                          Adicionar
                        </button>
                      </div>
                    }
                  </div>
                </div>
              }
            </article>
          }
        </div>
      } @else {
        <!-- VISUALIZAÇÃO EM QUADROS (KANBAN) -->
        <div class="board-grid">
          @for (col of statusList; track col.value) {
            <section class="board-col card">
              <header class="board-col-head">
                <span class="badge" [class]="col.badgeClass">{{ col.label }}</span>
                <strong class="tabular-nums">{{ tasksForStatus(col.value).length }}</strong>
              </header>

              <div class="board-cards">
                @for (task of tasksForStatus(col.value); track task.id) {
                  <article class="board-card" [class.board-card--priority]="task.is_high_priority">
                    <div class="board-card-top">
                      @if (task.is_high_priority) {
                        <span class="badge badge-expense">
                          <i class="bi bi-flag-fill"></i> Alta
                        </span>
                      }
                      @if (task.category) {
                        <span class="cat-chip">
                          <span class="cat-dot" [style.background-color]="task.category.color"></span>
                          {{ task.category.name }}
                        </span>
                      }
                    </div>

                    <strong class="board-card-title">{{ task.title }}</strong>

                    @if (task.notes) {
                      <p class="board-card-notes">{{ task.notes }}</p>
                    }

                    <div class="board-card-meta tabular-nums">
                      @if (task.due_date) {
                        <span><i class="bi bi-calendar-event"></i> {{ task.due_date | date: 'dd/MM' }}</span>
                      }
                      @if ((task.subtasks?.length ?? 0) > 0) {
                        <span>
                          <i class="bi bi-list-check"></i>
                          {{ completedSubtasks(task) }}/{{ task.subtasks?.length }}
                        </span>
                      }
                    </div>

                    @if (canEdit()) {
                      <div class="board-card-actions">
                        <select
                          class="form-control status-select-sm"
                          [ngModel]="task.status"
                          (ngModelChange)="changeStatus(task, $event)"
                        >
                          @for (st of statusList; track st.value) {
                            <option [value]="st.value">{{ st.label }}</option>
                          }
                        </select>
                        <button
                          type="button"
                          class="btn btn-secondary btn-icon"
                          aria-label="Editar tarefa"
                          (click)="openEdit(task)"
                        >
                          <i class="bi bi-pencil"></i>
                        </button>
                      </div>
                    }
                  </article>
                } @empty {
                  <p class="board-empty">Sem tarefas</p>
                }
              </div>
            </section>
          }
        </div>
      }

      @if (modalOpen() && canEdit()) {
        <div class="modal-backdrop" (click)="closeModal()">
          <div class="modal-panel" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2>{{ editingTask() ? 'Editar Tarefa' : 'Nova Tarefa' }}</h2>
              <button type="button" class="btn btn-secondary btn-icon" (click)="closeModal()">
                <i class="bi bi-x-lg"></i>
              </button>
            </div>

            <form [formGroup]="form" (ngSubmit)="saveTask()" class="modal-form">
              <div class="form-group">
                <label class="form-label" for="task-title">Título da tarefa</label>
                <input
                  id="task-title"
                  type="text"
                  class="form-control"
                  formControlName="title"
                  placeholder="Ex: Revisar API de pagamentos"
                />
                @if (form.controls.title.touched && form.controls.title.invalid) {
                  <span class="form-error">Informe o título da tarefa.</span>
                }
              </div>

              <div class="form-row-2">
                <div class="form-group">
                  <div class="label-with-link">
                    <label class="form-label" for="task-cat">Categoria</label>
                    <a routerLink="/tarefas-categorias" class="inline-link" (click)="closeModal()">Gerenciar</a>
                  </div>
                  <select id="task-cat" class="form-control" formControlName="category_id">
                    <option value="">Sem categoria</option>
                    @for (cat of tasksService.categories(); track cat.id) {
                      <option [value]="cat.id">{{ cat.name }}</option>
                    }
                  </select>
                </div>

                <div class="form-group">
                  <label class="form-label" for="task-status">Status</label>
                  <select id="task-status" class="form-control" formControlName="status">
                    @for (st of statusList; track st.value) {
                      <option [value]="st.value">{{ st.label }}</option>
                    }
                  </select>
                </div>
              </div>

              <div class="form-row-2">
                <div class="form-group">
                  <label class="form-label" for="task-due">Data prevista (opcional)</label>
                  <input id="task-due" type="date" class="form-control" formControlName="due_date" />
                </div>

                <div class="form-group priority-check-wrap">
                  <label class="priority-checkbox">
                    <input type="checkbox" formControlName="is_high_priority" />
                    <span>Marcar como <strong>Alta prioridade</strong></span>
                  </label>
                </div>
              </div>

              <div class="form-group">
                <label class="form-label" for="task-notes">Anotações</label>
                <textarea
                  id="task-notes"
                  rows="3"
                  class="form-control textarea-control"
                  formControlName="notes"
                  placeholder="Contexto, links, observações importantes..."
                ></textarea>
              </div>

              @if (!editingTask()) {
                <div class="form-group">
                  <label class="form-label" for="task-draft-sub">Subtarefas iniciais (opcional)</label>
                  <div class="subtask-add-row">
                    <input
                      id="task-draft-sub"
                      type="text"
                      class="form-control"
                      placeholder="Digite uma subtarefa e clique em +"
                      [ngModel]="draftSubtaskInput()"
                      [ngModelOptions]="{ standalone: true }"
                      (ngModelChange)="draftSubtaskInput.set($event)"
                      (keydown.enter)="$event.preventDefault(); addDraftSubtask()"
                    />
                    <button type="button" class="btn btn-secondary" (click)="addDraftSubtask()">
                      +
                    </button>
                  </div>
                  @if (draftSubtasks().length > 0) {
                    <ul class="draft-subs">
                      @for (sub of draftSubtasks(); track $index) {
                        <li>
                          <span>{{ sub }}</span>
                          <button type="button" class="btn btn-danger-ghost btn-icon" (click)="removeDraftSubtask($index)">
                            <i class="bi bi-x"></i>
                          </button>
                        </li>
                      }
                    </ul>
                  }
                </div>
              }

              <div class="modal-actions">
                <button type="button" class="btn btn-secondary" (click)="closeModal()">
                  Cancelar
                </button>
                <button type="submit" class="btn btn-primary" [disabled]="saving()">
                  {{ saving() ? 'Salvando...' : 'Salvar Tarefa' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }
    </section>
  `,
  styles: `
    .inline-login-link {
      color: inherit;
      font-weight: 700;
      text-decoration: underline;
    }

    .view-toggle {
      display: inline-flex;
      gap: 0.375rem;
    }

    .filters-card {
      padding: 1rem;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 0.75rem;
    }

    .filter-field {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }

    /* Lista */
    .task-list {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .task-row {
      padding: 1rem 1.125rem;
      display: flex;
      flex-direction: column;
      gap: 0.625rem;

      &--priority {
        border-left: 4px solid var(--color-expense);
      }
    }

    .task-row-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.75rem;
    }

    .task-title-group {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
      min-width: 0;
    }

    .task-title {
      font-size: 0.975rem;
      color: var(--text-strong);

      &--done {
        text-decoration: line-through;
        color: var(--text-secondary);
      }
    }

    .task-controls {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    .status-select {
      width: auto;
      min-width: 155px;
      min-height: 36px;
      padding: 0.25rem 0.625rem;
      font-size: 0.8125rem;
      font-weight: 600;
    }

    .task-quick-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
    }

    .meta-chip {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      font-size: 0.75rem;
      color: var(--text-secondary);
      font-weight: 500;
    }

    .task-details {
      border-top: 1px solid var(--border-hairline);
      padding-top: 0.875rem;
      display: flex;
      flex-direction: column;
      gap: 0.875rem;
    }

    .details-label {
      display: block;
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-secondary);
      margin-bottom: 0.35rem;
    }

    .notes-box p {
      white-space: pre-line;
      font-size: 0.875rem;
      color: var(--text-primary);
      background-color: var(--bg-elevated);
      border: 1px solid var(--border-hairline);
      border-radius: var(--radius-sm);
      padding: 0.625rem 0.75rem;
    }

    .subtask-list {
      list-style: none;
      padding: 0;
      margin: 0 0 0.625rem;
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
    }

    .subtask-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      padding: 0.35rem 0.625rem;
      border-radius: var(--radius-sm);
      background-color: var(--bg-elevated);
      border: 1px solid var(--border-hairline);

      &--done span {
        text-decoration: line-through;
        color: var(--text-secondary);
      }
    }

    .subtask-label,
    .subtask-readonly {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.84rem;
      color: var(--text-strong);

      input {
        width: 16px;
        height: 16px;
        accent-color: var(--color-income);
      }
    }

    .subtask-label {
      cursor: pointer;
      flex: 1;
    }

    .subtask-add-row {
      display: flex;
      gap: 0.5rem;
    }

    /* Quadros Kanban */
    .board-grid {
      display: grid;
      grid-template-columns: repeat(5, minmax(230px, 1fr));
      gap: 0.875rem;
      overflow-x: auto;
      padding-bottom: 0.5rem;
    }

    .board-col {
      padding: 0.875rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      background-color: var(--bg-elevated);
    }

    .board-col-head {
      display: flex;
      align-items: center;
      justify-content: space-between;

      strong {
        font-size: 0.875rem;
        color: var(--text-secondary);
      }
    }

    .board-cards {
      display: flex;
      flex-direction: column;
      gap: 0.625rem;
    }

    .board-card {
      background-color: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-sm);
      padding: 0.75rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;

      &--priority {
        border-left: 3px solid var(--color-expense);
      }
    }

    .board-card-top {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.375rem;
      font-size: 0.75rem;
    }

    .board-card-title {
      font-size: 0.875rem;
      color: var(--text-strong);
      line-height: 1.35;
    }

    .board-card-notes {
      font-size: 0.76rem;
      color: var(--text-secondary);
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .board-card-meta {
      display: flex;
      gap: 0.625rem;
      font-size: 0.75rem;
      color: var(--text-secondary);
    }

    .board-card-actions {
      display: flex;
      align-items: center;
      gap: 0.375rem;
      padding-top: 0.25rem;
      border-top: 1px solid var(--border-hairline);
    }

    .status-select-sm {
      min-height: 34px;
      padding: 0.2rem 0.5rem;
      font-size: 0.75rem;
      flex: 1;
    }

    .board-empty {
      font-size: 0.8rem;
      color: var(--text-secondary);
      text-align: center;
      padding: 1rem 0;
    }

    /* Modal extras */
    .label-with-link {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .inline-link {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--text-secondary);
      text-decoration: underline;
    }

    .priority-check-wrap {
      justify-content: flex-end;
    }

    .priority-checkbox {
      min-height: 42px;
      display: flex;
      align-items: center;
      gap: 0.5rem;
      cursor: pointer;
      font-size: 0.85rem;
      color: var(--text-strong);

      input {
        width: 18px;
        height: 18px;
        accent-color: var(--color-expense);
      }
    }

    .textarea-control {
      min-height: 82px;
      resize: vertical;
    }

    .draft-subs {
      list-style: none;
      margin: 0.375rem 0 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;

      li {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0.25rem 0.5rem;
        background-color: var(--bg-elevated);
        border-radius: 6px;
        font-size: 0.8rem;
      }
    }
  `,
})
export class TasksComponent implements OnInit {
  readonly tasksService = inject(TasksService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);

  readonly statusList = TASK_STATUS_LIST;
  readonly canEdit = this.auth.isAuthenticated;

  readonly viewMode = signal<'list' | 'board'>('list');
  readonly searchQuery = signal<string>('');
  readonly categoryFilter = signal<string>('all');
  readonly dateFilterMode = signal<'all' | 'today' | 'specific' | 'no_date'>('all');
  readonly specificDate = signal<string>(todayIsoDate());

  readonly expandedIds = signal<Set<string>>(new Set());
  readonly newSubtasks = signal<Record<string, string>>({});

  readonly modalOpen = signal<boolean>(false);
  readonly editingTask = signal<TaskItem | null>(null);
  readonly saving = signal<boolean>(false);
  readonly draftSubtaskInput = signal<string>('');
  readonly draftSubtasks = signal<string[]>([]);

  readonly filteredTasks = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const cat = this.categoryFilter();
    const dateMode = this.dateFilterMode();
    const targetDate = this.specificDate();
    const today = todayIsoDate();

    return this.tasksService.tasks().filter((t) => {
      if (query) {
        const hay = `${t.title} ${t.notes ?? ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }

      if (cat === 'none' && t.category_id !== null) return false;
      if (cat !== 'all' && cat !== 'none' && t.category_id !== cat) return false;

      if (dateMode === 'today' && t.due_date !== today) return false;
      if (dateMode === 'specific' && t.due_date !== targetDate) return false;
      if (dateMode === 'no_date' && t.due_date !== null) return false;

      return true;
    });
  });

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(2)]],
    category_id: [''],
    status: ['em_andamento' as TaskStatus, Validators.required],
    due_date: [''],
    is_high_priority: [false],
    notes: [''],
  });

  ngOnInit(): void {
    void Promise.all([
      this.tasksService.loadCategories(),
      this.tasksService.loadTasks(),
    ]);
  }

  statusMeta(status: TaskStatus) {
    return getTaskStatusMeta(status);
  }

  tasksForStatus(status: TaskStatus): TaskItem[] {
    return this.filteredTasks().filter((t) => t.status === status);
  }

  completedSubtasks(task: TaskItem): number {
    return (task.subtasks ?? []).filter((s) => s.is_completed).length;
  }

  isExpanded(id: string): boolean {
    return this.expandedIds().has(id);
  }

  toggleExpand(id: string): void {
    this.expandedIds.update((curr) => {
      const next = new Set(curr);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  newSubtaskText(taskId: string): string {
    return this.newSubtasks()[taskId] ?? '';
  }

  setNewSubtaskText(taskId: string, value: string): void {
    this.newSubtasks.update((map) => ({ ...map, [taskId]: value }));
  }

  async addSubtask(taskId: string): Promise<void> {
    if (!this.canEdit()) return;
    const text = this.newSubtaskText(taskId).trim();
    if (!text) return;

    const created = await this.tasksService.addSubtask(taskId, text);
    if (created) {
      this.setNewSubtaskText(taskId, '');
    }
  }

  async changeStatus(task: TaskItem, status: TaskStatus): Promise<void> {
    if (!this.canEdit()) return;
    await this.tasksService.updateTaskStatus(task.id, status);
  }

  openCreate(): void {
    if (!this.canEdit()) return;
    void this.tasksService.loadCategories();
    this.editingTask.set(null);
    this.draftSubtasks.set([]);
    this.draftSubtaskInput.set('');
    this.form.reset({
      title: '',
      category_id: '',
      status: 'em_andamento',
      due_date: '',
      is_high_priority: false,
      notes: '',
    });
    this.modalOpen.set(true);
  }

  openEdit(task: TaskItem): void {
    if (!this.canEdit()) return;
    void this.tasksService.loadCategories();
    this.editingTask.set(task);
    this.form.reset({
      title: task.title,
      category_id: task.category_id ?? '',
      status: task.status,
      due_date: task.due_date ?? '',
      is_high_priority: task.is_high_priority,
      notes: task.notes ?? '',
    });
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
  }

  addDraftSubtask(): void {
    const val = this.draftSubtaskInput().trim();
    if (!val) return;
    this.draftSubtasks.update((list) => [...list, val]);
    this.draftSubtaskInput.set('');
  }

  removeDraftSubtask(index: number): void {
    this.draftSubtasks.update((list) => list.filter((_, i) => i !== index));
  }

  async saveTask(): Promise<void> {
    if (!this.canEdit() || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const payload = {
      title: raw.title.trim(),
      category_id: raw.category_id ? raw.category_id : null,
      status: raw.status,
      due_date: raw.due_date ? raw.due_date : null,
      is_high_priority: raw.is_high_priority,
      notes: raw.notes.trim() ? raw.notes.trim() : null,
    };

    this.saving.set(true);
    try {
      const editing = this.editingTask();
      const res = editing
        ? await this.tasksService.updateTask(editing.id, payload)
        : await this.tasksService.createTask(payload, this.draftSubtasks());

      if (res) {
        this.modalOpen.set(false);
      }
    } finally {
      this.saving.set(false);
    }
  }

  async deleteTask(task: TaskItem): Promise<void> {
    if (!this.canEdit()) return;
    await this.tasksService.deleteTask(task.id);
  }
}
