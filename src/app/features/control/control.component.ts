import { CurrencyPipe, DatePipe } from '@angular/common';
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
import { RouterLink } from '@angular/router';
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { Transaction } from '../../core/models/finance.models';
import { FinanceService } from '../../core/services/finance.service';
import { ThemeService } from '../../core/services/theme.service';
import { formatCompactBrl, formatFullBrl } from '../../core/utils/date.utils';
import {
  FixedMonthProjection,
  FixedProjectionCardsComponent,
} from '../../shared/components/fixed-projection-cards/fixed-projection-cards.component';

Chart.register(
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend
);

@Component({
  selector: 'app-control',
  imports: [CurrencyPipe, DatePipe, RouterLink, FixedProjectionCardsComponent],
  template: `
    <section class="page-container">
      <header class="page-header">
        <div>
          <h1 class="page-title">Controle Financeiro</h1>
          <p class="page-subtitle">
            Projeção de gastos fixos com cards detalhados por mês e datas de encerramento
          </p>
        </div>

        <a routerLink="/transacoes" class="btn btn-primary">
          <i class="bi bi-plus-lg"></i>
          <span>Novo Gasto Fixo</span>
        </a>
      </header>

      @if (finance.error()) {
        <div class="alert alert-error" role="alert">
          <i class="bi bi-exclamation-circle-fill"></i>
          <span>{{ finance.error() }}</span>
        </div>
      }

      <div class="summary-cards">
        <article class="card card-padded summary-card">
          <span class="summary-label">Comprometimento Fixo Atual (Salário)</span>
          <strong class="summary-value tabular-nums text-expense">
            {{ currentMonthMainFixed() | currency: 'BRL' : 'symbol' : '1.2-2' }}
          </strong>
          <span class="summary-note">
            {{ activeCount() }} {{ activeCount() === 1 ? 'compromisso ativo' : 'compromissos ativos' }} neste mês
          </span>
        </article>

        <article class="card card-padded summary-card">
          <span class="summary-label">Fixos no Vale-Alimentação</span>
          <strong class="summary-value tabular-nums text-meal">
            {{ currentMonthMealFixed() | currency: 'BRL' : 'symbol' : '1.2-2' }}
          </strong>
          <span class="summary-note">Recorrências lançadas na carteira VA</span>
        </article>

        <article class="card card-padded summary-card">
          <span class="summary-label">Total no Período Selecionado ({{ projection().length }} meses)</span>
          <strong class="summary-value tabular-nums">
            {{ horizonTotal() | currency: 'BRL' : 'symbol' : '1.2-2' }}
          </strong>
          <span class="summary-note">Soma acumulada considerando vencimentos</span>
        </article>
      </div>

      <!-- Cards mensais detalhados + seletor de período -->
      <div class="section-block">
        <div class="section-header">
          <div>
            <h2 class="section-title">Visão Mês a Mês dos Gastos Fixos</h2>
            <p class="section-caption">
              Alterne entre meses anteriores, próximos 6/12 meses ou escolha o mês inicial para ver o que compõe cada mês
            </p>
          </div>
        </div>

        <app-fixed-projection-cards (pointsChange)="projection.set($event)" />
      </div>

      <article class="card card-padded chart-card">
        <div class="chart-header">
          <div>
            <h2>Gráfico de Projeção</h2>
            <p>Compromisso mensal previsto para o período selecionado</p>
          </div>
        </div>

        @if (finance.fixedExpenses().length === 0) {
          <div class="empty-state">
            <i class="bi bi-calendar-check"></i>
            <p>
              Você ainda não marcou nenhuma despesa como "Gasto Fixo". Cadastre uma transação fixa para visualizar a projeção.
            </p>
            <a routerLink="/transacoes" class="btn btn-primary">Ir para Transações</a>
          </div>
        } @else {
          <div class="chart-canvas-box">
            <canvas #projectionCanvas></canvas>
          </div>
        }
      </article>

      <article class="card table-card">
        <div class="table-header">
          <div>
            <h2>Gastos Fixos Cadastrados</h2>
            <p>Detalhamento por carteira, categoria e data limite de recorrência</p>
          </div>
        </div>

        @if (finance.loadingTransactions()) {
          <div class="card-padded">
            <p class="loading-text">Carregando gastos fixos...</p>
          </div>
        } @else if (finance.fixedExpenses().length === 0) {
          <div class="empty-state">
            <i class="bi bi-inbox"></i>
            <p>Nenhum gasto fixo encontrado.</p>
          </div>
        } @else {
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Descrição</th>
                  <th>Carteira</th>
                  <th>Categoria</th>
                  <th>Início</th>
                  <th>Fim da Recorrência</th>
                  <th>Status</th>
                  <th class="text-right">Valor Mensal</th>
                  <th class="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                @for (item of finance.fixedExpenses(); track item.id) {
                  <tr>
                    <td><strong>{{ item.description }}</strong></td>
                    <td>
                      @if (item.wallet === 'meal') {
                        <span class="badge badge-meal">Vale-Alimentação</span>
                      } @else {
                        <span class="badge badge-neutral">Conta Principal</span>
                      }
                    </td>
                    <td>
                      @if (item.category) {
                        <span class="cat-chip">
                          <span class="cat-dot" [style.background-color]="item.category.color"></span>
                          {{ item.category.name }}
                        </span>
                      } @else {
                        <span class="muted">Sem categoria</span>
                      }
                    </td>
                    <td class="tabular-nums">{{ item.date | date: 'MM/yyyy' }}</td>
                    <td class="tabular-nums">
                      @if (item.fixed_end_date) {
                        {{ item.fixed_end_date | date: 'dd/MM/yyyy' }}
                      } @else {
                        <span class="muted">Contínuo</span>
                      }
                    </td>
                    <td>
                      @if (isActiveInCurrentMonth(item)) {
                        <span class="badge badge-income">Ativo</span>
                      } @else {
                        <span class="badge badge-neutral">Encerrado</span>
                      }
                    </td>
                    <td class="text-right tabular-nums">
                      <strong class="text-expense">
                        {{ item.amount | currency: 'BRL' : 'symbol' : '1.2-2' }}
                      </strong>
                    </td>
                    <td class="text-right">
                      <button
                        type="button"
                        class="btn btn-danger-ghost btn-icon"
                        aria-label="Excluir gasto fixo"
                        (click)="deleteFixed(item)"
                      >
                        <i class="bi bi-trash3"></i>
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </article>
    </section>
  `,
  styles: `
    .summary-cards {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 1rem;
    }

    .summary-card {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }

    .summary-label {
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--text-secondary);
    }

    .summary-value {
      font-family: var(--font-display);
      font-size: 1.4rem;
      font-weight: 700;
      color: var(--text-strong);
    }

    .summary-note {
      font-size: 0.75rem;
      color: var(--text-secondary);
    }

    .section-block {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .section-title {
      font-size: 1.05rem;
      font-weight: 700;
      color: var(--text-strong);
    }

    .section-caption {
      font-size: 0.78rem;
      color: var(--text-secondary);
      margin-top: 0.125rem;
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

    .chart-header p,
    .table-header p {
      font-size: 0.75rem;
      color: var(--text-secondary);
      margin-top: 0.125rem;
    }

    .chart-canvas-box {
      position: relative;
      height: 300px;
      width: 100%;
    }

    .table-header {
      padding: 1.125rem 1.25rem;
      border-bottom: 1px solid var(--border-hairline);
    }

    @media (max-width: 767px) {
      .summary-cards {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class ControlComponent implements OnInit {
  readonly finance = inject(FinanceService);
  readonly theme = inject(ThemeService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly projectionCanvas =
    viewChild<ElementRef<HTMLCanvasElement>>('projectionCanvas');
  private chart: Chart | null = null;

  readonly projection = signal<FixedMonthProjection[]>([]);

  readonly currentMonthMainFixed = computed(() => {
    const now = new Date();
    const currentCode = now.getFullYear() * 12 + (now.getMonth() + 1);
    return this.finance
      .fixedExpenses()
      .filter((item) => item.wallet === 'main' && this.isItemActiveForMonthCode(item, currentCode))
      .reduce((acc, item) => acc + item.amount, 0);
  });

  readonly currentMonthMealFixed = computed(() => {
    const now = new Date();
    const currentCode = now.getFullYear() * 12 + (now.getMonth() + 1);
    return this.finance
      .fixedExpenses()
      .filter((item) => item.wallet === 'meal' && this.isItemActiveForMonthCode(item, currentCode))
      .reduce((acc, item) => acc + item.amount, 0);
  });

  readonly horizonTotal = computed(() =>
    this.projection().reduce((acc, p) => acc + p.total, 0)
  );

  readonly activeCount = computed(
    () =>
      this.finance
        .fixedExpenses()
        .filter((item) => this.isActiveInCurrentMonth(item)).length
  );

  constructor() {
    effect(() => {
      const canvasEl = this.projectionCanvas()?.nativeElement;
      const pts = this.projection();
      const dark = this.theme.isDark();
      if (!canvasEl) {
        this.chart?.destroy();
        this.chart = null;
        return;
      }
      if (this.finance.fixedExpenses().length > 0 && pts.length > 0) {
        this.renderChart(canvasEl, pts, dark);
      }
    });

    this.destroyRef.onDestroy(() => {
      this.chart?.destroy();
    });
  }

  ngOnInit(): void {
    void this.finance.loadFixedExpenses();
  }

  isActiveInCurrentMonth(item: Transaction): boolean {
    const now = new Date();
    const currentCode = now.getFullYear() * 12 + (now.getMonth() + 1);
    return this.isItemActiveForMonthCode(item, currentCode);
  }

  async deleteFixed(item: Transaction): Promise<void> {
    await this.finance.deleteTransaction(item.id);
  }

  private isItemActiveForMonthCode(item: Transaction, monthCode: number): boolean {
    const [startY, startM] = item.date.split('-').map(Number);
    const startCode = startY * 12 + startM;
    if (monthCode < startCode) {
      return false;
    }

    if (item.fixed_end_date) {
      const [endY, endM] = item.fixed_end_date.split('-').map(Number);
      const endCode = endY * 12 + endM;
      if (monthCode > endCode) {
        return false;
      }
    }

    return true;
  }

  private renderChart(
    canvas: HTMLCanvasElement,
    pts: FixedMonthProjection[],
    isDark: boolean
  ): void {
    this.chart?.destroy();

    const textColor = isDark ? '#cbd5e1' : '#334155';
    const tickMuted = isDark ? '#94a3b8' : '#5b6776';
    const gridColor = isDark ? '#1f2a3e' : '#e3e8e5';

    this.chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: pts.map((p) => p.shortLabel),
        datasets: [
          {
            label: 'Conta Principal',
            data: pts.map((p) => p.mainTotal),
            backgroundColor: isDark ? '#f87171' : '#dc2626',
            borderRadius: 6,
          },
          {
            label: 'Vale-Alimentação',
            data: pts.map((p) => p.mealTotal),
            backgroundColor: isDark ? '#fbbf24' : '#d97706',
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
            stacked: true,
            grid: { display: false },
            ticks: {
              color: textColor,
              font: { family: "'DM Sans', sans-serif", size: 12, weight: 600 },
            },
          },
          y: {
            stacked: true,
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
}
