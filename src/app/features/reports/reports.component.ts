import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Goal, GoalDeposit, GoalDepositType } from '../../core/models/finance.models';
import { FinanceService } from '../../core/services/finance.service';
import { GoalsService } from '../../core/services/goals.service';
import { formatMonthYearLabel, todayIsoDate } from '../../core/utils/date.utils';
import { PeriodSelectorComponent } from '../../shared/components/period-selector/period-selector.component';

@Component({
  selector: 'app-reports',
  imports: [CurrencyPipe, DatePipe, DecimalPipe, ReactiveFormsModule, PeriodSelectorComponent],
  template: `
    <section class="page-container">
      <header class="page-header">
        <div>
          <h1 class="page-title">Relatórios & Metas</h1>
          <p class="page-subtitle">
            DRE Pessoal estruturado e acompanhamento de investimentos e metas financeiras
          </p>
        </div>

        <app-period-selector
          [month]="finance.selectedMonth()"
          [year]="finance.selectedYear()"
          (periodChange)="onPeriodChange($event)"
        />
      </header>

      @if (finance.error() || goalsService.error()) {
        <div class="alert alert-error" role="alert">
          <i class="bi bi-exclamation-circle-fill"></i>
          <span>{{ finance.error() || goalsService.error() }}</span>
        </div>
      }

      <!-- BLOCO 1: DRE PESSOAL -->
      <article class="card dre-card">
        <div class="dre-header">
          <div>
            <h2>DRE Pessoal · {{ periodLabel() }}</h2>
            <p>Demonstrativo de Resultado da Conta Principal (Salário)</p>
          </div>
          <span
            class="badge tabular-nums"
            [class.badge-income]="dre().netResult >= 0"
            [class.badge-expense]="dre().netResult < 0"
          >
            {{ dre().netResult >= 0 ? 'Resultado Positivo' : 'Resultado Negativo' }}
          </span>
        </div>

        <div class="dre-rows">
          <div class="dre-row">
            <span>(+) Receitas (Conta Principal)</span>
            <strong class="tabular-nums text-income">
              {{ dre().mainIncome | currency: 'BRL' : 'symbol' : '1.2-2' }}
            </strong>
          </div>

          <div class="dre-row">
            <span>(-) Despesas Fixas</span>
            <strong class="tabular-nums text-expense">
              -{{ dre().fixedExpenses | currency: 'BRL' : 'symbol' : '1.2-2' }}
            </strong>
          </div>

          <div class="dre-row">
            <span>(-) Despesas Variáveis</span>
            <strong class="tabular-nums text-expense">
              -{{ dre().variableExpenses | currency: 'BRL' : 'symbol' : '1.2-2' }}
            </strong>
          </div>

          <div class="dre-row">
            <span>(+) Rendimentos de Metas no Mês</span>
            <strong class="tabular-nums text-income">
              {{ dre().monthlyYields | currency: 'BRL' : 'symbol' : '1.2-2' }}
            </strong>
          </div>

          <div class="dre-row dre-row--total">
            <span>(=) Resultado Líquido</span>
            <strong
              class="tabular-nums"
              [class.text-income]="dre().netResult >= 0"
              [class.text-expense]="dre().netResult < 0"
            >
              {{ dre().netResult | currency: 'BRL' : 'symbol' : '1.2-2' }}
            </strong>
          </div>
        </div>

        <footer class="dre-meal-footer">
          <div class="meal-footer-title">
            <i class="bi bi-basket2"></i>
            <span>Informativo Vale-Alimentação (não soma ao resultado líquido do salário)</span>
          </div>
          <div class="meal-footer-values tabular-nums">
            <span>
              Recebido:
              <strong>{{ dre().mealIncome | currency: 'BRL' : 'symbol' : '1.2-2' }}</strong>
            </span>
            <span>
              Gasto:
              <strong>{{ dre().mealExpense | currency: 'BRL' : 'symbol' : '1.2-2' }}</strong>
            </span>
            <span>
              Saldo VA:
              <strong
                [class.text-meal]="dre().mealBalance >= 0"
                [class.text-expense]="dre().mealBalance < 0"
              >
                {{ dre().mealBalance | currency: 'BRL' : 'symbol' : '1.2-2' }}
              </strong>
            </span>
          </div>
        </footer>
      </article>

      <!-- BLOCO 2: GESTÃO DE INVESTIMENTOS E METAS -->
      <div class="goals-section-header">
        <div>
          <h2>Investimentos e Metas</h2>
          <p>Controle aportes, rendimentos e ritmo mensal necessário para cada objetivo</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="openNewGoalModal()">
          <i class="bi bi-plus-lg"></i>
          <span>Nova Meta</span>
        </button>
      </div>

      @if (goalsService.loading()) {
        <div class="card card-padded">
          <p class="loading-text">Carregando metas...</p>
        </div>
      } @else if (goalsService.goals().length === 0) {
        <div class="card empty-state">
          <i class="bi bi-bullseye"></i>
          <p>Nenhuma meta financeira cadastrada. Crie sua primeira reserva ou objetivo de investimento.</p>
          <button type="button" class="btn btn-primary" (click)="openNewGoalModal()">
            Criar Primeira Meta
          </button>
        </div>
      } @else {
        <div class="goals-grid">
          @for (goal of goalsService.goals(); track goal.id) {
            <article class="card goal-card">
              <div class="goal-head">
                <div>
                  <h3>{{ goal.name }}</h3>
                  @if (goal.deadline) {
                    <span class="goal-deadline">
                      <i class="bi bi-calendar-event"></i>
                      Prazo: {{ goal.deadline | date: 'dd/MM/yyyy' }}
                    </span>
                  } @else {
                    <span class="goal-deadline">Sem prazo definido</span>
                  }
                </div>

                <button
                  type="button"
                  class="btn btn-danger-ghost btn-icon"
                  aria-label="Excluir meta inteira"
                  title="Excluir meta"
                  (click)="deleteGoal(goal)"
                >
                  <i class="bi bi-trash3"></i>
                </button>
              </div>

              <div class="goal-amounts tabular-nums">
                <div>
                  <span class="amount-label">Acumulado</span>
                  <strong class="amount-current text-income">
                    {{ goal.current_amount | currency: 'BRL' : 'symbol' : '1.2-2' }}
                  </strong>
                </div>
                <div class="text-right">
                  <span class="amount-label">Objetivo</span>
                  <strong class="amount-target">
                    {{ goal.target_amount | currency: 'BRL' : 'symbol' : '1.2-2' }}
                  </strong>
                </div>
              </div>

              <div class="goal-progress-group">
                <div class="progress-track">
                  <div
                    class="progress-fill"
                    [style.width.%]="goalProgressPct(goal)"
                  ></div>
                </div>
                <div class="progress-meta tabular-nums">
                  <span><strong>{{ goalProgressPct(goal) | number: '1.1-1' }}%</strong> concluído</span>
                  @if (monthlyPaceNeeded(goal); as pace) {
                    <span>Ritmo necessário: <strong>{{ pace | currency: 'BRL' : 'symbol' : '1.2-2' }}/mês</strong></span>
                  }
                </div>
              </div>

              <div class="goal-actions">
                <button
                  type="button"
                  class="btn btn-secondary btn-sm"
                  (click)="openDepositModal(goal, 'aporte')"
                >
                  <i class="bi bi-plus-circle"></i>
                  <span>Aporte</span>
                </button>
                <button
                  type="button"
                  class="btn btn-income btn-sm"
                  (click)="openDepositModal(goal, 'rendimento')"
                >
                  <i class="bi bi-graph-up-arrow"></i>
                  <span>Rendimento</span>
                </button>
                <button
                  type="button"
                  class="btn btn-secondary btn-sm history-toggle"
                  (click)="toggleHistory(goal.id)"
                >
                  <i
                    class="bi"
                    [class.bi-chevron-up]="isHistoryOpen(goal.id)"
                    [class.bi-chevron-down]="!isHistoryOpen(goal.id)"
                  ></i>
                  <span>Histórico</span>
                </button>
              </div>

              @if (isHistoryOpen(goal.id)) {
                <div class="goal-history">
                  @if ((goalsService.depositsByGoal()[goal.id] ?? []).length === 0) {
                    <p class="history-empty">Nenhum aporte ou rendimento registrado nesta meta.</p>
                  } @else {
                    <ul class="deposit-list">
                      @for (dep of goalsService.depositsByGoal()[goal.id] ?? []; track dep.id) {
                        <li class="deposit-item">
                          <div class="deposit-info">
                            <span
                              class="badge"
                              [class.badge-neutral]="dep.type === 'aporte'"
                              [class.badge-income]="dep.type === 'rendimento'"
                            >
                              {{ dep.type === 'aporte' ? 'Aporte' : 'Rendimento' }}
                            </span>
                            <span class="deposit-date tabular-nums">{{ dep.date | date: 'dd/MM/yyyy' }}</span>
                            @if (dep.notes) {
                              <span class="deposit-notes">· {{ dep.notes }}</span>
                            }
                          </div>

                          <div class="deposit-right">
                            <strong class="tabular-nums text-income">
                              +{{ dep.amount | currency: 'BRL' : 'symbol' : '1.2-2' }}
                            </strong>
                            <button
                              type="button"
                              class="btn btn-danger-ghost btn-icon"
                              aria-label="Excluir lançamento e estornar saldo"
                              title="Excluir e estornar"
                              (click)="deleteDeposit(dep)"
                            >
                              <i class="bi bi-x-lg"></i>
                            </button>
                          </div>
                        </li>
                      }
                    </ul>
                  }
                </div>
              }
            </article>
          }
        </div>
      }

      <!-- Modal Nova Meta -->
      @if (goalModalOpen()) {
        <div class="modal-backdrop" (click)="goalModalOpen.set(false)">
          <div class="modal-panel" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2>Nova Meta Financeira</h2>
              <button type="button" class="btn btn-secondary btn-icon" (click)="goalModalOpen.set(false)">
                <i class="bi bi-x-lg"></i>
              </button>
            </div>

            <form [formGroup]="goalForm" (ngSubmit)="saveGoal()" class="modal-form">
              <div class="form-group">
                <label class="form-label" for="goal-name">Nome da meta</label>
                <input
                  id="goal-name"
                  type="text"
                  class="form-control"
                  formControlName="name"
                  placeholder="Ex: Reserva de Emergência, Viagem, Troca de Carro"
                />
                @if (goalForm.controls.name.touched && goalForm.controls.name.invalid) {
                  <span class="form-error">Informe o nome da meta.</span>
                }
              </div>

              <div class="form-row-2">
                <div class="form-group">
                  <label class="form-label" for="goal-target">Valor Alvo (R$)</label>
                  <input
                    id="goal-target"
                    type="number"
                    step="0.01"
                    min="1"
                    class="form-control tabular-nums"
                    formControlName="target_amount"
                  />
                </div>

                <div class="form-group">
                  <label class="form-label" for="goal-deadline">Prazo (opcional)</label>
                  <input
                    id="goal-deadline"
                    type="date"
                    class="form-control"
                    formControlName="deadline"
                  />
                </div>
              </div>

              <div class="modal-actions">
                <button type="button" class="btn btn-secondary" (click)="goalModalOpen.set(false)">
                  Cancelar
                </button>
                <button type="submit" class="btn btn-primary" [disabled]="saving()">
                  {{ saving() ? 'Salvando...' : 'Criar Meta' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }

      <!-- Modal Aporte / Rendimento -->
      @if (depositModalGoal(); as targetGoal) {
        <div class="modal-backdrop" (click)="depositModalGoal.set(null)">
          <div class="modal-panel" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2>
                {{ depositType() === 'aporte' ? 'Registrar Aporte' : 'Registrar Rendimento' }}
              </h2>
              <button type="button" class="btn btn-secondary btn-icon" (click)="depositModalGoal.set(null)">
                <i class="bi bi-x-lg"></i>
              </button>
            </div>

            <p class="modal-context">
              Meta: <strong>{{ targetGoal.name }}</strong>
            </p>

            <form [formGroup]="depositForm" (ngSubmit)="saveDeposit()" class="modal-form">
              <div class="form-row-2">
                <div class="form-group">
                  <label class="form-label" for="dep-amount">Valor (R$)</label>
                  <input
                    id="dep-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    class="form-control tabular-nums"
                    formControlName="amount"
                  />
                </div>

                <div class="form-group">
                  <label class="form-label" for="dep-date">Data</label>
                  <input
                    id="dep-date"
                    type="date"
                    class="form-control"
                    formControlName="date"
                  />
                </div>
              </div>

              <div class="form-group">
                <label class="form-label" for="dep-notes">Observação (opcional)</label>
                <input
                  id="dep-notes"
                  type="text"
                  class="form-control"
                  formControlName="notes"
                  placeholder="Ex: CDB 110% CDI, Aporte do mês"
                />
              </div>

              <div class="modal-actions">
                <button type="button" class="btn btn-secondary" (click)="depositModalGoal.set(null)">
                  Cancelar
                </button>
                <button type="submit" class="btn btn-primary" [disabled]="saving()">
                  {{ saving() ? 'Registrando...' : 'Confirmar' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }
    </section>
  `,
  styles: `
    .dre-card {
      overflow: hidden;
    }

    .dre-header {
      padding: 1.125rem 1.25rem;
      border-bottom: 1px solid var(--border-hairline);
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.75rem;

      h2 {
        font-size: 1.0625rem;
        font-weight: 700;
        color: var(--text-strong);
      }

      p {
        font-size: 0.75rem;
        color: var(--text-secondary);
        margin-top: 0.125rem;
      }
    }

    .dre-rows {
      display: flex;
      flex-direction: column;
    }

    .dre-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.75rem 1.25rem;
      border-bottom: 1px solid var(--border-hairline);
      font-size: 0.9rem;

      &--total {
        background-color: var(--bg-canvas);
        font-weight: 700;
        font-size: 1rem;
        color: var(--text-strong);
      }
    }

    .dre-meal-footer {
      padding: 0.875rem 1.25rem;
      background-color: var(--color-meal-bg);
      border-top: 1px solid var(--color-meal-border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.75rem;
      font-size: 0.8125rem;
    }

    .meal-footer-title {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-weight: 600;
      color: var(--color-meal-note);
    }

    .meal-footer-values {
      display: flex;
      flex-wrap: wrap;
      gap: 1rem;
      color: var(--text-primary);
    }

    .goals-section-header {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 1rem;
      margin-top: 0.5rem;

      h2 {
        font-size: 1.125rem;
        font-weight: 700;
        color: var(--text-strong);
      }

      p {
        font-size: 0.8125rem;
        color: var(--text-secondary);
      }
    }

    .goals-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
      gap: 1rem;
    }

    .goal-card {
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .goal-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 0.5rem;

      h3 {
        font-size: 1.05rem;
        font-weight: 700;
        color: var(--text-strong);
      }
    }

    .goal-deadline {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      font-size: 0.75rem;
      color: var(--text-secondary);
      margin-top: 0.15rem;
    }

    .goal-amounts {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
    }

    .amount-label {
      display: block;
      font-size: 0.72rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--text-secondary);
      font-weight: 600;
    }

    .amount-current,
    .amount-target {
      font-size: 1.125rem;
      font-weight: 700;
    }

    .goal-progress-group {
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
    }

    .progress-track {
      height: 8px;
      width: 100%;
      background-color: var(--bg-muted);
      border-radius: 999px;
      overflow: hidden;
    }

    .progress-fill {
      height: 100%;
      background-color: var(--color-income);
      border-radius: 999px;
      transition: width 350ms ease;
    }

    .progress-meta {
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.5rem;
      font-size: 0.75rem;
      color: var(--text-secondary);
    }

    .goal-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    .btn-sm {
      min-height: 36px;
      padding: 0.35rem 0.75rem;
      font-size: 0.8125rem;
    }

    .history-toggle {
      margin-left: auto;
    }

    .goal-history {
      border-top: 1px solid var(--border-hairline);
      padding-top: 0.75rem;
    }

    .history-empty {
      font-size: 0.8125rem;
      color: var(--text-secondary);
    }

    .deposit-list {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .deposit-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      padding: 0.5rem 0.625rem;
      border-radius: var(--radius-sm);
      background-color: var(--bg-canvas);
      font-size: 0.8125rem;
    }

    .deposit-info {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.4rem;
      min-width: 0;
    }

    .deposit-date {
      color: var(--text-secondary);
      font-size: 0.75rem;
    }

    .deposit-notes {
      color: var(--text-primary);
    }

    .deposit-right {
      display: flex;
      align-items: center;
      gap: 0.35rem;
      flex-shrink: 0;
    }

    .modal-context {
      font-size: 0.875rem;
      color: var(--text-secondary);
      margin-bottom: 1rem;
    }

    @media (max-width: 640px) {
      .goals-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class ReportsComponent implements OnInit {
  readonly finance = inject(FinanceService);
  readonly goalsService = inject(GoalsService);
  private readonly fb = inject(FormBuilder);

  readonly goalModalOpen = signal<boolean>(false);
  readonly depositModalGoal = signal<Goal | null>(null);
  readonly depositType = signal<GoalDepositType>('aporte');
  readonly expandedGoalIds = signal<Set<string>>(new Set());
  readonly saving = signal<boolean>(false);

  readonly periodLabel = computed(() =>
    formatMonthYearLabel(this.finance.selectedMonth(), this.finance.selectedYear())
  );

  readonly dre = computed(() => {
    const txs = this.finance.monthTransactions();
    const summary = this.finance.summary();

    let mainIncome = 0;
    let fixedExpenses = 0;
    let variableExpenses = 0;
    let mealIncome = 0;
    let mealExpense = 0;

    for (const tx of txs) {
      if (tx.wallet === 'main') {
        if (tx.type === 'income') {
          mainIncome += tx.amount;
        } else if (tx.is_fixed) {
          fixedExpenses += tx.amount;
        } else {
          variableExpenses += tx.amount;
        }
      } else {
        if (tx.type === 'income') {
          mealIncome += tx.amount;
        } else {
          mealExpense += tx.amount;
        }
      }
    }

    const monthlyYields = summary?.total_yields ?? 0;
    const netResult = mainIncome - fixedExpenses - variableExpenses + monthlyYields;
    const mealBalance = mealIncome - mealExpense;

    return {
      mainIncome,
      fixedExpenses,
      variableExpenses,
      monthlyYields,
      netResult,
      mealIncome,
      mealExpense,
      mealBalance,
    };
  });

  readonly goalForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    target_amount: [1000, [Validators.required, Validators.min(1)]],
    deadline: [''],
  });

  readonly depositForm = this.fb.nonNullable.group({
    amount: [0, [Validators.required, Validators.min(0.01)]],
    date: [todayIsoDate(), Validators.required],
    notes: [''],
  });

  ngOnInit(): void {
    void Promise.all([
      this.finance.loadMonthTransactions(),
      this.finance.loadDashboardSummary(),
      this.goalsService.loadGoals(),
    ]);
  }

  onPeriodChange(period: { month: number; year: number }): void {
    this.finance.setPeriod(period.month, period.year);
    void Promise.all([
      this.finance.loadMonthTransactions(period.month, period.year),
      this.finance.loadDashboardSummary(period.month, period.year),
    ]);
  }

  goalProgressPct(goal: Goal): number {
    if (goal.target_amount <= 0) {
      return 0;
    }
    return Math.min(100, (goal.current_amount / goal.target_amount) * 100);
  }

  monthlyPaceNeeded(goal: Goal): number | null {
    if (!goal.deadline || goal.current_amount >= goal.target_amount) {
      return null;
    }

    const [y, m] = goal.deadline.split('-').map(Number);
    const now = new Date();
    const monthsDiff =
      (y - now.getFullYear()) * 12 + (m - (now.getMonth() + 1));

    const remaining = goal.target_amount - goal.current_amount;
    if (monthsDiff <= 1) {
      return remaining;
    }
    return remaining / monthsDiff;
  }

  openNewGoalModal(): void {
    this.goalForm.reset({
      name: '',
      target_amount: 1000,
      deadline: '',
    });
    this.goalModalOpen.set(true);
  }

  async saveGoal(): Promise<void> {
    if (this.goalForm.invalid) {
      this.goalForm.markAllAsTouched();
      return;
    }

    const raw = this.goalForm.getRawValue();
    this.saving.set(true);

    try {
      const created = await this.goalsService.createGoal({
        name: raw.name.trim(),
        target_amount: Number(raw.target_amount),
        deadline: raw.deadline ? raw.deadline : null,
      });

      if (created) {
        this.goalModalOpen.set(false);
      }
    } finally {
      this.saving.set(false);
    }
  }

  async deleteGoal(goal: Goal): Promise<void> {
    await this.goalsService.deleteGoal(goal.id);
    await this.finance.loadDashboardSummary();
  }

  openDepositModal(goal: Goal, type: GoalDepositType): void {
    this.depositModalGoal.set(goal);
    this.depositType.set(type);
    this.depositForm.reset({
      amount: 0,
      date: todayIsoDate(),
      notes: '',
    });
  }

  async saveDeposit(): Promise<void> {
    const goal = this.depositModalGoal();
    if (!goal || this.depositForm.invalid) {
      this.depositForm.markAllAsTouched();
      return;
    }

    const raw = this.depositForm.getRawValue();
    this.saving.set(true);

    try {
      const res = await this.goalsService.addDeposit({
        goal_id: goal.id,
        amount: Number(raw.amount),
        type: this.depositType(),
        date: raw.date,
        notes: raw.notes.trim() ? raw.notes.trim() : null,
      });

      if (res) {
        this.depositModalGoal.set(null);
        await this.finance.loadDashboardSummary();
      }
    } finally {
      this.saving.set(false);
    }
  }

  isHistoryOpen(goalId: string): boolean {
    return this.expandedGoalIds().has(goalId);
  }

  toggleHistory(goalId: string): void {
    const open = this.isHistoryOpen(goalId);
    this.expandedGoalIds.update((curr) => {
      const next = new Set(curr);
      if (open) {
        next.delete(goalId);
      } else {
        next.add(goalId);
      }
      return next;
    });

    if (!open) {
      void this.goalsService.loadDepositsForGoal(goalId);
    }
  }

  async deleteDeposit(deposit: GoalDeposit): Promise<void> {
    const ok = await this.goalsService.deleteDeposit(deposit);
    if (ok) {
      await this.finance.loadDashboardSummary();
    }
  }
}
