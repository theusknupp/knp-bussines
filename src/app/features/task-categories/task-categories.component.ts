import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TaskCategory } from '../../core/models/tasks.models';
import { AuthService } from '../../core/services/auth.service';
import { TasksService } from '../../core/services/tasks.service';

@Component({
  selector: 'app-task-categories',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="page-container">
      <header class="page-header">
        <div>
          <h1 class="page-title">Categorias de Tarefas</h1>
          <p class="page-subtitle">
            Organize seus projetos e áreas de trabalho profissional com cores e ícones
          </p>
        </div>

        @if (canEdit()) {
          <button type="button" class="btn btn-primary" (click)="openCreate()">
            <i class="bi bi-plus-lg"></i>
            <span>Nova Categoria</span>
          </button>
        }
      </header>

      @if (!canEdit()) {
        <div class="alert alert-warning" role="status">
          <i class="bi bi-eye"></i>
          <div>
            <strong>Modo somente leitura:</strong> esta tela é aberta para visualização.
            <a routerLink="/auth" class="inline-login-link">Faça login</a> para criar, editar ou excluir categorias.
          </div>
        </div>
      }

      @if (tasksService.error()) {
        <div class="alert alert-error" role="alert">
          <i class="bi bi-exclamation-circle-fill"></i>
          <span>{{ tasksService.error() }}</span>
        </div>
      }

      @if (tasksService.loadingCategories()) {
        <div class="card card-padded">
          <p class="loading-text">Carregando categorias de tarefas...</p>
        </div>
      } @else if (tasksService.categories().length === 0) {
        <div class="card empty-state">
          <i class="bi bi-folder2-open"></i>
          <p>Nenhuma categoria de tarefa cadastrada.</p>
          @if (canEdit()) {
            <button type="button" class="btn btn-primary" (click)="openCreate()">
              Criar Categoria
            </button>
          }
        </div>
      } @else {
        <div class="categories-grid">
          @for (cat of tasksService.categories(); track cat.id) {
            <article class="card category-card">
              <div class="category-main">
                <span
                  class="category-avatar"
                  [style.background-color]="cat.color + '1a'"
                  [style.color]="cat.color"
                >
                  <i class="bi" [class]="cat.icon || 'bi-kanban'"></i>
                </span>
                <div class="category-info">
                  <strong>{{ cat.name }}</strong>
                  <div class="category-meta">
                    <span class="color-dot" [style.background-color]="cat.color"></span>
                    <span class="muted">Categoria profissional</span>
                  </div>
                </div>
              </div>

              @if (canEdit()) {
                <div class="category-actions">
                  <button
                    type="button"
                    class="btn btn-secondary btn-icon"
                    aria-label="Editar categoria"
                    (click)="openEdit(cat)"
                  >
                    <i class="bi bi-pencil"></i>
                  </button>
                  <button
                    type="button"
                    class="btn btn-danger-ghost btn-icon"
                    aria-label="Excluir categoria"
                    (click)="removeCategory(cat)"
                  >
                    <i class="bi bi-trash3"></i>
                  </button>
                </div>
              }
            </article>
          }
        </div>
      }

      @if (modalOpen() && canEdit()) {
        <div class="modal-backdrop" (click)="closeModal()">
          <div class="modal-panel" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2>{{ editingId() ? 'Editar Categoria' : 'Nova Categoria de Tarefa' }}</h2>
              <button type="button" class="btn btn-secondary btn-icon" (click)="closeModal()">
                <i class="bi bi-x-lg"></i>
              </button>
            </div>

            <form [formGroup]="form" (ngSubmit)="save()" class="modal-form">
              <div class="form-group">
                <label class="form-label" for="tcat-name">Nome da categoria</label>
                <input
                  id="tcat-name"
                  type="text"
                  class="form-control"
                  formControlName="name"
                  placeholder="Ex: Backend, Clientes, Suporte, Reuniões"
                />
                @if (form.controls.name.touched && form.controls.name.invalid) {
                  <span class="form-error">Informe o nome da categoria.</span>
                }
              </div>

              <div class="form-group">
                <label class="form-label">Cor identificadora</label>
                <div class="swatch-row">
                  @for (swatch of colorPalette; track swatch) {
                    <button
                      type="button"
                      class="swatch-btn"
                      [style.background-color]="swatch"
                      [class.swatch-btn--active]="form.controls.color.value === swatch"
                      [attr.aria-label]="'Selecionar cor ' + swatch"
                      (click)="form.controls.color.setValue(swatch)"
                    ></button>
                  }
                  <input
                    type="color"
                    class="color-picker-input"
                    formControlName="color"
                    aria-label="Cor personalizada"
                  />
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">Ícone</label>
                <div class="icon-grid">
                  @for (ic of iconOptions; track ic) {
                    <button
                      type="button"
                      class="icon-choice"
                      [class.icon-choice--active]="form.controls.icon.value === ic"
                      (click)="form.controls.icon.setValue(ic)"
                    >
                      <i class="bi" [class]="ic"></i>
                    </button>
                  }
                </div>
              </div>

              <div class="modal-actions">
                <button type="button" class="btn btn-secondary" (click)="closeModal()">
                  Cancelar
                </button>
                <button type="submit" class="btn btn-primary" [disabled]="saving()">
                  {{ saving() ? 'Salvando...' : 'Salvar Categoria' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }
    </section>
  `,
  styles: `
    .categories-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 0.875rem;
    }

    .category-card {
      padding: 1rem 1.125rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
    }

    .category-main {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      min-width: 0;
    }

    .category-avatar {
      width: 42px;
      height: 42px;
      border-radius: 10px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 1.125rem;
      flex-shrink: 0;
    }

    .category-info {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;

      strong {
        font-size: 0.9375rem;
        color: var(--text-strong);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }

    .category-meta {
      display: flex;
      align-items: center;
      gap: 0.45rem;
      font-size: 0.75rem;
    }

    .color-dot {
      width: 10px;
      height: 10px;
      border-radius: 999px;
      border: 1px solid rgba(15, 23, 42, 0.15);
    }

    .category-actions {
      display: flex;
      align-items: center;
      gap: 0.375rem;
      flex-shrink: 0;
    }

    .swatch-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    .swatch-btn {
      width: 28px;
      height: 28px;
      border-radius: 999px;
      border: 2px solid transparent;
      cursor: pointer;

      &--active {
        border-color: var(--text-strong);
        transform: scale(1.1);
      }
    }

    .color-picker-input {
      width: 34px;
      height: 28px;
      padding: 0;
      border: 1px solid var(--border-subtle);
      border-radius: 6px;
      background: transparent;
      cursor: pointer;
    }

    .icon-grid {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 0.5rem;
    }

    .icon-choice {
      height: 40px;
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-sm);
      background-color: var(--bg-surface);
      color: var(--text-primary);
      cursor: pointer;
      font-size: 1rem;

      &--active {
        border-color: var(--accent-primary);
        background-color: var(--accent-primary);
        color: var(--accent-contrast);
      }
    }

    .inline-login-link {
      color: inherit;
      font-weight: 700;
      text-decoration: underline;
    }
  `,
})
export class TaskCategoriesComponent implements OnInit {
  private readonly auth = inject(AuthService);
  readonly tasksService = inject(TasksService);
  private readonly fb = inject(FormBuilder);

  readonly canEdit = this.auth.isAuthenticated;

  readonly modalOpen = signal<boolean>(false);
  readonly editingId = signal<string | null>(null);
  readonly saving = signal<boolean>(false);

  readonly colorPalette = [
    '#0f766e',
    '#0284c7',
    '#d97706',
    '#dc2626',
    '#16a34a',
    '#475569',
    '#db2777',
    '#ea580c',
  ];

  readonly iconOptions = [
    'bi-kanban',
    'bi-code-slash',
    'bi-briefcase',
    'bi-bug',
    'bi-layers',
    'bi-megaphone',
    'bi-people',
    'bi-gear',
    'bi-lightning-charge',
    'bi-rocket-takeoff',
    'bi-journal-text',
    'bi-check2-circle',
  ];

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    color: ['#0f766e', Validators.required],
    icon: ['bi-kanban', Validators.required],
  });

  ngOnInit(): void {
    void this.tasksService.loadCategories();
  }

  openCreate(): void {
    if (!this.canEdit()) return;
    this.editingId.set(null);
    this.form.reset({ name: '', color: '#0f766e', icon: 'bi-kanban' });
    this.modalOpen.set(true);
  }

  openEdit(cat: TaskCategory): void {
    if (!this.canEdit()) return;
    this.editingId.set(cat.id);
    this.form.reset({
      name: cat.name,
      color: cat.color || '#0f766e',
      icon: cat.icon || 'bi-kanban',
    });
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
  }

  async save(): Promise<void> {
    if (!this.canEdit() || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const payload = this.form.getRawValue();
    const id = this.editingId();

    try {
      const res = id
        ? await this.tasksService.updateCategory(id, payload)
        : await this.tasksService.createCategory(payload);
      if (res) {
        this.modalOpen.set(false);
      }
    } finally {
      this.saving.set(false);
    }
  }

  async removeCategory(cat: TaskCategory): Promise<void> {
    if (!this.canEdit()) return;
    await this.tasksService.deleteCategory(cat.id);
  }
}
