import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  Transaction,
  TransactionType,
  WalletType,
} from '../../core/models/finance.models';
import { FinanceService } from '../../core/services/finance.service';
import { formatMonthYearLabel, todayIsoDate } from '../../core/utils/date.utils';
import { PeriodSelectorComponent } from '../../shared/components/period-selector/period-selector.component';

@Component({
  selector: 'app-transactions',
  imports: [CurrencyPipe, DatePipe, ReactiveFormsModule, RouterLink, PeriodSelectorComponent],
  template: `
    <section class="page-container">
      <header class="page-header">
        <div>
          <h1 class="page-title">Transações</h1>
          <p class="page-subtitle">
            Lançamentos de {{ periodLabel() }} separados entre Conta Principal e Vale-Alimentação
          </p>
        </div>

        <div class="header-actions">
          <app-period-selector
            [month]="finance.selectedMonth()"
            [year]="finance.selectedYear()"
            (periodChange)="onPeriodChange($event)"
          />
          <button type="button" class="btn btn-primary" (click)="openCreate()">
            <i class="bi bi-plus-lg"></i>
            <span>Nova Transação</span>
          </button>
        </div>
      </header>

      @if (finance.error()) {
        <div class="alert alert-error" role="alert">
          <i class="bi bi-exclamation-circle-fill"></i>
          <span>{{ finance.error() }}</span>
        </div>
      }

      <!-- Filtros rápidos -->
      <div class="filters-bar card">
        <div class="filter-group">
          <span class="filter-label">Carteira:</span>
          <div class="pill-group">
            <button
              type="button"
              class="pill-btn"
              [class.pill-btn--active]="walletFilter() === 'all'"
              (click)="walletFilter.set('all')"
            >
              Todas
            </button>
            <button
              type="button"
              class="pill-btn"
              [class.pill-btn--active]="walletFilter() === 'main'"
              (click)="walletFilter.set('main')"
            >
              Conta Principal / Salário
            </button>
            <button
              type="button"
              class="pill-btn pill-btn--meal"
              [class.pill-btn--active]="walletFilter() === 'meal'"
              (click)="walletFilter.set('meal')"
            >
              Vale-Alimentação
            </button>
          </div>
        </div>

        <div class="filter-group">
          <span class="filter-label">Tipo:</span>
          <div class="pill-group">
            <button
              type="button"
              class="pill-btn"
              [class.pill-btn--active]="typeFilter() === 'all'"
              (click)="typeFilter.set('all')"
            >
              Todos
            </button>
            <button
              type="button"
              class="pill-btn"
              [class.pill-btn--active]="typeFilter() === 'income'"
              (click)="typeFilter.set('income')"
            >
              Receitas
            </button>
            <button
              type="button"
              class="pill-btn"
              [class.pill-btn--active]="typeFilter() === 'expense'"
              (click)="typeFilter.set('expense')"
            >
              Despesas
            </button>
          </div>
        </div>
      </div>

      <!-- Resumo rápido do filtro -->
      <div class="summary-strip">
        <div class="card strip-item">
          <span>Entradas filtradas</span>
          <strong class="tabular-nums text-income">
            {{ filteredTotals().income | currency: 'BRL' : 'symbol' : '1.2-2' }}
          </strong>
        </div>
        <div class="card strip-item">
          <span>Saídas filtradas</span>
          <strong class="tabular-nums text-expense">
            {{ filteredTotals().expense | currency: 'BRL' : 'symbol' : '1.2-2' }}
          </strong>
        </div>
        <div class="card strip-item">
          <span>Saldo do recorte</span>
          <strong
            class="tabular-nums"
            [class.text-income]="filteredTotals().balance >= 0"
            [class.text-expense]="filteredTotals().balance < 0"
          >
            {{ filteredTotals().balance | currency: 'BRL' : 'symbol' : '1.2-2' }}
          </strong>
        </div>
      </div>

      @if (finance.loadingTransactions()) {
        <div class="card card-padded">
          <p class="loading-text">Carregando movimentações...</p>
        </div>
      } @else if (filteredTransactions().length === 0) {
        <div class="card empty-state">
          <i class="bi bi-receipt"></i>
          <p>Nenhuma transação encontrada neste período e filtro.</p>
          <button type="button" class="btn btn-primary" (click)="openCreate()">
            Lançar Transação
          </button>
        </div>
      } @else {
        <div class="card table-card">
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Descrição</th>
                  <th>Categoria</th>
                  <th>Carteira</th>
                  <th class="text-right">Valor</th>
                  <th class="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                @for (tx of filteredTransactions(); track tx.id) {
                  <tr>
                    <td class="tabular-nums nowrap">{{ tx.date | date: 'dd/MM/yyyy' }}</td>
                    <td>
                      <div class="tx-desc">
                        <strong>{{ tx.description }}</strong>
                        @if (tx.is_fixed) {
                          <span class="badge badge-neutral">
                            <i class="bi bi-arrow-repeat"></i>
                            Fixo
                            @if (tx.fixed_end_date) {
                              até {{ tx.fixed_end_date | date: 'MM/yyyy' }}
                            }
                          </span>
                        }
                      </div>
                    </td>
                    <td>
                      @if (tx.category) {
                        <span class="cat-chip">
                          <span class="cat-dot" [style.background-color]="tx.category.color"></span>
                          {{ tx.category.name }}
                        </span>
                      } @else {
                        <span class="muted">Sem categoria</span>
                      }
                    </td>
                    <td>
                      @if (tx.wallet === 'meal') {
                        <span class="badge badge-meal">Vale-Alimentação</span>
                      } @else {
                        <span class="badge badge-neutral">Conta Principal</span>
                      }
                    </td>
                    <td class="text-right tabular-nums nowrap">
                      <strong
                        [class.text-income]="tx.type === 'income'"
                        [class.text-expense]="tx.type === 'expense'"
                      >
                        {{ tx.type === 'income' ? '+' : '-' }}
                        {{ tx.amount | currency: 'BRL' : 'symbol' : '1.2-2' }}
                      </strong>
                    </td>
                    <td class="text-right nowrap">
                      <div class="row-actions">
                        <button
                          type="button"
                          class="btn btn-secondary btn-icon"
                          aria-label="Editar transação"
                          (click)="openEdit(tx)"
                        >
                          <i class="bi bi-pencil"></i>
                        </button>
                        <button
                          type="button"
                          class="btn btn-danger-ghost btn-icon"
                          aria-label="Excluir transação"
                          (click)="deleteTx(tx)"
                        >
                          <i class="bi bi-trash3"></i>
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      @if (modalOpen()) {
        <div class="modal-backdrop" (click)="closeModal()">
          <div class="modal-panel" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2>{{ editingId() ? 'Editar Transação' : 'Nova Transação' }}</h2>
              <button type="button" class="btn btn-secondary btn-icon" (click)="closeModal()">
                <i class="bi bi-x-lg"></i>
              </button>
            </div>

            <form [formGroup]="form" (ngSubmit)="save()" class="modal-form">
              <!-- Seletor de Carteira -->
              <div class="form-group">
                <label class="form-label">Carteira</label>
                <div class="wallet-selector">
                  <button
                    type="button"
                    class="wallet-option"
                    [class.wallet-option--active]="form.controls.wallet.value === 'main'"
                    (click)="form.controls.wallet.setValue('main')"
                  >
                    <i class="bi bi-bank"></i>
                    <div>
                      <strong>Conta Principal / Salário</strong>
                      <span>Receitas, contas e dia a dia</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    class="wallet-option wallet-option--meal"
                    [class.wallet-option--meal-active]="form.controls.wallet.value === 'meal'"
                    (click)="form.controls.wallet.setValue('meal')"
                  >
                    <i class="bi bi-basket2"></i>
                    <div>
                      <strong>Vale-Alimentação</strong>
                      <span>Benefício e supermercado</span>
                    </div>
                  </button>
                </div>
              </div>

              <div class="form-row-2">
                <div class="form-group">
                  <label class="form-label" for="tx-type">Tipo</label>
                  <select
                    id="tx-type"
                    class="form-control"
                    formControlName="type"
                    (change)="onTypeChange()"
                  >
                    <option value="expense">Despesa (-)</option>
                    <option value="income">Receita (+)</option>
                  </select>
                </div>

                <div class="form-group">
                  <label class="form-label" for="tx-date">Data</label>
                  <input id="tx-date" type="date" class="form-control" formControlName="date" />
                </div>
              </div>

              <div class="form-group">
                <label class="form-label" for="tx-desc">Descrição</label>
                <input
                  id="tx-desc"
                  type="text"
                  class="form-control"
                  formControlName="description"
                  placeholder="Ex: Aluguel, Supermercado Mensal, Salário"
                />
                @if (form.controls.description.touched && form.controls.description.invalid) {
                  <span class="form-error">Informe a descrição da transação.</span>
                }
              </div>

              <div class="form-row-2">
                <div class="form-group">
                  <label class="form-label" for="tx-amount">Valor (R$)</label>
                  <input
                    id="tx-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    class="form-control tabular-nums"
                    formControlName="amount"
                    placeholder="0,00"
                  />
                  @if (form.controls.amount.touched && form.controls.amount.invalid) {
                    <span class="form-error">Informe um valor maior que zero.</span>
                  }
                </div>

                <div class="form-group">
                  <div class="label-with-link">
                    <label class="form-label" for="tx-cat">Categoria</label>
                    <a routerLink="/categorias" class="inline-link" (click)="closeModal()">Gerenciar</a>
                  </div>
                  <select id="tx-cat" class="form-control" formControlName="category_id">
                    <option value="">Sem categoria</option>
                    @for (cat of availableCategories(); track cat.id) {
                      <option [value]="cat.id">{{ cat.name }}</option>
                    }
                  </select>
                  @if (availableCategories().length === 0) {
                    <span class="muted">
                      Nenhuma categoria de {{ formType() === 'income' ? 'Receita' : 'Despesa' }} cadastrada.
                    </span>
                  }
                </div>
              </div>

              @if (formType() === 'expense') {
                <div class="fixed-box">
                  <label class="checkbox-label">
                    <input type="checkbox" formControlName="is_fixed" />
                    <div>
                      <strong>Gasto Fixo</strong>
                      <span>Marque para projetar este compromisso nos próximos meses</span>
                    </div>
                  </label>

                  @if (formIsFixed()) {
                    <div class="form-group fixed-date-field">
                      <label class="form-label" for="tx-fixed-end">
                        Data limite / Fim da recorrência (opcional)
                      </label>
                      <input
                        id="tx-fixed-end"
                        type="date"
                        class="form-control"
                        formControlName="fixed_end_date"
                      />
                    </div>
                  }
                </div>
              }

              <div class="modal-actions">
                <button type="button" class="btn btn-secondary" (click)="closeModal()">
                  Cancelar
                </button>
                <button type="submit" class="btn btn-primary" [disabled]="saving()">
                  {{ saving() ? 'Salvando...' : 'Salvar Transação' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }
    </section>
  `,
  styles: `
    .filters-bar {
      padding: 0.875rem 1rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 1rem;
    }

    .filter-group {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    .filter-label {
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--text-secondary);
    }

    .pill-group {
      display: inline-flex;
      flex-wrap: wrap;
      gap: 0.375rem;
    }

    .summary-strip {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.875rem;
    }

    .strip-item {
      padding: 0.875rem 1rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;

      span {
        font-size: 0.8125rem;
        color: var(--text-secondary);
        font-weight: 600;
      }

      strong {
        font-size: 1.05rem;
      }
    }

    .tx-desc {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;

      strong {
        color: var(--text-strong);
      }
    }

    .row-actions {
      display: inline-flex;
      gap: 0.25rem;
    }

    .wallet-selector {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.625rem;
    }

    .wallet-option {
      display: flex;
      align-items: flex-start;
      gap: 0.625rem;
      padding: 0.75rem;
      border-radius: var(--radius-sm);
      border: 1px solid var(--border-subtle);
      background-color: var(--bg-surface);
      text-align: left;
      cursor: pointer;

      i {
        font-size: 1.125rem;
        color: var(--text-secondary);
        margin-top: 2px;
      }

      strong {
        display: block;
        font-size: 0.8125rem;
        color: var(--text-strong);
      }

      span {
        display: block;
        font-size: 0.72rem;
        color: var(--text-secondary);
      }

      &--active {
        border-color: var(--accent-primary);
        background-color: var(--bg-muted);

        i {
          color: var(--accent-primary);
        }
      }

      &--meal-active {
        border-color: var(--color-meal);
        background-color: var(--color-meal-bg);

        i {
          color: var(--color-meal);
        }
      }
    }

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

    .fixed-box {
      padding: 0.875rem;
      border-radius: var(--radius-sm);
      background-color: var(--bg-canvas);
      border: 1px solid var(--border-hairline);
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .checkbox-label {
      display: flex;
      align-items: flex-start;
      gap: 0.625rem;
      cursor: pointer;

      input[type='checkbox'] {
        width: 18px;
        height: 18px;
        margin-top: 2px;
        accent-color: var(--accent-primary);
      }

      strong {
        display: block;
        font-size: 0.875rem;
        color: var(--text-strong);
      }

      span {
        display: block;
        font-size: 0.75rem;
        color: var(--text-secondary);
      }
    }

    .fixed-date-field {
      padding-left: 1.625rem;
    }

    @media (max-width: 700px) {
      .summary-strip,
      .wallet-selector {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class TransactionsComponent implements OnInit {
  readonly finance = inject(FinanceService);
  private readonly fb = inject(FormBuilder);

  readonly walletFilter = signal<'all' | WalletType>('all');
  readonly typeFilter = signal<'all' | TransactionType>('all');
  readonly modalOpen = signal<boolean>(false);
  readonly editingId = signal<string | null>(null);
  readonly saving = signal<boolean>(false);

  readonly formType = signal<TransactionType>('expense');
  readonly formIsFixed = signal<boolean>(false);

  readonly periodLabel = computed(() =>
    formatMonthYearLabel(this.finance.selectedMonth(), this.finance.selectedYear())
  );

  readonly availableCategories = computed(() =>
    this.finance.categories().filter((c) => c.type === this.formType())
  );

  readonly filteredTransactions = computed(() => {
    const w = this.walletFilter();
    const t = this.typeFilter();

    return this.finance.monthTransactions().filter((tx) => {
      if (w !== 'all' && tx.wallet !== w) {
        return false;
      }
      if (t !== 'all' && tx.type !== t) {
        return false;
      }
      return true;
    });
  });

  readonly filteredTotals = computed(() => {
    let income = 0;
    let expense = 0;
    for (const tx of this.filteredTransactions()) {
      if (tx.type === 'income') {
        income += tx.amount;
      } else {
        expense += tx.amount;
      }
    }
    return {
      income,
      expense,
      balance: income - expense,
    };
  });

  readonly form = this.fb.nonNullable.group({
    wallet: ['main' as WalletType, Validators.required],
    type: ['expense' as TransactionType, Validators.required],
    date: [todayIsoDate(), Validators.required],
    description: ['', [Validators.required, Validators.minLength(2)]],
    amount: [0, [Validators.required, Validators.min(0.01)]],
    category_id: [''],
    is_fixed: [false],
    fixed_end_date: [''],
  });

  constructor() {
    this.form.controls.type.valueChanges.subscribe((val) => {
      this.formType.set(val);
      if (val === 'income') {
        this.form.controls.is_fixed.setValue(false);
        this.form.controls.fixed_end_date.setValue('');
      }
    });

    this.form.controls.is_fixed.valueChanges.subscribe((checked) => {
      this.formIsFixed.set(checked);
      if (!checked) {
        this.form.controls.fixed_end_date.setValue('');
      }
    });
  }

  ngOnInit(): void {
    void Promise.all([
      this.finance.loadCategories(),
      this.finance.loadMonthTransactions(),
    ]);
  }

  onPeriodChange(period: { month: number; year: number }): void {
    this.finance.setPeriod(period.month, period.year);
    void this.finance.loadMonthTransactions(period.month, period.year);
  }

  onTypeChange(): void {
    this.form.controls.category_id.setValue('');
  }

  openCreate(): void {
    void this.finance.loadCategories();
    this.editingId.set(null);
    this.form.reset({
      wallet: 'main',
      type: 'expense',
      date: todayIsoDate(),
      description: '',
      amount: 0,
      category_id: '',
      is_fixed: false,
      fixed_end_date: '',
    });
    this.formType.set('expense');
    this.formIsFixed.set(false);
    this.modalOpen.set(true);
  }

  openEdit(tx: Transaction): void {
    void this.finance.loadCategories();
    this.editingId.set(tx.id);
    this.form.reset({
      wallet: tx.wallet,
      type: tx.type,
      date: tx.date,
      description: tx.description,
      amount: tx.amount,
      category_id: tx.category_id ?? '',
      is_fixed: tx.is_fixed,
      fixed_end_date: tx.fixed_end_date ?? '',
    });
    this.formType.set(tx.type);
    this.formIsFixed.set(tx.is_fixed);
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

    const raw = this.form.getRawValue();
    const isExpense = raw.type === 'expense';
    const isFixed = isExpense && raw.is_fixed;

    const payload = {
      wallet: raw.wallet,
      type: raw.type,
      date: raw.date,
      description: raw.description.trim(),
      amount: Number(raw.amount),
      category_id: raw.category_id ? raw.category_id : null,
      is_fixed: isFixed,
      fixed_end_date: isFixed && raw.fixed_end_date ? raw.fixed_end_date : null,
    };

    this.saving.set(true);
    try {
      const id = this.editingId();
      const res = id
        ? await this.finance.updateTransaction(id, payload)
        : await this.finance.createTransaction(payload);

      if (res) {
        this.modalOpen.set(false);
      }
    } finally {
      this.saving.set(false);
    }
  }

  async deleteTx(tx: Transaction): Promise<void> {
    await this.finance.deleteTransaction(tx.id);
  }
}
