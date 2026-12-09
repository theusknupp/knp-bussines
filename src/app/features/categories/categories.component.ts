import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Category, TransactionType } from '../../core/models/finance.models';
import { FinanceService } from '../../core/services/finance.service';

@Component({
  selector: 'app-categories',
  imports: [ReactiveFormsModule],
  template: `
    <section class="page-container">
      <header class="page-header">
        <div>
          <h1 class="page-title">Categorias</h1>
          <p class="page-subtitle">
            Organize receitas e despesas com cores consistentes para leitura rápida nos gráficos
          </p>
        </div>

        <button type="button" class="btn btn-primary" (click)="openCreate()">
          <i class="bi bi-plus-lg"></i>
          <span>Nova Categoria</span>
        </button>
      </header>

      @if (finance.error()) {
        <div class="alert alert-error" role="alert">
          <i class="bi bi-exclamation-circle-fill"></i>
          <span>{{ finance.error() }}</span>
        </div>
      }

      <div class="filter-tabs" role="tablist">
        <button
          type="button"
          class="filter-tab"
          [class.filter-tab--active]="typeFilter() === 'all'"
          (click)="typeFilter.set('all')"
        >
          Todas ({{ finance.categories().length }})
        </button>
        <button
          type="button"
          class="filter-tab"
          [class.filter-tab--active]="typeFilter() === 'expense'"
          (click)="typeFilter.set('expense')"
        >
          Despesas ({{ finance.expenseCategories().length }})
        </button>
        <button
          type="button"
          class="filter-tab"
          [class.filter-tab--active]="typeFilter() === 'income'"
          (click)="typeFilter.set('income')"
        >
          Receitas ({{ finance.incomeCategories().length }})
        </button>
      </div>

      @if (finance.loadingCategories()) {
        <div class="card card-padded">
          <p class="loading-text">Carregando categorias...</p>
        </div>
      } @else if (filteredCategories().length === 0) {
        <div class="card empty-state">
          <i class="bi bi-tags"></i>
          <p>Nenhuma categoria cadastrada neste filtro. Crie sua primeira categoria para classificar transações.</p>
          <button type="button" class="btn btn-primary" (click)="openCreate()">
            Criar Categoria
          </button>
        </div>
      } @else {
        <div class="categories-grid">
          @for (cat of filteredCategories(); track cat.id) {
            <article class="card category-card">
              <div class="category-main">
                <span class="category-avatar" [style.background-color]="cat.color + '1a'" [style.color]="cat.color">
                  <i class="bi" [class]="cat.icon || 'bi-tag'"></i>
                </span>
                <div class="category-info">
                  <strong>{{ cat.name }}</strong>
                  <div class="category-meta">
                    <span
                      class="badge"
                      [class.badge-income]="cat.type === 'income'"
                      [class.badge-expense]="cat.type === 'expense'"
                    >
                      {{ cat.type === 'income' ? 'Receita' : 'Despesa' }}
                    </span>
                    <span class="color-dot" [style.background-color]="cat.color"></span>
                  </div>
                </div>
              </div>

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
            </article>
          }
        </div>
      }

      @if (modalOpen()) {
        <div class="modal-backdrop" (click)="closeModal()">
          <div class="modal-panel" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2>{{ editingId() ? 'Editar Categoria' : 'Nova Categoria' }}</h2>
              <button type="button" class="btn btn-secondary btn-icon" (click)="closeModal()">
                <i class="bi bi-x-lg"></i>
              </button>
            </div>

            <form [formGroup]="form" (ngSubmit)="save()" class="modal-form">
              <div class="form-group">
                <label class="form-label" for="cat-name">Nome da categoria</label>
                <input
                  id="cat-name"
                  type="text"
                  class="form-control"
                  formControlName="name"
                  placeholder="Ex: Moradia, Supermercado, Salário"
                />
                @if (form.controls.name.touched && form.controls.name.invalid) {
                  <span class="form-error">Informe o nome da categoria.</span>
                }
              </div>

              <div class="form-group">
                <label class="form-label" for="cat-type">Tipo</label>
                <select id="cat-type" class="form-control" formControlName="type">
                  <option value="expense">Despesa</option>
                  <option value="income">Receita</option>
                </select>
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
    .page-header {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 1rem;
    }

    .page-title {
      font-size: 1.5rem;
      font-weight: 700;
      color: var(--text-strong);
      letter-spacing: -0.02em;
    }

    .page-subtitle {
      font-size: 0.875rem;
      color: var(--text-secondary);
      margin-top: 0.125rem;
    }

    .filter-tabs {
      display: inline-flex;
      background-color: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-sm);
      padding: 0.25rem;
      gap: 0.25rem;
      align-self: flex-start;
    }

    .filter-tab {
      min-height: 36px;
      padding: 0.375rem 0.875rem;
      border: none;
      border-radius: 6px;
      background: transparent;
      color: var(--text-secondary);
      font-size: 0.8125rem;
      font-weight: 600;
      cursor: pointer;

      &--active {
        background-color: var(--accent-primary);
        color: var(--accent-contrast);
      }
    }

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
      gap: 0.5rem;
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

    .modal-form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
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

    .modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
      margin-top: 0.5rem;
    }

    .loading-text {
      color: var(--text-secondary);
    }
  `,
})
export class CategoriesComponent implements OnInit {
  readonly finance = inject(FinanceService);
  private readonly fb = inject(FormBuilder);

  readonly typeFilter = signal<'all' | TransactionType>('all');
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
    'bi-tag',
    'bi-house',
    'bi-cart',
    'bi-car-front',
    'bi-heart-pulse',
    'bi-lightning-charge',
    'bi-cup-hot',
    'bi-briefcase',
    'bi-cash-coin',
    'bi-piggy-bank',
    'bi-controller',
    'bi-book',
  ];

  readonly filteredCategories = computed(() => {
    const filter = this.typeFilter();
    const list = this.finance.categories();
    if (filter === 'all') {
      return list;
    }
    return list.filter((c) => c.type === filter);
  });

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    type: ['expense' as TransactionType, Validators.required],
    color: ['#0f766e', Validators.required],
    icon: ['bi-tag', Validators.required],
  });

  ngOnInit(): void {
    void this.finance.loadCategories();
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form.reset({
      name: '',
      type: 'expense',
      color: '#0f766e',
      icon: 'bi-tag',
    });
    this.modalOpen.set(true);
  }

  openEdit(cat: Category): void {
    this.editingId.set(cat.id);
    this.form.reset({
      name: cat.name,
      type: cat.type,
      color: cat.color || '#0f766e',
      icon: cat.icon || 'bi-tag',
    });
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
  }

  async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const payload = this.form.getRawValue();
    const id = this.editingId();

    try {
      const res = id
        ? await this.finance.updateCategory(id, payload)
        : await this.finance.createCategory(payload);

      if (res) {
        this.modalOpen.set(false);
      }
    } finally {
      this.saving.set(false);
    }
  }

  async removeCategory(cat: Category): Promise<void> {
    await this.finance.deleteCategory(cat.id);
  }
}
