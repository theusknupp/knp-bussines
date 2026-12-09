import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { MonthlyHistoryGroup, WalletType } from '../../core/models/finance.models';
import { FinanceService } from '../../core/services/finance.service';
import { ThemeService } from '../../core/services/theme.service';
import {
  formatCompactBrl,
  formatFullBrl,
  formatMonthYearLabel,
} from '../../core/utils/date.utils';
import { FixedProjectionCardsComponent } from '../../shared/components/fixed-projection-cards/fixed-projection-cards.component';

Chart.register(
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend
);

interface CategoryCompareRow {
  name: string;
  color: string;
  totalA: number;
  totalB: number;
  diff: number;
}

@Component({
  selector: 'app-history',
  imports: [
    CurrencyPipe,
    DatePipe,
    DecimalPipe,
    FormsModule,
    FixedProjectionCardsComponent,
  ],
  template: `
    <section class="page-container">
      <header class="page-header">
        <div>
          <h1 class="page-title">Histórico & Projeções</h1>
          <p class="page-subtitle">
            Movimentações em sanfona, comparativo entre meses e projeção de gastos fixos
          </p>
        </div>

        <div class="view-switch" role="tablist" aria-label="Modo de visualização">
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="activeView() === 'accordion'"
            class="pill-btn"
            [class.pill-btn--active]="activeView() === 'accordion'"
            (click)="activeView.set('accordion')"
          >
            Histórico Mensal
          </button>
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="activeView() === 'compare'"
            class="pill-btn"
            [class.pill-btn--active]="activeView() === 'compare'"
            (click)="activeView.set('compare')"
          >
            Comparar Meses
          </button>
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="activeView() === 'fixed'"
            class="pill-btn"
            [class.pill-btn--active]="activeView() === 'fixed'"
            (click)="activeView.set('fixed')"
          >
            Projeção de Gastos Fixos
          </button>
        </div>
      </header>

      @if (finance.error()) {
        <div class="alert alert-error" role="alert">
          <i class="bi bi-exclamation-circle-fill"></i>
          <span>{{ finance.error() }}</span>
        </div>
      }

      @if (activeView() === 'fixed') {
        <app-fixed-projection-cards />
      } @else {
        <div class="wallet-bar">
          <div class="wallet-pills" role="group" aria-label="Filtrar por carteira">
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
              Conta Principal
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

        @if (finance.loadingTransactions()) {
          <div class="card card-padded">
            <p class="loading-text">Carregando histórico mensal...</p>
          </div>
        } @else if (monthlyGroups().length === 0) {
          <div class="card empty-state">
            <i class="bi bi-clock-history"></i>
            <p>Nenhuma movimentação registrada para este filtro de carteira.</p>
          </div>
        } @else if (activeView() === 'compare') {
          <!-- COMPARAÇÃO ENTRE MESES -->
          <div class="card card-padded compare-controls">
            <div class="form-group">
              <label class="form-label" for="compare-a">Mês Base (A)</label>
              <select
                id="compare-a"
                class="form-control"
                [ngModel]="selectedMonthA()"
                (ngModelChange)="compareMonthA.set($event)"
              >
                @for (g of monthlyGroups(); track g.key) {
                  <option [ngValue]="g.key">{{ g.label }}</option>
                }
              </select>
            </div>

            <div class="compare-vs">vs</div>

            <div class="form-group">
              <label class="form-label" for="compare-b">Mês Comparado (B)</label>
              <select
                id="compare-b"
                class="form-control"
                [ngModel]="selectedMonthB()"
                (ngModelChange)="compareMonthB.set($event)"
              >
                @for (g of monthlyGroups(); track g.key) {
                  <option [ngValue]="g.key">{{ g.label }}</option>
                }
              </select>
            </div>
          </div>

          @if (groupA(); as a) {
            @if (groupB(); as b) {
              <div class="compare-kpis">
                <article class="card card-padded compare-kpi">
                  <span class="kpi-label">Ganhos ({{ a.label }} → {{ b.label }})</span>
                  <div class="compare-pair tabular-nums">
                    <span>{{ a.income | currency: 'BRL' : 'symbol' : '1.2-2' }}</span>
                    <i class="bi bi-arrow-right"></i>
                    <strong class="text-income">{{ b.income | currency: 'BRL' : 'symbol' : '1.2-2' }}</strong>
                  </div>
                  <span
                    class="badge tabular-nums"
                    [class.badge-income]="b.income - a.income >= 0"
                    [class.badge-expense]="b.income - a.income < 0"
                  >
                    {{ b.income - a.income >= 0 ? '+' : '' }}{{ b.income - a.income | currency: 'BRL' : 'symbol' : '1.2-2' }}
                    @if (a.income > 0) {
                      ({{ (((b.income - a.income) / a.income) * 100) | number: '1.1-1' }}%)
                    }
                  </span>
                </article>

                <article class="card card-padded compare-kpi">
                  <span class="kpi-label">Gastos ({{ a.label }} → {{ b.label }})</span>
                  <div class="compare-pair tabular-nums">
                    <span>{{ a.expense | currency: 'BRL' : 'symbol' : '1.2-2' }}</span>
                    <i class="bi bi-arrow-right"></i>
                    <strong class="text-expense">{{ b.expense | currency: 'BRL' : 'symbol' : '1.2-2' }}</strong>
                  </div>
                  <span
                    class="badge tabular-nums"
                    [class.badge-income]="b.expense - a.expense <= 0"
                    [class.badge-expense]="b.expense - a.expense > 0"
                  >
                    {{ b.expense - a.expense >= 0 ? '+' : '' }}{{ b.expense - a.expense | currency: 'BRL' : 'symbol' : '1.2-2' }}
                    @if (a.expense > 0) {
                      ({{ (((b.expense - a.expense) / a.expense) * 100) | number: '1.1-1' }}%)
                    }
                  </span>
                </article>

                <article class="card card-padded compare-kpi">
                  <span class="kpi-label">Resultado ({{ a.label }} → {{ b.label }})</span>
                  <div class="compare-pair tabular-nums">
                    <span>{{ a.balance | currency: 'BRL' : 'symbol' : '1.2-2' }}</span>
                    <i class="bi bi-arrow-right"></i>
                    <strong
                      [class.text-income]="b.balance >= 0"
                      [class.text-expense]="b.balance < 0"
                    >
                      {{ b.balance | currency: 'BRL' : 'symbol' : '1.2-2' }}
                    </strong>
                  </div>
                  <span
                    class="badge tabular-nums"
                    [class.badge-income]="b.balance - a.balance >= 0"
                    [class.badge-expense]="b.balance - a.balance < 0"
                  >
                    {{ b.balance - a.balance >= 0 ? '+' : '' }}{{ b.balance - a.balance | currency: 'BRL' : 'symbol' : '1.2-2' }}
                  </span>
                </article>
              </div>

              <article class="card card-padded chart-card">
                <div class="chart-header">
                  <h2>Comparativo Visual: {{ a.label }} vs {{ b.label }}</h2>
                  <p>Ganhos, gastos e saldo líquido lado a lado</p>
                </div>
                <div class="chart-canvas-box">
                  <canvas #compareCanvas></canvas>
                </div>
              </article>

              <article class="card table-card">
                <div class="table-header">
                  <h2>Comparação de Despesas por Categoria</h2>
                </div>
                @if (categoryCompareRows().length === 0) {
                  <div class="empty-state">
                    <p>Nenhuma despesa registrada nos meses selecionados.</p>
                  </div>
                } @else {
                  <div class="table-responsive">
                    <table class="data-table">
                      <thead>
                        <tr>
                          <th>Categoria</th>
                          <th class="text-right">{{ a.label }}</th>
                          <th class="text-right">{{ b.label }}</th>
                          <th class="text-right">Variação</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (row of categoryCompareRows(); track row.name) {
                          <tr>
                            <td>
                              <span class="cat-chip">
                                <span class="cat-dot" [style.background-color]="row.color"></span>
                                {{ row.name }}
                              </span>
                            </td>
                            <td class="text-right tabular-nums">
                              {{ row.totalA | currency: 'BRL' : 'symbol' : '1.2-2' }}
                            </td>
                            <td class="text-right tabular-nums">
                              <strong>{{ row.totalB | currency: 'BRL' : 'symbol' : '1.2-2' }}</strong>
                            </td>
                            <td class="text-right tabular-nums">
                              <span
                                class="badge"
                                [class.badge-income]="row.diff <= 0"
                                [class.badge-expense]="row.diff > 0"
                              >
                                {{ row.diff > 0 ? '+' : '' }}{{ row.diff | currency: 'BRL' : 'symbol' : '1.2-2' }}
                              </span>
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                }
              </article>
            }
          }
        } @else {
          <!-- SANFONA MÊS A MÊS -->
          <div class="accordion-list">
            @for (group of monthlyGroups(); track group.key) {
              <article class="card accordion-item">
                <button
                  type="button"
                  class="accordion-trigger"
                  [attr.aria-expanded]="isExpanded(group.key)"
                  (click)="toggleGroup(group.key)"
                >
                  <div class="acc-title">
                    <i
                      class="bi acc-chevron"
                      [class.bi-chevron-down]="isExpanded(group.key)"
                      [class.bi-chevron-right]="!isExpanded(group.key)"
                    ></i>
                    <div>
                      <strong>{{ group.label }}</strong>
                      <span>{{ group.transactions.length }} movimentações</span>
                    </div>
                  </div>

                  <div class="acc-metrics tabular-nums">
                    <div class="acc-metric">
                      <span class="metric-caption">Ganhos</span>
                      <strong class="text-income">
                        {{ group.income | currency: 'BRL' : 'symbol' : '1.2-2' }}
                      </strong>
                    </div>

                    <div class="acc-metric">
                      <span class="metric-caption">Gastos</span>
                      <strong class="text-expense">
                        {{ group.expense | currency: 'BRL' : 'symbol' : '1.2-2' }}
                      </strong>
                    </div>

                    <div class="acc-metric">
                      <span class="metric-caption">Resultado</span>
                      <strong
                        [class.text-income]="group.balance >= 0"
                        [class.text-expense]="group.balance < 0"
                      >
                        {{ group.balance | currency: 'BRL' : 'symbol' : '1.2-2' }}
                      </strong>
                    </div>
                  </div>
                </button>

                @if (isExpanded(group.key)) {
                  <div class="accordion-body">
                    <div class="table-responsive">
                      <table class="data-table">
                        <thead>
                          <tr>
                            <th>Data</th>
                            <th>Descrição</th>
                            <th>Categoria</th>
                            <th>Carteira</th>
                            <th class="text-right">Valor</th>
                          </tr>
                        </thead>
                        <tbody>
                          @for (tx of group.transactions; track tx.id) {
                            <tr>
                              <td class="tabular-nums">{{ tx.date | date: 'dd/MM/yyyy' }}</td>
                              <td>
                                <div class="tx-desc">
                                  <strong>{{ tx.description }}</strong>
                                  @if (tx.is_fixed) {
                                    <span class="badge badge-neutral">Fixo</span>
                                  }
                                </div>
                              </td>
                              <td>
                                @if (tx.category) {
                                  <span class="cat-chip">
                                    <span
                                      class="cat-dot"
                                      [style.background-color]="tx.category.color"
                                    ></span>
                                    {{ tx.category.name }}
                                  </span>
                                } @else {
                                  <span class="muted">Sem categoria</span>
                                }
                              </td>
                              <td>
                                @if (tx.wallet === 'meal') {
                                  <span class="badge badge-meal">VA</span>
                                } @else {
                                  <span class="badge badge-neutral">Salário</span>
                                }
                              </td>
                              <td class="text-right tabular-nums">
                                <strong
                                  [class.text-income]="tx.type === 'income'"
                                  [class.text-expense]="tx.type === 'expense'"
                                >
                                  {{ tx.type === 'income' ? '+' : '-' }}
                                  {{ tx.amount | currency: 'BRL' : 'symbol' : '1.2-2' }}
                                </strong>
                              </td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  </div>
                }
              </article>
            }
          </div>
        }
      }
    </section>
  `,
  styles: `
    .view-switch,
    .wallet-pills {
      display: inline-flex;
      flex-wrap: wrap;
      gap: 0.375rem;
    }

    .wallet-bar {
      display: flex;
      align-items: center;
      justify-content: flex-start;
    }

    /* Compare */
    .compare-controls {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: end;
      gap: 1rem;
    }

    .compare-vs {
      font-family: var(--font-display);
      font-weight: 700;
      color: var(--text-secondary);
      padding-bottom: 0.65rem;
    }

    .compare-kpis {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 1rem;
    }

    .compare-kpi {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 0.5rem;
    }

    .kpi-label {
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--text-secondary);
    }

    .compare-pair {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
      font-size: 1rem;

      span {
        color: var(--text-secondary);
      }
    }

    .chart-card {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .chart-header h2,
    .table-header h2 {
      font-size: 1rem;
      font-weight: 700;
      color: var(--text-strong);
    }

    .chart-header p {
      font-size: 0.75rem;
      color: var(--text-secondary);
      margin-top: 0.125rem;
    }

    .table-header {
      padding: 1rem 1.25rem;
      border-bottom: 1px solid var(--border-hairline);
    }

    .chart-canvas-box {
      position: relative;
      height: 270px;
      width: 100%;
    }

    /* Accordion */
    .accordion-list {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .accordion-item {
      overflow: hidden;
    }

    .accordion-trigger {
      width: 100%;
      padding: 1rem 1.25rem;
      border: none;
      background-color: var(--bg-surface);
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 1rem;
      text-align: left;
      cursor: pointer;
      transition: background-color 150ms ease;

      &:hover {
        background-color: var(--bg-hover);
      }
    }

    .acc-title {
      display: flex;
      align-items: center;
      gap: 0.75rem;

      strong {
        display: block;
        font-size: 1rem;
        color: var(--text-strong);
      }

      span {
        display: block;
        font-size: 0.75rem;
        color: var(--text-secondary);
      }
    }

    .acc-chevron {
      font-size: 0.95rem;
      color: var(--text-secondary);
    }

    .acc-metrics {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 1.5rem;
    }

    .acc-metric {
      display: flex;
      flex-direction: column;
      align-items: flex-end;

      strong {
        font-size: 0.9375rem;
      }
    }

    .metric-caption {
      font-size: 0.7rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--text-secondary);
      font-weight: 600;
    }

    .accordion-body {
      border-top: 1px solid var(--border-hairline);
      background-color: var(--bg-surface);
    }

    .tx-desc {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    @media (max-width: 767px) {
      .compare-controls,
      .compare-kpis {
        grid-template-columns: 1fr;
      }

      .compare-vs {
        padding-bottom: 0;
      }

      .acc-metrics {
        width: 100%;
        justify-content: space-between;
        gap: 0.75rem;
      }

      .acc-metric {
        align-items: flex-start;
      }
    }
  `,
})
export class HistoryComponent implements OnInit {
  readonly finance = inject(FinanceService);
  readonly theme = inject(ThemeService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly compareCanvas =
    viewChild<ElementRef<HTMLCanvasElement>>('compareCanvas');
  private compareChart: Chart | null = null;

  readonly activeView = signal<'accordion' | 'compare' | 'fixed'>('accordion');
  readonly walletFilter = signal<'all' | WalletType>('all');
  readonly expandedKeys = signal<Set<string>>(new Set());

  readonly compareMonthA = signal<string>('');
  readonly compareMonthB = signal<string>('');

  readonly monthlyGroups = computed<MonthlyHistoryGroup[]>(() => {
    const filter = this.walletFilter();
    const txs = this.finance
      .allTransactions()
      .filter((tx) => (filter === 'all' ? true : tx.wallet === filter));

    const map = new Map<string, MonthlyHistoryGroup>();

    for (const tx of txs) {
      const [yearStr, monthStr] = tx.date.split('-');
      const year = Number(yearStr);
      const month = Number(monthStr);
      const key = `${yearStr}-${monthStr}`;

      let group = map.get(key);
      if (!group) {
        group = {
          key,
          year,
          month,
          label: formatMonthYearLabel(month, year),
          income: 0,
          expense: 0,
          balance: 0,
          transactions: [],
        };
        map.set(key, group);
      }

      if (tx.type === 'income') {
        group.income += tx.amount;
      } else {
        group.expense += tx.amount;
      }
      group.balance = group.income - group.expense;
      group.transactions.push(tx);
    }

    return Array.from(map.values()).sort((a, b) => b.key.localeCompare(a.key));
  });

  readonly selectedMonthB = computed(() => {
    const explicit = this.compareMonthB();
    const groups = this.monthlyGroups();
    if (explicit && groups.some((g) => g.key === explicit)) {
      return explicit;
    }
    return groups[0]?.key ?? '';
  });

  readonly selectedMonthA = computed(() => {
    const explicit = this.compareMonthA();
    const groups = this.monthlyGroups();
    if (explicit && groups.some((g) => g.key === explicit)) {
      return explicit;
    }
    return groups[1]?.key ?? groups[0]?.key ?? '';
  });

  readonly groupA = computed(
    () =>
      this.monthlyGroups().find((g) => g.key === this.selectedMonthA()) ?? null
  );

  readonly groupB = computed(
    () =>
      this.monthlyGroups().find((g) => g.key === this.selectedMonthB()) ?? null
  );

  readonly categoryCompareRows = computed<CategoryCompareRow[]>(() => {
    const a = this.groupA();
    const b = this.groupB();
    if (!a || !b) {
      return [];
    }

    const map = new Map<string, CategoryCompareRow>();

    for (const tx of a.transactions) {
      if (tx.type !== 'expense') continue;
      const name = tx.category?.name ?? 'Sem categoria';
      const color = tx.category?.color ?? '#64748b';
      const row = map.get(name) ?? { name, color, totalA: 0, totalB: 0, diff: 0 };
      row.totalA += tx.amount;
      map.set(name, row);
    }

    for (const tx of b.transactions) {
      if (tx.type !== 'expense') continue;
      const name = tx.category?.name ?? 'Sem categoria';
      const color = tx.category?.color ?? '#64748b';
      const row = map.get(name) ?? { name, color, totalA: 0, totalB: 0, diff: 0 };
      row.totalB += tx.amount;
      map.set(name, row);
    }

    return Array.from(map.values())
      .map((r) => ({ ...r, diff: r.totalB - r.totalA }))
      .sort((x, y) => Math.max(y.totalA, y.totalB) - Math.max(x.totalA, x.totalB));
  });

  constructor() {
    effect(() => {
      const canvasEl = this.compareCanvas()?.nativeElement;
      const a = this.groupA();
      const b = this.groupB();
      const dark = this.theme.isDark();

      if (!canvasEl || this.activeView() !== 'compare' || !a || !b) {
        this.compareChart?.destroy();
        this.compareChart = null;
        return;
      }

      this.renderCompareChart(canvasEl, a, b, dark);
    });

    this.destroyRef.onDestroy(() => {
      this.compareChart?.destroy();
    });
  }

  ngOnInit(): void {
    void Promise.all([
      this.finance.loadAllTransactions(),
      this.finance.loadFixedExpenses(),
    ]);
  }

  isExpanded(key: string): boolean {
    return this.expandedKeys().has(key);
  }

  toggleGroup(key: string): void {
    this.expandedKeys.update((curr) => {
      const next = new Set(curr);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  private renderCompareChart(
    canvas: HTMLCanvasElement,
    a: MonthlyHistoryGroup,
    b: MonthlyHistoryGroup,
    isDark: boolean
  ): void {
    this.compareChart?.destroy();

    const textColor = isDark ? '#cbd5e1' : '#334155';
    const tickMuted = isDark ? '#94a3b8' : '#5b6776';
    const gridColor = isDark ? '#1f2a3e' : '#e3e8e5';

    this.compareChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: ['Ganhos', 'Gastos', 'Resultado'],
        datasets: [
          {
            label: a.label,
            data: [a.income, a.expense, a.balance],
            backgroundColor: isDark ? '#64748b' : '#475569',
            borderRadius: 6,
          },
          {
            label: b.label,
            data: [b.income, b.expense, b.balance],
            backgroundColor: isDark ? '#10b981' : '#0f2922',
            borderRadius: 6,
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
}
