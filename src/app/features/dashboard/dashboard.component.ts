import { CurrencyPipe, DecimalPipe } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  OnInit,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  PieController,
  Tooltip,
} from 'chart.js';
import { FinanceService } from '../../core/services/finance.service';
import { ThemeService } from '../../core/services/theme.service';
import {
  formatCompactBrl,
  formatFullBrl,
  formatMonthYearLabel,
} from '../../core/utils/date.utils';
import { KpiCardComponent } from '../../shared/components/kpi-card/kpi-card.component';
import { PeriodSelectorComponent } from '../../shared/components/period-selector/period-selector.component';

Chart.register(
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  PieController,
  Tooltip,
  Legend
);

@Component({
  selector: 'app-dashboard',
  imports: [
    CurrencyPipe,
    DecimalPipe,
    RouterLink,
    KpiCardComponent,
    PeriodSelectorComponent,
  ],
  template: `
    <section class="page-container">
      <header class="page-header">
        <div>
          <h1 class="page-title">Dashboard Executivo</h1>
          <p class="page-subtitle">
            Panorama financeiro de {{ periodLabel() }} · Conta Principal e Vale-Alimentação
          </p>
        </div>

        <div class="header-actions">
          <app-period-selector
            [month]="finance.selectedMonth()"
            [year]="finance.selectedYear()"
            (periodChange)="onPeriodChange($event)"
          />
          <a routerLink="/transacoes" class="btn btn-primary">
            <i class="bi bi-plus-lg"></i>
            <span>Nova Transação</span>
          </a>
        </div>
      </header>

      @if (finance.error()) {
        <div class="alert alert-error" role="alert">
          <i class="bi bi-exclamation-circle-fill"></i>
          <span>{{ finance.error() }}</span>
        </div>
      }

      <!-- Linha 1: Resumo Conta Principal (Salário) -->
      <div class="section-block">
        <div class="section-header">
          <h2 class="section-title">Conta Principal (Salário)</h2>
          <span class="section-caption">Movimentações do mês vs. mês anterior</span>
        </div>

        <div class="kpi-grid">
          <app-kpi-card
            label="Ganhos"
            [value]="summary()?.main_income ?? 0"
            icon="bi-arrow-down-left-circle"
            tone="income"
            [deltaPct]="summary()?.main_income_change_pct ?? null"
            [contextText]="
              summary()?.main_income_change_pct !== null && summary()?.main_income_change_pct !== undefined
                ? 'vs. mês anterior'
                : 'Sem base no mês anterior'
            "
          />

          <app-kpi-card
            label="Gastos"
            [value]="summary()?.main_expense ?? 0"
            icon="bi-arrow-up-right-circle"
            tone="expense"
            [deltaPct]="summary()?.main_expense_change_pct ?? null"
            [invertDeltaMeaning]="true"
            [progressPct]="incomeCommittedPct()"
            [contextText]="(incomeCommittedPct() | number: '1.0-0') + '% da renda comprometida'"
          />

          <app-kpi-card
            label="Saldo Livre"
            [value]="summary()?.main_balance ?? 0"
            icon="bi-wallet2"
            tone="neutral"
            [deltaPct]="summary()?.main_balance_change_pct ?? null"
            [contextText]="
              (summary()?.main_balance ?? 0) >= 0
                ? 'Superávit no período'
                : 'Déficit no período'
            "
          />

          <app-kpi-card
            label="Rendimentos de Metas"
            [value]="summary()?.total_yields ?? 0"
            icon="bi-graph-up-arrow"
            tone="income"
            [deltaPct]="summary()?.yields_change_pct ?? null"
            [contextText]="
              summary()?.yields_change_pct !== null && summary()?.yields_change_pct !== undefined
                ? 'Retorno sobre metas no mês'
                : 'Rendimentos registrados no mês'
            "
          />
        </div>
      </div>

      <!-- Linha 2: Painel Vale-Alimentação -->
      <article class="card meal-panel">
        <div class="meal-header">
          <div class="meal-title-group">
            <span class="meal-icon">
              <i class="bi bi-basket2"></i>
            </span>
            <div>
              <h2 class="section-title">Painel Vale-Alimentação (VA)</h2>
              <p class="section-caption">
                Separação dedicada para alimentação e supermercado sem distorcer o salário
              </p>
            </div>
          </div>
          <span class="badge badge-meal tabular-nums">
            {{ mealUsagePct() | number: '1.0-1' }}% consumido
          </span>
        </div>

        <div class="meal-metrics">
          <div class="meal-metric">
            <span class="meal-metric-label">Recebido VA</span>
            <strong class="meal-metric-value tabular-nums text-income">
              {{ summary()?.meal_income ?? 0 | currency: 'BRL' : 'symbol' : '1.2-2' }}
            </strong>
          </div>

          <div class="meal-metric">
            <span class="meal-metric-label">Gasto Supermercado (VA)</span>
            <strong class="meal-metric-value tabular-nums text-expense">
              {{ summary()?.meal_expense ?? 0 | currency: 'BRL' : 'symbol' : '1.2-2' }}
            </strong>
          </div>

          <div class="meal-metric">
            <span class="meal-metric-label">Saldo VA Restante</span>
            <strong
              class="meal-metric-value tabular-nums"
              [class.text-meal]="(summary()?.meal_balance ?? 0) >= 0"
              [class.text-expense]="(summary()?.meal_balance ?? 0) < 0"
            >
              {{ summary()?.meal_balance ?? 0 | currency: 'BRL' : 'symbol' : '1.2-2' }}
            </strong>
          </div>
        </div>

        <div class="meal-progress-wrapper">
          <div
            class="meal-progress-track"
            role="progressbar"
            [attr.aria-valuenow]="clampedMealPct()"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <div
              class="meal-progress-fill"
              [class.meal-progress-fill--over]="mealUsagePct() > 100"
              [style.width.%]="clampedMealPct()"
            ></div>
          </div>
          <div class="meal-progress-caption tabular-nums">
            <span>Consumo do benefício no mês</span>
            <span>
              Restante:
              <strong>{{ summary()?.meal_balance ?? 0 | currency: 'BRL' : 'symbol' : '1.2-2' }}</strong>
            </span>
          </div>
        </div>
      </article>

      <!-- Linha 3: Gráficos Chart.js -->
      <div class="charts-grid">
        <article class="card card-padded chart-card">
          <div class="chart-header">
            <div>
              <h3>Comparativo Ganhos vs. Gastos</h3>
              <p>Conta Principal: Mês anterior comparado a {{ periodLabel() }}</p>
            </div>
          </div>
          <div class="chart-canvas-box">
            <canvas #comparisonCanvas></canvas>
          </div>
        </article>

        <article class="card card-padded chart-card">
          <div class="chart-header">
            <div>
              <h3>Ranking de Despesas por Categoria</h3>
              <p>Distribuição do custo de vida total (Salário + VA) no período</p>
            </div>
          </div>

          @if (rankedCategories().length === 0) {
            <div class="empty-state">
              <i class="bi bi-pie-chart"></i>
              <p>Nenhuma despesa registrada em {{ periodLabel() }}.</p>
            </div>
          } @else {
            <div class="pie-layout">
              <div class="pie-canvas-box">
                <canvas #categoryCanvas></canvas>
              </div>
              <ul class="pie-breakdown">
                @for (cat of rankedCategories(); track cat.name) {
                  <li class="pie-breakdown-item">
                    <div class="pie-breakdown-label">
                      <span class="cat-dot" [style.background-color]="cat.color"></span>
                      <span class="cat-name">{{ cat.name }}</span>
                    </div>
                    <div class="pie-breakdown-values tabular-nums">
                      <strong>{{ cat.total | currency: 'BRL' : 'symbol' : '1.2-2' }}</strong>
                      <span>{{ categoryPct(cat.total) | number: '1.1-1' }}%</span>
                    </div>
                  </li>
                }
              </ul>
            </div>
          }
        </article>
      </div>
    </section>
  `,
  styles: `
    .section-block {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .section-header {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    .section-title {
      font-size: 1.05rem;
      font-weight: 700;
      color: var(--text-strong);
    }

    .section-caption {
      font-size: 0.75rem;
      color: var(--text-secondary);
    }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 1rem;
    }

    /* Meal Panel */
    .meal-panel {
      padding: 1.25rem;
      border-color: var(--color-meal-border);
      background: var(--color-meal-surface);
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .meal-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.75rem;
    }

    .meal-title-group {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    .meal-icon {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      background-color: var(--color-meal-bg);
      color: var(--color-meal);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 1.125rem;
      flex-shrink: 0;
    }

    .meal-metrics {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 1rem;
      padding: 0.875rem 1rem;
      background-color: var(--bg-surface);
      border: 1px solid var(--border-hairline);
      border-radius: var(--radius-sm);
    }

    .meal-metric {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    .meal-metric-label {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--text-secondary);
    }

    .meal-metric-value {
      font-family: var(--font-display);
      font-size: 1.25rem;
      font-weight: 700;
      color: var(--text-strong);
    }

    .meal-progress-wrapper {
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
    }

    .meal-progress-track {
      width: 100%;
      height: 8px;
      border-radius: 999px;
      background-color: var(--color-meal-bg);
      overflow: hidden;
    }

    .meal-progress-fill {
      height: 100%;
      border-radius: 999px;
      background-color: var(--color-meal);
      transition: width 350ms ease;

      &--over {
        background-color: var(--color-expense);
      }
    }

    .meal-progress-caption {
      display: flex;
      justify-content: space-between;
      font-size: 0.75rem;
      color: var(--text-secondary);
    }

    /* Charts */
    .charts-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }

    .chart-card {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .chart-header {
      h3 {
        font-size: 1.05rem;
        font-weight: 700;
        color: var(--text-strong);
      }

      p {
        font-size: 0.75rem;
        color: var(--text-secondary);
        margin-top: 0.125rem;
      }
    }

    .chart-canvas-box {
      position: relative;
      height: 290px;
      width: 100%;
    }

    .pie-layout {
      display: grid;
      grid-template-columns: minmax(190px, 220px) 1fr;
      align-items: center;
      gap: 1.25rem;
    }

    .pie-canvas-box {
      position: relative;
      height: 230px;
      width: 100%;
    }

    .pie-breakdown {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.625rem;
    }

    .pie-breakdown-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 0.5rem 0.625rem;
      border-radius: var(--radius-sm);
      background-color: var(--bg-elevated);
      border: 1px solid var(--border-hairline);
    }

    .pie-breakdown-label {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      min-width: 0;

      .cat-name {
        font-size: 0.8125rem;
        font-weight: 600;
        color: var(--text-strong);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }

    .pie-breakdown-values {
      display: flex;
      align-items: baseline;
      gap: 0.5rem;
      flex-shrink: 0;

      strong {
        font-size: 0.8125rem;
        color: var(--text-strong);
      }

      span {
        font-size: 0.75rem;
        color: var(--text-secondary);
        font-weight: 600;
      }
    }

    @media (max-width: 1120px) {
      .kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    @media (max-width: 960px) {
      .charts-grid {
        grid-template-columns: 1fr;
      }
    }

    @media (max-width: 640px) {
      .kpi-grid,
      .meal-metrics,
      .pie-layout {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class DashboardComponent implements OnInit {
  readonly finance = inject(FinanceService);
  readonly theme = inject(ThemeService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly comparisonCanvas =
    viewChild<ElementRef<HTMLCanvasElement>>('comparisonCanvas');
  private readonly categoryCanvas =
    viewChild<ElementRef<HTMLCanvasElement>>('categoryCanvas');

  private comparisonChart: Chart | null = null;
  private categoryChart: Chart | null = null;

  readonly summary = this.finance.summary;

  readonly periodLabel = computed(() =>
    formatMonthYearLabel(this.finance.selectedMonth(), this.finance.selectedYear())
  );

  readonly incomeCommittedPct = computed(() => {
    const s = this.summary();
    if (!s || s.main_income <= 0) {
      return 0;
    }
    return (s.main_expense / s.main_income) * 100;
  });

  readonly mealUsagePct = computed(() => {
    const s = this.summary();
    if (!s || s.meal_income <= 0) {
      return s && s.meal_expense > 0 ? 100 : 0;
    }
    return (s.meal_expense / s.meal_income) * 100;
  });

  readonly clampedMealPct = computed(() =>
    Math.min(100, Math.max(0, this.mealUsagePct()))
  );

  /** Exibe todas as categorias individualmente, sem agrupar em 'Outras categorias' */
  readonly rankedCategories = computed(
    () => this.summary()?.expenses_by_category ?? []
  );

  readonly totalCategoriesExpense = computed(() =>
    this.rankedCategories().reduce((acc, item) => acc + item.total, 0)
  );

  constructor() {
    effect(() => {
      const canvasEl = this.comparisonCanvas()?.nativeElement;
      const data = this.summary();
      const dark = this.theme.isDark();
      if (canvasEl && data) {
        this.renderComparisonChart(
          canvasEl,
          data.prev_main_income,
          data.prev_main_expense,
          data.main_income,
          data.main_expense,
          dark
        );
      }
    });

    effect(() => {
      const canvasEl = this.categoryCanvas()?.nativeElement;
      const cats = this.rankedCategories();
      const dark = this.theme.isDark();
      if (!canvasEl) {
        this.categoryChart?.destroy();
        this.categoryChart = null;
        return;
      }
      if (cats.length > 0) {
        this.renderCategoryPieChart(canvasEl, cats, dark);
      }
    });

    this.destroyRef.onDestroy(() => {
      this.comparisonChart?.destroy();
      this.categoryChart?.destroy();
    });
  }

  ngOnInit(): void {
    void this.finance.loadDashboardSummary();
  }

  onPeriodChange(period: { month: number; year: number }): void {
    this.finance.setPeriod(period.month, period.year);
    void this.finance.loadDashboardSummary(period.month, period.year);
  }

  categoryPct(total: number): number {
    const grand = this.totalCategoriesExpense();
    if (grand <= 0) {
      return 0;
    }
    return (total / grand) * 100;
  }

  private renderComparisonChart(
    canvas: HTMLCanvasElement,
    prevIncome: number,
    prevExpense: number,
    currIncome: number,
    currExpense: number,
    isDark: boolean
  ): void {
    this.comparisonChart?.destroy();

    const textColor = isDark ? '#cbd5e1' : '#334155';
    const tickMuted = isDark ? '#94a3b8' : '#5b6776';
    const gridColor = isDark ? '#1f2a3e' : '#e3e8e5';
    const incomeColor = isDark ? '#4ade80' : '#15803d';
    const expenseColor = isDark ? '#f87171' : '#dc2626';

    this.comparisonChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: ['Mês Anterior', this.periodLabel()],
        datasets: [
          {
            label: 'Ganhos',
            data: [prevIncome, currIncome],
            backgroundColor: incomeColor,
            borderRadius: 6,
            barPercentage: 0.65,
          },
          {
            label: 'Gastos',
            data: [prevExpense, currExpense],
            backgroundColor: expenseColor,
            borderRadius: 6,
            barPercentage: 0.65,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 350 },
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: {
              usePointStyle: true,
              boxWidth: 8,
              color: textColor,
              font: { family: "'DM Sans', sans-serif", size: 12, weight: 600 },
            },
          },
          tooltip: {
            backgroundColor: '#0f172a',
            padding: 10,
            callbacks: {
              label: (ctx) =>
                ` ${ctx.dataset.label}: ${formatFullBrl(Number(ctx.raw ?? 0))}`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              color: textColor,
              font: { family: "'DM Sans', sans-serif", size: 12, weight: 600 },
            },
          },
          y: {
            beginAtZero: true,
            border: { display: false },
            grid: { color: gridColor },
            ticks: {
              color: tickMuted,
              font: { family: "'DM Sans', sans-serif", size: 12 },
              callback: (val) => formatCompactBrl(Number(val)),
            },
          },
        },
      },
    });
  }

  private renderCategoryPieChart(
    canvas: HTMLCanvasElement,
    items: { name: string; color: string; total: number }[],
    isDark: boolean
  ): void {
    this.categoryChart?.destroy();

    const grandTotal = items.reduce((acc, item) => acc + item.total, 0);
    const sliceBorder = isDark ? '#111827' : '#ffffff';

    this.categoryChart = new Chart(canvas, {
      type: 'pie',
      data: {
        labels: items.map((i) => i.name),
        datasets: [
          {
            label: 'Despesas por categoria',
            data: items.map((i) => i.total),
            backgroundColor: items.map((i) => i.color || '#64748b'),
            borderColor: sliceBorder,
            borderWidth: 2,
            hoverOffset: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 350 },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0f172a',
            padding: 10,
            callbacks: {
              label: (ctx) => {
                const value = Number(ctx.raw ?? 0);
                const pct = grandTotal > 0 ? ((value / grandTotal) * 100).toFixed(1) : '0.0';
                return ` ${ctx.label}: ${formatFullBrl(value)} (${pct}%)`;
              },
            },
          },
        },
      },
    });
  }
}
